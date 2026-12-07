// My team › This season, as plain data. Pure: unit-tested in myTeam.test.ts.
import { STAMP } from "../../config/theme";
import { ordinal, pct } from "../../lib/format";
import type { Game, LeagueSeason, StandingsTeam, TeamId } from "../../types/api";
import { teamThisWeek } from "../odds/live";
import { isLive } from "../team-modal/games";

/** A team's points-for rank in the league (1 = most). */
export function pfRank(overall: StandingsTeam[], id: TeamId) {
  const sorted = [...overall].sort((a, b) => b.pointsFor - a.pointsFor);
  return { rank: sorted.findIndex((t) => t.id === id) + 1, of: overall.length };
}

export interface WeekCard {
  week: number;
  opp: TeamId | null;
  me: number | null;
  them: number | null;
  state: "upcoming" | "live" | "final";
  /** "Playoffs · Wild Card" for postseason games. */
  round?: string;
}

/**
 * This week's game. While there are odds it comes from them (live scores, refreshed every
 * 90s while games are on); after the regular season, from the game log: the next game not
 * yet final, else the last one played.
 */
export function weekCard(d: LeagueSeason, games: Game[] | undefined, id: TeamId): WeekCard | null {
  const t = d.odds ? teamThisWeek(d.odds, id) : null;
  if (t) {
    const started = t.me.pts != null || t.opp.pts != null;
    return { week: t.game.week, opp: t.opp.id, me: t.me.pts, them: t.opp.pts, state: started ? "live" : "upcoming" };
  }
  const real = (games ?? []).filter((g) => g.kind !== "bye");
  const g = real.find((x) => !x.result) ?? real[real.length - 1];
  if (!g) return null;
  const round = g.kind === "reg" ? undefined : `${g.kind === "toilet" ? "Sacko Bowl" : "Playoffs"}${g.round ? " · " + g.round : ""}`;
  return {
    week: g.week, opp: g.opp || null, me: g.pts, them: g.oppPts, round,
    state: g.result ? "final" : isLive(g) ? "live" : "upcoming",
  };
}

export interface PathRow {
  label: string;
  value: string;
  tone?: "in" | "out";
}

/**
 * "Your path in": where the team stands (clinched, out, or its odds) and what this week's
 * game does to its playoff odds (or its bye odds, once it's in). After the regular season,
 * how it finished seeding.
 */
export function pathIn(d: LeagueSeason, id: TeamId, oppName: (id: TeamId) => string): { headline: string; rows: PathRow[] } {
  const me = d.overall.find((t) => t.id === id);
  if (!d.odds) {
    if (me?.seed && me.via) return { headline: `In as the ${ordinal(me.seed)} seed · ${me.via}`, rows: [] };
    return { headline: "Missed the playoffs: into the Sacko Bowl", rows: [] };
  }
  const status = d.clinch?.status?.[id] ?? null;
  const o = d.odds.teams[id];
  if (status === "e") return { headline: STAMP.e[1], rows: [] };
  const headline = status ? STAMP[status][1] : `${pct(o?.playoff)} to make the playoffs`;
  const g = teamThisWeek(d.odds, id);
  if (!g) return { headline, rows: [] };
  // Once in, the bye is what's left to play for (if it's still open).
  const kind = status && o && o.bye > 0 && o.bye < 1 ? "bye" : "playoff";
  if (status && kind === "playoff") return { headline, rows: [] };
  const what = kind === "bye" ? "Bye" : "Playoffs";
  const s = g.me.stakes;
  // A result the sims never saw (the game is all but decided) has no row.
  const row = (label: string, p: number | null): PathRow[] =>
    p == null ? [] : [{ label, value: pct(p), tone: p >= 0.995 ? "in" : p < 0.005 ? "out" : undefined }];
  return {
    headline,
    rows: [
      ...row(`${what} if you beat ${oppName(g.opp.id)}`, s.ifWin[kind]),
      ...row(`${what} if you lose`, s.ifLose[kind]),
    ],
  };
}

/** The last n games played (byes left out), oldest first. */
export const recentResults = (games: Game[] | undefined, n = 6) =>
  (games ?? []).filter((g) => g.kind !== "bye" && g.result).slice(-n);
