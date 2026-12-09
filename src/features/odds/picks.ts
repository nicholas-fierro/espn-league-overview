import type { ScheduleGame, Side, TeamId } from "../../types/api";

/**
 * Changed winners by game key ("13-4-5" -> "AWAY"). Only changes are kept: a played
 * game's real winner is never stored, so it never counts as a pick.
 */
export type Picks = Record<string, Side>;

/** The ?picks= value: sorted so the same picks always make the same cache key. */
export const picksKey = (picks: Picks) =>
  Object.entries(picks).sort().map(([k, v]) => `${k}:${v}`).join(",");

/** The side that really won a played game; null for an unplayed game or a tie. */
export const realWinner = (g: ScheduleGame): Side | null =>
  g.winner === "HOME" || g.winner === "AWAY" ? g.winner : null;

export const isPlayed = (g: ScheduleGame) => g.winner !== "UNDECIDED";

/** The side shown as the winner: the pick if there is one, else the real winner. */
export const shownWinner = (picks: Picks, g: ScheduleGame): Side | null => picks[g.key] ?? realWinner(g);

/**
 * Tap a team. Picking the side already shown as the winner undoes a change (or does
 * nothing when it's the real winner); picking the other side changes the result. A pick
 * equal to the real winner is never stored.
 */
export function tapPick(picks: Picks, g: ScheduleGame, side: Side): Picks {
  const next = { ...picks };
  if (next[g.key] === side || realWinner(g) === side) delete next[g.key];
  else next[g.key] = side;
  return next;
}

/** Undo one change. */
export function undoPick(picks: Picks, key: string): Picks {
  const next = { ...picks };
  delete next[key];
  return next;
}

/**
 * The picks that still mean a change: games still on the schedule whose pick differs
 * from the real result (a game played since, with the picked winner, drops out).
 */
export function livePicks(picks: Picks, schedule: ScheduleGame[]): Picks {
  const byKey = new Map(schedule.map((g) => [g.key, g]));
  return Object.fromEntries(Object.entries(picks).filter(([k, v]) => {
    const g = byKey.get(k);
    return g != null && realWinner(g) !== v;
  }));
}

/** The changes in schedule order (by week), for the chips on the result card. */
export function changes(picks: Picks, schedule: ScheduleGame[]): { game: ScheduleGame; side: Side; played: boolean }[] {
  return schedule.filter((g) => picks[g.key]).map((g) => ({ game: g, side: picks[g.key], played: isPlayed(g) }));
}

/** Regular-season weeks on the schedule, in order. */
export const scheduleWeeks = (schedule: ScheduleGame[]) => [...new Set(schedule.map((g) => g.week))].sort((a, b) => a - b);

/** The week the picker opens on: the first with a game left, or the last week once all are played. */
export function openingWeek(schedule: ScheduleGame[]): number | null {
  const left = schedule.filter((g) => !isPlayed(g)).map((g) => g.week);
  if (left.length) return Math.min(...left);
  const weeks = scheduleWeeks(schedule);
  return weeks.length ? weeks[weeks.length - 1] : null;
}

/** "Only mine": one team's games. */
export const gamesOf = (schedule: ScheduleGame[], id: TeamId) => schedule.filter((g) => g.homeId === id || g.awayId === id);

/** Teams whose playoff status a what-if changes: who gets in, and who drops out. */
export function playoffMoves(realSeeds: TeamId[], newSeeds: TeamId[]): { into: TeamId[]; outOf: TeamId[] } {
  const was = new Set(realSeeds), now = new Set(newSeeds);
  return { into: newSeeds.filter((id) => !was.has(id)), outOf: realSeeds.filter((id) => !now.has(id)) };
}
