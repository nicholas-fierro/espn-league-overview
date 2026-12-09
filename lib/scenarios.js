// Playoff scenarios: what each team needs this week, in plain conditions ("Win, plus any one
// of: Kittle loses, or stay ahead of Kittle in total points").
//
// Everything the league's rules read from a week's scores is a difference between two teams:
//   a game result         s_home - s_away > 0
//   a total-points order  PF_a + s_a > PF_b + s_b, i.e. s_a - s_b > PF_b - PF_a
// (s = this week's score, PF = points before this week). So the week comes down to a set of
// "atoms" (pair a,b with a threshold m: s_a - s_b > m), each true or false. A combination of
// atoms can happen only if the difference constraints are consistent with every score lying
// between the season's lowest and highest weekly score (Bellman-Ford over 12 teams).
//
// Final week (exact): for each of the 2^games results, run the seeding with scores that
// satisfy them, record every total-points comparison it makes (computeStandings' tracer),
// then flip each comparison in turn and run again (a concolic walk). Every leaf is a region
// of score space where the seeds can't change. A team's target (bye, division, record spot,
// points spot) is a boolean function over atoms; it is simplified to a few "all of" chips
// plus "any one of" options.
//
// Earlier weeks: does this week's result guarantee the target whatever happens later? That
// uses a record bound (rivals' best possible records against the team's worst), which can
// only under-claim. Points can't be guaranteed weeks out, so only game results appear.
//
// Chances come from the odds sims (observe each sim's week), and options under 3%, or that
// need one team to outscore another by more than two standard deviations, are left out.
import { computeStandings } from "./standings.js";
import { gameKey, scoreModel } from "./odds.js";

export const MIN_PATH_CHANCE = 0.03;
const MAX_PATHS = 4; // options shown per route; the rest are counted in moreWays
const SD_LIMIT = 2; // an "outscore by X" beyond this many sd of the score difference is a long shot
const EPS = 0.05; // strictness margin for witness scores (well above the 0.01 rounding of points)
const MAX_LEAVES = 20000;

const VIA_TARGET = { "Division winner": "division", "Best record": "recordSpot", "Most points": "pointsSpot" };

/**
 * Builds the scenarios for the week being played, or null when there's nothing to say
 * (no regular-season games left, none played yet, or a tiebreaker the engine can't model).
 * Returns { observe(simGames), finish(odds) }: feed every odds sim to observe, then finish
 * gives the response's `scenarios`.
 */
// exp: for tests, one { lo, hi, maxLeaves } range to use instead of the usual ones.
export function prepareScenarios(league, format, { clinch = null, exp = null } = {}) {
  const R = league.regularSeasonWeeks;
  if (!R) return null;
  if (format.tiebreakers.some((t) => t === "pointsAgainst")) return null;
  const isReg = (g) => !g.playoff && g.week <= R;
  const remaining = league.games.filter((g) => isReg(g) && g.winner === "UNDECIDED");
  if (!remaining.length) return null;
  const done = league.games.filter((g) => isReg(g) && g.winner !== "UNDECIDED");
  const scores = done.flatMap((g) => [g.homePts, g.awayPts]).filter((p) => p > 0);
  if (!scores.length) return null;
  // The range of scores the routes are exact for. Widest first: any score from 0 to twice
  // the season's best week. A week with many teams close on points can split into too many
  // regions to simplify quickly; then the range narrows (a bit beyond the season's lowest and
  // highest weeks, then exactly those). The range only rules combinations out as
  // impossible; how likely one is comes from the sims. Earlier weeks bound later games by
  // the season's own range.
  const seasonLo = Math.min(...scores), seasonHi = Math.max(...scores);
  const tiers = exp ? [exp] : [
    { lo: 0, hi: 2 * seasonHi, maxLeaves: 6000 },
    { lo: 0.8 * seasonLo, hi: 1.15 * seasonHi, maxLeaves: 20000 },
    { lo: seasonLo, hi: seasonHi, maxLeaves: MAX_LEAVES },
  ];
  const week = Math.min(...remaining.map((g) => g.week));
  const games = remaining.filter((g) => g.week === week);
  const later = remaining.filter((g) => g.week > week);
  const mode = later.length ? "canClinch" : "final";
  const ids = league.teams.map((t) => t.id);

  const now = computeStandings(league, format, { lite: true });
  const holding = new Map(now.seeds.map((t) => [t.id, t]));
  let ctx, built = null;
  for (const tier of mode === "final" ? tiers : tiers.slice(-1)) {
    ctx = { league, format, done, games, later, seasonLo, seasonHi, ids, clinch, ...tier, atoms: new Map(), feasMemo: new Map() };
    for (const g of games) atomOf(ctx, "g", g.homeId, g.awayId, 0);
    built = mode === "final" ? buildFinal(ctx) : buildCanClinch(ctx);
    if (built) break;
  }
  if (built) built.bounds = [ctx.lo, ctx.hi];
  if (built) built.leaves = ctx.leaves;
  if (!built) return null;

  // Every candidate path of every route, evaluated against each sim's week.
  const paths = [];
  for (const t of built) for (const r of t.routes) for (const cube of r.cubes) paths.push({ cube, hits: 0, route: r });
  const routeHits = new Map();
  let n = 0;
  const gameIndex = new Map(games.map((g, i) => [gameKey(g), i]));

  return {
    // For tests: every route's exact cubes before filtering, and a cube checker for a settled week.
    debug: {
      built,
      holds: (cube, sim) => {
        const s = new Map(), winner = new Map();
        for (const g of sim) {
          s.set(g.homeId, g.homePts); s.set(g.awayId, g.awayPts);
          winner.set(g.homeId, g.winner === "HOME"); winner.set(g.awayId, g.winner === "AWAY");
        }
        return holdsIn(ctx, cube, s, winner);
      },
    },
    observe(sim) {
      const s = new Map();
      const winner = new Map();
      for (const g of sim) {
        if (!gameIndex.has(gameKey(g))) continue;
        s.set(g.homeId, g.homePts);
        s.set(g.awayId, g.awayPts);
        winner.set(g.homeId, g.winner === "HOME");
        winner.set(g.awayId, g.winner === "AWAY");
      }
      n++;
      const hitRoutes = new Set();
      for (const p of paths) {
        if (holdsIn(ctx, p.cube, s, winner)) { p.hits++; hitRoutes.add(p.route); }
      }
      for (const r of hitRoutes) routeHits.set(r, (routeHits.get(r) ?? 0) + 1);
    },
    finish() {
      const sm = scoreModel(league);
      const sdOf = (id) => sm?.model.get(id)?.sd ?? 30;
      const frac = (x) => (n ? Math.round((x / n) * 10000) / 10000 : null);
      const teams = [];
      const others = [];
      for (const t of built) {
        const routes = [];
        const hidden = [];
        let practicallyIn = false;
        for (const r of t.routes) {
          // Missing it is the long shot (only freak scores take it away): as good as settled.
          if (n && 1 - frac(routeHits.get(r) ?? 0) < MIN_PATH_CHANCE) {
            if (r.target !== "pointsSpot") practicallyIn = true;
            continue;
          }
          // Once as good as in, the points spot is no longer a way in.
          if (practicallyIn && r.target === "pointsSpot") continue;
          const scored = paths.filter((p) => p.route === r).map((p) => ({ cube: p.cube, chance: frac(p.hits) }));
          const longShot = (cube) => Object.entries(cube).some(([k, v]) => {
            const A = ctx.atoms.get(k);
            if (A.kind === "g") return false;
            const [x, y, need] = v ? [A.a, A.b, A.m] : [A.b, A.a, -A.m];
            return need > SD_LIMIT * Math.hypot(sdOf(x), sdOf(y));
          });
          const nearCertain = (k, v) => {
            const A = ctx.atoms.get(k);
            if (A.kind === "g") return false;
            const [x, y, need] = v ? [A.a, A.b, A.m] : [A.b, A.a, -A.m];
            return -need > SD_LIMIT * Math.hypot(sdOf(x), sdOf(y));
          };
          const realistic = scored.filter((p) => (p.chance ?? 0) >= MIN_PATH_CHANCE && !longShot(p.cube));
          if (!realistic.length) {
            hidden.push({ target: r.target, reason: scored.some((p) => longShot(p.cube)) ? "margin" : "chance" });
            continue;
          }
          realistic.sort((a, b) => b.chance - a.chance);
          // Leave out conditions that only an unrealistic points swing could break ("keep a
          // 160-point lead"): the mirror of the long shots left out above. Options that end up
          // the same are one option.
          const seen = new Map();
          for (const p of realistic) {
            const cube = Object.fromEntries(Object.entries(p.cube).filter(([k, v]) => !nearCertain(k, v)));
            const key = cubeKey(cube);
            if (!seen.has(key)) seen.set(key, { cube, chance: p.chance });
          }
          const options = [...seen.values()];
          const shown = options.slice(0, MAX_PATHS);
          const fact = factor(shown.map((p) => p.cube));
          const common = fact.common;
          // An option with nothing left beyond the common part: the common part is enough.
          const anyOf = fact.anyOf.some((rest) => !rest.length) ? [] : fact.anyOf;
          routes.push({
            target: r.target,
            includes: r.includes,
            chance: frac(routeHits.get(r) ?? 0),
            holdsNow: holdsNow(r.target, t.teamId, holding),
            common: common.map(([k, v]) => literal(ctx, k, v)),
            anyOf: anyOf.map((rest, i) => ({ all: rest.map(([k, v]) => literal(ctx, k, v)), chance: shown[i].chance })),
            moreWays: anyOf.length ? options.length - shown.length : 0,
          });
        }
        if (!routes.length) { others.push(t.teamId); continue; }
        teams.push({ teamId: t.teamId, clinched: t.clinched, routes, hidden, games: keyGames(ctx, t.teamId, routes) });
      }
      for (const id of ids) if (!built.some((t) => t.teamId === id) && !others.includes(id)) others.push(id);
      return { week, mode, teams, others };
    },
  };
}

// ---------- final week: exact regions ----------

function buildFinal(ctx) {
  const { games, ids } = ctx;
  const PF0 = pointsBefore(ctx);
  const leaves = [];
  ctx.leaves = leaves;
  for (let mask = 0; mask < 1 << games.length; mask++) {
    const base = {};
    games.forEach((g, i) => { base[atomKey("g", g.homeId, g.awayId)] = Boolean(mask & (1 << i)) === (g.homeId < g.awayId); });
    if (!walk(ctx, base, PF0, leaves)) return null;
  }
  // Each target includes the ones above it: a bye means the division, the division means a
  // record spot (in on record, not on points).
  const targets = ["bye", "division", "recordSpot", "pointsSpot"];
  const test = {
    bye: (r, id) => (r.seed.get(id)?.seed ?? 99) <= 2 && ctx.format.divisionWinnersTopSeeds,
    division: (r, id) => r.div.has(id),
    recordSpot: (r, id) => r.seed.has(id) && r.seed.get(id).via !== "Most points",
    pointsSpot: (r, id) => r.seed.get(id)?.via === "Most points",
    playoffs: (r, id) => r.seed.has(id),
  };
  return ids.map((id) => {
    const clinched = ["bye", "division", "recordSpot", "playoffs"].filter((tg) => leaves.every((l) => test[tg](l.res, id)));
    const routes = [];
    for (const tg of targets) {
      if (clinched.includes(tg)) continue;
      // Once in, only moving up matters.
      if (clinched.includes("playoffs") && (tg === "recordSpot" || tg === "pointsSpot")) continue;
      const on = leaves.filter((l) => test[tg](l.res, id)).map((l) => l.cube);
      if (!on.length || on.length === leaves.length) continue;
      const off = leaves.filter((l) => !test[tg](l.res, id)).map((l) => l.cube);
      const cubes = minimize(ctx, on, off, id);
      // Same conditions as the route above it (a bye that comes only with the division):
      // one route that says both.
      const prev = routes[routes.length - 1];
      if (prev && sameCubes(prev.cubes, cubes)) { prev.includes.push(tg); continue; }
      routes.push({ target: tg, includes: [], cubes });
    }
    return { teamId: id, clinched: clinched.filter((tg) => tg !== "recordSpot"), routes };
  });
}

const sameCubes = (x, y) => x.length === y.length && x.map(cubeKey).sort().join("/") === y.map(cubeKey).sort().join("/");

// Partitions score space, for one set of game results, into regions where the seeds can't
// change. Run the seeding at a point of a region: each time it picked the team with the most
// points from a group (G1..Gn, leader wi), that's a choice. The leaf is the region with every
// choice as made; the rest of the region splits, per choice i, into one part for each other
// team that could have led Gi instead (region, choices 1..i-1 as made, that team leads Gi).
// Those parts are disjoint and, with the leaf, cover the region; each is explored the same
// way. One part per possible leader keeps a pick among k teams at k regions (splitting on
// one comparison at a time would cut it into up to 2^(k-1)).
function walk(ctx, base, PF0, leaves) {
  // The atom "x has more total points than y", and its value when that's true.
  const ahead = (x, y) => [atomOf(ctx, "p", x, y, PF0.get(y) - PF0.get(x)), x < y];
  const stack = [base];
  while (stack.length) {
    const cube = stack.pop();
    const x = solve(ctx, cube);
    if (!x) continue;
    const choices = [];
    const settled = ctx.games.map((g) => {
      const hp = x.get(g.homeId), ap = x.get(g.awayId);
      return { ...g, homePts: hp, awayPts: ap, winner: hp > ap ? "HOME" : "AWAY" };
    });
    const tracer = (best, others) => choices.push([best.id, others.map((t) => t.id)]);
    const res = computeStandings({ ...ctx.league, games: [...ctx.done, ...settled] }, ctx.format, { lite: true, trace: tracer });
    const run = { ...cube };
    for (const [w, others] of choices) {
      const group = [w, ...others];
      for (const o of others) {
        const part = { ...run };
        let ok = true;
        for (const y of group) {
          if (y === o) continue;
          const [k, v] = ahead(o, y);
          if (k in part && part[k] !== v) { ok = false; break; }
          part[k] = v;
        }
        if (ok) stack.push(part);
      }
      for (const o of others) { const [k, v] = ahead(w, o); run[k] = v; }
    }
    leaves.push({ cube: run, res: { seed: new Map(res.seeds.map((t) => [t.id, t])), div: res.divWinnerIds } });
    if (leaves.length > ctx.maxLeaves) return false;
  }
  return true;
}

function pointsBefore(ctx) {
  const pf = new Map(ctx.ids.map((id) => [id, 0]));
  for (const g of ctx.done) {
    pf.set(g.homeId, pf.get(g.homeId) + g.homePts);
    pf.set(g.awayId, pf.get(g.awayId) + g.awayPts);
  }
  return pf;
}

// ---------- earlier weeks: can this week's result lock it up? ----------

function buildCanClinch(ctx) {
  const { league, format, done, games, later, ids, seasonLo: lo, seasonHi: hi } = ctx;
  const status = ctx.clinch?.status ?? {};
  const wins = new Map(ids.map((id) => [id, 0]));
  for (const g of done) {
    if (g.winner === "HOME") wins.set(g.homeId, wins.get(g.homeId) + 1);
    if (g.winner === "AWAY") wins.set(g.awayId, wins.get(g.awayId) + 1);
  }
  const pf = pointsBefore(ctx);
  const div = new Map(league.teams.map((t) => [t.id, t.divisionId]));
  const laterCount = new Map(ids.map((id) => [id, later.filter((g) => g.homeId === id || g.awayId === id).length]));
  const nDiv = new Set(league.teams.map((t) => t.divisionId)).size;
  const nRecord = format.recordWildcards === "rest"
    ? Math.max(0, (league.playoffTeamCount ?? 6) - nDiv - format.pointsWildcards)
    : format.recordWildcards;
  const seats = nDiv + nRecord + format.pointsWildcards;

  const masks = [];
  for (let mask = 0; mask < 1 << games.length; mask++) {
    const cube = {};
    const won = new Map(ids.map((id) => [id, 0]));
    games.forEach((g, i) => {
      const homeWins = Boolean(mask & (1 << i));
      cube[atomKey("g", g.homeId, g.awayId)] = homeWins === (g.homeId < g.awayId);
      won.set(homeWins ? g.homeId : g.awayId, 1);
    });
    masks.push({ cube, won });
  }
  const plays = new Set(games.flatMap((g) => [g.homeId, g.awayId]));

  // Per division: how many teams (other than T) satisfy pred.
  const perDiv = (T, pred) => {
    const c = new Map();
    for (const id of ids) if (id !== T && pred(id)) c.set(div.get(id), (c.get(div.get(id)) ?? 0) + 1);
    return c;
  };
  const guaranteed = (T, won) => {
    const W = wins.get(T) + won.get(T); // loses every later game
    const max = (id) => wins.get(id) + won.get(id) + laterCount.get(id);
    const c = perDiv(T, (id) => max(id) >= W); // ties count against T
    const division = !c.get(div.get(T));
    let otherDivs = 0;
    for (const [d, k] of c) if (d !== div.get(T) && k > 0) otherDivs++;
    const bye = division && format.divisionWinnersTopSeeds && otherDivs <= 1;
    let above = 0;
    for (const k of c.values()) above += Math.max(0, k - 1);
    const playoffs = division || above <= nRecord - 1;
    return { bye, division, playoffs };
  };
  const out = (T, won) => {
    const M = wins.get(T) + won.get(T) + laterCount.get(T); // wins out
    const min = (id) => wins.get(id) + won.get(id);
    const g = perDiv(T, (id) => min(id) > M);
    if (!g.get(div.get(T))) return false; // could still win the division
    let above = 0;
    for (const k of g.values()) above += Math.max(0, k - 1);
    if (above < nRecord) return false;
    if (!format.pointsWildcards) return true;
    const gamesLeft = (id) => laterCount.get(id) + (plays.has(id) ? 1 : 0);
    const maxPF = pf.get(T) + gamesLeft(T) * hi;
    const ahead = ids.filter((id) => id !== T && pf.get(id) + gamesLeft(id) * lo > maxPF).length;
    return ahead >= seats;
  };

  const fromStatus = { z: ["bye", "division", "playoffs"], y: ["division", "playoffs"], x: ["playoffs"], e: ["eliminated"] };
  return ids.map((id) => {
    const clinched = [...(fromStatus[status[id]] ?? [])];
    const routes = [];
    const tests = {
      bye: (m) => guaranteed(id, m.won).bye,
      division: (m) => guaranteed(id, m.won).division,
      playoffs: (m) => guaranteed(id, m.won).playoffs,
      eliminated: (m) => out(id, m.won),
    };
    for (const tg of ["bye", "division", "playoffs", "eliminated"]) {
      if (clinched.includes(tg)) continue;
      if (tg === "eliminated" && clinched.length) continue;
      if (tg !== "eliminated" && clinched.includes("eliminated")) continue;
      const on = masks.filter(tests[tg]);
      if (!on.length) continue;
      if (on.length === masks.length) { clinched.push(tg); continue; }
      const off = masks.filter((m) => !tests[tg](m));
      const cubes = minimize(ctx, on.map((m) => m.cube), off.map((m) => m.cube), id);
      const prev = routes[routes.length - 1];
      if (prev && prev.target !== "eliminated" && sameCubes(prev.cubes, cubes)) { prev.includes.push(tg); continue; }
      routes.push({ target: tg, includes: [], cubes });
    }
    return { teamId: id, clinched, routes };
  });
}

// ---------- atoms, feasibility ----------

function atomKey(kind, x, y) {
  const [a, b] = x < y ? [x, y] : [y, x];
  return `${kind}${a}:${b}`;
}

// Registers the atom "s_x - s_y > m" (stored with a < b) and returns its key.
function atomOf(ctx, kind, x, y, m) {
  const k = atomKey(kind, x, y);
  if (!ctx.atoms.has(k)) {
    const [a, b, mm] = x < y ? [x, y, m] : [y, x, -m];
    ctx.atoms.set(k, { kind, a, b, m: kind === "g" ? 0 : mm });
  }
  return k;
}

// Scores (Map id -> score) satisfying every literal of the cube with margin EPS and the
// score bounds, or null when there are none (Bellman-Ford on the difference constraints;
// node 0 is the zero reference, team i is node i + 1).
function solve(ctx, cube) {
  const { ids, lo, hi } = ctx;
  if (!ctx.index) ctx.index = new Map(ids.map((id, i) => [id, i + 1]));
  const ix = ctx.index;
  const keys = Object.keys(cube);
  const nE = 2 * ids.length + keys.length;
  const from = new Int32Array(nE), to = new Int32Array(nE), w = new Float64Array(nE);
  let e = 0;
  for (let i = 1; i <= ids.length; i++) {
    from[e] = 0; to[e] = i; w[e++] = hi;
    from[e] = i; to[e] = 0; w[e++] = -lo;
  }
  for (const k of keys) {
    const A = ctx.atoms.get(k);
    // x - y >= c  <=>  y - x <= -c: an edge x -> y of weight -c
    if (cube[k]) { from[e] = ix.get(A.a); to[e] = ix.get(A.b); w[e++] = -(A.m + EPS); }
    else { from[e] = ix.get(A.b); to[e] = ix.get(A.a); w[e++] = -(-A.m + EPS); }
  }
  const n = ids.length + 1;
  const dist = new Float64Array(n).fill(Infinity);
  dist[0] = 0;
  for (let round = 0; round <= n; round++) {
    let changed = false;
    for (let j = 0; j < nE; j++) {
      const d = dist[from[j]] + w[j];
      if (d < dist[to[j]] - 1e-9) { dist[to[j]] = d; changed = true; }
    }
    if (!changed) return new Map(ids.map((id, i) => [id, dist[i + 1] - dist[0]]));
  }
  return null;
}

function feasible(ctx, cube) {
  const key = Object.keys(cube).sort().map((k) => k + (cube[k] ? "+" : "-")).join(",");
  let f = ctx.feasMemo.get(key);
  if (f == null) { f = solve(ctx, cube) != null; ctx.feasMemo.set(key, f); }
  return f;
}

function intersects(ctx, x, y) {
  for (const k in x) if (k in y && y[k] !== x[k]) return false;
  return feasible(ctx, { ...x, ...y });
}

// Does the cube hold for one sim's week (scores s, winners)?
function holdsIn(ctx, cube, s, winner) {
  for (const k in cube) {
    const A = ctx.atoms.get(k);
    const v = A.kind === "g" ? winner.get(A.a) === true : s.get(A.a) - s.get(A.b) > A.m;
    if (v !== cube[k]) return false;
  }
  return true;
}

// ---------- simplifying a boolean function over atoms ----------

// on/off: cubes (atom -> bool) where the target holds / doesn't. Returns a small set of
// cubes whose union is exactly the on-set (up to combinations that can't happen).
function minimize(ctx, on, off, teamId) {
  // Off cubes grouped by their game results: a candidate that still fixes a game result
  // only needs checking against the groups that agree with it.
  const gameKeys = [...ctx.atoms.keys()].filter((k) => ctx.atoms.get(k).kind === "g");
  const groups = new Map();
  for (const f of off) {
    const sig = gameKeys.map((k) => (k in f ? (f[k] ? "1" : "0") : "*")).join("");
    if (!groups.has(sig)) groups.set(sig, []);
    groups.get(sig).push(f);
  }
  const groupList = [...groups].map(([sig, list]) => ({ sig, list }));
  const hitsOff = (cube) => {
    for (const { sig, list } of groupList) {
      let ok = true;
      for (let i = 0; i < gameKeys.length; i++) {
        const k = gameKeys[i];
        if (k in cube && sig[i] !== "*" && (sig[i] === "1") !== cube[k]) { ok = false; break; }
      }
      if (ok && list.some((f) => intersects(ctx, cube, f))) return true;
    }
    return false;
  };
  // Drop the atoms that say least about this team first, and its own game last.
  const rank = (k) => {
    const A = ctx.atoms.get(k);
    const mine = A.a === teamId || A.b === teamId;
    return (A.kind === "g" ? 2 : 0) + (mine ? 1 : 0) + (A.kind === "g" && mine ? 2 : 0);
  };
  const out = [];
  for (const c of on) {
    if (out.some((d) => contains(d, c))) continue; // already inside a cube we expanded
    let cube = { ...c };
    for (const k of Object.keys(cube).sort((p, q) => rank(p) - rank(q))) {
      const { [k]: _, ...rest } = cube;
      if (!hitsOff(rest)) cube = rest;
    }
    // Remove literals the others already imply ("outscore your opponent by 19" implies the win).
    for (const k of Object.keys(cube)) {
      const { [k]: v, ...rest } = cube;
      if (!feasible(ctx, { ...rest, [k]: !v })) cube = rest;
    }
    out.push(cube);
  }
  // Dedupe, then drop any cube that a looser one contains.
  const uniq = [...new Map(out.map((c) => [cubeKey(c), c])).values()];
  return uniq.filter((c) => !uniq.some((d) => d !== c && contains(d, c)));
}

const cubeKey = (c) => Object.keys(c).sort().map((k) => k + (c[k] ? "+" : "-")).join(",");
// d contains c: every literal of d is in c.
const contains = (d, c) => Object.keys(d).every((k) => k in c && c[k] === d[k]);

// Literals shared by every cube, and what's left of each.
function factor(cubes) {
  const keys = Object.keys(cubes[0]).filter((k) => cubes.every((c) => k in c && c[k] === cubes[0][k]));
  const common = keys.map((k) => [k, cubes[0][k]]);
  if (cubes.length === 1) return { common, anyOf: [] };
  const anyOf = cubes.map((c) => Object.entries(c).filter(([k]) => !keys.includes(k)));
  return { common, anyOf };
}

// ---------- output ----------

// A literal as the page reads it: "a's score minus b's this week is above margin"
// (game: true when that's simply a beating b).
function literal(ctx, k, v) {
  const A = ctx.atoms.get(k);
  const [a, b, m] = v ? [A.a, A.b, A.m] : [A.b, A.a, -A.m];
  return { a, b, margin: Math.round(m * 100) / 100, game: A.kind === "g" };
}

function holdsNow(target, id, holding) {
  const t = holding.get(id);
  if (!t) return false;
  if (target === "bye") return t.seed <= 2;
  if (target === "playoffs") return true;
  return VIA_TARGET[t.via] === target;
}

// This week's games that decide the shown routes: own game first. need is the team whose
// win the card's team wants (null when only a points margin, or both results, matter).
function keyGames(ctx, teamId, routes) {
  const byTeam = new Map();
  for (const g of ctx.games) { byTeam.set(g.homeId, g); byTeam.set(g.awayId, g); }
  const found = new Map();
  const add = (g, need, target) => {
    if (!g) return;
    const k = gameKey(g);
    const cur = found.get(k);
    if (!cur) found.set(k, { key: k, need, routes: [target] });
    else {
      if (cur.need !== need) cur.need = null;
      if (!cur.routes.includes(target)) cur.routes.push(target);
    }
  };
  for (const r of routes) {
    for (const lit of [...r.common, ...r.anyOf.flatMap((p) => p.all)]) {
      if (lit.game) add(byTeam.get(lit.a), lit.a, r.target);
      else { add(byTeam.get(lit.a), null, r.target); add(byTeam.get(lit.b), null, r.target); }
    }
  }
  const own = byTeam.get(teamId);
  const list = [...found.values()];
  return own ? [...list.filter((x) => x.key === gameKey(own)), ...list.filter((x) => x.key !== gameKey(own))] : list;
}
