'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CONTENT } from '../content';
import { CONCEPTS, type ConceptId } from '../content/curriculum';
import type { DiagnosticItem } from '../content/diagnostic';
import { schemaSql, setupSql } from '../content/setupSql';
import { diagnosticState, extraChecks, nextQuestion } from '../learning/diagnostic';
import { dailyPlan } from '../learning/plan';
import { recommend, situation } from '../learning/recommend';
import DataTables, { asCells } from './DataTables';
import EngineStatus from './EngineStatus';
import EvaluationPanel from './EvaluationPanel';
import { answerDiagnostic, endDiagnostic } from './learningActions';
import FeedbackNotes from './FeedbackNotes';
import { useNow, useProgress } from './providers';
import ResultsTable from './ResultsTable';
import RunResult from './RunResult';
import SqlEditor from './SqlEditor';
import { code, link, muted, plain, primary, rule, title } from './ui';
import { useRunner } from './useRunner';

export default function DiagnosticView() {
  const { repository, events } = useProgress();
  const now = useNow();
  const { experience } = situation(CONTENT, events, now).preferences;
  const state = diagnosticState(CONTENT, events, experience);
  const [resumed, setResumed] = useState(false);
  const [last, setLast] = useState('');
  // After skipping or stopping, the student may still choose to carry on.
  const [extra, setExtra] = useState(false);
  const extras = extraChecks(CONTENT, events);
  const optional = extra ? extras[0] ?? null : null;
  const question = optional ?? state.next ?? (resumed ? nextQuestion(CONTENT, events, experience) : null);

  const answer = (item: DiagnosticItem, correct: boolean, unsure = false) => {
    setLast(unsure ? 'Noted as not known yet.' : correct ? 'Your previous answer was correct.' : 'Your previous answer was not correct.');
    void answerDiagnostic(repository, item.id, correct, unsure);
  };

  return (
    <div className="mx-auto w-full max-w-[1040px] py-4 md:px-4 md:py-8">
      <div className={`space-y-1 border-b p-4 ${rule}`}>
        <h1 className={title}>Diagnostic</h1>
        <p className={`max-w-2xl ${muted}`}>
          A short, adaptive check to choose a starting point. It is not a score, it cannot grant mastery, and anything it does not ask about stays
          “not assessed”. You can stop at any point and come back.
        </p>
      </div>

      {question ? (
        <>
          <div className="flex flex-wrap items-center gap-3 px-4 pt-3">
            <p data-testid="diagnostic-progress">{optional ? `Optional topic check · ${extras.length} left` : `Question ${state.answered + 1}`}</p>
            {optional ? (
              <button className={plain} onClick={() => setExtra(false)}>
                Stop the topic checks
              </button>
            ) : state.answered > 0 || extra ? (
              <button
                className={plain}
                onClick={() => {
                  setResumed(false);
                  void endDiagnostic(repository, 'stopped');
                }}
              >
                Finish with these answers
              </button>
            ) : (
              <Link className={plain} href="/" onClick={() => void endDiagnostic(repository, 'skipped')}>
                Skip the diagnostic
              </Link>
            )}
            {last && (
              <span role="status" className={muted}>
                {last}
              </span>
            )}
          </div>
          <div data-testid="question" data-question={question.id}>
            <Question key={question.id} item={question} onAnswer={answer} />
          </div>
        </>
      ) : state.answered > 0 ? (
        <Summary canContinue={!!nextQuestion(CONTENT, events, experience)} onContinue={() => setResumed(true)} />
      ) : (
        <div className="space-y-3 p-4">
          <p>{state.skipped ? 'You skipped the diagnostic. You can take it whenever you like.' : 'There is nothing to ask.'}</p>
          <div className="flex gap-2">
            <button className={primary} onClick={() => setResumed(true)}>
              Take the diagnostic
            </button>
            <Link className={plain} href="/">
              Back to dashboard
            </Link>
          </div>
        </div>
      )}

      {!question && extras.length > 0 && (
        <div className={`space-y-2 border-t p-4 ${rule}`}>
          <p>
            <span className="font-medium">Know some advanced SQL already?</span> {extras.length} optional questions on later topics. Skipping them leaves
            those topics “not assessed”.
          </p>
          <button className={plain} onClick={() => setExtra(true)}>
            Check advanced topics
          </button>
        </div>
      )}
    </div>
  );
}

type Answer = (item: DiagnosticItem, correct: boolean, unsure?: boolean) => void;

function Question({ item, onAnswer }: { item: DiagnosticItem; onAnswer: Answer }) {
  return item.format === 'write' ? <Write item={item} onAnswer={onAnswer} /> : <Choose item={item} onAnswer={onAnswer} />;
}

const dontKnow = (item: DiagnosticItem, onAnswer: Answer) => (
  <button className={plain} onClick={() => onAnswer(item, false, true)}>
    I don’t know yet
  </button>
);

function Write({ item, onAnswer }: { item: Extract<DiagnosticItem, { format: 'write' }>; onAnswer: Answer }) {
  const { repository, drafts } = useProgress();
  const runner = useRunner();
  const { exercise } = item;
  const key = `diag:${item.id}`;
  const query = drafts[key]?.sql ?? '';
  const [schema] = useState(() => Object.fromEntries(exercise.tables.map((t) => [t.name, t.columns.map((c) => c.name)])));
  const run = () => runner.run({ sql: query, setupSql: setupSql(exercise.tables, exercise.datasets[0].data), mode: 'readonly', sessionKey: null });
  const submit = async () => {
    const report = await runner.grade(exercise, query);
    // Only a query that ran says something; typing slips and faults can be retried.
    if (report?.verdict === 'accepted') onAnswer(item, true);
    else if (report?.verdict === 'wrong_answer') onAnswer(item, false);
  };
  const { output } = runner;

  return (
    <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-2">
      <section aria-label="Question" className="min-w-0 space-y-3">
        <h3 className="font-heading font-semibold">Write a query</h3>
        <p>{exercise.prompt}</p>
        <ul className="list-disc pl-5">
          {exercise.rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <pre className={code}>{schemaSql(exercise.tables)}</pre>
        <DataTables tables={exercise.tables} data={exercise.datasets[0].data} heading="Sample data" />
      </section>
      <section aria-label="Your answer" className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <button className={plain} onClick={run} disabled={!runner.ready}>
            Run
          </button>
          <button className={primary} onClick={submit} disabled={!runner.ready}>
            Submit answer
          </button>
          <button className={plain} onClick={runner.stop} disabled={!runner.busy}>
            Cancel
          </button>
          {dontKnow(item, onAnswer)}
          <EngineStatus />
        </div>
        <SqlEditor value={query} schema={schema} onChange={(v) => void repository.saveDraft(key, v, Date.now())} onRun={run} onSubmit={submit} />
        <p className={muted}>One submitted result is recorded. A syntax error is not; fix it and submit again.</p>
        <div aria-live="polite" data-testid="output">
          {output.type === 'busy' && <p className="p-4">{output.label}</p>}
          {output.type === 'run' && <RunResult reply={output.reply} />}
          {output.type === 'graded' && <EvaluationPanel report={output.report} exercise={exercise} />}
        </div>
      </section>
    </div>
  );
}

function Choose({ item, onAnswer }: { item: Exclude<DiagnosticItem, { format: 'write' }>; onAnswer: Answer }) {
  const [choice, setChoice] = useState<number | null>(null);
  return (
    <div className="max-w-3xl space-y-3 p-4">
      <h3 className="font-heading font-semibold">{item.format === 'predict' ? 'Predict the result' : 'Fix the query'}</h3>
      <p>{item.question}</p>
      <pre className={code}>{item.sql}</pre>
      <DataTables tables={item.tables} data={item.data} heading="Data" />
      {item.format === 'fix' && (
        <>
          <p className="font-medium">Wanted result</p>
          <ResultsTable label="Wanted result" columns={item.wanted[0]?.map((_, i) => `column ${i + 1}`) ?? []} rows={asCells(item.wanted)} />
        </>
      )}
      <fieldset className="space-y-2">
        <legend className="font-medium">Your answer</legend>
        {item.options.map((option, i) => (
          <label key={i} className={`flex items-start gap-2 rounded border p-2 ${rule}`}>
            <input type="radio" name={item.id} checked={choice === i} onChange={() => setChoice(i)} />
            <span className="min-w-0 flex-1">
              {typeof option === 'string' ? (
                <code className="whitespace-pre-wrap font-mono text-xs">{option}</code>
              ) : option.length === 0 ? (
                'No rows'
              ) : (
                <ResultsTable label={`Option ${i + 1}`} columns={option[0].map((_, c) => `column ${c + 1}`)} rows={asCells(option)} />
              )}
            </span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button className={primary} disabled={choice === null} onClick={() => onAnswer(item, choice === item.answer)}>
          Submit answer
        </button>
        {dontKnow(item, onAnswer)}
      </div>
    </div>
  );
}

function Summary({ canContinue, onContinue }: { canContinue: boolean; onContinue: () => void }) {
  const { events } = useProgress();
  const now = useNow();
  const at = situation(CONTENT, events, now);
  const next = recommend(CONTENT, events, now);
  const plan = dailyPlan(CONTENT, events, now);
  const all = Object.keys(at.concepts) as ConceptId[];
  const list = (ids: ConceptId[]) => (ids.length ? ids.map((c) => CONCEPTS[c]).join(', ') : 'none');
  const evidence = (c: ConceptId) => at.concepts[c];
  const groups: [string, string, ConceptId[]][] = [
    ['strengths', 'Shown in this check or in practice', all.filter((c) => evidence(c).families.length > 0 && evidence(c).status !== 'needs_reinforcement')],
    ['gaps', 'Gaps to work on', all.filter((c) => evidence(c).gap)],
    ['limited', 'Only limited evidence so far', all.filter((c) => evidence(c).status === 'limited' && !evidence(c).gap)],
    ['reinforce', 'Needs reinforcement', all.filter((c) => evidence(c).status === 'needs_reinforcement')],
    ['unassessed', 'Not assessed (not the same as weak)', all.filter((c) => evidence(c).status === 'not_assessed')],
  ];

  return (
    <section className="max-w-3xl space-y-4 p-4" data-testid="diagnostic-summary">
      <h3 className="font-heading text-base font-semibold">What this suggests</h3>
      <p className={muted}>
        Based on a handful of questions, so treat it as a starting point. It can let you skip explanations; it does not count towards the independent
        solves or the mastery challenge.
      </p>
      <dl className="space-y-2">
        {groups.map(([key, label, ids]) => (
          <div key={key} data-testid={`diagnostic-${key}`}>
            <dt className="font-medium">{label}</dt>
            <dd>{list(ids)}</dd>
          </div>
        ))}
      </dl>
      <div className={`border-l-4 border-brand pl-4`}>
        <p className="font-semibold">Recommended start: {next.title}</p>
        <FeedbackNotes observed={next.observed} meaning={next.meaning} why={next.reason} />
        {next.href && (
          <Link className={`mt-2 ${primary}`} href={next.href}>
            Start
          </Link>
        )}
      </div>
      <div>
        <p className="font-medium">First plan ({at.preferences.minutes} minutes a day)</p>
        <ol className="list-decimal pl-5">
          {plan.items.map((i) => (
            <li key={i.key}>
              {i.title} · about {i.minutes} min
            </li>
          ))}
        </ol>
      </div>
      <div className="flex flex-wrap gap-2">
        {canContinue && (
          <button className={plain} onClick={onContinue}>
            Answer more questions
          </button>
        )}
        <Link className={link} href="/">
          Go to your dashboard
        </Link>
      </div>
    </section>
  );
}
