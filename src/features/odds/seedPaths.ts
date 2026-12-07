import type { Format, Odds, StandingsTeam, TeamOdds } from "../../types/api";

/** Seed columns take the colour of the path that fills them (division, record, points). */
export function seedPaths(f: Format) {
  const out: string[] = [];
  for (let i = 0; i < f.divisions; i++) out.push("var(--div)");
  for (let i = 0; i < f.recordWildcards; i++) out.push("var(--rec)");
  for (let i = 0; i < f.pointsWildcards; i++) out.push("var(--pts)");
  return out;
}

/** Teams by playoff odds, best first; ties keep standings order. */
export function byPlayoffOdds(overall: StandingsTeam[], teams: Odds["teams"] | Record<number, TeamOdds>) {
  const order = new Map(overall.map((t, i) => [t.id, i]));
  return [...overall].sort((a, b) => teams[b.id].playoff - teams[a.id].playoff || order.get(a.id)! - order.get(b.id)!);
}
