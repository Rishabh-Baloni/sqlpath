import type { AuthoredCell, Table, TableData } from '../content/types';
import type { Cell } from '../engine/types';
import ResultsTable from './ResultsTable';

/** Authored integers are shown as integers, not as 3.0. */
export const asCells = (rows: AuthoredCell[][]): Cell[][] =>
  rows.map((row) => row.map((v) => (typeof v === 'number' && Number.isInteger(v) ? BigInt(v) : v)));

export default function DataTables({
  tables,
  data,
  heading,
  highlight,
}: {
  tables: Table[];
  data: TableData;
  heading: string;
  /** table name -> highlighted row positions */
  highlight?: Record<string, number[]>;
}) {
  return tables.map((table) => (
    <div key={table.name} className="min-w-0">
      <h3 className="mb-1 flex flex-wrap items-baseline justify-between gap-2 font-sans text-xs font-medium">
        <span>
          {heading}: <code className="font-mono">{table.name}</code>
        </span>
        <span className="text-xs font-normal text-soft">
          {data[table.name].length} {data[table.name].length === 1 ? 'row' : 'rows'}
        </span>
      </h3>
      <ResultsTable
        label={`Data in ${table.name}`}
        columns={table.columns.map((c) => c.name)}
        rows={asCells(data[table.name])}
        highlight={highlight?.[table.name]}
      />
    </div>
  ));
}
