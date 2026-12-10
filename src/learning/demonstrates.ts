/**
 * Some concepts name a particular construct. A correct result shows the problem
 * was solved, not which construct solved it, so those concepts are credited only
 * when the accepted query visibly uses it. Other concepts describe what a result
 * must achieve and need no such check. This never affects grading.
 */
import type { ConceptId } from '../content/curriculum';

const strip = (sql: string) => sql.replace(/'(?:[^']|'')*'|--[^\n]*|\/\*[\s\S]*?\*\//g, ' ').toLowerCase().replace(/["`[\]]/g, '');
const uses = (pattern: RegExp) => (q: string) => pattern.test(q);

/** The text of each parenthesised SELECT. */
function subqueries(q: string): string[] {
  const out: string[] = [];
  for (const m of q.matchAll(/\(\s*select\b/g)) {
    let depth = 0;
    let i = m.index;
    for (; i < q.length; i++) {
      if (q[i] === '(') depth++;
      else if (q[i] === ')' && --depth === 0) break;
    }
    out.push(q.slice(m.index + 1, i));
  }
  return out;
}

const RESERVED = /^(where|on|join|left|right|full|inner|cross|group|order|limit|union|intersect|except|having|window|using|natural)$/;

/** Table names and aliases introduced by FROM and JOIN, including comma lists. */
function sources(q: string): { table: string; alias: string }[] {
  const out: { table: string; alias: string }[] = [];
  const one = /^\s*(\w+)(?:\s+(?:as\s+)?(\w+))?/;
  for (const m of q.matchAll(/\b(?:from|join)\b/g)) {
    let rest = q.slice(m.index + m[0].length);
    for (let found = one.exec(rest); found; found = one.exec(rest)) {
      const alias = found[2] && !RESERVED.test(found[2]) ? found[2] : '';
      out.push({ table: found[1], alias: alias || found[1] });
      rest = rest.slice(alias ? found[0].length : found[0].indexOf(found[1]) + found[1].length);
      if (!/^\s*,/.test(rest)) break;
      rest = rest.replace(/^\s*,/, '');
    }
  }
  return out;
}

/** A subquery naming a table or alias that only the surrounding query introduces. */
const correlated = (q: string) =>
  subqueries(q).some((inner) => {
    // An aliased table can no longer be referred to by its own name.
    const own = new Set(sources(inner).map((s) => s.alias));
    const outer = new Set(sources(q.replace(inner, ' ')).flatMap((s) => [s.table, s.alias]));
    return [...inner.matchAll(/\b([a-z_]\w*)\.\w+/g)].some((m) => !own.has(m[1]) && outer.has(m[1]));
  });

const CHECKS: Partial<Record<ConceptId, (q: string) => boolean>> = {
  ranges: uses(/\b(between|in|like)\b/),
  having: uses(/\bhaving\b/),
  casewhen: uses(/\bcase\b|\biif\s*\(/),
  paging: uses(/\blimit\b/),
  selfjoin: (q) => {
    const names = sources(q).map((s) => s.table);
    return new Set(names).size < names.length;
  },
  // Every pairing: written out, listed with a comma, or a join that only keeps one order of each pair.
  crossjoin: uses(/\bcross\s+join\b|\bfrom\s+\w+(\s+(as\s+)?\w+)?\s*,|\bon\s+[\w.]+\s*(<>|!=|<(?!=)|>(?!=))\s*[\w.]+/),
  scalar: (q) => subqueries(q).length > 0,
  insub: uses(/\bin\s*\(\s*select\b/),
  exists: uses(/\bexists\s*\(/),
  correlated,
  cte: uses(/\bwith\b/),
  setops: uses(/\b(union|intersect|except)\b/),
  recursive: (q) => /\bwith\b/.test(q) && /\bunion\b/.test(q),
  partition: uses(/\bpartition\s+by\b/),
  ranking: uses(/\b(row_number|rank|dense_rank|ntile)\s*\(/),
  offsets: uses(/\b(lag|lead|first_value|last_value|nth_value)\s*\(/),
  frames: uses(/\b(sum|avg|count|min|max|total)\s*\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)\s*(filter\s*\([^()]*\)\s*)?over\b|\b(rows|range|groups)\s+(between|unbounded|current)\b/),
};

export const demonstrates = (concept: ConceptId, sql: string): boolean => CHECKS[concept]?.(strip(sql)) ?? true;
