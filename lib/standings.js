// Playoff standings for a custom format:
//   division winners -> best records (wildcards) -> highest scorer(s) among the rest.
import { formatForSeason } from "./config.js";
import { buildBrackets } from "./bracket.js";
import { computeClinch } from "./clinch.js";
import { computeOdds, gameKey } from "./odds.js";
import { prepareScenarios } from "./scenarios.js";

const TB_LABELS = {
  h2h: "head-to-head",
  pointsFor: "points for",
  divisionRecord: "division record",
  pointsAgainst: "points against",
  coinFlip: "coin flip (team id)",
};

// opts.lite: seeds only (used thousands of times by the clinch scenarios).
// opts.trace(best, others): with lite, called each time the seeding picks the team with the
// most total points from a group (tiebreaks and the points wildcard): best is the one it
// picked. The scenarios engine uses it to see which comparisons decided the seeds.
export function computeStandings(league, format = formatForSeason(league.season), opts = {}) {
  const games = completedRegularSeason(league);
  const stats = buildStats(league.teams, games);
  const divById = new Map(league.divisions.map((d) => [d.id, d.name]));
  const ctx = { games, stats, format, trace: opts.trace ?? null };

  const teams = league.teams.map((t) => ({
    ...t,
    divisionName: divById.get(t.divisionId) ?? null,
    ...stats.get(t.id),
  }));

  // Division standings (each division ranked with tiebreakers).
  const divisionIds = [...new Set(teams.map((t) => t.divisionId))];
  // With the tracer only the places that decide seeds are ordered (each division's winner,
  // the record wildcards); the rest keep their order unranked, so no comparison is traced
  // that can't change a seed.
  const lazy = Boolean(ctx.trace && opts.lite);
  const divisions = divisionIds.map((id) => {
    const ranked = rankTeams(teams.filter((t) => t.divisionId === id), ctx, lazy ? 1 : Infinity);
    return { id, name: divById.get(id) ?? `Division ${id}`, teams: ranked };
  });
  const divWinners = divisions.map((d) => d.teams[0]);
  const winnerIds = new Set(divWinners.map((t) => t.id));

  // Record wildcards.
  const nRecord =
    format.recordWildcards === "rest"
      ? Math.max(0, (league.playoffTeamCount ?? 6) - divWinners.length - format.pointsWildcards)
      : format.recordWildcards;
  const others = rankTeams(teams.filter((t) => !winnerIds.has(t.id)), ctx, lazy ? nRecord : Infinity);
  const recordWC = others.slice(0, nRecord);
  const recordIds = new Set(recordWC.map((t) => t.id));

  // Points wildcards from whoever is left.
  const leftover = others.filter((t) => !recordIds.has(t.id));
  const byPoints = ctx.trace && opts.lite
    ? topByPoints(leftover, format.pointsWildcards, ctx.trace) // only the top matters in lite
    : [...leftover].sort((a, b) => b.pointsFor - a.pointsFor || b.pct - a.pct || a.id - b.id);
  const pointsWC = byPoints.slice(0, format.pointsWildcards);
  const pointsIds = new Set(pointsWC.map((t) => t.id));

  const tag = (list, via) => list.map((t) => ({ ...t, via }));
  let seeded;
  if (format.divisionWinnersTopSeeds) {
    seeded = [
      ...tag(rankTeams(divWinners, ctx), "Division winner"),
      ...tag(recordWC, "Best record"),
    ];
  } else {
    const viaOf = (t) => (winnerIds.has(t.id) ? "Division winner" : "Best record");
    seeded = rankTeams([...divWinners, ...recordWC], ctx).map((t) => ({ ...t, via: viaOf(t) }));
  }
  seeded = [...seeded, ...tag(pointsWC, "Most points")].map((t, i) => ({ ...t, seed: i + 1 }));
  if (opts.lite) {
    const lite = { seeds: seeded, divWinnerIds: winnerIds };
    // Full 1-12 order (seeds, then everyone else in standings order), as the brackets use it.
    if (opts.order) {
      const ids = new Set(seeded.map((t) => t.id));
      lite.order = [...seeded, ...rankTeams(teams, ctx).filter((t) => !ids.has(t.id))].map((t) => t.id);
    }
    return lite;
  }

  // Bubble: closest teams outside, in each race.
  const out = byPoints.filter((t) => !pointsIds.has(t.id));
  const lastRecord = recordWC[recordWC.length - 1];
  const lastPoints = pointsWC[pointsWC.length - 1];
  const bubble = {
    record: rankTeams(out, ctx)
      .slice(0, 3)
      .map((t) => ({ ...t, gamesBack: lastRecord ? gamesBack(lastRecord, t) : null })),
    points: out.slice(0, format.pointsWildcards ? 3 : 0).map((t) => ({
      ...t,
      pointsBack: lastPoints ? round(lastPoints.pointsFor - t.pointsFor) : null,
    })),
  };

  const overall = rankTeams(teams, ctx);
  const seedById = new Map(seeded.map((t) => [t.id, t]));
  const overallOut = overall.map((t) => ({
    ...t,
    seed: seedById.get(t.id)?.seed ?? null,
    via: seedById.get(t.id)?.via ?? null,
  }));

  const result = {
    leagueName: league.leagueName,
    season: league.season,
    currentWeek: league.currentWeek,
    weeksPlayed: Math.max(0, ...games.map((g) => g.week)),
    regularSeasonWeeks: league.regularSeasonWeeks,
    format: { ...format, recordWildcards: nRecord, divisions: divWinners.length },
    seeds: seeded,
    divisions,
    bubble,
    overall: overallOut,
  };
  // Adds bracket, toiletBowl and lastPlace.
  Object.assign(result, buildBrackets(league, result));
  result.clinch = computeClinch(league, format);
  // Simulated playoff odds while regular-season games remain (null after).
  const scenarios = prepareScenarios(league, format, { clinch: result.clinch });
  result.odds = computeOdds(league, format, { onSim: scenarios?.observe });
  // What each team needs this week, with chances from the same sims (null after the season).
  result.scenarios = scenarios && result.odds ? scenarios.finish() : null;
  // Every regular-season game, played or not, for the What if picker.
  result.schedule = regularSchedule(league);
  return result;
}

function regularSchedule(league) {
  const R = league.regularSeasonWeeks;
  return league.games
    .filter((g) => !g.playoff && (R == null || g.week <= R))
    .map((g) => ({
      key: gameKey(g), week: g.week, homeId: g.homeId, awayId: g.awayId,
      homePts: g.homePts, awayPts: g.awayPts, winner: g.winner,
    }));
}

// The k highest scorers, best first, each found with tracedMax.
function topByPoints(list, k, trace) {
  const rest = [...list];
  const out = [];
  while (out.length < k && rest.length) {
    const best = tracedMax(rest, trace);
    out.push(best);
    rest.splice(rest.indexOf(best), 1);
  }
  return out;
}

// The team with the most points (ties to the lower id, as the sort does), reported to the
// tracer with the group it was picked from: one record per outcome, whatever the order.
function tracedMax(list, trace) {
  let best = list[0];
  for (const t of list) if (t.pointsFor > best.pointsFor || (t.pointsFor === best.pointsFor && t.id < best.id)) best = t;
  if (list.length > 1) trace(best, list.filter((t) => t !== best));
  return best;
}

function completedRegularSeason(league) {
  return league.games.filter(
    (g) =>
      !g.playoff &&
      g.winner !== "UNDECIDED" &&
      (league.regularSeasonWeeks == null || g.week <= league.regularSeasonWeeks)
  );
}

function buildStats(teams, games) {
  const divOf = new Map(teams.map((t) => [t.id, t.divisionId]));
  const s = new Map(
    teams.map((t) => [
      t.id,
      { wins: 0, losses: 0, ties: 0, pointsFor: 0, pointsAgainst: 0, divW: 0, divL: 0, divT: 0 },
    ])
  );
  for (const g of games) {
    const h = s.get(g.homeId);
    const a = s.get(g.awayId);
    if (!h || !a) continue;
    h.pointsFor += g.homePts;
    h.pointsAgainst += g.awayPts;
    a.pointsFor += g.awayPts;
    a.pointsAgainst += g.homePts;
    const inDiv = divOf.get(g.homeId) === divOf.get(g.awayId);
    if (g.winner === "HOME") {
      h.wins++; a.losses++;
      if (inDiv) { h.divW++; a.divL++; }
    } else if (g.winner === "AWAY") {
      a.wins++; h.losses++;
      if (inDiv) { a.divW++; h.divL++; }
    } else {
      h.ties++; a.ties++;
      if (inDiv) { h.divT++; a.divT++; }
    }
  }
  for (const v of s.values()) {
    v.pointsFor = round(v.pointsFor);
    v.pointsAgainst = round(v.pointsAgainst);
    v.pct = pct(v.wins, v.losses, v.ties);
    v.divPct = pct(v.divW, v.divL, v.divT);
  }
  return s;
}

// Rank a list of teams: win % first, then tiebreakers for tied groups.
// limit: only the first `limit` places are ordered; the rest follow, unranked.
export function rankTeams(list, ctx, limit = Infinity) {
  const sorted = [...list].sort((a, b) => b.pct - a.pct);
  const out = [];
  let i = 0;
  while (i < sorted.length) {
    if (out.length >= limit) { out.push(...sorted.slice(i)); break; }
    let j = i;
    while (j < sorted.length && sorted[j].pct === sorted[i].pct) j++;
    out.push(...breakTie(sorted.slice(i, j), ctx, limit - out.length));
    i = j;
  }
  return out;
}

// Order a group tied on win %. Picks the best team, removes it, and starts over
// with the rest, so a 3-way tie is re-evaluated as a 2-way tie after one team is placed.
function breakTie(group, ctx, need = Infinity) {
  if (group.length === 1) return [{ ...group[0], tiebreak: null }];
  const remaining = [...group];
  const out = [];
  while (remaining.length) {
    if (out.length >= need) { out.push(...remaining.map((t) => ({ ...t, tiebreak: null }))); break; }
    if (remaining.length === 1) {
      out.push({ ...remaining[0], tiebreak: null });
      break;
    }
    const { team, decidedBy } = pickBest(remaining, ctx);
    out.push({ ...team, tiebreak: decidedBy, tiedWith: remaining.length - 1 });
    remaining.splice(remaining.findIndex((t) => t.id === team.id), 1);
  }
  return out;
}

function pickBest(group, ctx) {
  let candidates = group;
  let decidedBy = null;
  let narrowed = true;
  // Whenever a tiebreaker eliminates someone, restart from the first tiebreaker
  // with the smaller group (NFL-style).
  while (candidates.length > 1 && narrowed) {
    narrowed = false;
    for (const tb of ctx.format.tiebreakers) {
      if (tb === "pointsFor" && ctx.trace) {
        // Same answer as the values below; the tracer sees which team led the group.
        candidates = [tracedMax(candidates, ctx.trace)];
        decidedBy = tb;
        narrowed = true;
        break;
      }
      const vals = tbValues(tb, candidates, ctx);
      if (!vals) continue; // tiebreaker doesn't apply to this group
      const best = Math.max(...vals);
      const next = candidates.filter((_, k) => vals[k] === best);
      if (next.length < candidates.length) {
        candidates = next;
        decidedBy = tb;
        narrowed = true;
        break;
      }
    }
  }
  if (candidates.length > 1) {
    candidates = [...candidates].sort((a, b) => a.id - b.id);
    decidedBy = "coinFlip";
  }
  return { team: candidates[0], decidedBy: TB_LABELS[decidedBy] ?? decidedBy };
}

function tbValues(tb, group, ctx) {
  switch (tb) {
    case "h2h":
      return h2hValues(group, ctx.games);
    case "pointsFor":
      return group.map((t) => t.pointsFor);
    case "pointsAgainst":
      return group.map((t) => -t.pointsAgainst);
    case "divisionRecord": {
      const div = group[0].divisionId;
      if (!group.every((t) => t.divisionId === div)) return null;
      return group.map((t) => t.divPct);
    }
    default:
      return null;
  }
}

// Head-to-head win % among the tied teams. Only used when every tied team
// has played at least one game against the others.
function h2hValues(group, games) {
  const ids = new Set(group.map((t) => t.id));
  const rec = new Map(group.map((t) => [t.id, { w: 0, l: 0, t: 0 }]));
  for (const g of games) {
    if (!ids.has(g.homeId) || !ids.has(g.awayId)) continue;
    const h = rec.get(g.homeId);
    const a = rec.get(g.awayId);
    if (g.winner === "HOME") { h.w++; a.l++; }
    else if (g.winner === "AWAY") { a.w++; h.l++; }
    else { h.t++; a.t++; }
  }
  const played = group.map((t) => {
    const r = rec.get(t.id);
    return r.w + r.l + r.t;
  });
  if (played.some((n) => n === 0)) return null;
  return group.map((t) => {
    const r = rec.get(t.id);
    return pct(r.w, r.l, r.t);
  });
}

function pct(w, l, t) {
  const g = w + l + t;
  return g ? (w + 0.5 * t) / g : 0;
}

function gamesBack(leader, t) {
  return ((leader.wins - t.wins) + (t.losses - leader.losses)) / 2;
}

function round(n) {
  return Math.round(n * 100) / 100;
}
