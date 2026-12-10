/** Downloading a backup and the other data actions. Kept outside components: they read the clock. */
import { CONTENT } from '../content';
import { ids } from '../learning/events';
import { localDate } from '../learning/preferences';
import { createBackup, parseBackup, type BackupData, type Parsed } from '../storage/backup';
import type { ProgressRepository } from '../storage/repository';

export function currentData(repository: ProgressRepository): BackupData {
  const { events, drafts, positions } = repository.getSnapshot();
  return { events, drafts: Object.values(drafts), positions: Object.values(positions) };
}

export interface Exported {
  name: string;
  /** Why the file could not be restored, if so. Checked before anyone relies on it. */
  problem: string | null;
}

export function downloadBackup(repository: ProgressRepository): Exported {
  const now = Date.now();
  const name = `sqlmentor-backup-${localDate(now)}.json`;
  const text = createBackup(currentData(repository), CONTENT, now);
  const check = parseBackup(text, CONTENT, now);
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  // Revoked later: some browsers start reading only after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  void repository.record({ id: ids.backup, type: 'backup', at: now });
  return { name, problem: check.ok ? null : check.error };
}

export const readBackup = (text: string): Parsed => parseBackup(text, CONTENT, Date.now());
