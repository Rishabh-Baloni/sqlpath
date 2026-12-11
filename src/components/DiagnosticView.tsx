'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CONTENT } from '../content';
import { CONCEPTS, type ConceptId } from '../content/curriculum';
import type { DiagnosticItem } from '../content/diagnostic';
import { setupSql } from '../content/setupSql';
import { diagnosticState, extraChecks, nextQuestion } from '../learning/diagnostic';
import { dailyPlan } from '../learning/plan';
import { recommend, situation } from '../learning/recommend';
import { Options, PaneTabs, PanelBar, Schema, SqlBlock, StateCard } from './blocks';
import DataTables, { asCells } from './DataTables';
import EngineStatus from './EngineStatus';
import EvaluationPanel from './EvaluationPanel';
import { answerDiagnostic, endDiagnostic } from './learningActions';
import FeedbackNotes from './FeedbackNotes';
import { useNow, useProgress } from './providers';
import ResultsTable from './ResultsTable';
import RunResult from './RunResult';
import SqlEditor from './SqlEditor';
import { Icon } from './icons';
import { Chip, PageHeader } from './kit';
import { card, link, muted, page, plain, primary, quiet } from './ui';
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

  const kind = question && (question.format === 'write' ? 'Write SQL' : question.format === 'predict' ? 'Predict the result' : 'Fix the query');

  return (
    <div className={page}>
      <PageHeader title="Diagnostic" eyebrow="Find your starting point" />
      <p className={`max-w-3xl text-sm ${muted}`}>
        A short, adaptive check to choose a starting point. It is not a score, it cannot grant mastery, and anything it does not ask about stays
        “not assessed”. You can stop at any point and come back.
      </p>

      {question ? (
        <>
          <div className={`${card} flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2`}>
            <p data-testid="diagnostic-progress" className="font-heading text-base font-bold">
              {optional ? `Optional topic check · ${extras.length} left` : `Question ${state.answered + 1}`}
            </p>
            <Chip tone="info">{kind}</Chip>
            {last && (
              <span role="status" className={`text-[13px] ${muted}`}>
                {last}
              </span>
            )}
            <span className="ml-auto">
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
            </span>
          </div>
          <div data-testid="question" data-question={question.id}>
            <Question key={question.id} item={question} onAnswer={answer} />
          </div>
        </>
      ) : state.answered > 0 ? (
        <Summary
          canContinue={!!nextQuestion(CONTENT, events, experience)}
          onContinue={() => setResumed(true)}
          advanced={extras.length}
          onAdvanced={() => setExtra(true)}
        />
      ) : (
        <StateCard
          title={state.skipped ? 'Diagnostic skipped' : 'Nothing to ask'}
          actions={
            <>
              <button className={primary} onClick={() => setResumed(true)}>
                Take the diagnostic
              </button>
              <Link className={plain} href="/">
                Back to dashboard
              </Link>
              {extras.length > 0 && (
                <button className={quiet} onClick={() => setExtra(true)}>
                  Check advanced topics
                </button>
              )}
            </>
          }
        >
          <p>{state.skipped ? 'You skipped the diagnostic. You can take it whenever you like.' : 'There is nothing to ask.'}</p>
        </StateCard>
      )}
    </div>
  );
}

type Answer = (item: DiagnosticItem, correct: boolean, unsure?: boolean) => void;

function Question({ item, onAnswer }: { item: DiagnosticItem; onAnswer: Answer }) {
  return item.format === 'write' ? <Write item={item} onAnswer={onAnswer} /> : <Choose item={item} onAnswer={onAnswer} />;
}

const dontKnow = (item: DiagnosticItem, onAnswer: Answer) => (
  <button className={quiet} onClick={() => onAnswer(item, false, true)}>
    I don’t know yet
  </button>
);

function Write({ item, onAnswer }: { item: Extract<DiagnosticItem, { format: 'write' }>; onAnswer: Answer }) {
  const { repository, drafts } = useProgress();
  const runner = useRunner();
  const [pane, setPane] = useState<'problem' | 'editor'>('problem');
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
  const bar = (
    <>
      {dontKnow(item, onAnswer)}
      <button className={quiet} onClick={runner.stop} disabled={!runner.busy}>
        Cancel
      </button>
      <button className={plain} onClick={run} disabled={!runner.ready}>
        <Icon name="play" size={14} />
        Run
      </button>
      <button className={primary} onClick={submit} disabled={!runner.ready}>
        <Icon name="check" size={16} />
        Submit answer
      </button>
    </>
  );

  return (
    <div className="space-y-3">
      <PaneTabs
        label="Question panes"
        value={pane}
        onChange={setPane}
        tabs={[
          ['problem', 'Problem'],
          ['editor', 'Editor'],
        ]}
      />
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section id="pane-problem" aria-label="Question" className={`${card} min-w-0 space-y-3 p-4 text-sm ${pane === 'problem' ? '' : 'hidden lg:block'}`}>
          <h3 className="font-heading text-base font-bold">Write a query</h3>
          <p className="text-[15px] leading-7">{exercise.prompt}</p>
          <ul className={`list-disc pl-5 ${muted}`}>
            {exercise.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <Schema tables={exercise.tables} />
          <DataTables tables={exercise.tables} data={exercise.datasets[0].data} heading="Sample data" />
        </section>
        <section id="pane-editor" aria-label="Your answer" className={`min-w-0 flex-col gap-3 ${pane === 'editor' ? 'flex' : 'hidden lg:flex'}`}>
          <div className={`${card} overflow-hidden`}>
            <div className="hidden min-h-12 flex-wrap items-center gap-2 border-b border-line bg-low px-3 py-1.5 lg:flex">
              <h2 className="mr-auto text-sm font-bold">SQL Editor</h2>
              {bar}
            </div>
            <SqlEditor value={query} schema={schema} onChange={(v) => void repository.saveDraft(key, v, Date.now())} onRun={run} onSubmit={submit} />
            <p className={`flex flex-wrap justify-between gap-2 px-4 py-1.5 text-xs ${muted}`}>
              One submitted result is recorded. A syntax error is not; fix it and submit again.
              <EngineStatus />
            </p>
          </div>
          <div className={`${card} overflow-hidden`}>
            <PanelBar title="Query results" />
            <div aria-live="polite" data-testid="output" className="text-sm">
              {output.type === 'idle' && <p className={`p-4 ${muted}`}>Run a query to see its output.</p>}
              {output.type === 'busy' && <p className="p-4">{output.label}</p>}
              {output.type === 'run' && <RunResult reply={output.reply} />}
              {output.type === 'graded' && <EvaluationPanel report={output.report} exercise={exercise} />}
            </div>
          </div>
        </section>
      </div>
      <div data-actionbar className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-low px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden">{bar}</div>
    </div>
  );
}

function Choose({ item, onAnswer }: { item: Exclude<DiagnosticItem, { format: 'write' }>; onAnswer: Answer }) {
  const [choice, setChoice] = useState<number | null>(null);
  return (
    <div className={`${card} mx-auto max-w-3xl space-y-3 p-5 text-sm`}>
      <h3 className="font-heading text-lg font-bold">{item.format === 'predict' ? 'Predict the result' : 'Fix the query'}</h3>
      <p className="text-[15px] leading-7">{item.question}</p>
      <SqlBlock sql={item.sql} />
      <DataTables tables={item.tables} data={item.data} heading="Data" />
      {item.format === 'fix' && (
        <>
          <p className="font-medium">Wanted result</p>
          <ResultsTable label="Wanted result" columns={item.wanted[0]?.map((_, i) => `column ${i + 1}`) ?? []} rows={asCells(item.wanted)} />
        </>
      )}
      <fieldset className="space-y-2">
        <legend className="mb-2 font-semibold">Your answer</legend>
        <Options
          name={item.id}
          chosen={choice}
          onChoose={setChoice}
          items={item.options.map((option, i) => ({
            value: i,
            content:
              typeof option === 'string' ? (
                <code className="whitespace-pre-wrap font-mono text-xs">{option}</code>
              ) : option.length === 0 ? (
                'No rows'
              ) : (
                <ResultsTable label={`Option ${i + 1}`} columns={option[0].map((_, c) => `column ${c + 1}`)} rows={asCells(option)} />
              ),
          }))}
        />
      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        {dontKnow(item, onAnswer)}
        <button className={primary} disabled={choice === null} onClick={() => onAnswer(item, choice === item.answer)}>
          Submit answer
        </button>
      </div>
    </div>
  );
}

/** Concept names as tags; a long group shows its first few and keeps the rest a click away. */
function Concepts({ ids }: { ids: ConceptId[] }) {
  const tags = (list: ConceptId[]) => (
    <ul className="flex flex-wrap gap-1.5">
      {list.map((c) => (
        <li key={c} className="rounded-sm border border-line px-1.5 py-0.5 font-mono text-[11px] text-soft">
          {CONCEPTS[c]}
        </li>
      ))}
    </ul>
  );
  if (!ids.length) return <p className={`text-[13px] ${muted}`}>none</p>;
  return (
    <div className="space-y-1.5">
      {tags(ids.slice(0, 12))}
      {ids.length > 12 && (
        <details>
          <summary className={`cursor-pointer text-[13px] ${link}`}>
            {ids.length - 12} more
          </summary>
          <div className="mt-1.5">{tags(ids.slice(12))}</div>
        </details>
      )}
    </div>
  );
}

function Summary({ canContinue, onContinue, advanced, onAdvanced }: { canContinue: boolean; onContinue: () => void; advanced: number; onAdvanced: () => void }) {
  const { events } = useProgress();
  const now = useNow();
  const at = situation(CONTENT, events, now);
  const next = recommend(CONTENT, events, now);
  const plan = dailyPlan(CONTENT, events, now);
  const all = Object.keys(at.concepts) as ConceptId[];
  const evidence = (c: ConceptId) => at.concepts[c];
  const strengths = all.filter((c) => evidence(c).families.length > 0 && evidence(c).status !== 'needs_reinforcement');
  const gaps = all.filter((c) => evidence(c).gap);
  const limited = all.filter((c) => evidence(c).status === 'limited' && !evidence(c).gap);
  const reinforce = all.filter((c) => evidence(c).status === 'needs_reinforcement');
  const unassessed = all.filter((c) => evidence(c).status === 'not_assessed');
  const group = (key: string, label: string, ids: ConceptId[]) => (
    <div key={key} data-testid={`diagnostic-${key}`} className="space-y-1.5">
      <dt className="text-xs font-semibold">
        {label} <span className={`font-mono font-normal ${muted}`}>({ids.length})</span>
      </dt>
      <dd>
        <Concepts ids={ids} />
      </dd>
    </div>
  );
  const box = (title: string, dot: string, ...groups: React.ReactNode[]) => (
    <section className={`${card} min-w-0 space-y-3 p-4`}>
      <h3 className="flex items-center gap-2 font-heading text-base font-bold">
        <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${dot}`} />
        {title}
      </h3>
      <dl className={groups.length > 1 ? 'grid gap-3 sm:grid-cols-2' : 'space-y-3'}>{groups}</dl>
    </section>
  );

  return (
    <section className="space-y-4 text-sm" data-testid="diagnostic-summary">
      <div>
        <h2 className="font-heading text-xl font-bold">What this suggests</h2>
        <p className={`max-w-3xl ${muted}`}>
          Based on a handful of questions, so treat it as a starting point. It can let you skip explanations; it does not count towards the independent
          solves or the mastery challenge.
        </p>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className={`${card} space-y-3 border-t-4 border-t-brand p-5`}>
          <p className="font-heading text-lg font-bold">Recommended start: {next.title}</p>
          <FeedbackNotes observed={next.observed} meaning={next.meaning} why={next.reason} />
          <div className="flex flex-wrap items-center gap-2">
            {next.href && (
              <Link className={primary} href={next.href}>
                Start learning
                <Icon name="arrow" size={16} />
              </Link>
            )}
            {canContinue && (
              <button className={plain} onClick={onContinue}>
                Answer more questions
              </button>
            )}
            <Link className={quiet} href="/">
              Go to your dashboard
            </Link>
          </div>
        </div>
        <div className={`${card} space-y-2 p-5`}>
          <p className="font-heading text-base font-bold">First plan ({at.preferences.minutes} minutes a day)</p>
          <ol className="divide-y divide-line">
            {plan.items.map((i, n) => (
              <li key={i.key} className="flex items-center gap-3 py-2">
                <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-low font-mono text-xs font-bold text-brand">
                  {n + 1}
                </span>
                <span className="min-w-0 flex-1">{i.title}</span>
                <span className={`whitespace-nowrap font-mono text-xs ${muted}`}>about {i.minutes} min</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {box('Demonstrated', 'bg-ok', group('strengths', 'Shown in this check or in practice', strengths))}
        {box('Needs work', 'bg-bad', group('gaps', 'Gaps to work on', gaps), group('reinforce', 'Needs reinforcement', reinforce))}
        {box('Limited evidence', 'bg-warn', group('limited', 'Only limited evidence so far', limited))}
        {box('Not assessed', 'bg-outline', group('unassessed', 'Not the same as weak', unassessed))}
      </div>

      {advanced > 0 && (
        <div className={`${card} flex flex-wrap items-center justify-between gap-3 bg-low px-5 py-3`}>
          <p>
            <span className="font-semibold">Know some advanced SQL already?</span> {advanced} optional questions on later topics. Skipping them leaves
            those topics “not assessed”.
          </p>
          <button className={plain} onClick={onAdvanced}>
            Check advanced topics
          </button>
        </div>
      )}
    </section>
  );
}
