import type { Side } from "../../types/api";

/** Picked winners by game key ("13-4-5" -> "AWAY"). */
export type Picks = Record<string, Side>;

/** The ?picks= value: sorted so the same picks always make the same cache key. */
export const picksKey = (picks: Picks) =>
  Object.entries(picks).sort().map(([k, v]) => `${k}:${v}`).join(",");

/** Tap a team: pick it to win, or undo the pick if it was already picked. */
export function togglePick(picks: Picks, game: string, side: Side): Picks {
  const next = { ...picks };
  if (next[game] === side) delete next[game];
  else next[game] = side;
  return next;
}

/** Drop picks for games that have been played since. */
export function livePicks(picks: Picks, remaining: Set<string>): Picks {
  return Object.fromEntries(Object.entries(picks).filter(([k]) => remaining.has(k)));
}
