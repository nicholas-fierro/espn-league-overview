// Vercel serverless function: GET /api/odds?season=2026&picks=13-4-5:AWAY,13-3-1:AWAY
// Playoff odds with some remaining games' winners forced (the "pick the winners" what-if).
// The baseline odds, with no picks, come with /api/league.
import { fetchLeague } from "../lib/espn.js";
import { computeOdds, parsePicks } from "../lib/odds.js";
import { isAuthed } from "../lib/auth.js";
import { currentSeason } from "../lib/season.js";
import { FIRST_SEASON, formatForSeason } from "../lib/config.js";

// Picking winners fires several requests in a row: reuse the league for a minute
// (warm instances are shared across requests) instead of asking ESPN every time.
const memo = new Map(); // season -> { at, league }
const MEMO_MS = 60 * 1000;

export async function GET(request) {
  if (!(await isAuthed(request))) return json({ error: "Password required" }, 401, { "Cache-Control": "no-store" });
  const url = new URL(request.url);
  const leagueId = process.env.LEAGUE_ID;
  if (!leagueId) return json({ error: "LEAGUE_ID env var is not set" }, 500);
  const creds = { leagueId, espnS2: process.env.ESPN_S2, swid: process.env.SWID };

  try {
    const asked = url.searchParams.get("season");
    const season = asked ? Number(asked) : (await currentSeason(creds)).season;
    if (!Number.isInteger(season) || season < FIRST_SEASON || season > 2100) return json({ error: `season must be ${FIRST_SEASON} or later` }, 400);
    let hit = memo.get(season);
    if (!hit || Date.now() - hit.at > MEMO_MS) {
      const league = await fetchLeague({ ...creds, season });
      hit = { at: Date.now(), league };
      memo.set(season, hit);
    }
    const odds = computeOdds(hit.league, formatForSeason(season), { picks: parsePicks(url.searchParams.get("picks")) });
    if (!odds) return json({ error: "No regular-season games left to pick" }, 409);
    return json({ teams: odds.teams, sims: odds.sims }, 200, {
      "Cache-Control": odds.live
        ? "public, max-age=0, s-maxage=60, stale-while-revalidate=60"
        : "public, max-age=0, s-maxage=120, stale-while-revalidate=240",
    });
  } catch (err) {
    return json({ error: err.message }, 502);
  }
}

function json(body, status, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
}
