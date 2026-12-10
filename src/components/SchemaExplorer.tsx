'use client';

import { Icon } from './icons';
import type { SchemaTable } from './playgroundSchema';
import { muted } from './ui';

const badge = 'rounded-sm px-1 font-mono text-[10px] font-bold leading-4';
const action = 'flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-1 text-xs font-medium text-soft hover:bg-low hover:text-brand disabled:opacity-45 lg:min-h-8';

export default function SchemaExplorer({
  tables,
  disabled,
  onData,
  onCreate,
}: {
  tables: SchemaTable[];
  disabled: boolean;
  onData: (table: SchemaTable) => void;
  onCreate: (table: SchemaTable) => void;
}) {
  if (!tables.length) return <p className={`px-1 py-6 text-center text-sm ${muted}`}>No tables. Create one, or reset the database.</p>;
  return (
    <ul className="space-y-2">
      {tables.map((table, i) => (
        <li key={table.name} className="overflow-hidden rounded-md border border-line">
          <details open={i === 0} className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 bg-low px-2 font-mono text-xs lg:min-h-9 [&::-webkit-details-marker]:hidden">
              <Icon name="chevronRight" size={14} className="shrink-0 text-soft transition-transform group-open:rotate-90" />
              <Icon name="table" size={15} className="shrink-0 text-brand" />
              <span className="min-w-0 flex-1 truncate font-semibold">{table.name}</span>
              <span className={`whitespace-nowrap text-[11px] ${muted}`}>
                {table.view ? 'view' : table.rows === null ? '' : `${table.rows} ${table.rows === 1 ? 'row' : 'rows'}`}
              </span>
            </summary>
            <ul className="border-t border-line py-1">
              {table.columns.map((c) => (
                <li key={c.name} className="grid grid-cols-[14px_minmax(0,1fr)_auto] items-center gap-2 px-2.5 py-1 font-mono text-xs">
                  {c.primaryKey ? (
                    <Icon name="key" size={13} className="text-brand" />
                  ) : c.references ? (
                    <Icon name="link" size={13} className="text-brand" />
                  ) : (
                    <span aria-hidden="true" className="mx-auto h-1.5 w-1.5 rounded-full bg-outline" />
                  )}
                  <span className="truncate" title={c.references ? `${c.name} references ${c.references}` : c.name}>
                    {c.name}
                  </span>
                  <span className="flex items-center gap-1.5">
                    {c.primaryKey && <span className={`${badge} bg-brand text-on-brand`}>PK</span>}
                    {c.references && (
                      <span className={`${badge} bg-mid text-brand`} title={`References ${c.references}`}>
                        FK<span className="sr-only"> to {c.references}</span>
                      </span>
                    )}
                    <span className={`w-14 truncate text-right text-[11px] uppercase ${muted}`}>{c.type}</span>
                  </span>
                </li>
              ))}
            </ul>
          </details>
          <div className="flex divide-x divide-line border-t border-line">
            <button type="button" className={action} disabled={disabled} onClick={() => onData(table)} aria-label={`View sample data of ${table.name}`}>
              <Icon name="search" size={13} />
              Sample data
            </button>
            <button type="button" className={action} disabled={disabled} onClick={() => onCreate(table)} aria-label={`View CREATE statement of ${table.name}`}>
              <Icon name="code" size={13} />
              CREATE statement
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
