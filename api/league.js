// Vercel serverless function: GET /api/league?season=2026
// Env vars: LEAGUE_ID (required), ESPN_S2 + SWID (private leagues), SEASON (optional default)
import { fetchLeague } from "../lib/espn.js";
import { computeStandings } from "../lib/standings.js";

export async function GET(request) {
  const url = new URL(request.url);
  const leagueId = process.env.LEAGUE_ID;
  const season = Number(
    url.searchParams.get("season") || process.env.SEASON || new Date().getFullYear()
  );

  if (!leagueId) return json({ error: "LEAGUE_ID env var is not set" }, 500);
  if (!Number.isInteger(season) || season < 2018 || season > 2100) {
    return json({ error: "season must be 2018 or later" }, 400);
  }

  try {
    const league = await fetchLeague({
      leagueId,
      season,
      espnS2: process.env.ESPN_S2,
      swid: process.env.SWID,
    });
    return json(computeStandings(league), 200, {
      // Cache at the edge for 5 minutes; serve stale while refreshing.
      "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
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
