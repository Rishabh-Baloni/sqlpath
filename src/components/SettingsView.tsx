'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { AREAS, NOT_YET_COVERED } from '../content/curriculum';
import { RULES } from '../learning/config';
import { MAX_BYTES, summarize, TOO_LARGE, type Parsed, type Summary } from '../storage/backup';
import { currentData, downloadBackup, readBackup, type Exported } from './backupActions';
import { Confirm } from './blocks';
import GoalOutlook from './GoalOutlook';
import { Icon, type IconName } from './icons';
import { PageHeader } from './kit';
import { date } from './labels';
import Modal from './Modal';
import PreferencesForm from './PreferencesForm';
import { useProgress } from './providers';
import { useTheme, type ThemeChoice } from './theme';
import { card, danger, heading, link, muted, page, plain, primary } from './ui';

export default function SettingsView() {
  const { repository } = useProgress();
  const [saved, setSaved] = useState<'no' | 'yes' | 'memory'>('no');

  return (
    <div className={page}>
      <PageHeader title="Settings" eyebrow="Manage your learning experience and local data" />
      <Appearance />

      {/* Each pair of panels shares a row, so their tops and bottoms line up. */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="preferences" className={`${card} flex min-w-0 flex-col gap-3 p-4`}>
          <h2 id="preferences" className={heading}>
            Learning preferences
          </h2>
          {/* Success is claimed only when the change reached storage. */}
          <PreferencesForm
            onSaved={() => setSaved(repository.saved ? 'yes' : 'memory')}
            actions={
              <Link className={plain} href="/diagnostic/">
                <Icon name="target" size={15} />
                Take diagnostic
              </Link>
            }
          />
          {saved === 'yes' && (
            <p role="status" className="rounded-md bg-ok-bg px-3 py-2 text-sm text-ok-ink">
              Saved.{' '}
              <Link className="font-semibold underline" href="/">
                See your updated plan
              </Link>
            </p>
          )}
          {saved === 'memory' && (
            <p role="alert" className="rounded-md bg-warn-bg px-3 py-2 text-sm text-warn-ink">
              Applied for now, but it may not have been written to disk. See the warning above.
            </p>
          )}
          <GoalOutlook />
        </section>
        <DataAndPrivacy />
        <About />
        <ResetProgress />
      </div>
    </div>
  );
}

const THEMES: [ThemeChoice, string, IconName][] = [
  ['system', 'System', 'monitor'],
  ['light', 'Light', 'sun'],
  ['dark', 'Dark', 'moon'],
];

function Appearance() {
  const { choice, set } = useTheme();
  return (
    <section aria-labelledby="appearance" className={`${card} flex flex-wrap items-center justify-between gap-3 p-4`}>
      <div>
        <h2 id="appearance" className={heading}>
          Appearance
        </h2>
        <p className={`text-[13px] ${muted}`}>System follows your device.</p>
      </div>
      <div role="group" aria-label="Theme" className="grid w-full grid-cols-3 gap-2 sm:w-96">
        {THEMES.map(([value, label, icon]) => {
          const on = choice === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={on}
              className={`flex min-h-11 items-center justify-center gap-2 rounded-md border text-sm font-semibold transition duration-150 ${on ? 'border-brand bg-low text-brand ring-1 ring-brand' : 'border-line bg-paper hover:border-brand hover:bg-low'}`}
              onClick={() => set(value)}
            >
              <Icon name={icon} size={16} />
              {label}
            </button>
          );
        })}
      </div>
    </section>
  );
}

const rows = (s: Summary): [string, string][] => [
  ['Submissions', String(s.submissions)],
  ['Problems solved', String(s.solved)],
  ['Lessons visited', String(s.lessons)],
  ['Saved drafts', String(s.drafts)],
  ['Last activity', s.latest === null ? 'None yet' : date(s.latest)],
];
const describe = (s: Summary) =>
  `${s.submissions} submissions, ${s.solved} problems solved, ${s.lessons} lessons visited, ${s.drafts} drafts${
    s.latest === null ? '' : `; last activity ${date(s.latest)}`
  }`;

function DataAndPrivacy() {
  const { repository, events } = useProgress();
  const [exported, setExported] = useState<Exported | null>(null);
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [result, setResult] = useState('');
  // A new key empties the file box, so the same file can be chosen again.
  const [picker, setPicker] = useState(0);
  const file = useRef<HTMLInputElement>(null);
  const here = summarize(currentData(repository));
  const last = events.find((e) => e.type === 'backup');

  const clear = () => {
    setParsed(null);
    setPicker((n) => n + 1);
  };

  const choose = async (chosen: File | undefined) => {
    setResult('');
    if (!chosen) return setParsed(null);
    // Size is checked before anything is read.
    if (chosen.size > MAX_BYTES) return setParsed({ ok: false, error: TOO_LARGE });
    try {
      setParsed(readBackup(await chosen.text()));
    } catch {
      setParsed({ ok: false, error: 'The file could not be read.' });
    }
  };

  const restore = async () => {
    if (!parsed?.ok) return;
    const ok = await repository.restore(parsed.data);
    const complete = ok && repository.getSnapshot().events.length === parsed.data.events.length;
    setResult(
      complete ? `Restored: ${describe(parsed.summary)}.`
      : ok ? 'The restore was written but could not be read back completely. Keep your backup file and reload the page.'
      : 'The restore failed. Your existing progress has not been changed.',
    );
    clear();
  };

  return (
    <section aria-labelledby="data" className={`${card} flex min-w-0 flex-col gap-3 p-4`}>
      <div>
        <h2 id="data" className={heading}>
          Data &amp; privacy
        </h2>
        <p className={`text-[13px] ${muted}`}>Your learning data is stored only in this browser. Clearing browser data removes it.</p>
      </div>
      <div data-testid="storage-info">
        {!repository.persistent && (
          <p className="mb-2 rounded-md bg-warn-bg px-3 py-2 text-[13px] text-warn-ink">Storage is unavailable; your data is held only in this tab.</p>
        )}
        <dl className="divide-y divide-line text-[13px]">
          {rows(here).map(([term, value]) => (
            <div key={term} className="flex justify-between gap-3 py-1">
              <dt className={muted}>{term}</dt>
              <dd className="text-right font-semibold tabular">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-auto space-y-2 border-t border-line pt-3">
        <h3 className="text-sm font-bold">Backup and restore</h3>
        <p className={`text-[13px] ${muted}`}>
          A backup holds your preferences, SQL and history, so keep it private. Restoring replaces what is here; nothing is merged.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <button className={primary} onClick={() => setExported(downloadBackup(repository))}>
            <Icon name="download" size={15} />
            Download backup
          </button>
          <button className={plain} onClick={() => file.current?.click()}>
            <Icon name="upload" size={15} />
            Restore from file
          </button>
        </div>
        <input
          key={picker}
          ref={file}
          type="file"
          className="hidden"
          aria-label="Backup file"
          accept="application/json,.json"
          onChange={(e) => void choose(e.target.files?.[0])}
        />
        {exported && !exported.problem && (
          <p role="status" className="text-[13px]">
            Created {exported.name}. Check that it is in your downloads folder.
          </p>
        )}
        {exported?.problem && (
          <p role="alert" className="text-[13px] font-medium text-bad">
            Created {exported.name}, but this version would refuse to restore it: {exported.problem} Keep the file, and do not reset or clear your
            browser data.
          </p>
        )}
        <p className={`text-xs ${muted}`}>{last ? `Last export started ${date(last.at)}.` : 'No backup has been exported from this browser.'}</p>
        {parsed && !parsed.ok && (
          <p role="alert" className="rounded-md bg-bad-bg px-3 py-2 text-[13px] font-medium text-bad-ink">
            Not restored: {parsed.error} Your progress has not been changed.
          </p>
        )}
        {parsed?.ok && (
          <Confirm
            label="Confirm restore"
            title="Restore this backup?"
            onClose={clear}
            actions={
              <>
              <button className={plain} onClick={() => setExported(downloadBackup(repository))}>
                Back up what is here first
              </button>
              <button className={danger} disabled={!repository.persistent} onClick={() => void restore()}>
                Replace my progress
              </button>
              <button className={primary} onClick={clear}>
                Cancel
              </button>
              </>
            }
          >
            <p>
              In the file (exported {date(parsed.exportedAt)}): {describe(parsed.summary)}.
            </p>
            <p>Here now, to be replaced: {describe(here)}.</p>
            {parsed.warnings.map((w) => (
              <p key={w}>{w}</p>
            ))}
            {!repository.persistent && <p className="font-medium">Storage is unavailable, so nothing can be restored in this tab.</p>}
          </Confirm>
        )}
        {result && (
          <p role="status" className="text-[13px] font-medium">
            {result}
          </p>
        )}
      </div>
    </section>
  );
}

const hours = RULES.reviewDelayMs / 3_600_000;

function About() {
  const [open, setOpen] = useState<'method' | 'scope' | null>(null);
  return (
    <section aria-labelledby="about" className={`${card} flex min-w-0 flex-col gap-2 p-4`}>
      <h2 id="about" className={heading}>
        About SQLPath
      </h2>
      <p className="text-sm">Learn SQL and practise for interviews: lessons, graded exercises, timed mock interviews and spaced revision.</p>
      <p className={`text-[13px] ${muted}`}>
        SQLite dialect; MySQL and PostgreSQL differ in places. Queries run and progress is stored in your browser, with no account.
      </p>
      <p className={`text-[13px] ${muted}`}>SQLPath cannot tell you that you are ready for an interview.</p>
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
        <button className={plain} onClick={() => setOpen('method')}>
          Learning methodology
        </button>
        <button className={plain} onClick={() => setOpen('scope')}>
          Topics and limits
        </button>
        <a className={`text-sm ${link}`} href="/third-party-licences.txt">
          Third-party licences
        </a>
      </div>

      {open === 'method' && (
        <Modal title="Learning methodology" onClose={() => setOpen(null)}>
          <ul className="max-h-[70dvh] list-disc space-y-2 overflow-y-auto py-3 pl-8 pr-4 text-sm">
            <li>Each submission is run against several datasets, so any query that returns the right results passes.</li>
            <li>Mastery counts only unaided solves. Solves with hints or a viewed solution are recorded as assisted.</li>
            <li>
              A mastery challenge opens after {RULES.independentSolvesNeeded} different problems solved without help. A retention check, at least {hours}{' '}
              hours later, confirms it.
            </li>
            <li>Reviews come back after longer gaps when recalled, and sooner when not.</li>
            <li>Run results and syntax errors are never treated as misunderstandings.</li>
          </ul>
        </Modal>
      )}
      {open === 'scope' && (
        <Modal title="Topics and limits" onClose={() => setOpen(null)}>
          <div className="max-h-[70dvh] space-y-3 overflow-y-auto p-4 text-sm">
            <div>
              <h3 className="font-bold">Covered</h3>
              <ul className="mt-1 grid list-disc gap-x-6 pl-5 sm:grid-cols-2">
                {AREAS.map((a) => (
                  <li key={a.id}>{a.title}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-bold">Not covered</h3>
              <ul className="mt-1 list-disc pl-5">
                {NOT_YET_COVERED.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
            <p className={muted}>
              It runs SQLite only, and mock interviews practise what is taught here. It cannot tell you that you are ready for an interview.
            </p>
          </div>
        </Modal>
      )}
    </section>
  );
}

function ResetProgress() {
  const { repository } = useProgress();
  const [erasing, setErasing] = useState(false);
  const [result, setResult] = useState('');

  return (
    <section aria-labelledby="reset" className={`${card} flex min-w-0 flex-col gap-2 !border-bad/40 p-4`}>
      <h2 id="reset" className={`${heading} text-bad`}>
        Reset learning history
      </h2>
      <p className="text-sm">
        Permanently removes your progress, submissions, drafts, preferences, interviews and review history from this browser. Your theme choice stays.
      </p>
      <p className={`text-[13px] ${muted}`}>Download a backup first if you may want any of it again.</p>
      <div className="mt-auto pt-1">
        <button
          className={danger}
          onClick={() => {
            setResult('');
            setErasing(true);
          }}
        >
          Reset progress…
        </button>
        {erasing && (
          <Confirm
            label="Confirm reset"
            title="Erase everything?"
            onClose={() => setErasing(false)}
            actions={
              <>
                <button className={plain} onClick={() => setErasing(false)}>
                  Keep my progress
                </button>
                <button
                  className={danger}
                  onClick={async () => {
                    const ok = await repository.reset();
                    setResult(ok ? 'Everything was erased.' : 'Progress could not be erased.');
                    setErasing(false);
                  }}
                >
                  Erase everything
                </button>
              </>
            }
          >
            <p>Erase all progress, preferences, drafts and history in this browser? This cannot be undone.</p>
            <p className="text-soft">Download a backup first if you may want any of it again.</p>
          </Confirm>
        )}
        {result && (
          <p role="status" className="mt-2 text-[13px] font-medium">
            {result}
          </p>
        )}
      </div>
    </section>
  );
}
