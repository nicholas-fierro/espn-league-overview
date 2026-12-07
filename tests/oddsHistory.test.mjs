import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalize } from "../lib/espn.js";
import { computeStandings } from "../lib/standings.js";
import { weeklyOdds } from "../lib/oddsHistory.js";
import { formatForSeason } from "../lib/config.js";

const load = (f) => normalize(JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url))));
const full = load("history/espn-2025.json"); // a whole season, regular season and playoffs
const live = load("espn-2026-week13-live.json"); // week 13 in progress
const SIMS = 500; // the shape is what's tested here, not the precision

test("weekly odds: a finished season has a point for week 0 to the last regular-season week, in order", () => {
  const r = weeklyOdds(full, formatForSeason(full.season), { sims: SIMS });
  assert.equal(r.complete, true);
  assert.deepEqual(r.weeks.map((w) => w.week), Array.from({ length: full.regularSeasonWeeks + 1 }, (_, i) => i));
  for (const w of r.weeks) assert.equal(Object.keys(w.teams).length, full.teams.length);
});

test("weekly odds: every line ends at 0 or 100%, matching the real seeds", () => {
  const fmt = formatForSeason(full.season);
  const r = weeklyOdds(full, fmt, { sims: SIMS });
  const seeds = computeStandings(full, fmt).seeds;
  const end = r.weeks.at(-1).teams;
  for (const [id, t] of Object.entries(end)) {
    for (const k of ["playoff", "bye", "division"]) assert.ok(t[k] === 0 || t[k] === 1, `team ${id} ${k} ${t[k]}`);
    const s = seeds.find((x) => x.id === Number(id));
    assert.equal(t.playoff, s ? 1 : 0);
    assert.equal(t.bye, s && s.seed <= 2 ? 1 : 0);
    assert.deepEqual(r.final[id].seeds, Array.from({ length: 6 }, (_, i) => (s?.seed === i + 1 ? 1 : 0)));
  }
});

test("weekly odds: each point splits the six spots, two byes and one title per division", () => {
  const r = weeklyOdds(full, formatForSeason(full.season), { sims: SIMS });
  const close = (x, y, what) => assert.ok(Math.abs(x - y) < 0.01, `${what}: ${x} vs ${y}`);
  for (const w of r.weeks) {
    const t = Object.values(w.teams);
    close(t.reduce((s, x) => s + x.playoff, 0), 6, `week ${w.week} playoff`);
    close(t.reduce((s, x) => s + x.bye, 0), 2, `week ${w.week} bye`);
    close(t.reduce((s, x) => s + x.division, 0), full.divisions.length, `week ${w.week} division`);
  }
});

test("weekly odds: a live week is left off until it's final, and there's no final table", () => {
  const r = weeklyOdds(live, formatForSeason(live.season), { sims: SIMS });
  assert.equal(r.complete, false);
  assert.equal(r.final, null);
  assert.equal(r.weeks.at(-1).week, 12);
});

test("weekly odds: points never change, and the memo serves them again", () => {
  const fmt = formatForSeason(full.season);
  const memo = new Map();
  const a = weeklyOdds(full, fmt, { sims: SIMS, memo });
  assert.equal(memo.size, full.regularSeasonWeeks - 1); // weeks 1..R-1 are simulated
  const b = weeklyOdds(full, fmt, { sims: SIMS, memo });
  assert.deepEqual(a, b);
  assert.deepEqual(weeklyOdds(full, fmt, { sims: SIMS }), a);
  // Week k's point doesn't depend on later weeks: the season cut off after week 8 agrees.
  const cut = { ...full, games: full.games.map((g) => (g.week > 8 ? { ...g, winner: "UNDECIDED", homePts: 0, awayPts: 0 } : g)) };
  assert.deepEqual(weeklyOdds(cut, fmt, { sims: SIMS }).weeks, a.weeks.slice(0, 9));
});
