'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { QUIZ, THEORY_TOPICS, type Quiz, type TheoryTopic } from '../content/theory';
import EngineStatus from './EngineStatus';
import { theoryToRevise } from '../learning/interview';
import { answerQuiz, markSeenQuestions, markTheoryRead } from './learningActions';
import { useProgress } from './providers';
import RunResult from './RunResult';
import { card, code, muted, plain, primary } from './ui';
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
  // Questions on screen have been seen, answered or not.
  useEffect(() => {
    markSeenQuestions(repository, QUIZ.filter((q) => q.topic === topic.id).map((q) => q.id));
  }, [repository, topic.id]);
  const first = new Map(events.flatMap((e) => (e.type === 'quiz' ? [[e.itemId, e.correct] as const] : [])));
  const tally = (id: string) => {
    const all = QUIZ.filter((q) => q.topic === id);
    const tried = all.filter((q) => first.has(q.id));
    return tried.length ? `${tried.filter((q) => first.get(q.id)).length} of ${tried.length} right first time, ${all.length - tried.length} not tried` : 'not assessed';
  };

  return (
    <div className="mx-auto w-full max-w-[1100px] space-y-5 p-4 text-sm md:p-6">
      <div>
        <h2 className="font-heading text-xl font-bold tracking-tight md:text-2xl">Theory and query reasoning</h2>
        <p className={muted}>
          Short notes and multiple-choice questions. Your first answer is recorded. Choosing an answer is not the same as writing SQL, so these never count
          towards mastery.
        </p>
      </div>
      <label className="flex flex-wrap items-center gap-2">
        Topic
        <select value={selected} onChange={(e) => setSelected(e.target.value)} className="max-w-full rounded border border-gray-300 bg-white px-2 py-1.5 dark:border-gray-700 dark:bg-gray-900">
          {THEORY_TOPICS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </label>
      <section aria-label={topic.title} className="space-y-3">
        <h3 className="font-heading text-base font-semibold">{topic.title}</h3>
        <p data-testid="theory-tally" className={muted}>
          {tally(topic.id)}
        </p>
        {revise && (
          <div className="flex flex-wrap items-center gap-3" role="note">
            <span className="font-medium">A question here was not right the first time, so this topic is marked for revision.</span>
            <button className={plain} onClick={() => void markTheoryRead(repository, topic.id)}>I have re-read these notes</button>
          </div>
        )}
        <ul className="list-disc space-y-1 pl-5">
          {topic.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
        {topic.sqlite && (
          <div className="border-l-4 border-blue-700 pl-3">
            <p className="font-medium">In SQLite (used here)</p>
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
        <h4 className="font-semibold">Questions</h4>
        <ol className="space-y-4">
          {QUIZ.filter((q) => q.topic === topic.id).map((q) => (
            <Question key={q.id} quiz={q} first={first.get(q.id)} />
          ))}
        </ol>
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
    <li className={`${card} space-y-2 p-4`} data-testid={`quiz-${quiz.id}`}>
      <fieldset className="space-y-1">
        <legend className="font-medium">{quiz.prompt}</legend>
        {quiz.check && quiz.format !== 'choice' && <pre className={code}>{quiz.check.setup}</pre>}
        {quiz.code && <pre className={code}>{quiz.code}</pre>}
        {quiz.options.map((option, i) => (
          <label key={option} className="flex items-start gap-2">
            <input
              type="radio"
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
        <p role="status">
          <span className="font-medium">{right ? 'Correct.' : `Not correct. The answer is: ${quiz.options[quiz.answer]}.`}</span> {quiz.explanation}
        </p>
      )}
    </li>
  );
}
