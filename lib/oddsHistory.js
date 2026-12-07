// Playoff odds over time: each team's playoff, bye and division odds after every
// regular-season week, for the odds chart. Real history only: never what-if picks.
//
// Point k is the odds going into week k+1: the season as it stood after week k (later
// games unplayed, no live scores) run through the same simulation as the odds table
// (lib/odds.js), with that season's format. Week 0 is before any games, when every team
// is alike (see startOdds). Once the regular season is over the last point is the real
// outcome: every team at 1 or 0.
//
// Cost. A full season is up to ~14 simulated points, against one for the odds table, so:
//   1. Fewer sims per point: CHART_SIMS (2,000, against the table's 20,000). A line is
//      within about a percentage point or two of the table's figure, plenty for a chart
//      that is a few hundred pixels tall. Measured cold on a full 14-week season (the
//      anonymized 2025 fixture, node on a laptop): about 0.45 s for all 15 points, where
//      20,000 sims a point took 4.2 s.
//   2. Only final weeks are charted. A week with games live or unplayed is left off
//      (it appears once final), so every point, once computed, never changes.
//   3. So finished points are memoized per function instance (POINT_MEMO, keyed by the
//      week's games), and a request only simulates weeks it hasn't seen yet: normally one
//      new week a week.
//   4. The endpoint caches at the CDN: for good once the regular season is over (no new
//      points can appear), otherwise for a few minutes (api/odds-history.js).
// No storage service is needed: a cold request for a whole season is
// the ESPN fetch plus about half a second.
import { computeOdds } from "./odds.js";
import { computeStandings } from "./standings.js";

export const CHART_SIMS = 2000;

/**
 * The odds after each final regular-season week, oldest first.
 * Returns { regularSeasonWeeks, sims, complete, weeks: [{ week, teams: { id: { playoff, bye, division } } }],
 * final: { id: { playoff, bye, division, seeds } } | null }.
 * complete is true once every regular-season week is final; final is the outcome then
 * (everyone at 1 or 0, with seeds), for the odds table after the season.
 */
export function weeklyOdds(league, format, { sims = CHART_SIMS, memo = null } = {}) {
  const R = league.regularSeasonWeeks;
  const empty = { regularSeasonWeeks: R ?? null, sims, complete: false, weeks: [], final: null };
  if (!R) return empty;
  const reg = league.games.filter((g) => !g.playoff && g.week <= R);
  const lastFinal = finalWeeks(reg, R);

  const weeks = [{ week: 0, teams: startOdds(league, format) }];
  for (let k = 1; k <= lastFinal; k++) {
    if (k === R) break; // the last point is the outcome, below
    const asOf = leagueAfterWeek(league, reg, k);
    const key = memo && `${league.season}:${sims}:${k}:${signature(reg, k)}`;
    let teams = key && memo.get(key);
    if (!teams) {
      const o = computeOdds(asOf, format, { sims });
      teams = o ? pick(o.teams) : outcome(asOf, format, league.playoffTeamCount).teams;
      if (key) memo.set(key, teams);
    }
    weeks.push({ week: k, teams });
  }
  const complete = lastFinal === R;
  let final = null;
  if (complete) {
    const out = outcome(leagueAfterWeek(league, reg, R), format, league.playoffTeamCount);
    weeks.push({ week: R, teams: pick(out.teams) });
    final = out.teams;
  }
  return { regularSeasonWeeks: R, sims, complete, weeks, final };
}

/** The last week k such that every regular-season game in weeks 1..k has a result. */
export function finalWeeks(reg, R) {
  let k = 0;
  while (k < R) {
    const games = reg.filter((g) => g.week === k + 1);
    if (!games.length || games.some((g) => g.winner === "UNDECIDED")) break;
    k++;
  }
  return k;
}

// The league as it stood after week k: regular-season games after it unplayed (no scores,
// no projections), playoff games dropped.
function leagueAfterWeek(league, reg, k) {
  const games = reg.map((g) => {
    if (g.week <= k) return g;
    const { homeProj, awayProj, ...rest } = g;
    return { ...rest, homePts: 0, awayPts: 0, winner: "UNDECIDED" };
  });
  return { ...league, games };
}

// Before any games every team is alike: P playoff spots among N teams, 2 byes, one
// winner per division. (The simulation needs scores to model teams, so week 0 is by symmetry.)
function startOdds(league, format) {
  const n = league.teams.length || 1;
  const spots = league.playoffTeamCount ?? 6;
  const divSize = new Map();
  for (const t of league.teams) divSize.set(t.divisionId, (divSize.get(t.divisionId) ?? 0) + 1);
  const r = (x) => Math.round(x * 10000) / 10000;
  const teams = {};
  for (const t of league.teams) {
    teams[t.id] = { playoff: r(Math.min(1, spots / n)), bye: r(Math.min(1, 2 / n)), division: r(1 / divSize.get(t.divisionId)) };
  }
  return teams;
}

// Every game decided: the real seeds, as 1s and 0s (seeds as one-hot rows, like the table).
function outcome(asOf, format, playoffTeamCount) {
  const res = computeStandings(asOf, format, { lite: true });
  const nSeeds = playoffTeamCount ?? 6;
  const teams = {};
  for (const t of asOf.teams) teams[t.id] = { playoff: 0, bye: 0, division: 0, seeds: Array(nSeeds).fill(0) };
  for (const t of res.seeds) {
    const o = teams[t.id];
    o.playoff = 1;
    if (t.seed <= 2) o.bye = 1;
    if (res.divWinnerIds.has(t.id)) o.division = 1;
    if (t.seed <= nSeeds) o.seeds[t.seed - 1] = 1;
  }
  return { teams };
}

const pick = (teams) => {
  const out = {};
  for (const [id, t] of Object.entries(teams)) out[id] = { playoff: t.playoff, bye: t.bye, division: t.division };
  return out;
};

// Identifies weeks 1..k's results, so a memoized point is dropped if ESPN ever corrects a score.
function signature(reg, k) {
  return reg.filter((g) => g.week <= k).map((g) => `${g.week}-${g.homeId}-${g.awayId}-${g.homePts}-${g.awayPts}`).join(",");
}
