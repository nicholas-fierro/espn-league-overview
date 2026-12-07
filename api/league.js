// Vercel serverless function: GET /api/league?season=2026
// Without ?season=, the current season (the newest with games played, lib/season.js).
// Env vars: LEAGUE_ID (required), ESPN_S2 + SWID (private leagues), SEASON (optional override)
import { fetchLeague } from "../lib/espn.js";
import { currentSeason } from "../lib/season.js";
import { computeStandings } from "../lib/standings.js";
import { isAuthed } from "../lib/auth.js";
import { FIRST_SEASON } from "../lib/config.js";

export async function GET(request) {
  if (!(await isAuthed(request))) return new Response(JSON.stringify({ error: "Password required" }), { status: 401, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  const url = new URL(request.url);
  const leagueId = process.env.LEAGUE_ID;
  const asked = url.searchParams.get("season");
  if (!leagueId) return json({ error: "LEAGUE_ID env var is not set" }, 500);
  const creds = { leagueId, espnS2: process.env.ESPN_S2, swid: process.env.SWID };

  try {
    let season = Number(asked), league = null;
    if (!asked) ({ season, league } = await currentSeason(creds));
    if (!Number.isInteger(season) || season < FIRST_SEASON || season > 2100) {
      return json({ error: `season must be ${FIRST_SEASON} or later` }, 400);
    }
    league ??= await fetchLeague({ ...creds, season });
    const result = computeStandings(league);
    return json(result, 200, {
      // Cache at the edge for 5 minutes (1 while games are live); serve stale while refreshing.
      "Cache-Control": result.odds?.live
        ? "public, max-age=0, s-maxage=60, stale-while-revalidate=60"
        : "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
    });
  } catch (err) {
    return json({ error: err.message }, 502);
  }
}

function json(body, status, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}
