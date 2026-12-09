// Keeps the query cache across visits, in IndexedDB (all seasons, the history and box
// scores together run to a few MB: too much for localStorage). On the next visit the page
// draws at once from what's stored, and the rules in queries.ts decide what to refetch
// in the background (finished seasons: nothing; a season in play: after STALE_MS).
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import type { Query } from "@tanstack/react-query";
import type { PersistQueryClientOptions } from "@tanstack/react-query-persist-client";
import { API_VERSION } from "../config/league";

const DB = "league-overview";
const STORE = "kv";
const KEY = "query-cache";

/** Stored data older than this is dropped instead of drawn. */
export const PERSIST_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

/** Query kinds worth keeping between visits. What-if odds are cheap and per pick set; the odds chart is small and, once a regular season is over, final. */
const PERSISTED = new Set(["league", "history", "week", "oddsHistory"]);

let dbp: Promise<IDBDatabase> | null = null;
function db() {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function run<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then((d) => new Promise<T>((resolve, reject) => {
    const req = op(d.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

// Storage never breaks the page: if IndexedDB is missing or full, the page just fetches.
const idbStorage = {
  getItem: (key: string) => run<string | undefined>("readonly", (s) => s.get(key)).then((v) => v ?? null, () => null),
  setItem: (key: string, value: string) => run("readwrite", (s) => s.put(value, key)).then(() => undefined, () => undefined),
  removeItem: (key: string) => run("readwrite", (s) => s.delete(key)).then(() => undefined, () => undefined),
};

/** Forget everything stored (on sign-out, so a locked device keeps no league data). */
export function clearPersistedCache() {
  return idbStorage.removeItem(KEY);
}

export const persistOptions: Omit<PersistQueryClientOptions, "queryClient"> = {
  persister: createAsyncStoragePersister({ storage: idbStorage, key: KEY, throttleTime: 2000 }),
  maxAge: PERSIST_MAX_AGE,
  // A new response shape (API_VERSION) throws away what's stored.
  buster: String(API_VERSION),
  dehydrateOptions: {
    shouldDehydrateQuery: (q: Query) => q.state.status === "success" && PERSISTED.has(String(q.queryKey[0])),
  },
};
