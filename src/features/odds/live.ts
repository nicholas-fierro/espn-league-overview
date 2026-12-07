// This week's games as the live section shows them. Pure: no React, tested in live.test.ts.
import type { Odds, RemainingGame, Stakes, TeamId } from "../../types/api";

/** The games being played this week (the only ones the server sends stakes for). */
export const thisWeek = (odds: Odds) => odds.remaining.filter((g) => g.home && g.away);

/** Changes whenever a live score does, so what-if results run on older scores aren't reused. */
export const liveStamp = (odds: Odds) =>
  odds.live ? thisWeek(odds).map((g) => `${g.homePts ?? 0}-${g.awayPts ?? 0}`).join(",") : "";

export type SideState = "upcoming" | "playing" | "done";

/** One team's line in a game: score so far, ESPN's projection, and whether it has anyone left. */
export interface SideLine {
  id: TeamId;
  pts: number | null;
  proj: number | null;
  state: SideState;
  stakes: Stakes;
}

export function sides(g: RemainingGame): [SideLine, SideLine] {
  const line = (id: TeamId, pts: number | undefined, proj: number | null | undefined, stakes: Stakes): SideLine => {
    const started = pts != null;
    const done = started && proj != null && proj - pts < 0.05;
    return { id, pts: started ? pts : null, proj: proj ?? null, state: !started ? "upcoming" : done ? "done" : "playing", stakes };
  };
  return [line(g.homeId, g.homePts, g.homeProj, g.home!), line(g.awayId, g.awayPts, g.awayProj, g.away!)];
}

/** Settled for all practical purposes: one side wins in 99.5%+ of the sims. */
export const isDecided = (g: RemainingGame) => Math.max(g.home!.win, g.away!.win) >= 0.995;

/** What the game decides: the side whose odds swing most on it, in playoff or bye terms. */
export interface GameStakes {
  id: TeamId;
  kind: "playoff" | "bye";
  ifWin: number;
  ifLose: number;
}

const MIN_SWING = 0.01;

export function biggestStake(g: RemainingGame): GameStakes | null {
  let best: GameStakes | null = null;
  for (const kind of ["playoff", "bye"] as const) {
    for (const [id, s] of [[g.homeId, g.home!], [g.awayId, g.away!]] as const) {
      const w = s.ifWin[kind], l = s.ifLose[kind];
      if (w == null || l == null) continue;
      if (!best || Math.abs(w - l) > Math.abs(best.ifWin - best.ifLose)) best = { id, kind, ifWin: w, ifLose: l };
    }
    // Playoff spots matter more than byes: only fall back to the bye race when nobody's
    // playoff odds move.
    if (best && Math.abs(best.ifWin - best.ifLose) >= MIN_SWING) return best;
    best = null;
  }
  return null;
}

/** One team's game this week, from its side: for the odds table's "this week" column. */
export function teamThisWeek(odds: Odds, id: TeamId) {
  const g = thisWeek(odds).find((x) => x.homeId === id || x.awayId === id);
  if (!g) return null;
  const [h, a] = sides(g);
  const [me, opp] = g.homeId === id ? [h, a] : [a, h];
  return { me, opp, game: g };
}

/** Odds movement since kickoff in whole percentage points (0 when there's no kickoff run). */
export function sinceKickoff(odds: Odds, id: TeamId) {
  const k = odds.kickoff?.[id];
  return k ? Math.round((odds.teams[id].playoff - k.playoff) * 100) : 0;
}
