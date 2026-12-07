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

// Week 13 in progress (anonymized ESPN snapshot): some teams finished, some still playing.
const liveWeek = normalize(JSON.parse(readFileSync(new URL("./fixtures/espn-2026-week13-live.json", import.meta.url))));

test("live: ESPN's running scores are read for games in progress", () => {
  const g = liveWeek.games.find((x) => x.week === 13 && x.homeId === 2);
  assert.equal(g.winner, "UNDECIDED");
  assert.equal(g.homePts, 133.5);
  assert.equal(g.homeProj, 133.5);
  assert.ok(g.awayPts > 0 && g.awayProj > g.awayPts);
  // Finished weeks keep their final scores and carry no projection.
  const done = liveWeek.games.find((x) => x.week === 12);
  assert.equal(done.homeProj, undefined);
  assert.ok(liveWeek.weekScores.some((s) => s.week === 13 && s.pts === 133.5));
});

test("live: odds play out from the live score and keep a kickoff baseline", () => {
  const o = computeOdds(liveWeek, fmt, { sims: 3000 });
  assert.equal(o.live, true);
  assert.ok(o.kickoff);
  // Seeds still add up in both runs.
  const close = (x, y) => assert.ok(Math.abs(x - y) < 0.002, `${x} vs ${y}`);
  close(Object.values(o.teams).reduce((s, t) => s + t.playoff, 0), 6);
  close(Object.values(o.kickoff).reduce((s, t) => s + t.playoff, 0), 6);
  // Both sides finished, so the leader always wins.
  const g = o.remaining.find((x) => x.homeId === 3 && x.awayId === 1);
  assert.equal(g.homePts, 87.35);
  assert.equal(g.away.win, 1);
  assert.equal(g.home.ifWin.playoff, null); // never happens
  // A finished 133.5 against a 57.8 projected to 88: nearly certain.
  assert.ok(o.remaining.find((x) => x.homeId === 2 && x.awayId === 10).home.win > 0.99);
  // Next week isn't live: no scores, no stakes.
  const next = o.remaining.find((x) => x.week === 14);
  assert.equal(next.homePts, undefined);
  assert.equal(next.home, undefined);
});

test("live: no kickoff baseline before any game starts", () => {
  const o = computeOdds(real, fmt, { sims: 500 });
  assert.equal(o.live, false);
  assert.equal(o.kickoff, undefined);
  assert.ok(o.remaining.find((x) => x.week === 13).home.ifWin);
});

test("live: the mock league is mid-week", () => {
  const o = computeOdds(normalize(makeFixture({ live: true })), fmt, { sims: 500 });
  assert.equal(o.live, true);
});
