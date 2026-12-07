// What if: any regular-season game's winner changed, played or not, any season.
//
// Picks are { [gameKey]: "HOME" | "AWAY" }. A pick on a played game changes its result
// with forceWinner's rule (lib/odds.js): the two scores swap sides when the picked team
// didn't score more, so points for and against stay realistic. Playoff and Sacko Bowl
// games can't be picked (their keys are ignored).
//
// One function answers both cases, in one shape, so the page has a single code path:
//   - Games left to play: the odds rerun with the picks (exact: false, sims > 0).
//   - Regular season over: no simulation. The standings and seeds the changed results give,
//     with the brackets those seeds would have started (every playoff round "upcoming":
//     what happened in the real playoffs no longer applies), and last place by standings.
//     exact: true, sims 0, and teams' odds are all 0 or 1.
import { computeOdds, forceWinner, gameKey } from "./odds.js";
import { computeStandings } from "./standings.js";

/** The league's regular-season games. */
function regularGames(league) {
  const R = league.regularSeasonWeeks;
  return league.games.filter((g) => !g.playoff && (R == null || g.week <= R));
}

/** Drop picks that don't name a regular-season game of this league. */
export function cleanPicks(league, picks) {
  const keys = new Set(regularGames(league).map(gameKey));
  return Object.fromEntries(Object.entries(picks).filter(([k, v]) => keys.has(k) && (v === "HOME" || v === "AWAY")));
}

/** The league with the picked played games' results changed (unplayed games untouched). */
export function applyPlayedPicks(league, picks) {
  const R = league.regularSeasonWeeks;
  const games = league.games.map((g) =>
    !g.playoff && (R == null || g.week <= R) && g.winner !== "UNDECIDED" ? forceWinner(g, picks[gameKey(g)]) : g
  );
  return { ...league, games };
}

/**
 * The what-if answer for one league and pick set, or null when there's nothing to answer
 * (no regular-season games played yet).
 */
export function computeWhatIf(league, format, picks = {}, { sims } = {}) {
  picks = cleanPicks(league, picks);
  const regular = regularGames(league);
  const left = regular.some((g) => g.winner === "UNDECIDED");

  if (left) {
    const odds = computeOdds(league, format, { picks, ...(sims ? { sims } : {}) });
    if (!odds) return null;
    return { exact: false, sims: odds.sims, live: odds.live, teams: odds.teams };
  }

  if (!regular.length) return null;
  const R = league.regularSeasonWeeks;
  // The changed regular season, with no playoff scores: the brackets show who would have
  // played whom in the first round, and everything after it is still to be decided.
  const changed = applyPlayedPicks(league, picks);
  const before = (w) => R == null || w <= R;
  const preseason = {
    ...changed,
    weekScores: changed.weekScores.filter((s) => before(s.week)),
    decidedWeeks: changed.decidedWeeks.filter(before),
  };
  // (Clinch and odds come back null here: no games are left.)
  const st = computeStandings(preseason, format);
  const last = st.overall[st.overall.length - 1];

  const nSeeds = league.playoffTeamCount ?? 6;
  const seedOf = new Map(st.seeds.map((t) => [t.id, t.seed]));
  const divWinners = new Set(st.divisions.map((d) => d.teams[0]?.id));
  const teams = {};
  for (const t of league.teams) {
    const seed = seedOf.get(t.id) ?? null;
    teams[t.id] = {
      playoff: seed ? 1 : 0,
      bye: seed && seed <= 2 ? 1 : 0,
      division: divWinners.has(t.id) ? 1 : 0,
      seeds: Array.from({ length: nSeeds }, (_, i) => (seed === i + 1 ? 1 : 0)),
    };
  }
  return {
    exact: true,
    sims: 0,
    live: false,
    teams,
    standings: {
      seeds: st.seeds,
      overall: st.overall,
      bracket: st.bracket,
      toiletBowl: st.toiletBowl,
      lastPlace: last ? { id: last.id, basis: "standings" } : null,
    },
  };
}

/**
 * True when nothing about this season's what-if answers can change any more: the regular
 * season and its playoffs are all decided (used for long cache headers).
 */
export function isSeasonSettled(league) {
  const R = league.regularSeasonWeeks;
  if (!R) return false;
  if (league.games.some((g) => !g.playoff && g.week <= R && g.winner === "UNDECIDED")) return false;
  const lastWeek = Math.max(...league.games.map((g) => g.week));
  return league.decidedWeeks.includes(lastWeek);
}
