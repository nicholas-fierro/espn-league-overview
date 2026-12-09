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
// then swapped if needed, so the winner keeps a realistic score). A pick may also name a
// regular-season game already played: its result is changed with the same rule
// (forceWinner), while the score model and the random sequence still come from the real
// scores, so a what-if shares its draws with the baseline.
//
// A game in progress (points on the board, no winner yet) is played out from its live
// score: each side adds what it has left, centred on ESPN's projection for its players
// still to play, with the team's spread scaled down by how much of its projection is
// left. A side with nobody left keeps its score. When any game is live the result also
// carries `kickoff`, the same sims with every live score ignored (as the week looked at
// kickoff), so the page can show how far the live scores have moved each team.
//
// onSim(games): called with each sim's remaining games, settled (scores and winners), in the
// run the result reports (live scores included). The scenarios engine counts its paths here,
// so its chances come from the very same sims as the odds.
export function computeOdds(league, format, { sims = SIMS, picks = {}, onSim = null } = {}) {
  const live = runOdds(league, format, { sims, picks, useLive: true, onSim });
  if (!live || !live.live) return live;
  const k = runOdds(league, format, { sims, picks, useLive: false });
  const kickoff = {};
  for (const [id, t] of Object.entries(k.teams)) kickoff[id] = { playoff: t.playoff, bye: t.bye, division: t.division };
  return { ...live, kickoff };
}

// Per team: the weekly score model the sims draw from (mean shrunk toward the league
// average, the team's own spread, never under MIN_SD). Null before any game is played.
export function scoreModel(league) {
  const R = league.regularSeasonWeeks;
  const done = league.games.filter((g) => !g.playoff && (R == null || g.week <= R) && g.winner !== "UNDECIDED");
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
  return { model, all };
}

function runOdds(league, format, { sims, picks, useLive, onSim = null }) {
  const R = league.regularSeasonWeeks;
  if (!R) return null;
  const isReg = (g) => !g.playoff && g.week <= R;
  const remaining = league.games.filter((g) => isReg(g) && g.winner === "UNDECIDED");
  if (!remaining.length) return null;
  const done = league.games.filter((g) => isReg(g) && g.winner !== "UNDECIDED");
  // Played games as the picks would have them (the score model still reads the real ones).
  const doneAsPicked = done.map((g) => forceWinner(g, picks[gameKey(g)]));
  const isStarted = (g) => Boolean(g.homePts || g.awayPts);
  const anyLive = remaining.some(isStarted);

  const sm = scoreModel(league);
  if (!sm) return null;
  const { model, all } = sm;

  // One side's final score from a standard normal draw z.
  const fresh = (m, z) => Math.max(0, m.mu + z * m.sd);
  const fromLive = (m, now, proj, z) => {
    if (proj == null) return Math.max(now, m.mu + z * m.sd); // no projection: at least what it has
    const left = Math.max(0, proj - now);
    if (!left) return now;
    const share = proj > 0 ? Math.min(1, left / proj) : 1;
    return now + Math.max(0, left + z * m.sd * Math.sqrt(share));
  };

  // The week being played: stakes (odds if a team wins or loses it) are counted for it.
  const thisWeek = Math.min(...remaining.map((g) => g.week));
  const nowGames = remaining.map((g, i) => [g, i]).filter(([g]) => g.week === thisWeek);

  const n = Math.min(MAX_SIMS, Math.max(1, Math.floor(sims)));
  const rand = mulberry32(hash(all.map((p) => Math.round(p * 100)).join(",")));
  const normal = () => Math.sqrt(-2 * Math.log(rand() || 1e-12)) * Math.cos(2 * Math.PI * rand());

  const nSeeds = league.playoffTeamCount ?? 6;
  const counts = new Map(league.teams.map((t) => [t.id, { playoff: 0, bye: 0, division: 0, seeds: Array(nSeeds).fill(0) }]));
  // Per team, this week: sims won, and playoff/bye finishes split by won or lost.
  const cond = new Map(league.teams.map((t) => [t.id, { won: 0, inW: 0, inL: 0, byeW: 0, byeL: 0 }]));
  for (let r = 0; r < n; r++) {
    const sim = remaining.map((g) => {
      const h = model.get(g.homeId), a = model.get(g.awayId);
      // Always two draws per game, so live and kickoff runs share their random numbers.
      const zh = normal(), za = normal();
      const started = useLive && isStarted(g);
      let hp = started ? fromLive(h, g.homePts, g.homeProj, zh) : fresh(h, zh);
      let ap = started ? fromLive(a, g.awayPts, g.awayProj, za) : fresh(a, za);
      const pick = picks[gameKey(g)];
      if (pick) return forceWinner({ ...g, homePts: hp, awayPts: ap }, pick);
      return { ...g, homePts: hp, awayPts: ap, winner: hp > ap ? "HOME" : ap > hp ? "AWAY" : "TIE" };
    });
    if (onSim && useLive) onSim(sim);
    const res = computeStandings({ ...league, games: [...doneAsPicked, ...sim] }, format, { lite: true });
    const inIds = new Set(), byeIds = new Set();
    for (const t of res.seeds) {
      const c = counts.get(t.id);
      c.playoff++;
      inIds.add(t.id);
      if (t.seed <= nSeeds) c.seeds[t.seed - 1]++;
      if (t.seed <= 2) { c.bye++; byeIds.add(t.id); }
      if (res.divWinnerIds.has(t.id)) c.division++;
    }
    for (const [g, i] of nowGames) {
      const w = sim[i].winner;
      for (const [id, won] of [[g.homeId, w === "HOME"], [g.awayId, w === "AWAY"]]) {
        const c = cond.get(id);
        if (won) { c.won++; c.inW += inIds.has(id); c.byeW += byeIds.has(id); }
        else { c.inL += inIds.has(id); c.byeL += byeIds.has(id); }
      }
    }
  }

  const frac = (x, of = n) => (of ? Math.round((x / of) * 10000) / 10000 : null);
  const teams = {};
  for (const [id, c] of counts) {
    teams[id] = { playoff: frac(c.playoff), bye: frac(c.bye), division: frac(c.division), seeds: c.seeds.map((x) => frac(x)) };
  }
  // A side's stakes: playoff and bye odds if it wins this week's game, and if it doesn't
  // (null when the sims never saw that outcome, e.g. a game already out of reach).
  const stakes = (id) => {
    const c = cond.get(id), lost = n - c.won;
    return { win: frac(c.won), ifWin: { playoff: frac(c.inW, c.won), bye: frac(c.byeW, c.won) }, ifLose: { playoff: frac(c.inL, lost), bye: frac(c.byeL, lost) } };
  };
  return {
    sims: n,
    weeksLeft: new Set(remaining.map((g) => g.week)).size,
    live: useLive && anyLive,
    remaining: remaining.map((g) => {
      const out = { key: gameKey(g), week: g.week, homeId: g.homeId, awayId: g.awayId };
      if (g.week !== thisWeek) return out;
      if (isStarted(g)) Object.assign(out, { homePts: g.homePts, awayPts: g.awayPts, homeProj: g.homeProj ?? null, awayProj: g.awayProj ?? null });
      return { ...out, home: stakes(g.homeId), away: stakes(g.awayId) };
    }),
    teams,
  };
}

// One game with its winner forced. The rule, for played and simulated games alike: if the
// picked side didn't score more, the two scores swap sides, so the winner keeps the
// higher score and both scores stay ones that were really put up (each team's points for
// and against move by the margin, nothing more). A tie gives the picked side 0.01 more.
// No pick, or a pick that matches the result, returns the game unchanged.
export function forceWinner(g, pick) {
  if (pick !== "HOME" && pick !== "AWAY") return g;
  let hp = g.homePts, ap = g.awayPts;
  if ((pick === "HOME") !== (hp > ap)) [hp, ap] = [ap, hp];
  if (hp === ap) pick === "HOME" ? (hp += 0.01) : (ap += 0.01);
  if (hp === g.homePts && ap === g.awayPts && g.winner === pick) return g;
  return { ...g, homePts: hp, awayPts: ap, winner: pick };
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
