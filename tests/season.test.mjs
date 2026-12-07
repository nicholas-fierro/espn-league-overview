import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalize } from "../lib/espn.js";
import { currentSeason, findCurrentSeason, hasGamesPlayed } from "../lib/season.js";

const load = (name) => normalize(JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url))));
// A renewed league before week 1: schedule set, nothing played.
const preseason = load("espn-2027-preseason");
const midSeason = load("espn-2026-week13");
const liveWeek = load("espn-2026-week13-live");
const finished = load("history/espn-2025");

const loader = (bySeason) => async (season) => {
  if (!bySeason[season]) throw new Error("ESPN returned 404");
  return bySeason[season];
};

test("hasGamesPlayed: results or live points count, an empty schedule doesn't", () => {
  assert.equal(hasGamesPlayed(preseason), false);
  assert.equal(hasGamesPlayed(midSeason), true);
  assert.equal(hasGamesPlayed(finished), true);
  assert.equal(hasGamesPlayed(null), false);
});

test("between seasons: the new year's league exists but has no games, so last season is current", async () => {
  const r = await findCurrentSeason(loader({ 2027: preseason, 2026: midSeason }), { now: new Date("2027-01-03T12:00:00") });
  assert.equal(r.season, 2026);
  assert.equal(r.league, midSeason);
});

test("between seasons: the new year's league isn't on ESPN yet", async () => {
  const r = await findCurrentSeason(loader({ 2026: midSeason }), { now: new Date("2027-02-10T12:00:00") });
  assert.equal(r.season, 2026);
});

test("in season: the calendar year is current, and its league comes back for reuse", async () => {
  const r = await findCurrentSeason(loader({ 2026: liveWeek, 2025: finished }), { now: new Date("2026-11-29T12:00:00") });
  assert.equal(r.season, 2026);
  assert.equal(r.league, liveWeek);
});

test("week 1 is current as soon as it kicks off (live points, no results yet)", async () => {
  const kickoff = structuredClone(preseason);
  kickoff.games[0].homePts = 3.2;
  const r = await findCurrentSeason(loader({ 2027: kickoff, 2026: finished }), { now: new Date("2027-09-09T21:00:00") });
  assert.equal(r.season, 2027);
});

test("when neither season loads, the error comes through", async () => {
  await assert.rejects(findCurrentSeason(loader({}), { now: new Date("2027-01-03T12:00:00") }), /404/);
});

test("SEASON in the environment overrides it, without asking ESPN", async () => {
  assert.deepEqual(await currentSeason({ leagueId: "x" }, { SEASON: "2024" }), { season: 2024, league: null });
});
