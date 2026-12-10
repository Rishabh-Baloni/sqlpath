import { muted } from './ui';

/** Mentor feedback in four parts. Each line comes from recorded evidence or fixed rules. */
export default function Mentor({ observed, meaning, next, why }: { observed?: string; meaning?: string; next?: string; why?: string }) {
  const parts = [
    ['Observed', observed],
    ['May indicate', meaning],
    ['Do next', next],
    ['Why', why],
  ].filter((p): p is [string, string] => !!p[1]);
  return (
    <dl className="space-y-1 rounded-md bg-gray-100 p-3 text-sm dark:bg-gray-800/60">
      {parts.map(([label, text]) => (
        <div key={label}>
          <dt className={`inline font-medium ${muted}`}>{label}: </dt>
          <dd className="inline">{text}</dd>
        </div>
      ))}
    </dl>
  );
}
