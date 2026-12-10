'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CONTENT } from '../content';
import type { InterviewQuestion, InterviewResult } from '../learning/events';
import { DIFFICULTY, feedback, GOALS, MODES, POINTS, quizById, score, type Session } from '../learning/interview';
import { classify } from '../learning/taxonomy';
import { grade, when } from './interviewActions';
import { useEngine, useNow, useProgress } from './providers';

import { Bar, Chip } from './kit';
import { card, code, link, muted, plain, primary } from './ui';

const OUTCOME = {
  correct: 'Correct',
  incorrect: 'Incorrect',
  unanswered: 'Unanswered',
  retry: 'Not graded: the application could not check it',
  unavailable: 'Not graded: the question has changed since',
};
const PROBLEM = {
  syntax_error: 'The query has a syntax error.',
  execution_error: 'The query could not be executed.',
  time_limit: 'The query ran longer than the time limit.',
  result_limit: 'The query returned more rows than allowed.',
};

export default function InterviewReport({ session, onBack }: { session: Session; onBack: () => void }) {
  const { repository, events } = useProgress();
  const { engine, getClient } = useEngine();
  const now = useNow();
  const [working, setWorking] = useState(false);
  const result = score(CONTENT, session);
  const retry = session.result?.results.some((r) => r.outcome === 'retry');

  const again = async () => {
    setWorking(true);
    await grade(repository, session.id, getClient().execute);
    setWorking(false);
  };

  const header = (
    <div>
      <button className={plain} onClick={onBack}>Back to mock interviews</button>
      <h2 className="mt-3 font-heading text-xl font-bold tracking-tight md:text-2xl">Interview report</h2>
      <p className={muted}>
        {when(session.start.at)} · {MODES[session.start.mode].title} · {DIFFICULTY[session.start.difficulty]} · {GOALS[session.start.goal]} ·{' '}
        {session.end!.reason === 'expired' ? 'time ran out' : 'finished by you'}
      </p>
    </div>
  );
  if (!result) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-3 p-4 text-sm md:p-6">
        {header}
        <p role="status">Your answers are saved. Grading them…</p>
        {engine.status === 'failed' && <p role="alert">The SQL engine is not available, so grading will happen when it is.</p>}
      </div>
    );
  }

  const notes = feedback(CONTENT, events, session, now);
  const repeated = session.start.questions.filter((q) => !q.fresh).length;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 p-4 text-sm md:p-6">
      {header}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section aria-label="Overall" className={`${card} space-y-2 border-l-4 border-l-blue-700 p-5 dark:border-l-blue-400`}>
        <p className="font-heading text-3xl font-bold tabular" data-testid="total">{result.points} of {result.max} points</p>
        <p data-testid="counts">
          {result.correct} correct, {result.incorrect} incorrect, {result.unanswered} unanswered
          {result.pending ? `, ${result.pending} not graded` : ''}. Time used: {Math.round(result.usedMs / 60_000)} of {MODES[session.start.mode].minutes} minutes.
        </p>
        <p className={muted}>
          A correct SQL problem is worth {POINTS.code} points and a reasoning question {POINTS.quiz}; anything else scores 0. Questions not yet graded are
          left out of both numbers. The score is separate from mastery and does not predict any interview.
        </p>
        {repeated > 0 && <p className="font-medium">{repeated} of these questions you had seen before, so part of this was repeated practice.</p>}
        {retry && (
          <button className={primary} disabled={working || engine.status !== 'ready'} onClick={() => void again()}>
            Retry grading
          </button>
        )}
      </section>

      <section aria-label="Topics" className={`${card} space-y-2 p-5`}>
        <h3 className="font-heading text-base font-semibold">By topic (only those asked)</h3>
        <ul className="space-y-2.5">
          {result.topics.map((t) => (
            <li key={t.topic} className="space-y-1">
              <span className="block">
                {t.topic}: {t.points} of {t.max}
                {t.unanswered ? ` (${t.unanswered} unanswered)` : ''}
              </span>
              <Bar value={t.points} max={t.max} tone="success" />
            </li>
          ))}
        </ul>
      </section>
      </div>

      <section aria-label="Mentor feedback" className={`${card} space-y-2 p-5`}>
        <h3 className="font-heading text-base font-semibold">Mentor feedback</h3>
        <p><strong>Went well:</strong> {notes.strengths.join(', ') || 'Nothing was answered correctly in a whole topic this time.'}</p>
        <p><strong>To practise:</strong> {notes.practise.join(', ') || 'No incorrect answers.'}</p>
        {notes.recurring.length > 0 && <p><strong>Seen more than once:</strong> {notes.recurring.join('; ')}</p>}
        {result.unanswered > 0 && <p className={muted}>Unanswered questions are not treated as gaps in your knowledge.</p>}
        {notes.links.length > 0 && (
          <ul className="list-disc pl-5" data-testid="next-steps">
            {notes.links.map((l) => (
              <li key={l.href}><Link className={link} href={l.href}>{l.title}</Link></li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Questions" className="space-y-4">
        {session.start.questions.map((q, i) => (
          <Question key={q.ref} number={i + 1} question={q} session={session} result={session.result!.results.find((r) => r.ref === q.ref)!} />
        ))}
      </section>
    </div>
  );
}

function Question({ number, question, session, result }: { number: number; question: InterviewQuestion; session: Session; result: InterviewResult }) {
  const answer = session.end!.answers.find((a) => a.ref === question.ref)?.answer ?? '';
  const exercise = question.kind === 'code' ? CONTENT.exercises.find((e) => e.id === question.ref) : undefined;
  const quiz = question.kind === 'quiz' ? quizById(question.ref) : undefined;
  const found =
    exercise && result.verdict === 'wrong_answer'
      ? classify(exercise, CONTENT.units, { sql: answer, failed: result.failed, diff: result.diff })
      : undefined;
  const failed = exercise?.datasets.filter((d) => result.failed?.includes(d.id)) ?? [];

  return (
    <article className={`${card} space-y-2 p-5`} data-testid={`report-${number}`}>
      <h3 className="flex flex-wrap items-center gap-2 font-heading font-semibold">
        <span>
          Question {number}
          {exercise ? `: ${exercise.title}` : ''} —
        </span>
        <Chip tone={result.outcome === 'correct' ? 'success' : result.outcome === 'incorrect' ? 'error' : 'neutral'} icon={result.outcome === 'correct' ? 'check' : result.outcome === 'incorrect' ? 'close' : 'circleDashed'}>
          {OUTCOME[result.outcome]}
        </Chip>
      </h3>
      <p>{exercise?.prompt ?? quiz?.prompt}</p>
      {exercise && <p className={muted}>{exercise.rules.join(' ')}</p>}
      {quiz?.check && quiz.format !== 'choice' && <pre className={code}>{quiz.check.setup}</pre>}
      {quiz?.code && <pre className={code}>{quiz.code}</pre>}
      <p className="font-medium">Your answer</p>
      {!answer.trim() ? <p className={muted}>No answer.</p> : <pre className={code}>{quiz ? quiz.options[Number(answer)] : answer}</pre>}
      {result.verdict && result.verdict !== 'accepted' && result.verdict !== 'wrong_answer' && <p>{PROBLEM[result.verdict]}</p>}
      {(result.verdict === 'accepted' || result.verdict === 'wrong_answer') && <p>Passed {result.passed} of {result.total} data sets.</p>}
      {failed.length > 0 && result.verdict === 'wrong_answer' && (
        <ul className="space-y-1">
          {failed.map((d) => {
            const diff = result.diff?.find((x) => x.dataset === d.id);
            return (
              <li key={d.id} className="rounded-md border border-gray-200 p-3 dark:border-gray-800">
                <p><strong>Failed:</strong> {d.label}{d.hint ? ` — ${d.hint}` : ''}</p>
                {diff && (
                  <p className="font-mono text-xs">
                    Expected {diff.expected} rows, got {diff.actual}.
                    {diff.missing.length > 0 && ` Missing, for example: ${diff.missing.join(' ')}.`}
                    {diff.extra.length > 0 && ` Unexpected: ${diff.extra.join(' ')}.`}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {found && (
        <p>
          {found.certainty === 'uncertain'
            ? 'The results do not show which idea caused this.'
            : `${found.certainty === 'identified' ? 'Seen in your query' : 'Possibly'}: ${found.title}.`}
        </p>
      )}
      {exercise && (
        <>
          <p className="font-medium">A verified solution</p>
          <pre className={code}>{exercise.reference}</pre>
          <p>{exercise.explanation}</p>
        </>
      )}
      {quiz && (
        <p>
          <strong>Answer: </strong>
          <span className={quiz.format === 'debug' ? 'font-mono text-xs' : ''}>{quiz.options[quiz.answer]}</span>. {quiz.explanation}
        </p>
      )}
    </article>
  );
}
