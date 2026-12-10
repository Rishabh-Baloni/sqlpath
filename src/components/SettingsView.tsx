'use client';

import Link from 'next/link';
import { useState } from 'react';
import { NOT_YET_COVERED } from '../content/curriculum';
import { MAX_BYTES, summarize, TOO_LARGE, type Parsed, type Summary } from '../storage/backup';
import { currentData, downloadBackup, readBackup, type Exported } from './backupActions';
import GoalOutlook from './GoalOutlook';
import { date } from './labels';
import PreferencesForm from './PreferencesForm';
import { useProgress } from './providers';
import { useTheme, type ThemeChoice } from './theme';
import { PageHeader } from './kit';
import { danger, chip, heading, link, muted, plain, primary, page } from './ui';

export default function SettingsView() {
  const { repository } = useProgress();
  const [saved, setSaved] = useState<'no' | 'yes' | 'memory'>('no');

  return (
    <div className={page}>
      <PageHeader title="Settings" />
      <div className="grid items-start gap-8 lg:grid-cols-2">
      <div className="min-w-0 space-y-5">
      <Appearance />
      <section aria-labelledby="preferences" className="space-y-3">
        <h2 id="preferences" className={heading}>
          Learning goals
        </h2>
        {/* Success is claimed only when the change reached storage. */}
        <PreferencesForm onSaved={() => setSaved(repository.saved ? 'yes' : 'memory')} />
        {saved === 'yes' && (
          <p role="status">
            Saved.{' '}
            <Link className={link} href="/">
              See your updated plan
            </Link>
          </p>
        )}
        {saved === 'memory' && <p role="alert">Applied for now, but it may not have been written to disk. See the warning above.</p>}
        <GoalOutlook />
      </section>
      <About />
      </div>
      <DataAndProgress />
      </div>
    </div>
  );
}

const THEMES: [ThemeChoice, string][] = [
  ['system', 'Follow my device'],
  ['light', 'Light'],
  ['dark', 'Dark'],
];

function Appearance() {
  const { choice, set } = useTheme();
  return (
    <section aria-labelledby="appearance" className="space-y-3">
      <h2 id="appearance" className={heading}>
        Appearance
      </h2>
      <div role="group" aria-label="Theme" className="flex flex-wrap items-center gap-1.5 border-y border-line py-2">
        <span className="mr-auto font-medium">Theme</span>
        {THEMES.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={choice === value} className={chip(choice === value)} onClick={() => set(value)}>
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}

function About() {
  return (
    <section aria-labelledby="about" className="space-y-2">
      <h2 id="about" className={heading}>
        About
      </h2>
      <ul className={`list-disc space-y-1 pl-5 text-[13px] ${muted}`}>
        <li>Mastery counts only unaided solves. Solves with hints or a viewed solution are recorded as assisted.</li>
        <li>SQL runs on SQLite. MySQL and PostgreSQL differ in places.</li>
        <li>Not covered: {NOT_YET_COVERED.join(', ')}.</li>
        <li>This application cannot tell you that you are ready for an interview.</li>
      </ul>
    </section>
  );
}

function describe(s: Summary) {
  return `${s.submissions} submissions, ${s.solved} problems solved, ${s.lessons} lessons visited, ${s.drafts} drafts${
    s.latest === null ? '' : `; last activity ${date(s.latest)}`
  }`;
}

function DataAndProgress() {
  const { repository, events, drafts } = useProgress();
  const [exported, setExported] = useState<Exported | null>(null);
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [result, setResult] = useState('');
  const [erasing, setErasing] = useState(false);
  // A new key empties the file box, so the same file can be chosen again.
  const [picker, setPicker] = useState(0);
  const here = summarize(currentData(repository));
  const last = events.find((e) => e.type === 'backup');

  const clear = () => {
    setParsed(null);
    setPicker((n) => n + 1);
  };

  const choose = async (file: File | undefined) => {
    setResult('');
    if (!file) return setParsed(null);
    // Size is checked before anything is read.
    if (file.size > MAX_BYTES) return setParsed({ ok: false, error: TOO_LARGE });
    try {
      setParsed(readBackup(await file.text()));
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
    <section aria-labelledby="data" className="min-w-0 space-y-3">
      <h2 id="data" className={heading}>
        Data and privacy
      </h2>
      <p>
        Everything stays in this browser. Clearing site data removes it.
      </p>
      <p data-testid="storage-info">
        {repository.persistent ? 'Stored here now' : 'Storage is unavailable; held only in this tab'}: {describe(here)}
        {Object.keys(drafts).length === 0 && events.length === 0 ? ' (nothing yet)' : ''}.
      </p>

      <div className="space-y-2 border-t border-line pt-4">
        <h3 className="font-semibold">Export a backup</h3>
        <p className={muted}>
          Includes your preferences, SQL and history. Keep it private.
        </p>
        <button className={plain} onClick={() => setExported(downloadBackup(repository))}>
          Download backup
        </button>
        {exported && !exported.problem && <p role="status">Created {exported.name}. Check that it is in your downloads folder.</p>}
        {exported?.problem && (
          <p role="alert">
            Created {exported.name}, but this version would refuse to restore it: {exported.problem} Keep the file, and do not reset or clear
            your browser data.
          </p>
        )}
        <p className={muted}>{last ? `Last export started ${date(last.at)}.` : 'No backup has been exported from this browser.'}</p>
      </div>

      <div className="space-y-2 border-t border-line pt-4">
        <h3 className="font-semibold">Restore from a backup</h3>
        <p className={muted}>Replaces what is here; nothing is merged.</p>
        <label className="flex flex-col gap-1">
          Backup file
          <input key={picker} type="file" accept="application/json,.json" onChange={(e) => void choose(e.target.files?.[0])} />
        </label>
        {parsed && !parsed.ok && (
          <p role="alert" className="font-medium text-bad">
            Not restored: {parsed.error} Your progress has not been changed.
          </p>
        )}
        {parsed?.ok && (
          <div role="alertdialog" aria-label="Confirm restore" className="space-y-2 border-l-4 border-warn pl-3">
            <p>In the file (exported {date(parsed.exportedAt)}): {describe(parsed.summary)}.</p>
            <p>Here now, to be replaced: {describe(here)}.</p>
            {parsed.warnings.map((w) => (
              <p key={w}>{w}</p>
            ))}
            {!repository.persistent && <p className="font-medium">Storage is unavailable, so nothing can be restored in this tab.</p>}
            <div className="flex flex-wrap gap-2">
              <button className={plain} onClick={() => setExported(downloadBackup(repository))}>
                Back up what is here first
              </button>
              <button className={danger} disabled={!repository.persistent} onClick={() => void restore()}>
                Replace my progress
              </button>
              <button className={primary} onClick={clear}>
                Cancel
              </button>
            </div>
          </div>
        )}
        {result && <p role="status">{result}</p>}
      </div>

      <div className="space-y-2 border-y border-line py-4">
        <h3 className="font-semibold text-bad">Reset learning history</h3>
        <p className={muted}>Erases everything here. Export a backup first.</p>
        {erasing ? (
          <div role="alertdialog" aria-label="Confirm reset" className="space-y-2 border-l-4 border-bad pl-3">
            <p>Erase all progress, preferences, drafts and history in this browser? This cannot be undone.</p>
            <div className="flex flex-wrap gap-2">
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
              <button className={plain} onClick={() => setErasing(false)}>
                Keep my progress
              </button>
            </div>
          </div>
        ) : (
          <button className={danger} onClick={() => setErasing(true)}>
            Reset progress…
          </button>
        )}
      </div>
    </section>
  );
}
