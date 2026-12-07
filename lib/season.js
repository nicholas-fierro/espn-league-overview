// Which season is "current": the newest one with games played, not the calendar year.
// On Jan 3, 2027 the 2026 season is still current (its playoffs just ended and 2027 has no
// games), and it stays current until 2027's week 1 kicks off. Every /api function that
// defaults its season uses this, and the page gets it from /api/league without ?season=.
import { fetchLeague } from "./espn.js";
import { FIRST_SEASON } from "./config.js";

/** True once any game of the season has kicked off (a result, or points on the board). */
export function hasGamesPlayed(league) {
  return (league?.games ?? []).some((g) => (g.winner && g.winner !== "UNDECIDED") || g.homePts > 0 || g.awayPts > 0);
}

/**
 * The newest season with games played, and its league when it was loaded on the way.
 * load(season) returns a normalized league or throws (ESPN has no league for a season that
 * hasn't been renewed yet). Some season always has games within a year of today, so only
 * the calendar year and the one before are tried.
 */
export async function findCurrentSeason(load, { now = new Date(), first = FIRST_SEASON } = {}) {
  const year = now.getFullYear();
  try {
    const league = await load(year);
    if (hasGamesPlayed(league) || year - 1 < first) return { season: year, league };
  } catch (err) {
    if (year - 1 < first) throw err;
  }
  // Last year's season is current. Its league comes along unless it can't be loaded either.
  return { season: year - 1, league: await load(year - 1) };
}

// Per function instance: the answer only changes once a year, so ask ESPN at most every 10 minutes.
const MEMO_MS = 10 * 60 * 1000;
let memo = null; // { at, season }

/**
 * The current season for the API functions. SEASON (env) overrides it. Returns the league
 * too when it had to be fetched to decide (callers that need it can skip a second fetch).
 */
export async function currentSeason({ leagueId, espnS2, swid }, env = process.env) {
  if (env.SEASON) return { season: Number(env.SEASON), league: null };
  if (memo && Date.now() - memo.at < MEMO_MS) return { season: memo.season, league: null };
  const found = await findCurrentSeason((season) => fetchLeague({ leagueId, season, espnS2, swid }));
  memo = { at: Date.now(), season: found.season };
  return found;
}
