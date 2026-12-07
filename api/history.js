// Vercel serverless function: GET /api/history
// Every franchise's season-by-season history, 2016 to the current season (lib/season.js).
// Env vars: as /api/league, plus ORG_NAMES (JSON map of team id -> owner nickname).
import { fetchLeague } from "../lib/espn.js";
import { computeStandings } from "../lib/standings.js";
import { buildHistory, parseOrgNames } from "../lib/history.js";
import { isAuthed } from "../lib/auth.js";
import { currentSeason } from "../lib/season.js";
import { FIRST_SEASON } from "../lib/config.js";

// Finished seasons never change, so keep them for the life of the function instance.
const finished = new Map();

export async function GET(request) {
  if (!(await isAuthed(request))) return json({ error: "Password required" }, 401, { "Cache-Control": "no-store" });
  const leagueId = process.env.LEAGUE_ID;
  if (!leagueId) return json({ error: "LEAGUE_ID env var is not set" }, 500);
  const creds = { leagueId, espnS2: process.env.ESPN_S2, swid: process.env.SWID };

  try {
    const { season: latest, league: latestLeague } = await currentSeason(creds);
    const years = [];
    for (let y = FIRST_SEASON; y <= latest; y++) years.push(y);
    const all = await Promise.all(years.map(async (season) => {
      if (finished.has(season)) return [season, finished.get(season)];
      const league = season === latest && latestLeague ? latestLeague : await fetchLeague({ ...creds, season });
      const standings = computeStandings(league);
      const entry = { standings, league };
      const over = standings.bracket?.champion && (standings.lastPlace?.basis === "toilet" || standings.lastPlace?.basis === "record");
      if (over) finished.set(season, entry);
      return [season, entry];
    }));
    return json({ current: latest, ...buildHistory(Object.fromEntries(all), parseOrgNames(process.env.ORG_NAMES)) }, 200, {
      // Private: owner nicknames are in here. The browser may reuse it for 5 minutes.
      "Cache-Control": "private, max-age=300",
    });
  } catch (err) {
    return json({ error: err.message }, 502);
  }
}

function json(body, status, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
}
