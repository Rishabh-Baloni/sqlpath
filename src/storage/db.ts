export const DB_NAME = 'sqlmentor';

/**
 * One entry per schema version, applied in order. Never edit a released step;
 * add a new one that transforms existing records.
 */
export type Migration = (db: IDBDatabase, transaction: IDBTransaction) => void;

export const MIGRATIONS: Migration[] = [
  (db) => {
    db.createObjectStore('events', { keyPath: 'id' });
    db.createObjectStore('drafts', { keyPath: 'exerciseId' });
    db.createObjectStore('positions', { keyPath: 'unitId' });
  },
];

export type StoreName = 'events' | 'drafts' | 'positions';

export function openDatabase(factory: IDBFactory, name = DB_NAME, migrations = MIGRATIONS): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(name, migrations.length);
    request.onupgradeneeded = (event) => {
      for (let v = event.oldVersion; v < migrations.length; v++) migrations[v](request.result, request.transaction!);
    };
    request.onsuccess = () => {
      // Let a newer tab upgrade instead of blocking it.
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('The database is held open by another tab.'));
  });
}

export const finished = (transaction: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('Transaction aborted'));
    transaction.onerror = () => reject(transaction.error);
  });

export const readAll = (db: IDBDatabase, store: StoreName) =>
  new Promise<unknown[]>((resolve, reject) => {
    const request = db.transaction(store).objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
