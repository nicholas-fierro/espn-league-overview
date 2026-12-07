// Vercel serverless function: GET /api/odds-history?season=2025
// Each team's playoff, bye and division odds after every final regular-season week, for
// the odds chart (lib/oddsHistory.js says how it's computed and what it costs). Without
// ?season=, the current season. Real results only: there are no picks here.
import { fetchLeague } from "../lib/espn.js";
import { weeklyOdds } from "../lib/oddsHistory.js";
import { isAuthed } from "../lib/auth.js";
import { currentSeason } from "../lib/season.js";
import { FIRST_SEASON, formatForSeason } from "../lib/config.js";

// Finished weeks never change: their points are kept for the life of the function
// instance, so a warm request only simulates weeks it hasn't seen.
const memo = new Map();

export async function GET(request) {
  if (!(await isAuthed(request))) return json({ error: "Password required" }, 401, { "Cache-Control": "no-store" });
  const url = new URL(request.url);
  const leagueId = process.env.LEAGUE_ID;
  if (!leagueId) return json({ error: "LEAGUE_ID env var is not set" }, 500);
  const creds = { leagueId, espnS2: process.env.ESPN_S2, swid: process.env.SWID };

  try {
    const asked = url.searchParams.get("season");
    let season = Number(asked), league = null;
    if (!asked) ({ season, league } = await currentSeason(creds));
    if (!Number.isInteger(season) || season < FIRST_SEASON || season > 2100) return json({ error: `season must be ${FIRST_SEASON} or later` }, 400);
    league ??= await fetchLeague({ ...creds, season });
    const result = { season, ...weeklyOdds(league, formatForSeason(season), { memo }) };
    return json(result, 200, {
      // Once the regular season is over no point can change or be added: cache at the
      // edge for good (a deploy clears it). Before that a new point appears only when a
      // week goes final, so a few minutes' staleness is fine.
      "Cache-Control": result.complete
        ? "public, max-age=0, s-maxage=31536000, stale-while-revalidate=86400"
        : "public, max-age=0, s-maxage=600, stale-while-revalidate=1800",
    });
  } catch (err) {
    return json({ error: err.message }, 502);
  }
}

function json(body, status, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
}
