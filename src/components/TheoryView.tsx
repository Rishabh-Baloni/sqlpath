'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { QUIZ, THEORY_TOPICS, type Quiz, type TheoryTopic } from '../content/theory';
import EngineStatus from './EngineStatus';
import { theoryToRevise } from '../learning/interview';
import { answerQuiz, markSeenQuestions, markTheoryRead } from './learningActions';
import { useProgress } from './providers';
import RunResult from './RunResult';
import { Icon } from './icons';
import { PageHeader } from './kit';
import { card, code, field, heading, muted, plain, primary, quiet } from './ui';
import { useRunner } from './useRunner';

const onHash = (changed: () => void) => {
  window.addEventListener('hashchange', changed);
  return () => window.removeEventListener('hashchange', changed);
};

export default function TheoryView() {
  const { repository, events } = useProgress();
  // A link may name the topic; choosing from the list then takes over.
  const hash = useSyncExternalStore(onHash, () => window.location.hash.slice(1), () => '');
  const [chosen, setSelected] = useState<string | null>(null);
  const topic = THEORY_TOPICS.find((t) => t.id === (chosen ?? hash)) ?? THEORY_TOPICS[0];
  const selected = topic.id;
  const revise = theoryToRevise(events).some((t) => t.topic === topic.id);
  const questions = QUIZ.filter((q) => q.topic === topic.id);
  // One question is in focus; the position belongs to the topic it was chosen in.
  const [at, setAt] = useState({ topic: selected, index: 0 });
  const index = at.topic === selected ? Math.min(at.index, questions.length - 1) : 0;
  const question = questions[index];
  // A question on screen has been seen, answered or not.
  useEffect(() => {
    if (question) markSeenQuestions(repository, [question.id]);
  }, [repository, question]);
  const first = new Map(events.flatMap((e) => (e.type === 'quiz' ? [[e.itemId, e.correct] as const] : [])));
  const tally = (id: string) => {
    const all = QUIZ.filter((q) => q.topic === id);
    const tried = all.filter((q) => first.has(q.id));
    return tried.length ? `${tried.filter((q) => first.get(q.id)).length} of ${tried.length} right first time, ${all.length - tried.length} not tried` : 'not assessed';
  };

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-6 px-4 py-6 md:px-8 md:py-10">
      <PageHeader
        eyebrow={`Topic ${THEORY_TOPICS.indexOf(topic) + 1} of ${THEORY_TOPICS.length}`}
        title="Theory and query reasoning"
        intro="Short notes and multiple-choice questions. Your first answer is recorded. These never count towards mastery."
      />
      <div role="group" aria-label="Topics" className="hidden flex-wrap gap-1.5 md:flex">
        {THEORY_TOPICS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={t.id === selected}
            className={`min-h-9 rounded-md border px-3 text-sm font-medium ${t.id === selected ? 'border-brand bg-brand text-on-brand' : 'border-line bg-paper text-soft hover:border-outline'}`}
            onClick={() => setSelected(t.id)}
          >
            {t.title}
          </button>
        ))}
      </div>
      <select aria-label="Topic" value={selected} onChange={(e) => setSelected(e.target.value)} className={`w-full md:hidden ${field}`}>
        {THEORY_TOPICS.map((t) => (
          <option key={t.id} value={t.id}>
            {t.title}
          </option>
        ))}
      </select>

      <section aria-label={topic.title} className="grid items-start gap-8 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <div>
            <h2 className="font-heading text-[22px] font-semibold leading-7">{topic.title}</h2>
            <p data-testid="theory-tally" className={`font-mono text-xs ${muted}`}>
              {tally(topic.id)}
            </p>
          </div>
          {revise && (
            <div className="flex flex-wrap items-center gap-3 rounded-md bg-warn-bg p-3 text-warn-ink" role="note">
              <span className="font-medium">A question here was not right the first time, so this topic is marked for revision.</span>
              <button className={plain} onClick={() => void markTheoryRead(repository, topic.id)}>I have re-read these notes</button>
            </div>
          )}
          <ul className="list-disc space-y-1.5 pl-5">
            {topic.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          {topic.sqlite && (
            <div className="rounded-md border border-line bg-low p-4">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide">In SQLite (used here)</p>
              <ul className="list-disc space-y-1 pl-5">
                {topic.sqlite.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          )}
          {topic.demos?.map((d) => (
            <Demo key={`${topic.id}:${d.title}`} demo={d} />
          ))}
        </div>

        {question && (
          <div className={`${card} min-w-0 space-y-4 p-4 md:p-6`}>
            <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
              <h3 className={heading}>Questions</h3>
              <span className={`font-mono text-xs ${muted}`}>
                {index + 1} of {questions.length}
              </span>
              <span aria-hidden="true" className="ml-auto flex gap-1">
                {questions.map((q, i) => (
                  <span key={q.id} className={`h-1 w-5 rounded-full ${i === index ? 'bg-brand' : first.has(q.id) ? 'bg-outline' : 'bg-high'}`} />
                ))}
              </span>
            </div>
            <Question key={question.id} quiz={question} first={first.get(question.id)} />
            <div className="flex justify-between gap-2 border-t border-line pt-3">
              <button className={quiet} disabled={index === 0} onClick={() => setAt({ topic: selected, index: index - 1 })}>
                <Icon name="chevronLeft" size={14} />
                Previous question
              </button>
              <button className={quiet} disabled={index === questions.length - 1} onClick={() => setAt({ topic: selected, index: index + 1 })}>
                Next question
                <Icon name="chevronRight" size={14} />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function Demo({ demo }: { demo: NonNullable<TheoryTopic['demos']>[number] }) {
  const runner = useRunner();
  const { output } = runner;
  return (
    <div className="space-y-2">
      <p className="font-medium">{demo.title}</p>
      <pre className={code}>{demo.sql}</pre>
      <p className={muted}>{demo.note}</p>
      <div className="flex flex-wrap items-center gap-2">
        <button className={plain} disabled={!runner.ready} onClick={() => runner.run({ sql: demo.sql, setupSql: demo.setup, mode: 'readonly', sessionKey: null })}>
          Show the result
        </button>
        <EngineStatus />
      </div>
      <div aria-live="polite">{output.type === 'run' && <RunResult reply={output.reply} />}</div>
    </div>
  );
}

function Question({ quiz, first }: { quiz: Quiz; first: boolean | undefined }) {
  const { repository } = useProgress();
  const [choice, setChoice] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const right = choice === quiz.answer;
  const check = () => {
    setChecked(true);
    // The repository keeps only the first answer.
    void answerQuiz(repository, quiz.id, right);
  };

  return (
    <div className="space-y-3" data-testid={`quiz-${quiz.id}`}>
      <fieldset className="space-y-2">
        <legend className="mb-3 font-heading text-base font-semibold">{quiz.prompt}</legend>
        {quiz.check && quiz.format !== 'choice' && <pre className={code}>{quiz.check.setup}</pre>}
        {quiz.code && <pre className={code}>{quiz.code}</pre>}
        {quiz.options.map((option, i) => (
          <label key={option} className={`flex cursor-pointer items-start gap-2.5 rounded-md border p-3 ${choice === i ? 'border-brand bg-low' : 'border-line hover:border-outline'}`}>
            <input
              type="radio"
              className="mt-0.5"
              name={quiz.id}
              checked={choice === i}
              onChange={() => {
                setChoice(i);
                setChecked(false);
              }}
            />
            <span className={quiz.format === 'debug' ? 'font-mono text-xs' : ''}>{option}</span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <button className={primary} disabled={choice === null} onClick={check}>
          Check answer
        </button>
        {first !== undefined && <span className={muted}>First answer: {first ? 'right' : 'not right'}</span>}
      </div>
      {checked && (
        <p role="status" className={`rounded-md p-3 ${right ? 'bg-ok-bg text-ok-ink' : 'bg-bad-bg text-bad-ink'}`}>
          <span className="font-medium">{right ? 'Correct.' : `Not correct. The answer is: ${quiz.options[quiz.answer]}.`}</span> {quiz.explanation}
        </p>
      )}
    </div>
  );
}
