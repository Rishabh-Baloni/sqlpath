'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CONTENT } from '../content';
import type { InterviewQuestion, InterviewResult } from '../learning/events';
import { DIFFICULTY, feedback, GOALS, MODES, POINTS, quizById, score, type Session } from '../learning/interview';
import { classify } from '../learning/taxonomy';
import { grade, when } from './interviewActions';
import { useEngine, useNow, useProgress } from './providers';

import { SqlBlock, Waiting } from './blocks';
import { Icon } from './icons';
import { Bar, Chip, PageHeader } from './kit';
import { card, code, heading, muted, plain, primary, page } from './ui';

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
      title="Interview Results"
      eyebrow={`${MODES[session.start.mode].title} · ${when(session.start.at)} · ${DIFFICULTY[session.start.difficulty]} · ${GOALS[session.start.goal]} · ${session.end!.reason === 'expired' ? 'time ran out' : 'finished by you'}`}
      actions={<button className={plain} onClick={onBack}>Back to mock interviews</button>}
    />
  );
  if (!result) {
    return (
      <div className={page}>
        {header}
        <div role="status">
          <Waiting>Your answers are saved. Grading them…</Waiting>
        </div>
        {engine.status === 'failed' && <p role="alert">The SQL engine is not available, so grading will happen when it is.</p>}
      </div>
    );
  }

  const notes = feedback(CONTENT, events, session, now);
  const repeated = session.start.questions.filter((q) => !q.fresh).length;
  const metric = (label: string, value: React.ReactNode, tone = '', testId?: string) => (
    <div className={`${card} p-4`}>
      <p className={`text-xs font-semibold ${muted}`}>{label}</p>
      <p className={`font-heading text-[26px] font-bold leading-9 tabular ${tone}`} data-testid={testId}>
        {value}
      </p>
    </div>
  );

  return (
    <div className={page}>
      {header}
      <section aria-label="Overall" className="space-y-2">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {metric('Score', `${result.points} of ${result.max} points`, 'text-brand', 'total')}
          {metric('Correct', result.correct, 'text-ok')}
          {metric('Incorrect / unanswered', `${result.incorrect} / ${result.unanswered}`, 'text-bad')}
          {metric('Time used', `${Math.round(result.usedMs / 60_000)} min`)}
        </div>
        <p data-testid="counts" className="sr-only">
          {result.correct} correct, {result.incorrect} incorrect, {result.unanswered} unanswered
          {result.pending ? `, ${result.pending} not graded` : ''}. Time used: {Math.round(result.usedMs / 60_000)} of {MODES[session.start.mode].minutes} minutes.
        </p>
        <p className={`text-[13px] ${muted}`}>
          SQL: {POINTS.code} points · reasoning: {POINTS.quiz}
          {result.pending ? ` · ${result.pending} not graded, left out` : ''}. Separate from mastery.
        </p>
        {repeated > 0 && <p className="text-sm font-medium">{repeated} of these questions you had seen before, so part of this was repeated practice.</p>}
        {retry && (
          <button className={primary} disabled={working || engine.status !== 'ready'} onClick={() => void again()}>
            Retry grading
          </button>
        )}
      </section>

      <div className="grid items-start gap-4 text-sm md:grid-cols-2">
        <section aria-label="Topics" className={`${card} space-y-3 p-4`}>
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

        <section aria-label="Mentor feedback" className={`${card} space-y-2 p-4 leading-6`}>
          <h2 className={heading}>What to do next</h2>
          <p><strong>Went well:</strong> {notes.strengths.join(', ') || 'Nothing was answered correctly in a whole topic this time.'}</p>
          <p><strong>To practise:</strong> {notes.practise.join(', ') || 'No incorrect answers.'}</p>
          {notes.recurring.length > 0 && <p><strong>Seen more than once:</strong> {notes.recurring.join('; ')}</p>}
          {result.unanswered > 0 && <p className={muted}>Unanswered questions are not treated as gaps in your knowledge.</p>}
          {notes.links.length > 0 && (
            <ul className="flex flex-wrap gap-2 pt-1" data-testid="next-steps">
              {notes.links.map((l) => (
                <li key={l.href}>
                  <Link className={plain} href={l.href}>
                    {l.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section aria-label="Questions" className="space-y-2">
        <h2 className={heading}>Question review</h2>
        <div className={`${card} divide-y divide-line overflow-hidden`}>
          {session.start.questions.map((q, i) => (
            <Question key={q.ref} number={i + 1} question={q} session={session} result={session.result!.results.find((r) => r.ref === q.ref)!} />
          ))}
        </div>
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

  const part = 'text-xs font-bold uppercase tracking-wide text-soft';
  const unit = exercise && CONTENT.units.find((u) => u.id === exercise.unit);

  return (
    <article data-testid={`report-${number}`} className="text-sm">
      <details className="group">
        <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-2 px-4 py-2 hover:bg-low">
          <Icon name="chevronRight" size={16} className="shrink-0 transition-transform group-open:rotate-90" />
          <h3 className="flex flex-1 flex-wrap items-center justify-between gap-2 font-heading text-base font-semibold">
            <span>
              Question {number}
              {exercise ? `: ${exercise.title}` : ' · Reasoning'}
            </span>
            <Chip tone={result.outcome === 'correct' ? 'success' : result.outcome === 'incorrect' ? 'error' : 'neutral'} icon={result.outcome === 'correct' ? 'check' : result.outcome === 'incorrect' ? 'close' : 'circleDashed'}>
              {OUTCOME[result.outcome]}
            </Chip>
          </h3>
          <span aria-hidden="true" className="text-[13px] font-semibold text-brand group-open:invisible">
            Review
          </span>
        </summary>
        <div className="grid items-start gap-4 border-t border-line bg-low/50 p-4 lg:grid-cols-2">
          <div className="min-w-0 space-y-2 leading-6">
            <p className={part}>Question</p>
            <p>{exercise?.prompt ?? quiz?.prompt}</p>
            {exercise && <p className={muted}>{exercise.rules.join(' ')}</p>}
            {quiz?.check && quiz.format !== 'choice' && <SqlBlock sql={quiz.check.setup} />}
            {quiz?.code && <SqlBlock sql={quiz.code} />}
            <p className={part}>Your answer</p>
            {!answer.trim() ? <p className={muted}>No answer.</p> : quiz ? <p className={`${code} ${quiz.format === 'debug' ? '' : 'font-sans text-sm'}`}>{quiz.options[Number(answer)]}</p> : <SqlBlock sql={answer} />}
            {result.verdict && result.verdict !== 'accepted' && result.verdict !== 'wrong_answer' && <p>{PROBLEM[result.verdict]}</p>}
            {(result.verdict === 'accepted' || result.verdict === 'wrong_answer') && <p className="font-semibold">Passed {result.passed} of {result.total} data sets.</p>}
            {failed.length > 0 && result.verdict === 'wrong_answer' && (
              <ul className="space-y-1">
                {failed.map((d) => {
                  const diff = result.diff?.find((x) => x.dataset === d.id);
                  return (
                    <li key={d.id} className="rounded-md border border-line bg-paper p-3">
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
          </div>
          <div className="min-w-0 space-y-2 leading-6">
            {exercise && (
              <>
                <p className={part}>A verified solution</p>
                <SqlBlock sql={exercise.reference} copy />
                <p>{exercise.explanation}</p>
                {unit && (
                  <Link className={plain} href={`/learn/${unit.id}/`}>
                    <Icon name="book" size={14} />
                    Lesson: {unit.title}
                  </Link>
                )}
              </>
            )}
            {quiz && (
              <>
                <p className={part}>Answer</p>
                <p>
                  <span className={quiz.format === 'debug' ? 'font-mono text-xs' : 'font-semibold'}>{quiz.options[quiz.answer]}</span>. {quiz.explanation}
                </p>
              </>
            )}
          </div>
        </div>
      </details>
    </article>
  );
}
