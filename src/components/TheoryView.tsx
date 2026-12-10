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
import SqlCode from './SqlCode';
import { card, eyebrow, muted, page, plain, primary, quiet } from './ui';
import { useRunner } from './useRunner';

const onHash = (changed: () => void) => {
  window.addEventListener('hashchange', changed);
  return () => window.removeEventListener('hashchange', changed);
};
const number = (index: number) => String(index + 1).padStart(2, '0');

// SQL words in the notes, matched only as written in capitals (or as a function name).
const SQL_WORDS =
  /(PRAGMA foreign_keys = ON|EXPLAIN QUERY PLAN|INTEGER PRIMARY KEY|SEARCH … USING INDEX|OFFSET … FETCH|READ UNCOMMITTED|READ COMMITTED|REPEATABLE READ|SERIALIZABLE|PIPES_AS_CONCAT|GROUP BY|NOT NULL|date_trunc|DATE_FORMAT|strftime|EXTRACT|CONCAT\(\)|\|\||\b(?:BEGIN|COMMIT|ROLLBACK|NULL|UNIQUE|CHECK|DEFAULT|DELETE|TRUNCATE|DROP|SELECT|WHERE|LIMIT|TOP|EXISTS|IN|OR|SCAN)\b)/;
const inline = (text: string) =>
  text.split(SQL_WORDS).map((part, i) =>
    i % 2 ? (
      <code key={i} className="rounded-sm bg-mid px-1 font-mono text-[0.88em] text-ink">
        {part}
      </code>
    ) : (
      part
    ),
  );

export default function TheoryView() {
  const { repository, events } = useProgress();
  // A link may name the topic; choosing a topic then takes over.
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
  const tried = questions.filter((q) => first.has(q.id));

  return (
    <div className={page}>
      <PageHeader title="Theory" eyebrow={`${THEORY_TOPICS.length} topics · ${QUIZ.length} questions`} />

      <ul aria-label="Topics" className="grid auto-rows-fr grid-cols-3 gap-2">
        {THEORY_TOPICS.map((t, i) => {
          const on = t.id === selected;
          return (
            <li key={t.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => setSelected(t.id)}
                className={`flex h-full min-h-11 w-full flex-col items-start justify-center gap-0.5 rounded-md border px-2 py-1.5 text-left text-[11px] font-semibold leading-4 shadow-card transition duration-150 hover:-translate-y-0.5 hover:border-brand hover:shadow-lift sm:flex-row sm:items-center sm:justify-start sm:gap-2 sm:px-3 sm:text-[13px] ${on ? 'border-brand bg-brand text-on-brand' : 'border-line bg-paper'}`}
              >
                <span aria-hidden="true" className={`font-mono text-[11px] ${on ? '' : 'text-brand'}`}>
                  {number(i)}
                </span>
                {t.title}
              </button>
            </li>
          );
        })}
      </ul>

      <section aria-label={topic.title} className="space-y-4">
        {/* Both cards stretch to the same height; the minimum keeps short topics from jumping. */}
        <div className="grid grid-cols-1 gap-4 lg:min-h-[36rem] lg:grid-cols-2">
          <article className={`${card} min-w-0 space-y-3 p-4`}>
            <header className="border-b border-line pb-2">
              <p className={`uppercase tracking-wide ${eyebrow}`}>Concept notes</p>
              <h2 className="font-heading text-xl font-bold leading-7">{topic.title}</h2>
            </header>
            {revise && (
              <div className="flex flex-wrap items-center gap-3 rounded-md bg-warn-bg p-3 text-warn-ink" role="note">
                <span className="font-medium">A question here was not right the first time, so this topic is marked for revision.</span>
                <button className={plain} onClick={() => void markTheoryRead(repository, topic.id)}>I have re-read these notes</button>
              </div>
            )}
            {topic.notes.map((n) => (
              <div key={n.title}>
                <h3 className="text-sm font-semibold">{n.title}</h3>
                <p className={`text-sm leading-6 ${muted}`}>{inline(n.text)}</p>
              </div>
            ))}
            {topic.sqlite && (
              <div className="space-y-1 rounded-md border-l-4 border-brand bg-low px-3 py-2">
                <h3 className="text-sm font-semibold text-brand">SQLite-specific behaviour</h3>
                {topic.sqlite.map((n) => (
                  <p key={n} className="text-sm leading-6">
                    {inline(n)}
                  </p>
                ))}
              </div>
            )}
          </article>

          {question && (
            <div className={`${card} flex min-w-0 flex-col gap-3 p-4`}>
              <header className="space-y-2 border-b border-line pb-3">
                <p className={`uppercase tracking-wide ${eyebrow}`}>Knowledge check</p>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-heading text-xl font-bold leading-7">
                    Question {index + 1} of {questions.length}
                  </h2>
                  {tried.length > 0 && (
                    <p data-testid="theory-tally" className={`font-mono text-xs ${muted}`}>
                      {tried.filter((q) => first.get(q.id)).length} of {tried.length} right first time
                    </p>
                  )}
                </div>
                <span aria-hidden="true" className="flex gap-1">
                  {questions.map((q, i) => (
                    <span key={q.id} className={`h-1.5 flex-1 rounded-full ${i === index ? 'bg-brand' : first.has(q.id) ? 'bg-outline' : 'bg-high'}`} />
                  ))}
                </span>
              </header>
              <Question key={question.id} quiz={question} first={first.get(question.id)} />
              <div className="mt-auto flex justify-between gap-2 border-t border-line pt-3">
                <button className={quiet} disabled={index === 0} onClick={() => setAt({ topic: selected, index: index - 1 })}>
                  <Icon name="chevronLeft" size={14} />
                  Previous
                </button>
                <button className={quiet} disabled={index === questions.length - 1} onClick={() => setAt({ topic: selected, index: index + 1 })}>
                  Next question
                  <Icon name="chevronRight" size={14} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Runnable examples sit below, so they do not stretch one card far past the other. */}
        {topic.demos && (
          <div className={`${card} space-y-3 p-4`}>
            <h2 className="font-heading text-lg font-bold">See it in SQLite</h2>
            <div className="grid grid-cols-1 gap-5">
              {topic.demos.map((d) => (
                <Demo key={`${topic.id}:${d.title}`} demo={d} />
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

const sqlBox = 'whitespace-pre-wrap break-words rounded-md border border-line bg-low p-3';

function Demo({ demo }: { demo: NonNullable<TheoryTopic['demos']>[number] }) {
  const runner = useRunner();
  const { output } = runner;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <h3 className="text-sm font-semibold">{demo.title}</h3>
      <SqlCode sql={demo.sql} className={sqlBox} />
      <p className={`text-sm ${muted}`}>{demo.note}</p>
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
  /** How an option looks: chosen before checking; right or wrong after. */
  const state = (i: number) => {
    if (checked && i === quiz.answer) return { row: 'border-ok bg-ok-bg text-ok-ink', badge: 'bg-ok text-paper' };
    if (checked && i === choice) return { row: 'border-bad bg-bad-bg text-bad-ink', badge: 'bg-bad text-paper' };
    if (i === choice) return { row: 'border-brand bg-low', badge: 'bg-brand text-on-brand' };
    return { row: 'border-line hover:border-brand hover:bg-low', badge: 'bg-mid text-soft' };
  };

  return (
    <div className="space-y-3" data-testid={`quiz-${quiz.id}`}>
      <fieldset className="space-y-2">
        <legend className="mb-3 font-heading text-base font-semibold">{quiz.prompt}</legend>
        {quiz.check && quiz.format !== 'choice' && <SqlCode sql={quiz.check.setup} className={sqlBox} />}
        {quiz.code && <SqlCode sql={quiz.code} className={sqlBox} />}
        {quiz.options.map((option, i) => (
          <label
            key={option}
            className={`relative flex min-h-11 items-center gap-3 rounded-md border px-3 py-2 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand ${state(i).row}`}
          >
            {/* The real radio covers the row; the letter beside it is only for the eye. */}
            <input
              type="radio"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              name={quiz.id}
              checked={choice === i}
              onChange={() => {
                setChoice(i);
                setChecked(false);
              }}
            />
            <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold ${state(i).badge}`}>
              {String.fromCharCode(65 + i)}
            </span>
            <span className={`min-w-0 break-words ${quiz.format === 'debug' ? 'font-mono text-xs' : ''}`}>{option}</span>
          </label>
        ))}
      </fieldset>
      <button className={`w-full ${primary}`} disabled={choice === null} onClick={check}>
        Check answer
      </button>
      {first !== undefined && <p className={`text-xs ${muted}`}>First answer: {first ? 'right' : 'not right'}</p>}
      {checked && (
        <div role="status" className={`rounded-md border-l-4 px-3 py-2 text-sm ${right ? 'border-ok bg-ok-bg text-ok-ink' : 'border-bad bg-bad-bg text-bad-ink'}`}>
          <p className="flex items-center gap-2 font-semibold">
            <Icon name={right ? 'check' : 'close'} size={16} />
            {right ? 'Correct.' : `Not correct. The answer is: ${quiz.options[quiz.answer]}.`}
          </p>
          <p className="mt-1">{quiz.explanation}</p>
        </div>
      )}
    </div>
  );
}
