import { REPLACEABLE, type LearningEvent } from '../learning/events';
import { DB_NAME, finished, openDatabase, readAll, type StoreName } from './db';
import { isDraft, isEvent, isPosition, MAX_DRAFT, type Draft, type Position } from './schema';

export interface Snapshot {
  loaded: boolean;
  events: LearningEvent[];
  drafts: Record<string, Draft>;
  positions: Record<string, Position>;
  /** Shown to the student when progress is not being saved normally. */
  warning: string | null;
}

const EMPTY: Snapshot = { loaded: false, events: [], drafts: {}, positions: {}, warning: null };

const NOT_SAVED = 'Your latest progress could not be saved. It is kept only until you close this tab.';

export interface ChannelLike {
  postMessage(message: unknown): void;
  onmessage: ((event: { data: unknown }) => void) | null;
  close(): void;
}

/**
 * The in-memory copy is always updated, so a storage failure never loses work
 * in the open tab; it is reported instead of being hidden.
 */
export class ProgressRepository {
  private snapshot = EMPTY;
  private db: IDBDatabase | null = null;
  /** Set by a failed write and kept: a later reload must not make it look saved. */
  private unsaved = false;
  /** Counts changes made to storage here, so that a read overtaken by one is repeated. */
  private changes = 0;
  private listeners = new Set<() => void>();

  constructor(
    private readonly factory: IDBFactory | undefined,
    private readonly channel: ChannelLike | null = null,
    private readonly name = DB_NAME,
  ) {
    // Another tab wrote something: read it again.
    if (channel) channel.onmessage = () => void this.reload();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  getSnapshot = () => this.snapshot;
  getServerSnapshot = () => EMPTY;

  private set(change: Partial<Snapshot>) {
    this.snapshot = { ...this.snapshot, ...change };
    this.listeners.forEach((l) => l());
  }

  async open(): Promise<void> {
    try {
      if (!this.factory) throw new Error('IndexedDB is not available');
      this.db ??= await openDatabase(this.factory, this.name);
      await this.reload();
    } catch (error) {
      console.error(error);
      this.set({
        loaded: true,
        warning: 'Saved progress cannot be opened, so nothing will be kept after you close this tab. Your stored data has not been changed.',
      });
    }
  }

  async reload(): Promise<void> {
    if (!this.db) return;
    try {
      let before: number;
      let stores;
      // What was read before a later write must not replace what is in memory.
      do {
        before = this.changes;
        stores = await Promise.all((['events', 'drafts', 'positions'] as const).map((s) => readAll(this.db!, s)));
      } while (before !== this.changes);
      const [events, drafts, positions] = stores;
      // Unreadable records are skipped and left in place, never overwritten or deleted.
      const good = { events: events.filter(isEvent), drafts: drafts.filter(isDraft), positions: positions.filter(isPosition) };
      const bad = events.length + drafts.length + positions.length - good.events.length - good.drafts.length - good.positions.length;
      this.set({
        loaded: true,
        events: good.events,
        drafts: Object.fromEntries(good.drafts.map((d) => [d.exerciseId, d])),
        positions: Object.fromEntries(good.positions.map((p) => [p.unitId, p])),
        warning: this.unsaved ? NOT_SAVED : bad ? `${bad} saved record(s) could not be read and are being ignored.` : null,
      });
    } catch (error) {
      console.error(error);
      this.set({ loaded: true, warning: 'Saved progress could not be read.' });
    }
  }

  /**
   * Records an event once. Returns false if it was already recorded.
   * Some types (see REPLACEABLE) keep only their latest value.
   */
  async record(event: LearningEvent): Promise<boolean> {
    if (!isEvent(event)) throw new Error('Refusing to store a malformed event');
    const replace = REPLACEABLE.has(event.type);
    const existing = this.snapshot.events.find((e) => e.id === event.id);
    if (existing && !replace) return false;
    this.set({ events: [...this.snapshot.events.filter((e) => e.id !== event.id), event] });

    const stored = await this.write('events', (store) => {
      if (replace) store.put(event);
      else {
        const request = store.add(event);
        // Another tab recorded it first: keep theirs.
        request.onerror = (e) => {
          if (request.error?.name !== 'ConstraintError') return;
          e.preventDefault();
          // Otherwise it reaches the transaction and looks like a failed save.
          e.stopPropagation();
        };
      }
    });
    if (stored) this.channel?.postMessage('changed');
    return true;
  }

  /** Removes superseded records such as old daily plans and sessions. Learning history is never removed this way. */
  async forget(ids: string[]): Promise<void> {
    const gone = new Set(ids.filter((id) => this.snapshot.events.some((e) => e.id === id && (e.type === 'plan' || e.type === 'defer' || e.type === 'session'))));
    if (!gone.size) return;
    this.set({ events: this.snapshot.events.filter((e) => !gone.has(e.id)) });
    const done = await this.write('events', (store) => gone.forEach((id) => store.delete(id)));
    if (done) this.channel?.postMessage('changed');
  }

  /** Resolves true only once the draft is on disk. */
  async saveDraft(exerciseId: string, sql: string, now: number): Promise<boolean> {
    const draft: Draft = { exerciseId, sql: sql.slice(0, MAX_DRAFT), updatedAt: now };
    this.set({ drafts: { ...this.snapshot.drafts, [exerciseId]: draft } });
    return this.write('drafts', (store) => store.put(draft));
  }

  async savePosition(position: Position): Promise<void> {
    this.set({ positions: { ...this.snapshot.positions, [position.unitId]: position } });
    await this.write('positions', (store) => store.put(position));
  }

  /** Deletes all progress. Returns false, keeping everything, if storage refuses. */
  async reset(): Promise<boolean> {
    if (this.db) {
      try {
        const transaction = this.db.transaction(['events', 'drafts', 'positions'], 'readwrite');
        this.changes++;
        for (const s of ['events', 'drafts', 'positions']) transaction.objectStore(s).clear();
        await finished(transaction);
      } catch (error) {
        console.error(error);
        this.set({ warning: 'Progress could not be erased.' });
        return false;
      }
    }
    this.unsaved = false;
    this.set({ events: [], drafts: {}, positions: {}, warning: null });
    this.channel?.postMessage('changed');
    return true;
  }

  /**
   * Replaces everything with a validated backup in one transaction: either all of
   * it is written or the existing data stays exactly as it was.
   */
  async restore(data: { events: LearningEvent[]; drafts: Draft[]; positions: Position[] }): Promise<boolean> {
    if (!this.db) return false;
    let transaction: IDBTransaction | undefined;
    try {
      transaction = this.db.transaction(['events', 'drafts', 'positions'], 'readwrite');
      this.changes++;
      const done = finished(transaction);
      // Observed below; this keeps a failed put from also surfacing as unhandled.
      done.catch(() => {});
      for (const name of ['events', 'drafts', 'positions'] as const) {
        const store = transaction.objectStore(name);
        store.clear();
        for (const record of data[name]) store.put(record);
      }
      await done;
    } catch (error) {
      console.error(error);
      try {
        transaction?.abort();
      } catch {
        // Already aborted.
      }
      return false;
    }
    this.unsaved = false;
    await this.reload();
    this.channel?.postMessage('changed');
    return true;
  }

  /** Whether storage is open. */
  get persistent(): boolean {
    return this.db !== null;
  }

  /** Whether everything done in this tab has reached disk. */
  get saved(): boolean {
    return this.db !== null && !this.unsaved;
  }

  close(): void {
    this.channel?.close();
    this.db?.close();
    this.db = null;
  }

  private async write(name: StoreName, action: (store: IDBObjectStore) => void): Promise<boolean> {
    if (!this.db) return false; // already warned when opening failed
    try {
      const transaction = this.db.transaction(name, 'readwrite');
      this.changes++;
      action(transaction.objectStore(name));
      await finished(transaction);
      return true;
    } catch (error) {
      console.error(error);
      this.unsaved = true;
      this.set({ warning: NOT_SAVED });
      return false;
    }
  }
}

