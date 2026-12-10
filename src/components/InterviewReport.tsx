'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CONTENT } from '../content';
import type { InterviewQuestion, InterviewResult } from '../learning/events';
import { DIFFICULTY, feedback, GOALS, MODES, POINTS, quizById, score, type Session } from '../learning/interview';
import { classify } from '../learning/taxonomy';
import { grade, when } from './interviewActions';
import { useEngine, useNow, useProgress } from './providers';

import { Icon } from './icons';
import { Bar, Chip, PageHeader } from './kit';
import { card, code, heading, link, muted, plain, primary, page } from './ui';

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
    <PageHeader
      eyebrow={`${MODES[session.start.mode].title} · ${when(session.start.at)}`}
      title="Interview Results"
      intro={`${DIFFICULTY[session.start.difficulty]} · ${GOALS[session.start.goal]} · ${session.end!.reason === 'expired' ? 'time ran out' : 'finished by you'}`}
      actions={<button className={plain} onClick={onBack}>Back to mock interviews</button>}
    />
  );
  if (!result) {
    return (
      <div className={page}>
        {header}
        <p role="status">Your answers are saved. Grading them…</p>
        {engine.status === 'failed' && <p role="alert">The SQL engine is not available, so grading will happen when it is.</p>}
      </div>
    );
  }

  const notes = feedback(CONTENT, events, session, now);
  const repeated = session.start.questions.filter((q) => !q.fresh).length;
  const figure = 'font-heading text-[28px] font-semibold leading-[34px] tabular';
  const label = `text-xs ${muted}`;

  return (
    <div className={page}>
      {header}
      <section aria-label="Overall" className="space-y-3">
        <div className="grid grid-cols-2 gap-4 border-b border-line pb-5 md:grid-cols-4">
          <div>
            <p className={label}>Score</p>
            <p className={figure} data-testid="total">{result.points} of {result.max} points</p>
          </div>
          <div>
            <p className={label}>Correct</p>
            <p className={`${figure} text-ok`}>{result.correct}</p>
          </div>
          <div>
            <p className={label}>Incorrect / unanswered</p>
            <p className={`${figure} text-bad`}>{result.incorrect} / {result.unanswered}</p>
          </div>
          <div>
            <p className={label}>Time used</p>
            <p className={figure}>{Math.round(result.usedMs / 60_000)} min</p>
          </div>
        </div>
        <p data-testid="counts" className="sr-only">
          {result.correct} correct, {result.incorrect} incorrect, {result.unanswered} unanswered
          {result.pending ? `, ${result.pending} not graded` : ''}. Time used: {Math.round(result.usedMs / 60_000)} of {MODES[session.start.mode].minutes} minutes.
        </p>
        <p className={`text-[13px] ${muted}`}>
          A correct SQL problem is worth {POINTS.code} points and a reasoning question {POINTS.quiz}; anything else scores 0. Questions not yet graded are
          left out of both numbers{result.pending ? ` (${result.pending} not graded)` : ''}. The score is separate from mastery and does not predict any
          interview.
        </p>
        {repeated > 0 && <p className="font-medium">{repeated} of these questions you had seen before, so part of this was repeated practice.</p>}
        {retry && (
          <button className={primary} disabled={working || engine.status !== 'ready'} onClick={() => void again()}>
            Retry grading
          </button>
        )}
      </section>

      <div className="grid items-start gap-8 border-b border-line pb-8 md:grid-cols-2">
        <section aria-label="Topics" className="space-y-3">
          <h2 className={heading}>Topic breakdown</h2>
          <ul className="space-y-2.5">
            {result.topics.map((t) => (
              <li key={t.topic} className="space-y-1">
                <span className="flex justify-between gap-3">
                  <span>{t.topic}{t.unanswered ? ` (${t.unanswered} unanswered)` : ''}</span>
                  <span className="font-mono text-xs">{t.points} of {t.max}</span>
                </span>
                <Bar value={t.points} max={t.max} tone="success" />
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="Mentor feedback" className="space-y-2 md:border-l md:border-line md:pl-8">
          <h2 className={heading}>What to do next</h2>
          <p><strong>Went well:</strong> {notes.strengths.join(', ') || 'Nothing was answered correctly in a whole topic this time.'}</p>
          <p><strong>To practise:</strong> {notes.practise.join(', ') || 'No incorrect answers.'}</p>
          {notes.recurring.length > 0 && <p><strong>Seen more than once:</strong> {notes.recurring.join('; ')}</p>}
          {result.unanswered > 0 && <p className={muted}>Unanswered questions are not treated as gaps in your knowledge.</p>}
          {notes.links.length > 0 && (
            <ul className="space-y-1" data-testid="next-steps">
              {notes.links.map((l) => (
                <li key={l.href}><Link className={link} href={l.href}>{l.title}</Link></li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section aria-label="Questions" className="space-y-3">
        <h2 className="font-heading text-[22px] font-semibold">Question review</h2>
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
    <article className={`${card} p-4 ${result.outcome === 'incorrect' ? 'border-bad/50' : ''}`} data-testid={`report-${number}`}>
      <details open={result.outcome !== 'correct'} className="group">
        <summary className="flex list-none flex-wrap items-center gap-2">
          <Icon name="chevronRight" size={16} className="shrink-0 group-open:rotate-90" />
          <h3 className="flex flex-1 flex-wrap items-center justify-between gap-2 font-heading text-base font-semibold">
            <span>
              Question {number}
              {exercise ? `: ${exercise.title}` : ''}
            </span>
            <Chip tone={result.outcome === 'correct' ? 'success' : result.outcome === 'incorrect' ? 'error' : 'neutral'} icon={result.outcome === 'correct' ? 'check' : result.outcome === 'incorrect' ? 'close' : 'circleDashed'}>
              {OUTCOME[result.outcome]}
            </Chip>
          </h3>
        </summary>
        <div className="mt-3 space-y-2 border-t border-line pt-3">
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
              <li key={d.id} className="rounded-md border border-line bg-low p-3">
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
        </div>
      </details>
    </article>
  );
}
