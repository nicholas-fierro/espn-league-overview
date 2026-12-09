import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize } from "../lib/espn.js";
import { computeStandings } from "../lib/standings.js";
import { MIN_PATH_CHANCE, prepareScenarios } from "../lib/scenarios.js";
import { formatForSeason } from "../lib/config.js";
import { makeFixture } from "./fixture.mjs";

const league = (weeksPlayed, seed = 7) => normalize(makeFixture({ weeksPlayed, seed, season: 2026 }));

function rng(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Settles the given games with random scores between lo and hi (no ties).
const settle = (games, rand, lo, hi) => games.map((g) => {
  const hp = Math.round((lo + rand() * (hi - lo)) * 100) / 100;
  let ap = Math.round((lo + rand() * (hi - lo)) * 100) / 100;
  if (ap === hp) ap += 0.01;
  return { ...g, homePts: hp, awayPts: ap, winner: hp > ap ? "HOME" : "AWAY" };
});

const TARGET = {
  bye: (r, id) => (r.seeds.find((t) => t.id === id)?.seed ?? 99) <= 2,
  division: (r, id) => r.divWinnerIds.has(id),
  recordSpot: (r, id) => r.seeds.some((t) => t.id === id && t.via !== "Most points"),
  pointsSpot: (r, id) => r.seeds.some((t) => t.id === id && t.via === "Most points"),
  playoffs: (r, id) => r.seeds.some((t) => t.id === id),
};

for (const seed of [7, 11, 23, 5]) {
  test(`scenarios, final week (fixture ${seed}): a target holds exactly when one of its routes does`, () => {
    const lg = league(13, seed);
    const fmt = formatForSeason(lg.season);
    const prep = prepareScenarios(lg, fmt);
    assert.ok(prep, "final week has scenarios");
    const reg = (g) => !g.playoff && g.week <= lg.regularSeasonWeeks;
    const done = lg.games.filter((g) => reg(g) && g.winner !== "UNDECIDED");
    const week = lg.games.filter((g) => reg(g) && g.winner === "UNDECIDED");
    const [lo, hi] = prep.debug.built.bounds; // the range the engine is exact in
    const pts = done.flatMap((g) => [g.homePts, g.awayPts]);
    assert.ok(lo <= Math.min(...pts) && hi >= Math.max(...pts), "exact at least over the season's own range");
    const rand = rng(seed);
    let checked = 0;
    for (let i = 0; i < 400; i++) {
      const sim = settle(week, rand, lo, hi);
      const res = computeStandings({ ...lg, games: [...done, ...sim] }, fmt, { lite: true });
      for (const t of prep.debug.built) {
        for (const r of t.routes) {
          const any = r.cubes.some((c) => prep.debug.holds(c, sim));
          for (const tg of [r.target, ...r.includes]) {
            assert.equal(any, TARGET[tg](res, t.teamId), `team ${t.teamId} ${tg} sim ${i}`);
            checked++;
          }
        }
        for (const tg of t.clinched) assert.ok(TARGET[tg](res, t.teamId), `team ${t.teamId} clinched ${tg}`);
      }
    }
    assert.ok(checked > 0);
  });
}

test("scenarios, earlier weeks: a route's conditions really do lock it up", () => {
  const lg = league(11);
  const fmt = formatForSeason(lg.season);
  const prep = prepareScenarios(lg, fmt, { clinch: computeStandings(lg, fmt).clinch });
  const reg = (g) => !g.playoff && g.week <= lg.regularSeasonWeeks;
  const done = lg.games.filter((g) => reg(g) && g.winner !== "UNDECIDED");
  const left = lg.games.filter((g) => reg(g) && g.winner === "UNDECIDED");
  const week = Math.min(...left.map((g) => g.week));
  const rand = rng(3);
  let checked = 0;
  for (let i = 0; i < 1500; i++) {
    const sim = settle(left, rand, 50, 190);
    const thisWeek = sim.filter((g) => g.week === week);
    const res = computeStandings({ ...lg, games: [...done, ...sim] }, fmt, { lite: true });
    for (const t of prep.debug.built) {
      for (const r of t.routes) {
        if (!r.cubes.some((c) => prep.debug.holds(c, thisWeek))) continue;
        for (const tg of [r.target, ...r.includes]) {
          const ok = tg === "eliminated" ? !TARGET.playoffs(res, t.teamId) : TARGET[tg](res, t.teamId);
          assert.ok(ok, `team ${t.teamId} ${tg} claimed but not held, sim ${i}`);
          checked++;
        }
      }
    }
  }
  assert.ok(checked > 0, "some clinch scenario came up");
});

test("scenarios: shown options are realistic and chances are consistent", () => {
  for (const weeksPlayed of [11, 12, 13]) {
    const st = computeStandings(league(weeksPlayed));
    const sc = st.scenarios;
    assert.ok(sc, `scenarios after week ${weeksPlayed}`);
    assert.equal(sc.mode, weeksPlayed === 13 ? "final" : "canClinch");
    const ids = new Set([...sc.teams.map((t) => t.teamId), ...sc.others]);
    assert.equal(ids.size, 12, "every team is listed once");
    for (const t of sc.teams) {
      assert.ok(t.routes.length > 0);
      assert.equal(t.games[0] && t.games[0].key.split("-").map(Number).slice(1).includes(t.teamId) || t.games.every((g) => !g.key.split("-").map(Number).slice(1).includes(t.teamId)), true, "own game first");
      for (const r of t.routes) {
        assert.ok(r.chance >= 0 && r.chance <= 1);
        assert.ok(1 - r.chance >= MIN_PATH_CHANCE, "a route that's as good as settled isn't shown");
        const paths = r.anyOf.length ? r.anyOf : [{ chance: r.chance }];
        for (const p of paths) {
          assert.ok(p.chance >= MIN_PATH_CHANCE, "no long shots");
          assert.ok(p.chance <= r.chance + 1e-9, "an option is never likelier than its route");
        }
      }
    }
  }
});

test("scenarios: none once the regular season is over", () => {
  assert.equal(computeStandings(league(14)).scenarios, null);
});

test("tracer: seeding is the same with and without it", () => {
  for (const seed of [7, 11, 23, 42]) {
    const lg = league(12, seed);
    const fmt = formatForSeason(lg.season);
    const plain = computeStandings(lg, fmt, { lite: true });
    const traced = computeStandings(lg, fmt, { lite: true, trace: (best, others) => assert.ok(others.every((t) => best.pointsFor >= t.pointsFor)) });
    assert.deepEqual(traced.seeds.map((t) => [t.id, t.seed, t.via]), plain.seeds.map((t) => [t.id, t.seed, t.via]));
  }
});
