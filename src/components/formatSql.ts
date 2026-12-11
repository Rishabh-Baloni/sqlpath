const BREAKS = /^(from|where|group\s+by|having|order\s+by|limit|union|except|intersect|window|(left|right|full|inner|cross)(\s+outer)?\s+join|join|and|or|select)\b/i;

/** Quoted text, brackets and runs of space are kept whole, so nothing inside quotes can move. */
export const sqlParts = (sql: string): string[] =>
  sql.match(/'(?:[^']|'')*'|"(?:[^"]|"")*"|`[^`]*`|\[[^\]]*\]|\(|\)|\s+|[^\s'"`[()]+|./g) ?? [];

/**
 * Starts the main clauses of a one-line query on their own lines, for reading only.
 * Only existing spaces become line breaks. A query with a comment is left alone:
 * a new line would end the comment and turn the rest of it into code.
 */
export function formatSql(sql: string): string {
  if (sql.includes('\n') || sql.includes('--') || sql.includes('/*')) return sql;
  const parts = sqlParts(sql);
  let depth = 0;
  let between = false;
  let previous = '';
  return parts
    .map((part, i) => {
      if (part === '(') depth++;
      if (part === ')') depth--;
      if (/^\s+$/.test(part)) {
        const next = parts.slice(i + 1, i + 6).join('');
        const word = depth === 0 ? BREAKS.exec(next)?.[1].toLowerCase() : undefined;
        if (!word) return part;
        if (word === 'and' && between) {
          between = false;
          return part;
        }
        // "SELECT" only starts a line after a bracketed part, and "JOIN" not after its own kind.
        if (word === 'select' && previous !== ')') return part;
        if (word === 'join' && /^(left|right|full|inner|cross|outer)$/i.test(previous)) return part;
        return word === 'and' || word === 'or' ? '\n  ' : '\n';
      }
      if (/^between$/i.test(part)) between = true;
      previous = part;
      return part;
    })
    .join('');
}
