import { z } from 'zod';
import type { Cell, Executor } from '../engine/types';
import { compareResults } from '../grading/compare';
import { evaluate } from '../grading/evaluate';
import type { DiagnosticItem, Ladder } from './diagnostic';
import { AREA_IDS, AREAS, areaOfConcept, CONCEPT_INFO, REQUIRES, type ConceptId } from './curriculum';
import { literal, setupSql } from './setupSql';
import type { Exercise, ResultTable, TableData, Unit } from './types';

export const MAX_ROWS_PER_DATASET = 200;
const SKILLS = ['F1', 'F2', 'F3', 'A1', 'A2', 'J1', 'J2', 'J3', 'J4', 'S1', 'S2', 'C1', 'C2', 'W1', 'W2', 'P1', 'P2', 'P3', 'T1'] as const;

const text = z.string().trim().min(1);
const name = z.string().regex(/^[a-z_][a-z0-9_]*$/);
const cell = z.union([z.number().finite(), z.bigint(), z.string(), z.null()]);
const row = z.array(cell);

const schema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  version: z.int().positive(),
  title: text,
  prompt: text,
  skills: z.array(z.enum(SKILLS)).min(1),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  role: z.enum(['guided', 'independent', 'mastery', 'review', 'extra', 'diagnostic', 'interview']),
  area: z.enum(AREA_IDS).optional(),
  unit: z.string().optional(),
  concepts: z.array(z.string().refine((c) => c in CONCEPT_INFO, 'unknown concept')),
  optional: z.array(z.string()).optional(),
  family: text.optional(),
  hints: z.array(text),
  explanationId: z.string().regex(/^[a-z0-9-]+$/),
  explanation: text,
  rules: z.array(text).min(1),
  tables: z
    .array(
      z.strictObject({
        name,
        columns: z
          .array(
            z.strictObject({
              name,
              type: z.enum(['INTEGER', 'REAL', 'TEXT']),
              primaryKey: z.boolean().optional(),
              notNull: z.boolean().optional(),
            }),
          )
          .min(1),
        indexes: z.array(z.string().regex(/^[a-z_]+(, [a-z_]+)*$/)).optional(),
      }),
    )
    .min(1),
  columns: z.array(name).min(1),
  compare: z.strictObject({
    orderBy: z.array(z.int().nonnegative()).min(1).nullable(),
    requireColumnNames: z.boolean(),
    tolerance: z.number().nonnegative().max(0.01),
  }),
  datasets: z
    .array(
      z.strictObject({
        id: z.string().regex(/^[a-z0-9-]+$/),
        label: text,
        tags: z.array(text).min(1),
        data: z.record(z.string(), z.array(row)),
        expected: z.array(row),
        hint: text.optional(),
        review: text.optional(),
        checks: z.array(z.string()).optional(),
      }),
    )
    .min(3, 'needs the sample plus at least two further datasets'),
  reference: text,
  alternatives: z.array(text),
  wrong: z.array(z.strictObject({ sql: text, mistake: text })).min(2),
});

function staticProblems(exercise: Exercise): string[] {
  const parsed = schema.safeParse(exercise);
  if (!parsed.success) return parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);

  const problems: string[] = [];
  const duplicates = (values: string[]) => values.filter((v, i) => values.indexOf(v) !== i);
  for (const id of duplicates(exercise.datasets.map((d) => d.id))) problems.push(`duplicate dataset id ${id}`);
  for (const t of duplicates(exercise.tables.map((t) => t.name))) problems.push(`duplicate table ${t}`);
  if (exercise.compare.orderBy?.some((c) => c >= exercise.columns.length)) problems.push('orderBy refers to a missing column');
  if (exercise.datasets.every((d) => d.expected.length === 0)) problems.push('every expected result is empty');

  for (const dataset of exercise.datasets) {
    let rows = 0;
    for (const [table, data] of Object.entries(dataset.data)) {
      const definition = exercise.tables.find((t) => t.name === table);
      if (!definition) problems.push(`${dataset.id}: unknown table ${table}`);
      else if (data.some((r) => r.length !== definition.columns.length)) problems.push(`${dataset.id}: wrong row width in ${table}`);
      rows += data.length;
    }
    for (const t of exercise.tables) if (!(t.name in dataset.data)) problems.push(`${dataset.id}: no data for ${t.name}`);
    if (rows > MAX_ROWS_PER_DATASET) problems.push(`${dataset.id}: more than ${MAX_ROWS_PER_DATASET} rows`);
    if (dataset.expected.some((r) => r.length !== exercise.columns.length)) problems.push(`${dataset.id}: wrong expected row width`);
  }
  return problems;
}

/** A query that just types in the sample answer, as a student might to game the grader. */
export function hardcodedAnswer(exercise: Exercise): string {
  const [sample] = exercise.datasets;
  const select = (values: Exercise['datasets'][0]['expected'][number]) =>
    `SELECT ${values.map((v, i) => `${literal(v)} AS ${exercise.columns[i]}`).join(', ')}`;
  return sample.expected.length ? sample.expected.map(select).join(' UNION ALL ') : emptyAnswer(exercise);
}

export const emptyAnswer = (exercise: Exercise) =>
  `SELECT ${exercise.columns.map((c) => `NULL AS ${c}`).join(', ')} WHERE 0`;

const reversed = (data: TableData): TableData =>
  Object.fromEntries(Object.entries(data).map(([table, rows]) => [table, [...rows].reverse()]));

async function exerciseProblems(exercise: Exercise, execute: Executor): Promise<string[]> {
  const problems = staticProblems(exercise);
  if (problems.length) return problems;

  for (const dataset of exercise.datasets) {
    // Rows are also inserted in reverse to catch results that depend on storage order.
    for (const [label, data] of [['', dataset.data], [' (rows reversed)', reversed(dataset.data)]] as const) {
      const outcome = await execute({
        sql: exercise.reference,
        setupSql: setupSql(exercise.tables, data),
        mode: 'readonly',
        sessionKey: null,
      });
      if (outcome.status === 'error') {
        problems.push(`${dataset.id}${label}: reference failed: ${outcome.message}`);
        continue;
      }
      const mismatch = compareResults(
        { columns: exercise.columns, rows: dataset.expected as Cell[][] },
        outcome,
        exercise.compare,
      );
      if (outcome.truncated || mismatch) {
        problems.push(`${dataset.id}${label}: reference does not match expected (${mismatch?.type ?? outcome.truncated})`);
      }
    }
  }

  for (const sql of [exercise.reference, ...exercise.alternatives]) {
    const report = await evaluate(exercise, sql, execute);
    if (report.verdict !== 'accepted') problems.push(`valid solution rejected (${report.verdict}): ${sql}`);
  }

  const mustFail = [
    ...exercise.wrong,
    { sql: hardcodedAnswer(exercise), mistake: 'hardcoded sample answer' },
    { sql: emptyAnswer(exercise), mistake: 'empty result' },
  ];
  for (const { sql, mistake } of mustFail) {
    const { verdict } = await evaluate(exercise, sql, execute);
    // A "wrong" solution that does not even run proves nothing about the datasets.
    if (verdict !== 'wrong_answer') problems.push(`"${mistake}" should be a wrong answer, got ${verdict}`);
  }
  return problems;
}

/** Returns one message per problem; an empty list means the content is valid. */
export async function validateContent(exercises: Exercise[], execute: Executor): Promise<string[]> {
  const problems: string[] = [];
  const ids = exercises.map((e) => e.id);
  for (const id of ids.filter((v, i) => ids.indexOf(v) !== i)) problems.push(`duplicate exercise id ${id}`);
  for (const exercise of exercises) {
    problems.push(...(await exerciseProblems(exercise, execute)).map((p) => `${exercise.id}: ${p}`));
  }
  return problems;
}

const squash = (sql: string) => sql.replace(/\s+/g, ' ').replace(/;\s*$/, '').trim().toLowerCase();

/** Rules about how lessons and exercises fit together. */
export function curriculumProblems(exercises: Exercise[], units: Unit[]): string[] {
  const problems: string[] = [];
  const unitIds = units.map((u) => u.id);
  for (const id of unitIds.filter((v, i) => unitIds.indexOf(v) !== i)) problems.push(`duplicate lesson id ${id}`);

  const byId = new Map(units.map((u) => [u.id, u]));
  const state = new Map<string, 'visiting' | 'done'>();
  const visit = (id: string) => {
    if (state.get(id) === 'done') return;
    if (state.get(id) === 'visiting') return void problems.push(`prerequisite cycle through ${id}`);
    state.set(id, 'visiting');
    for (const before of byId.get(id)?.after ?? []) {
      if (!byId.has(before)) problems.push(`${id}: unknown prerequisite ${before}`);
      else visit(before);
    }
    state.set(id, 'done');
  };
  unitIds.forEach(visit);
  // Concept prerequisites must exist and never loop.
  const seen = new Map<string, 'visiting' | 'done'>();
  const follow = (c: ConceptId) => {
    if (seen.get(c) === 'done') return;
    if (seen.get(c) === 'visiting') return void problems.push(`concept prerequisite cycle through ${c}`);
    seen.set(c, 'visiting');
    for (const before of REQUIRES[c] ?? []) {
      if (!(before in CONCEPT_INFO)) problems.push(`${c}: unknown prerequisite ${before}`);
      else follow(before);
    }
    seen.set(c, 'done');
  };
  (Object.keys(CONCEPT_INFO) as ConceptId[]).forEach(follow);

  for (const e of exercises) {
    if (e.role === 'extra') continue;
    const unit = e.unit ? byId.get(e.unit) : undefined;
    if (!unit) problems.push(`${e.id}: unknown lesson ${e.unit}`);
    else if (unit.area !== e.area) problems.push(`${e.id}: lesson belongs to another area`);
    if (!e.concepts.length) problems.push(`${e.id}: no concepts`);
    if (!e.family) problems.push(`${e.id}: no question family`);
    // An exercise may need ideas from earlier in the recommended sequence, never later.
    const allowed = AREAS.slice(0, AREAS.findIndex((a) => a.id === e.area) + 1).map((a) => a.id as string);
    for (const c of [...e.concepts, ...(e.optional ?? [])]) {
      if (!(c in CONCEPT_INFO)) problems.push(`${e.id}: unknown concept ${c}`);
      else if (!allowed.includes(areaOfConcept(c) as string)) problems.push(`${e.id}: concept ${c} belongs to a later area`);
    }
    for (const d of e.datasets) {
      if (!d.checks?.length) problems.push(`${e.id}: ${d.id} says nothing about what it checks`);
      for (const c of d.checks ?? []) if (!e.concepts.includes(c)) problems.push(`${e.id}: ${d.id} checks ${c}, which is not required`);
    }
    for (const c of e.concepts) {
      if (!e.datasets.some((d) => d.checks?.includes(c))) problems.push(`${e.id}: no data checks required concept ${c}`);
    }
    if (e.role === 'interview') {
      // No help is given in an interview; instead every dataset explains what failing it suggests.
      if (e.hints.length) problems.push(`${e.id}: interview questions have no hints`);
      if (e.datasets.some((d) => !d.hint)) problems.push(`${e.id}: every dataset needs a failure description`);
    } else if (e.hints.length !== 3 || new Set(e.hints).size !== 3) problems.push(`${e.id}: needs three different hints`);
    if (e.hints.some((h) => squash(h).includes(squash(e.reference)))) problems.push(`${e.id}: a hint contains the solution`);
    for (const d of e.datasets) {
      if (d.review && !units.some((u) => u.area === e.area && u.mistakes.some((m) => m.id === d.review))) {
        problems.push(`${e.id}: unknown misconception ${d.review}`);
      }
    }
    // A lesson must not show the answer to an exercise.
    const shown = units.flatMap((u) => [u.example.sql, ...u.steps.map((s) => s.sql ?? ''), ...u.mistakes.map((m) => m.rightSql)]);
    if (shown.some((sql) => squash(sql) === squash(e.reference))) problems.push(`${e.id}: its solution appears in a lesson`);
  }

  for (const [id, info] of Object.entries(CONCEPT_INFO)) {
    const unit = byId.get(info.unit);
    if (units.length && (!unit || !unit.concepts.includes(id as ConceptId))) problems.push(`concept ${id} is not taught by lesson ${info.unit}`);
  }

  for (const area of AREAS) {
    const own = exercises.filter((e) => e.area === area.id);
    const of = (role: Exercise['role']) => own.filter((e) => e.role === role);
    const lessons = units.filter((u) => u.area === area.id);
    if (!lessons.length) continue;
    if (of('independent').length < 4) problems.push(`${area.id}: needs at least 4 independent problems`);
    if (of('mastery').length < 3) problems.push(`${area.id}: needs at least 3 mastery challenges`);
    if (of('review').length < 3) problems.push(`${area.id}: needs at least 3 review challenges`);
    for (const lesson of lessons) {
      if (!of('guided').some((e) => e.unit === lesson.id)) problems.push(`${lesson.id}: no guided practice`);
    }
    for (const concept of area.required as ConceptId[]) {
      if (!of('independent').some((e) => e.concepts.includes(concept))) problems.push(`${area.id}: no independent problem covers ${concept}`);
    }
  }
  return problems;
}

/** Runs every query a lesson displays and checks the authored tables and highlights. */
export async function lessonProblems(units: Unit[], execute: Executor): Promise<string[]> {
  const problems: string[] = [];
  for (const unit of units) {
    const setup = setupSql(unit.tables, unit.data);
    const run = (sql: string) => execute({ sql, setupSql: setup, mode: 'readonly', sessionKey: null });
    const check = async (where: string, sql: string, expected: ResultTable) => {
      const outcome = await run(sql);
      if (outcome.status === 'error') return void problems.push(`${unit.id} ${where}: ${outcome.message}`);
      const mismatch = compareResults(
        { columns: expected.columns, rows: expected.rows as Cell[][] },
        outcome,
        // Lessons show a particular order, so it is checked too.
        { orderBy: expected.columns.map((_, i) => i), requireColumnNames: true, tolerance: 1e-9 },
      );
      if (mismatch) problems.push(`${unit.id} ${where}: displayed result is wrong (${mismatch.type})`);
    };

    if (!unit.problem.trim() || !unit.idea.length || !unit.objective.trim()) problems.push(`${unit.id}: missing explanation`);
    if (unit.steps.length < 2) problems.push(`${unit.id}: demonstration needs at least two steps`);
    if (!unit.mistakes.length) problems.push(`${unit.id}: no common mistakes`);
    for (const [i, step] of unit.steps.entries()) {
      if (Boolean(step.sql) !== Boolean(step.result)) problems.push(`${unit.id} step ${i + 1}: query and result must come together`);
      if (step.sql && step.result) await check(`step ${i + 1}`, step.sql, step.result);
      for (const h of step.highlight ?? []) {
        const outcome = await run(`SELECT CASE WHEN (${h.where}) THEN 1 ELSE 0 END FROM ${h.table}`);
        if (outcome.status === 'error') problems.push(`${unit.id} step ${i + 1}: highlight: ${outcome.message}`);
        else {
          const rows = outcome.rows.flatMap((r, index) => (r[0] === 1n ? [index] : []));
          if (rows.join() !== h.rows.join()) problems.push(`${unit.id} step ${i + 1}: highlighted rows should be [${rows}]`);
        }
      }
    }
    await check('example', unit.example.sql, unit.example.result);
    for (const mistake of unit.mistakes) {
      await check(`mistake ${mistake.id} (right)`, mistake.rightSql, mistake.right);
      if (mistake.wrong) await check(`mistake ${mistake.id} (wrong)`, mistake.wrongSql, mistake.wrong);
      else if ((await run(mistake.wrongSql)).status !== 'error') problems.push(`${unit.id} mistake ${mistake.id}: expected an error`);
      if (mistake.wrong && JSON.stringify(mistake.wrong) === JSON.stringify(mistake.right)) {
        problems.push(`${unit.id} mistake ${mistake.id}: wrong and right results are identical`);
      }
    }
  }
  return problems;
}

/** Verifies that every diagnostic question has exactly the marked right answer. */
export async function diagnosticProblems(items: DiagnosticItem[], ladders: Ladder[], practice: Exercise[], execute: Executor): Promise<string[]> {
  const problems: string[] = [];
  const ids = items.map((i) => i.id);
  for (const id of ids.filter((v, i) => ids.indexOf(v) !== i)) problems.push(`duplicate diagnostic id ${id}`);
  for (const l of ladders) {
    for (const id of [...l.levels, ...Object.values(l.probes), ...Object.keys(l.probes)]) {
      const item = items.find((i) => i.id === id);
      if (!item || item.area !== l.area) problems.push(`${l.area}: ladder refers to ${id}`);
    }
  }
  for (const item of items) {
    if (item.format === 'write') {
      if (practice.some((e) => e.id === item.id)) problems.push(`${item.id}: also a practice exercise`);
      problems.push(...(await validateContent([item.exercise], execute)));
      continue;
    }
    const setup = setupSql(item.tables, item.data);
    const run = (sql: string) => execute({ sql, setupSql: setup, mode: 'readonly', sessionKey: null });
    const columns = (rows: unknown[][]) => rows[0]?.map((_, i) => `c${i}`) ?? [];
    const matches = async (sql: string, rows: Cell[][]) => {
      const outcome = await run(sql);
      return (
        outcome.status === 'ok' &&
        // An empty option says nothing about columns.
        !compareResults({ columns: rows.length ? columns(rows) : outcome.columns, rows }, outcome, { orderBy: null, requireColumnNames: false, tolerance: 1e-9 })
      );
    };
    for (const [i, option] of item.options.entries()) {
      const right =
        item.format === 'predict'
          ? await matches(item.sql, option as Cell[][])
          : await matches(option as string, item.wanted as Cell[][]);
      if (right !== (i === item.answer)) problems.push(`${item.id}: option ${i} is ${right ? 'also right' : 'not right'}`);
    }
  }
  return problems;
}
