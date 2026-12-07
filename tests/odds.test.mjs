import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalize } from "../lib/espn.js";
import { computeStandings } from "../lib/standings.js";
import { computeOdds, parsePicks } from "../lib/odds.js";
import { formatForSeason } from "../lib/config.js";
import { makeFixture } from "./fixture.mjs";

const real = normalize(JSON.parse(readFileSync(new URL("./fixtures/espn-2026-week13.json", import.meta.url))));
const fmt = formatForSeason(real.season);

test("odds: same data gives the same numbers", () => {
  const a = computeOdds(real, fmt, { sims: 2000 });
  const b = computeOdds(real, fmt, { sims: 2000 });
  assert.deepEqual(a, b);
});

test("odds: six playoff spots, each seed filled exactly once per finish", () => {
  const o = computeOdds(real, fmt, { sims: 3000 });
  const teams = Object.values(o.teams);
  const close = (x, y) => assert.ok(Math.abs(x - y) < 0.002, `${x} vs ${y}`);
  close(teams.reduce((s, t) => s + t.playoff, 0), 6);
  close(teams.reduce((s, t) => s + t.bye, 0), 2);
  close(teams.reduce((s, t) => s + t.division, 0), 3);
  for (let i = 0; i < 6; i++) close(teams.reduce((s, t) => s + t.seeds[i], 0), 1);
  assert.equal(o.weeksLeft, 2);
  assert.equal(o.remaining.length, 12);
});

test("odds agree with the exact clinch letters", () => {
  const st = computeStandings(real, fmt);
  const o = computeOdds(real, fmt, { sims: 3000 });
  for (const [id, s] of Object.entries(st.clinch.status)) {
    if (s === "e") assert.equal(o.teams[id].playoff, 0, `team ${id} eliminated`);
    if (s === "x" || s === "y" || s === "z") assert.equal(o.teams[id].playoff, 1, `team ${id} clinched`);
  }
});

test("picks: forcing a team to lose out can only hurt it", () => {
  const base = computeOdds(real, fmt, { sims: 3000 });
  const id = 5; // on the bubble in the week-13 fixture
  const picks = {};
  for (const g of base.remaining) {
    if (g.homeId === id) picks[g.key] = "AWAY";
    if (g.awayId === id) picks[g.key] = "HOME";
  }
  const lose = computeOdds(real, fmt, { sims: 3000, picks });
  assert.ok(lose.teams[id].playoff < base.teams[id].playoff);
});

test("no odds once the regular season is over", () => {
  assert.equal(computeOdds(normalize(makeFixture({ weeksPlayed: 17 })), fmt), null);
});

test("parsePicks keeps only well-formed picks", () => {
  assert.deepEqual(parsePicks("13-4-5:AWAY,bad,14-1-2:HOME,13-1-1:TIE"), { "13-4-5": "AWAY", "14-1-2": "HOME" });
  assert.deepEqual(parsePicks(undefined), {});
});
