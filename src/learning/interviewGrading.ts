/** Grades a finished interview and says what to record. Never grades an answer twice. */
import type { ExecReply, ExecRequest } from '../engine/types';
import { evaluate } from '../grading/evaluate';
import { attemptEvent, summarise } from './diff';
import type { Content } from './evidence';
import { ids, type InterviewResult, type LearningEvent, type Verdict } from './events';
import { quizById, type Session } from './interview';

export async function gradeInterview(
  content: Content,
  session: Session,
  execute: (request: ExecRequest) => Promise<ExecReply>,
  now: number,
): Promise<LearningEvent[]> {
  const end = session.end;
  if (!end) return [];
  const evidence: LearningEvent[] = [];
  const results: InterviewResult[] = [];
  for (const q of session.start.questions) {
    const earlier = session.result?.results.find((r) => r.ref === q.ref);
    if (earlier && earlier.outcome !== 'retry') {
      results.push(earlier);
      continue;
    }
    const answer = end.answers.find((a) => a.ref === q.ref)?.answer ?? '';
    if (!answer.trim()) {
      results.push({ ref: q.ref, outcome: 'unanswered' });
      continue;
    }
    if (q.kind === 'quiz') {
      const quiz = quizById(q.ref);
      if (!quiz) {
        results.push({ ref: q.ref, outcome: 'unavailable' });
        continue;
      }
      const correct = Number(answer) === quiz.answer;
      results.push({ ref: q.ref, outcome: correct ? 'correct' : 'incorrect' });
      // Only the first answer to a question is kept, here as on the Theory page.
      evidence.push({ id: ids.quiz(q.ref), type: 'quiz', at: end.at, itemId: q.ref, correct });
      continue;
    }
    const exercise = content.exercises.find((e) => e.id === q.ref);
    if (!exercise || exercise.version !== q.version) {
      results.push({ ref: q.ref, outcome: 'unavailable' });
      continue;
    }
    try {
      const report = await evaluate(exercise, answer, execute);
      // An application fault says nothing about the student.
      if (report.verdict === 'cancelled' || report.verdict === 'internal_error') {
        results.push({ ref: q.ref, outcome: 'retry' });
        continue;
      }
      const failed = report.datasets.filter((d) => d.verdict !== 'accepted').map((d) => d.datasetId);
      results.push({
        ref: q.ref,
        outcome: report.verdict === 'accepted' ? 'correct' : 'incorrect',
        verdict: report.verdict as Verdict,
        passed: report.passed,
        total: report.total,
        failed,
        ...(report.verdict === 'wrong_answer' ? { diff: summarise(report) } : {}),
      });
      evidence.push(attemptEvent(exercise, report, end.at, `interview-${session.id}`));
    } catch (error) {
      console.error(error);
      results.push({ ref: q.ref, outcome: 'retry' });
    }
  }
  return [...evidence, { id: ids.interviewResult(session.id), type: 'interview-result', at: now, sessionId: session.id, results }];
}
