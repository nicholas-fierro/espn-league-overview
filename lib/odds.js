// Playoff odds: play out the rest of the regular season many times and seed each finish
// with the league's real rules (computeStandings), counting where every team lands.
//
// Score model, per team: a normal draw around its average weekly score this season,
// pulled toward the league average as if it had SHRINK more average weeks (12 games
// is a small sample, so a hot or cold start is partly luck), with the team's own
// week-to-week spread, never under MIN_SD. Scores never go below zero.
//
// The random sequence is seeded from the scores played so far, so the same data
// always gives the same odds (no jitter between reloads), and a what-if with picks
// shares its draws with the baseline: only the picked games differ.
import { computeStandings } from "./standings.js";

export const SIMS = 20000;
const SHRINK = 4;
const MIN_SD = 20;
const MAX_SIMS = 50000;

// Key for one regular-season game, stable across requests: "week-homeId-awayId".
export const gameKey = (g) => `${g.week}-${g.homeId}-${g.awayId}`;

// picks: { [gameKey]: "HOME" | "AWAY" } forces those winners (scores are still drawn,
// then swapped if needed, so the winner keeps a realistic score).
export function computeOdds(league, format, { sims = SIMS, picks = {} } = {}) {
  const R = league.regularSeasonWeeks;
  if (!R) return null;
  const isReg = (g) => !g.playoff && g.week <= R;
  const remaining = league.games.filter((g) => isReg(g) && g.winner === "UNDECIDED");
  if (!remaining.length) return null;
  const done = league.games.filter((g) => isReg(g) && g.winner !== "UNDECIDED");

  const scores = new Map(league.teams.map((t) => [t.id, []]));
  for (const g of done) {
    scores.get(g.homeId)?.push(g.homePts);
    scores.get(g.awayId)?.push(g.awayPts);
  }
  const all = [...scores.values()].flat();
  if (!all.length) return null;
  const leagueMean = mean(all);
  const model = new Map(
    [...scores].map(([id, s]) => [id, {
      mu: (sum(s) + leagueMean * SHRINK) / (s.length + SHRINK),
      sd: Math.max(MIN_SD, s.length > 1 ? stdev(s) : MIN_SD),
    }])
  );

  const n = Math.min(MAX_SIMS, Math.max(1, Math.floor(sims)));
  const rand = mulberry32(hash(all.map((p) => Math.round(p * 100)).join(",")));
  const normal = () => Math.sqrt(-2 * Math.log(rand() || 1e-12)) * Math.cos(2 * Math.PI * rand());

  const nSeeds = league.playoffTeamCount ?? 6;
  const counts = new Map(league.teams.map((t) => [t.id, { playoff: 0, bye: 0, division: 0, seeds: Array(nSeeds).fill(0) }]));
  for (let r = 0; r < n; r++) {
    const sim = remaining.map((g) => {
      const h = model.get(g.homeId), a = model.get(g.awayId);
      let hp = Math.max(0, h.mu + normal() * h.sd);
      let ap = Math.max(0, a.mu + normal() * a.sd);
      const pick = picks[gameKey(g)];
      if (pick && (pick === "HOME") !== (hp > ap)) [hp, ap] = [ap, hp];
      if (pick && hp === ap) pick === "HOME" ? (hp += 0.01) : (ap += 0.01);
      return { ...g, homePts: hp, awayPts: ap, winner: hp > ap ? "HOME" : ap > hp ? "AWAY" : "TIE" };
    });
    const res = computeStandings({ ...league, games: [...done, ...sim] }, format, { lite: true });
    for (const t of res.seeds) {
      const c = counts.get(t.id);
      c.playoff++;
      if (t.seed <= nSeeds) c.seeds[t.seed - 1]++;
      if (t.seed <= 2) c.bye++;
      if (res.divWinnerIds.has(t.id)) c.division++;
    }
  }

  const frac = (x) => Math.round((x / n) * 10000) / 10000;
  const teams = {};
  for (const [id, c] of counts) {
    teams[id] = { playoff: frac(c.playoff), bye: frac(c.bye), division: frac(c.division), seeds: c.seeds.map(frac) };
  }
  return {
    sims: n,
    weeksLeft: new Set(remaining.map((g) => g.week)).size,
    remaining: remaining.map((g) => ({ key: gameKey(g), week: g.week, homeId: g.homeId, awayId: g.awayId })),
    teams,
  };
}

// "13-4-5:AWAY,13-3-1:AWAY" -> { "13-4-5": "AWAY", ... }; ignores anything malformed.
export function parsePicks(s) {
  const out = {};
  for (const part of String(s ?? "").split(",").slice(0, 64)) {
    const m = part.match(/^(\d{1,2}-\d{1,3}-\d{1,3}):(HOME|AWAY)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

function sum(a) { let s = 0; for (const x of a) s += x; return s; }
function mean(a) { return sum(a) / a.length; }
function stdev(a) {
  const m = mean(a);
  let s = 0;
  for (const x of a) s += (x - m) ** 2;
  return Math.sqrt(s / (a.length - 1));
}
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}
function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
