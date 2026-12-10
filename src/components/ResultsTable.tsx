import type { Cell } from '../engine/types';

export function formatCell(cell: Cell | number): string {
  if (cell === null) return 'NULL';
  if (cell instanceof Uint8Array) {
    const hex = Array.from(cell.slice(0, 32), (b) => b.toString(16).padStart(2, '0')).join('');
    return `x'${hex}${cell.length > 32 ? '…' : ''}' (${cell.length} bytes)`;
  }
  // Show REAL values as reals, so 3 and 3.0 can be told apart.
  if (typeof cell === 'number' && Number.isInteger(cell)) return cell.toFixed(1);
  return String(cell);
}

/** Columns are keyed by position because names may repeat. Values render as text, never HTML. */
export default function ResultsTable({
  columns,
  rows,
  label,
  highlight,
}: {
  columns: string[];
  rows: Cell[][];
  label: string;
  /** Row positions to mark. When given, a marker column is added so colour is not the only signal. */
  highlight?: number[];
}) {
  return (
    <div className="max-w-full overflow-auto rounded-md border border-line bg-paper" tabIndex={0} role="region" aria-label={label}>
      <table className="min-w-full whitespace-pre text-left font-mono text-xs">
        <thead className="sticky top-0 bg-mid">
          <tr>
            {highlight && (
              <th scope="col" className="border-b border-line px-2 py-1.5">
                <span className="sr-only">Highlighted</span>
              </th>
            )}
            {columns.map((column, i) => (
              <th key={i} scope="col" className="border-b border-line px-3 py-1.5 font-semibold">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular">
          {rows.map((row, r) => (
            <tr
              key={r}
              data-highlighted={highlight?.includes(r) || undefined}
              className={`border-b border-line last:border-b-0 hover:bg-low ${highlight?.includes(r) ? 'bg-warn-bg text-warn-ink' : ''}`}
            >
              {highlight && <td className="px-2 py-1.5">{highlight.includes(r) ? <span aria-label="highlighted">▶</span> : ''}</td>}
              {row.map((cell, i) => (
                <td key={i} className={`px-3 py-1.5 ${cell === null ? 'italic text-soft' : ''}`}>
                  {formatCell(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
