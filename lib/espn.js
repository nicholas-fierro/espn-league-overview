// Fetches and normalizes league data from ESPN's (unofficial) fantasy API.
import { proxiedLogo } from "../api/logo.js";
const BASE = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl";
const VIEWS = ["mTeam", "mSettings", "mMatchupScore", "mStatus"];

export async function fetchLeague({ leagueId, season, espnS2, swid }) {
  const qs = VIEWS.map((v) => `view=${v}`).join("&");
  // Seasons before 2018 only exist on ESPN's leagueHistory endpoint (returns an array).
  const url =
    season < 2018
      ? `${BASE}/leagueHistory/${leagueId}?seasonId=${season}&${qs}`
      : `${BASE}/seasons/${season}/segments/0/leagues/${leagueId}?${qs}`;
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
  if (Array.isArray(raw)) raw = raw[0];
  if (!raw) throw new Error(`ESPN has no data for ${season}`);
  return normalize(raw);
}

// Turn ESPN's raw payload into a small, stable shape the rest of the app uses.
const clean = (s) => (s ?? "").replace(/\s+/g, " ").trim();

// ESPN leaves totalPoints at 0 until a week is final; a week in progress has its running
// score in totalPointsLive. A game is live once either side has points and no winner yet.
const isLive = (g) => (!g.winner || g.winner === "UNDECIDED") && Boolean(g.home?.totalPointsLive || g.away?.totalPointsLive);
const pts = (side, live) => (live ? side.totalPointsLive : side.totalPoints) ?? 0;
const proj = (side) => (typeof side.totalProjectedPointsLive === "number" ? Math.round(side.totalProjectedPointsLive * 100) / 100 : null);

export function normalize(raw) {
  const sched = raw.settings?.scheduleSettings ?? {};

  const divisions = (sched.divisions ?? []).map((d) => ({ id: d.id, name: clean(d.name) }));

  const teams = (raw.teams ?? []).map((t) => {
    return {
      id: t.id,
      name: clean(t.name ?? `${t.location ?? ""} ${t.nickname ?? ""}`),
      abbrev: t.abbrev,
      logo: t.logo ? proxiedLogo(t.logo) : null,
      divisionId: t.divisionId ?? 0,
    };
  });

  const regularSeasonWeeks = sched.matchupPeriodCount ?? null;

  const games = (raw.schedule ?? [])
    .filter((g) => g.away && g.home) // skip byes
    .map((g) => {
      const live = isLive(g);
      return {
        week: g.matchupPeriodId,
        homeId: g.home.teamId,
        awayId: g.away.teamId,
        homePts: pts(g.home, live),
        awayPts: pts(g.away, live),
        winner: g.winner, // HOME | AWAY | TIE | UNDECIDED
        playoff: (g.playoffTierType ?? "NONE") !== "NONE",
        tier: g.playoffTierType ?? "NONE",
        // A game in progress: ESPN's projected finals (equal to the score once a team
        // has nobody left to play). Absent for finished and unstarted games.
        ...(live && { homeProj: proj(g.home), awayProj: proj(g.away) }),
      };
    });

  // Every team's score in every week, byes included. The league settles its playoff
  // bracket and Sacko Bowl itself from these scores, whoever ESPN paired them with.
  const weekScores = [];
  const decidedWeeks = new Set();
  for (const g of raw.schedule ?? []) {
    for (const side of ["home", "away"]) {
      if (g[side]) weekScores.push({ week: g.matchupPeriodId, teamId: g[side].teamId, pts: pts(g[side], isLive(g)) });
    }
    if (g.home && g.away && g.winner && g.winner !== "UNDECIDED") decidedWeeks.add(g.matchupPeriodId);
  }

  return {
    leagueName: raw.settings?.name ?? "League",
    season: raw.seasonId,
    currentWeek: raw.status?.currentMatchupPeriod ?? null,
    regularSeasonWeeks,
    playoffTeamCount: sched.playoffTeamCount ?? null,
    divisions,
    teams,
    games,
    weekScores,
    decidedWeeks: [...decidedWeeks].sort((a, b) => a - b),
  };
}

// ---------- one week's lineups (box scores) ----------
// ESPN keeps lineups for every season: from 2018 the full roster with lineup slots,
// before that only the starters, with no slot (we fall back to the player's position).
const SLOT = { 0: "QB", 2: "RB", 4: "WR", 6: "TE", 16: "D/ST", 17: "K", 23: "FLEX", 20: "Bench", 21: "IR" };
const POS = { 1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "D/ST" };
const ORDER = ["QB", "RB", "WR", "TE", "FLEX", "D/ST", "K"];

export async function fetchWeek({ leagueId, season, week, espnS2, swid }) {
  const q = `view=mMatchupScore&view=mBoxscore&scoringPeriodId=${week}`;
  const url = season < 2018
    ? `${BASE}/leagueHistory/${leagueId}?seasonId=${season}&${q}`
    : `${BASE}/seasons/${season}/segments/0/leagues/${leagueId}?${q}`;
  const headers = { Accept: "application/json" };
  if (espnS2 && swid) headers.Cookie = `espn_s2=${espnS2}; SWID=${swid}`;
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`ESPN returned ${res.status}`);
  let raw = await res.json();
  if (Array.isArray(raw)) raw = raw[0];
  if (!raw) throw new Error(`ESPN has no data for ${season}`);
  return normalizeWeek(raw, week);
}

export function normalizeWeek(raw, week) {
  const teams = {};
  for (const g of raw.schedule ?? []) {
    if (g.matchupPeriodId !== week) continue;
    for (const side of [g.home, g.away]) {
      if (!side) continue;
      const full = side.rosterForCurrentScoringPeriod?.entries;
      const entries = full ?? side.rosterForMatchupPeriod?.entries ?? [];
      const players = entries.map((e) => {
        const p = e.playerPoolEntry?.player ?? {};
        const pos = POS[p.defaultPositionId] ?? "";
        const slot = full ? SLOT[e.lineupSlotId] ?? pos : pos; // pre-2018: starters only, no slots
        return {
          // No NFL team: ESPN only knows a player's latest team, not the one he played for then.
          slot, pos, name: clean(p.fullName),
          pts: Math.round((e.playerPoolEntry?.appliedStatTotal ?? 0) * 100) / 100,
        };
      });
      const rank = (x) => (ORDER.indexOf(x.slot) + 1 || 99);
      const starters = players.filter((x) => x.slot !== "Bench" && x.slot !== "IR").sort((a, b) => rank(a) - rank(b));
      const bench = players.filter((x) => x.slot === "Bench" || x.slot === "IR").sort((a, b) => b.pts - a.pts);
      teams[side.teamId] = {
        total: side.totalPoints ?? 0,
        starters, bench,
        hasBench: Boolean(full),
      };
    }
  }
  return { season: raw.seasonId, week, teams };
}
