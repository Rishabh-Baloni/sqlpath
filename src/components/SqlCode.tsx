import { SQLite } from '@codemirror/lang-sql';
import { highlightCode, tagHighlighter, tags } from '@lezer/highlight';
import type { ReactNode } from 'react';

// The editor's parser and colour variables, for SQL that is only read.
const COLOURS = tagHighlighter([
  { tag: tags.keyword, class: 'font-semibold text-[var(--syntax-keyword)]' },
  { tag: [tags.function(tags.variableName), tags.standard(tags.name), tags.typeName], class: 'font-semibold text-[var(--syntax-function)]' },
  { tag: [tags.string, tags.special(tags.string)], class: 'text-[var(--syntax-string)]' },
  { tag: [tags.number, tags.bool, tags.null], class: 'text-[var(--syntax-number)]' },
  { tag: tags.comment, class: 'italic text-[var(--syntax-comment)]' },
]);

export default function SqlCode({ sql, className = '' }: { sql: string; className?: string }) {
  const parts: ReactNode[] = [];
  highlightCode(
    sql,
    SQLite.language.parser.parse(sql),
    COLOURS,
    (text, classes) => parts.push(classes ? <span key={parts.length} className={classes}>{text}</span> : text),
    () => parts.push('\n'),
  );
  return (
    <pre className={`overflow-auto font-mono text-[13px] leading-5 ${className}`}>
      <code>{parts}</code>
    </pre>
  );
}
