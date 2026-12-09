// Scenarios as the page words and orders them. Pure: no React, tested in scenarios.test.ts.
import type { ScenarioLiteral, ScenarioRoute, ScenarioTarget, Scenarios, TeamId, TeamScenario } from "../../types/api";

/** A piece of a sentence: plain text, or a team (rendered as its name, in bold). */
export type Part = string | { team: TeamId };

const two = (n: number) => n.toFixed(2);
/** "by 19.43+": the smallest margin that's more than m, in hundredths. */
const over = (m: number) => two((Math.floor(Math.round(m * 1000) / 10) + 1) / 100);

/** One condition, from `subject`'s point of view ("Win", "Kittle loses", "Outscore Kittle by 1.91+"). */
export function literalParts(l: ScenarioLiteral, subject: TeamId): Part[] {
  if (l.game) {
    if (l.a === subject) return ["Win"];
    if (l.b === subject) return ["Lose"];
    return [{ team: l.b }, " loses"];
  }
  if (l.margin < 0) {
    const lead = ` in total points (lead ${two(-l.margin)})`;
    if (l.a === subject) return ["Stay ahead of ", { team: l.b }, lead];
    if (l.b === subject) return [{ team: l.a }, " stays ahead of you", lead];
    return [{ team: l.a }, " stays ahead of ", { team: l.b }, lead];
  }
  const by = ` by ${over(l.margin)}+`;
  if (l.a === subject) return ["Outscore ", { team: l.b }, by];
  if (l.b === subject) return [{ team: l.a }, " outscores you", by];
  return [{ team: l.a }, " outscores ", { team: l.b }, by];
}

/** The subject's own result first, then other results, then points races. */
export function orderLiterals(lits: ScenarioLiteral[], subject: TeamId) {
  const rank = (l: ScenarioLiteral) => (l.game && (l.a === subject || l.b === subject) ? 0 : l.game ? 1 : 2);
  return [...lits].sort((x, y) => rank(x) - rank(y));
}

/** Is this the subject's own win (shown in gold)? */
export const isOwnWin = (l: ScenarioLiteral, subject: TeamId) => l.game && l.a === subject;

const FINAL: Record<ScenarioTarget, string> = {
  bye: "Bye", division: "Division", recordSpot: "Record spot", pointsSpot: "Points spot", playoffs: "Playoff spot", eliminated: "Eliminated",
};
const EARLY: Record<ScenarioTarget, string> = {
  bye: "Clinch a bye", division: "Clinch the division", recordSpot: "Clinch a record spot", pointsSpot: "Clinch the points spot",
  playoffs: "Clinch a playoff spot", eliminated: "Eliminated with",
};
const SHORT: Record<ScenarioTarget, string> = {
  bye: "bye", division: "division", recordSpot: "record spot", pointsSpot: "points spot", playoffs: "playoff spot", eliminated: "elimination",
};

/** A route's heading: "Bye + division", "Clinch a playoff spot". */
export function routeLabel(r: Pick<ScenarioRoute, "target" | "includes">, mode: Scenarios["mode"]) {
  const head = (mode === "final" ? FINAL : EARLY)[r.target];
  return r.includes.length ? `${head} + ${r.includes.map((t) => SHORT[t]).join(" + ")}` : head;
}

export const targetName = (t: ScenarioTarget) => SHORT[t];

/** Badge for something already locked up. */
export const CLINCHED_BADGE: Record<ScenarioTarget, string> = {
  bye: "✓ Bye", division: "✓ Division", recordSpot: "✓ In", pointsSpot: "✓ In", playoffs: "✓ In", eliminated: "Out",
};

export type RaceKey = ScenarioTarget;

const CLINCH_RANK: ScenarioTarget[] = ["eliminated", "bye", "division", "recordSpot", "pointsSpot", "playoffs"];
/** The one thing worth a badge: a bye says more than a division, which says more than "in". */
export const topClinch = (clinched: ScenarioTarget[]) =>
  CLINCH_RANK.find((t) => clinched.includes(t)) ?? null;

const RACE_ORDER: ScenarioTarget[] = ["bye", "division", "playoffs", "recordSpot", "pointsSpot", "eliminated"];
const RACE_TITLE: Record<Scenarios["mode"], Partial<Record<ScenarioTarget, string>>> = {
  final: { bye: "Bye race · seeds 1–2", division: "Division races", recordSpot: "Record spots", pointsSpot: "Points spot", playoffs: "Playoff spots" },
  canClinch: { bye: "Can clinch a bye", division: "Can clinch a division", playoffs: "Can clinch a playoff spot", eliminated: "Can be knocked out" },
};

/**
 * Cards grouped by each team's best route (its first one), races in order, your own team
 * first of all when it has a card.
 */
export function groupTeams(sc: Scenarios, mine: TeamId | null) {
  const groups: { key: ScenarioTarget; title: string; teams: TeamScenario[] }[] = [];
  for (const key of RACE_ORDER) {
    const teams = sc.teams.filter((t) => t.routes[0]?.target === key && t.teamId !== mine);
    if (teams.length) groups.push({ key, title: RACE_TITLE[sc.mode][key] ?? FINAL[key], teams });
  }
  const own = sc.teams.find((t) => t.teamId === mine) ?? null;
  return { own, groups };
}
