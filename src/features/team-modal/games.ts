// Pure helpers for game logs and box scores. No React: unit-tested in games.test.ts.
import { pts1 } from "../../lib/format";
import type { Game, History, TeamId } from "../../types/api";

export const hasPts = (g: Game) => g.pts != null && Boolean(g.pts || g.oppPts);
export const isLive = (g: Game) => !g.result && hasPts(g);
export const scoreTxt = (g: Game) => (hasPts(g) ? `${pts1(g.pts)}–${pts1(g.oppPts)}` : "");

/** "9-4" (or "9-3-1") from a list of games. */
export function tally(list: Game[]) {
  const n = (r: string) => list.filter((g) => g.result === r).length;
  return `${n("W")}-${n("L")}${n("T") ? "-" + n("T") : ""}`;
}

/** A game in words, for screen readers and tooltips. */
export function gameSays(g: Game, opp?: { name: string }) {
  if (g.kind === "bye") return `Week ${g.week}, first-round bye${g.pts != null ? `, ${pts1(g.pts)} points` : ""}`;
  const round = g.kind !== "reg" && g.round ? `, ${g.kind === "toilet" ? "Sacko Bowl " : ""}${g.round}` : "";
  const how = g.result ? { W: "won", L: "lost", T: "tied" }[g.result] + " " + scoreTxt(g) : isLive(g) ? "in progress " + scoreTxt(g) : "not played yet";
  return `Week ${g.week}${round}, ${how} vs ${opp?.name}`;
}

/** Who a franchise was in a given season (name and logo), from the history. */
export function teamIn(history: History | undefined, id: TeamId, year: number) {
  const f = history?.franchises.find((x) => x.id === id);
  const s = f?.seasons[year];
  return s ? { id, name: s.name, logo: s.logo, abbrev: s.abbrev, org: f!.org } : { id, name: "?", logo: null, org: null };
}
export type SeasonTeam = ReturnType<typeof teamIn>;

export interface LeagueGame {
  a: TeamId;
  b: TeamId;
  pa: number | null;
  pb: number | null;
  kind: Game["kind"];
  round?: string;
  done: boolean;
}

/** Every game around the league in one week, from everyone's game log (the league's pairings). */
export function leagueWeek(history: History, year: number, week: number): LeagueGame[] {
  const seen = new Set<TeamId>(), rows: LeagueGame[] = [];
  for (const fr of history.franchises) {
    const g = (fr.seasons[year]?.games ?? []).find((x) => x.week === week && x.kind !== "bye");
    if (!g || seen.has(fr.id)) continue;
    seen.add(fr.id);
    seen.add(g.opp);
    rows.push({ a: fr.id, b: g.opp, pa: g.pts, pb: g.oppPts, kind: g.kind, round: g.round, done: Boolean(g.result) });
  }
  return rows;
}
