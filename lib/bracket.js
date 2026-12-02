// The league runs both of its brackets itself, from each team's score that week,
// no matter who ESPN actually paired them with. The two mirror each other:
//
//   Playoffs (seeds 1-6)          Toilet bowl (seeds 7-12, losers advance)
//   wk1: 4 v 5, 3 v 6             wk1: 8 v 9, 7 v 10
//   wk2: 1 v W(4/5), 2 v W(3/6)   wk2: 12 v L(8/9), 11 v L(7/10)
//   wk3: final -> champion        wk3: final -> loser is last place
//
// From 2025 both brackets reseed after the first round (format.reseed). Playoffs: the
// 1 seed plays the lowest seed left, the 2 seed the other. Toilet bowl, mirrored: the
// 12 seed plays the best seed still sinking, the 11 seed the other.
//
// Checked against the league's own records for 2016-2025 (champions and last place).
import { LAST_PLACE_OVERRIDES, formatForSeason } from "./config.js";

const PLAYOFF = { mode: "winners", left: { bye: 1, wc: [4, 5] }, right: { bye: 2, wc: [3, 6] } };
const TOILET = { mode: "losers", left: { bye: 12, wc: [8, 9] }, right: { bye: 11, wc: [7, 10] } };

export function buildBrackets(league, standings) {
  const out = { bracket: null, toiletBowl: null, lastPlace: null };
  const R = league.regularSeasonWeeks;
  const ordered = playoffOrder(standings);
  const teamCount = standings.overall.length;

  if (R && league.playoffTeamCount === 6 && ordered.length === 12) {
    const weeks = [R + 1, R + 2, R + 3];
    const score = new Map(league.weekScores.map((s) => [`${s.week}|${s.teamId}`, s.pts]));
    const decided = new Set(league.decidedWeeks);
    const ctx = { weeks, score, decided, seedTeam: (n) => ordered[n - 1] };
    const reseed = Boolean(formatForSeason(league.season).reseed);
    out.bracket = play({ ...PLAYOFF, reseed }, ctx);
    out.toiletBowl = play({ ...TOILET, reseed }, ctx);
  }

  const override = LAST_PLACE_OVERRIDES[league.season];
  if (override && standings.overall.some((t) => t.id === override.teamId)) {
    out.lastPlace = { id: override.teamId, basis: "record", note: override.note };
  } else if (out.toiletBowl?.result) {
    out.lastPlace = { id: out.toiletBowl.result.id, basis: "toilet" };
  } else if (teamCount && standings.weeksPlayed) {
    out.lastPlace = { id: standings.overall[teamCount - 1].id, basis: "standings" };
  }
  return out;
}

// Seeds 1-6 from the playoff picture, then everyone else in standings order (7-12).
function playoffOrder(standings) {
  const ids = new Set(standings.seeds.map((t) => t.id));
  return [...standings.seeds, ...standings.overall.filter((t) => !ids.has(t.id))];
}

function play(spec, { weeks, score, decided, seedTeam }) {
  const losers = spec.mode === "losers";
  const seedOf = new Map();
  for (let n = 1; n <= 12; n++) seedOf.set(seedTeam(n).id, n);
  const pts = (w, t) => score.get(`${w}|${t.id}`) ?? null;

  // Play one game in week w. Returns the match for display and who moves on.
  const game = (w, a, b, round) => {
    const teams = [a, b].map((t) => t && {
      id: t.id, seed: seedOf.get(t.id), name: t.name, abbrev: t.abbrev, logo: t.logo,
      score: null, won: null, advanced: null,
    });
    const match = { round, week: w, teams, status: "upcoming" };
    if (!a || !b) return { match, next: null };
    const [pa, pb] = [pts(w, a), pts(w, b)];
    if (pa == null || pb == null || (!pa && !pb)) return { match, next: null };
    teams[0].score = pa;
    teams[1].score = pb;
    if (!decided.has(w)) { match.status = "live"; return { match, next: null }; }
    match.status = "final";
    // Ties go to the better (lower-numbered) seed.
    const aWins = pa > pb || (pa === pb && seedOf.get(a.id) < seedOf.get(b.id));
    teams[0].won = aWins;
    teams[1].won = !aWins;
    const aMoves = losers ? !aWins : aWins;
    teams[0].advanced = aMoves;
    teams[1].advanced = !aMoves;
    return { match, next: aMoves ? a : b };
  };

  let w1 = [spec.left, spec.right].map(({ wc }) => game(weeks[0], seedTeam(wc[0]), seedTeam(wc[1]), "wildcard"));
  // Reseeding: once both first-round games are in, the left bye (1, or 12 in the toilet
  // bowl) takes the team furthest from it in seed: the highest number in the playoffs,
  // the lowest in the toilet bowl. Swap the first-round games' sides so the bracket
  // lines still lead to the right game.
  if (spec.reseed && w1.every((r) => r.next)) {
    const [a, b] = w1.map((r) => seedOf.get(r.next.id));
    if (losers ? a > b : a < b) w1 = [w1[1], w1[0]];
  }
  const half = ({ bye }, r1) => {
    const r2 = game(weeks[1], seedTeam(bye), r1.next, "semifinal");
    return { wildcard: r1.match, semifinal: r2.match, next: r2.next };
  };
  const left = half(spec.left, w1[0]);
  const right = half(spec.right, w1[1]);
  const fin = game(weeks[2], left.next, right.next, "final");
  const result = fin.next ? fin.match.teams.find((t) => t.id === fin.next.id) : null;

  const anyScores = [left.wildcard, right.wildcard].some((m) => m.status !== "upcoming");
  return {
    mode: spec.mode,
    reseed: Boolean(spec.reseed),
    kind: anyScores ? "actual" : "projected",
    weeks,
    left: { wildcard: left.wildcard, semifinal: left.semifinal },
    right: { wildcard: right.wildcard, semifinal: right.semifinal },
    final: fin.match,
    result, // champion (playoffs) or last place (toilet bowl)
    champion: losers ? undefined : result,
  };
}
