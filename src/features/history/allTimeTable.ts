// The All-time table: one row per franchise from /api/history, sortable by column.
// Pure: unit-tested in allTimeTable.test.ts.
import type { Franchise, History } from "../../types/api";

export interface AllTimeRow {
  id: number;
  /** The franchise's name: owner nickname when set, else its latest team name. */
  name: string;
  logo: string | null;
  abbrev?: string;
  titles: number;
  playoffs: number;
  sackos: number;
  wins: number;
  losses: number;
  ties: number;
  /** Win share, ties counting half. */
  pct: number;
  pointsFor: number;
}

export type SortKey = "name" | "titles" | "playoffs" | "sackos" | "record" | "pointsFor";
export interface Sort {
  key: SortKey;
  /** true: biggest first (alphabetical for names). */
  desc: boolean;
}

/** How a column sorts the first time it's tapped. Names A–Z; everything else most first. */
export const FIRST_SORT: Record<SortKey, boolean> = { name: false, titles: true, playoffs: true, sackos: true, record: true, pointsFor: true };
export const DEFAULT_SORT: Sort = { key: "titles", desc: true };

function latestSeason(f: Franchise) {
  const y = Math.max(...Object.keys(f.seasons).map(Number));
  return f.seasons[y];
}

export function allTimeRows(h: History): AllTimeRow[] {
  return h.franchises.map((f) => {
    const c = f.career, s = latestSeason(f);
    const games = c.wins + c.losses + c.ties;
    return {
      id: f.id, name: f.org || s?.name || `Team ${f.id}`, logo: s?.logo ?? null, abbrev: s?.abbrev,
      titles: c.titles.length, playoffs: c.playoffs.length, sackos: c.lastPlaces.length,
      wins: c.wins, losses: c.losses, ties: c.ties,
      pct: games ? (c.wins + c.ties / 2) / games : 0,
      pointsFor: c.pointsFor,
    };
  });
}

const value = (r: AllTimeRow, k: SortKey): number | string =>
  k === "record" ? r.pct : k === "name" ? r.name.toLowerCase() : r[k];

// Ties on the sorted column fall to titles, then playoff trips, then record, then name.
const TIEBREAK: SortKey[] = ["titles", "playoffs", "record", "pointsFor"];

export function sortRows(rows: AllTimeRow[], { key, desc }: Sort): AllTimeRow[] {
  const cmp = (a: AllTimeRow, b: AllTimeRow, k: SortKey) => {
    const x = value(a, k), y = value(b, k);
    return x < y ? -1 : x > y ? 1 : 0;
  };
  return [...rows].sort((a, b) => {
    const first = cmp(a, b, key);
    if (first) return desc ? -first : first;
    for (const k of TIEBREAK) {
      const c = cmp(a, b, k);
      if (c) return -c;
    }
    return cmp(a, b, "name");
  });
}

/** Tapping a column: the same column flips direction, a new one starts its own way. */
export const nextSort = (cur: Sort, key: SortKey): Sort =>
  cur.key === key ? { key, desc: !cur.desc } : { key, desc: FIRST_SORT[key] };
