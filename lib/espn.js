// Fetches and normalizes league data from ESPN's (unofficial) fantasy API.
const BASE = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl";
const VIEWS = ["mTeam", "mSettings", "mMatchupScore", "mStatus"];

export async function fetchLeague({ leagueId, season, espnS2, swid }) {
  const qs = VIEWS.map((v) => `view=${v}`).join("&");
  const url = `${BASE}/seasons/${season}/segments/0/leagues/${leagueId}?${qs}`;
  const headers = { Accept: "application/json" };
  if (espnS2 && swid) headers.Cookie = `espn_s2=${espnS2}; SWID=${swid}`;

  const res = await fetch(url, { headers });
  const text = await res.text();
  if (!res.ok) {
    const hint =
      res.status === 401 || res.status === 403
        ? " (private league: check ESPN_S2 and SWID)"
        : "";
    throw new Error(`ESPN returned ${res.status}${hint}`);
  }
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("ESPN did not return JSON (cookies may be expired)");
  }
  return normalize(raw);
}

// Turn ESPN's raw payload into a small, stable shape the rest of the app uses.
const clean = (s) => (s ?? "").replace(/\s+/g, " ").trim();

export function normalize(raw) {
  const sched = raw.settings?.scheduleSettings ?? {};
  const members = new Map((raw.members ?? []).map((m) => [m.id, m]));

  const divisions = (sched.divisions ?? []).map((d) => ({ id: d.id, name: clean(d.name) }));

  const teams = (raw.teams ?? []).map((t) => {
    const owner = members.get(t.primaryOwner ?? t.owners?.[0]);
    return {
      id: t.id,
      name: clean(t.name ?? `${t.location ?? ""} ${t.nickname ?? ""}`),
      abbrev: t.abbrev,
      logo: t.logo ?? null,
      owner: owner ? clean(`${owner.firstName ?? ""} ${owner.lastName ?? ""}`) || owner.displayName : null,
      divisionId: t.divisionId ?? 0,
    };
  });

  const regularSeasonWeeks = sched.matchupPeriodCount ?? null;

  const games = (raw.schedule ?? [])
    .filter((g) => g.away && g.home) // skip byes
    .map((g) => ({
      week: g.matchupPeriodId,
      homeId: g.home.teamId,
      awayId: g.away.teamId,
      homePts: g.home.totalPoints ?? 0,
      awayPts: g.away.totalPoints ?? 0,
      winner: g.winner, // HOME | AWAY | TIE | UNDECIDED
      playoff: (g.playoffTierType ?? "NONE") !== "NONE",
    }));

  return {
    leagueName: raw.settings?.name ?? "League",
    season: raw.seasonId,
    currentWeek: raw.status?.currentMatchupPeriod ?? null,
    regularSeasonWeeks,
    playoffTeamCount: sched.playoffTeamCount ?? null,
    divisions,
    teams,
    games,
  };
}
