// Vercel serverless function: GET /api/week?season=2025&week=3
// Every team's lineup and points for one week (for the matchup view in the team pop-up).
import { fetchWeek } from "../lib/espn.js";
import { isAuthed } from "../lib/auth.js";
import { currentSeason } from "../lib/season.js";
import { FIRST_SEASON } from "../lib/config.js";

export async function GET(request) {
  if (!(await isAuthed(request))) return json({ error: "Password required" }, 401, { "Cache-Control": "no-store" });
  const url = new URL(request.url);
  const leagueId = process.env.LEAGUE_ID;
  const season = Number(url.searchParams.get("season"));
  const week = Number(url.searchParams.get("week"));
  if (!leagueId) return json({ error: "LEAGUE_ID env var is not set" }, 500);
  if (!Number.isInteger(season) || season < FIRST_SEASON || season > 2100) return json({ error: `season must be ${FIRST_SEASON} or later` }, 400);
  if (!Number.isInteger(week) || week < 1 || week > 25) return json({ error: "week must be 1-25" }, 400);

  try {
    const creds = { leagueId, espnS2: process.env.ESPN_S2, swid: process.env.SWID };
    const data = await fetchWeek({ ...creds, season, week });
    // Past seasons never change; the current season's weeks can still be live.
    const latest = await currentSeason(creds).then((c) => c.season, () => Infinity);
    const ttl = season < latest ? 86400 : 120;
    return json(data, 200, { "Cache-Control": `public, max-age=0, s-maxage=${ttl}, stale-while-revalidate=${ttl * 2}` });
  } catch (err) {
    return json({ error: err.message }, 502);
  }
}

function json(body, status, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
}
