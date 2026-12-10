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
    <div className="max-w-full overflow-auto rounded-md border border-gray-200 dark:border-gray-800" tabIndex={0} role="region" aria-label={label}>
      <table className="min-w-full whitespace-pre text-left text-[13px]">
        <thead className="sticky top-0 bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200">
          <tr>
            {highlight && (
              <th scope="col" className="border-b border-gray-300 px-2 py-2 dark:border-gray-700">
                <span className="sr-only">Highlighted</span>
              </th>
            )}
            {columns.map((column, i) => (
              <th key={i} scope="col" className="border-b border-gray-300 px-3 py-2 font-semibold dark:border-gray-700">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="font-mono">
          {rows.map((row, r) => (
            <tr
              key={r}
              data-highlighted={highlight?.includes(r) || undefined}
              className={`border-b border-gray-200 last:border-b-0 dark:border-gray-800 ${highlight?.includes(r) ? 'bg-yellow-100 dark:bg-yellow-900/40' : ''}`}
            >
              {highlight && <td className="px-2 py-1.5">{highlight.includes(r) ? <span aria-label="highlighted">▶</span> : ''}</td>}
              {row.map((cell, i) => (
                <td key={i} className={`px-3 py-1.5 ${cell === null ? 'italic text-gray-600 dark:text-gray-400' : ''}`}>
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
