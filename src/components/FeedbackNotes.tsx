import { muted } from './ui';

/** Feedback in four parts. Each line comes from recorded evidence or fixed rules. */
export default function FeedbackNotes({ observed, meaning, next, why }: { observed?: string; meaning?: string; next?: string; why?: string }) {
  const parts = [
    ['Observed', observed],
    ['May indicate', meaning],
    ['Do next', next],
    ['Why', why],
  ].filter((p): p is [string, string] => !!p[1]);
  return (
    <dl className="space-y-1 rounded-lg border border-line bg-low p-3 text-sm leading-6">
      {parts.map(([label, text]) => (
        <div key={label}>
          <dt className={`inline font-medium ${muted}`}>{label}: </dt>
          <dd className="inline">{text}</dd>
        </div>
      ))}
    </dl>
  );
}
