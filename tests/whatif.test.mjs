import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { normalize } from "../lib/espn.js";
import { computeStandings } from "../lib/standings.js";
import { computeOdds, forceWinner, gameKey } from "../lib/odds.js";
import { applyPlayedPicks, cleanPicks, computeWhatIf, isSeasonSettled } from "../lib/whatif.js";
import { formatForSeason } from "../lib/config.js";

const load = (path) => normalize(JSON.parse(readFileSync(new URL(path, import.meta.url))));
const mid = load("./fixtures/espn-2026-week13.json");
const SIMS = 3000;

const isReg = (league) => (g) => !g.playoff && g.week <= league.regularSeasonWeeks;
const playedGamesOf = (league, id) =>
  league.games.filter((g) => isReg(league)(g) && g.winner !== "UNDECIDED" && (g.homeId === id || g.awayId === id));
const lostBy = (id) => (g) => (g.homeId === id ? g.winner === "AWAY" : g.winner === "HOME");
const winFor = (g, id) => (g.homeId === id ? "HOME" : "AWAY");

test("forceWinner: scores swap so the picked side keeps the higher one", () => {
  const g = { week: 3, homeId: 1, awayId: 2, homePts: 90.5, awayPts: 120.25, winner: "AWAY" };
  assert.deepEqual(forceWinner(g, "HOME"), { ...g, homePts: 120.25, awayPts: 90.5, winner: "HOME" });
  assert.equal(forceWinner(g, "AWAY"), g, "the real winner is no change");
  assert.equal(forceWinner(g, undefined), g);
  const tie = { ...g, homePts: 100, awayPts: 100, winner: "TIE" };
  assert.deepEqual(forceWinner(tie, "AWAY"), { ...tie, awayPts: 100.01, winner: "AWAY" });
});

test("flipping played games keeps the league's points for and against", () => {
  const picks = {};
  for (const g of playedGamesOf(mid, 5)) picks[gameKey(g)] = g.winner === "HOME" ? "AWAY" : "HOME";
  const real = computeStandings(mid);
  const flipped = computeStandings(applyPlayedPicks(mid, picks));
  const sum = (st, k) => Math.round(st.overall.reduce((s, t) => s + t[k], 0) * 100);
  assert.equal(sum(flipped, "pointsFor"), sum(real, "pointsFor"));
  assert.equal(sum(flipped, "pointsAgainst"), sum(real, "pointsAgainst"));
  const t5 = (st) => st.overall.find((t) => t.id === 5);
  assert.equal(t5(flipped).wins, t5(real).losses);
});

test("mid-season: with no picks it's the baseline odds", () => {
  const w = computeWhatIf(mid, formatForSeason(mid.season), {}, { sims: SIMS });
  assert.equal(w.exact, false);
  assert.deepEqual(w.teams, computeOdds(mid, formatForSeason(mid.season), { sims: SIMS }).teams);
});

test("mid-season: winning a game already lost raises a bubble team's odds, with unplayed picks on top", () => {
  const fmt = formatForSeason(mid.season);
  const id = 5; // on the bubble in the week-13 fixture
  const base = computeWhatIf(mid, fmt, {}, { sims: SIMS });
  const loss = playedGamesOf(mid, id).find(lostBy(id));
  assert.ok(loss, "team 5 has a loss to flip");
  const played = { [gameKey(loss)]: winFor(loss, id) };
  const flipped = computeWhatIf(mid, fmt, played, { sims: SIMS });
  assert.ok(flipped.teams[id].playoff > base.teams[id].playoff, `${flipped.teams[id].playoff} > ${base.teams[id].playoff}`);

  // Add a pick for an unplayed game: losing it lowers the odds again, so both picks count.
  const next = mid.games.find((g) => isReg(mid)(g) && g.winner === "UNDECIDED" && (g.homeId === id || g.awayId === id));
  const both = computeWhatIf(mid, fmt, { ...played, [gameKey(next)]: next.homeId === id ? "AWAY" : "HOME" }, { sims: SIMS });
  assert.ok(both.teams[id].playoff < flipped.teams[id].playoff);
});

test("playoff and Sacko Bowl games can't be picked", () => {
  const fin = load("./fixtures/history/espn-2024.json");
  const po = fin.games.find((g) => g.playoff);
  assert.ok(po, "the fixture has playoff games");
  const key = gameKey(po);
  assert.deepEqual(cleanPicks(fin, { [key]: po.winner === "HOME" ? "AWAY" : "HOME" }), {});
  const fmt = formatForSeason(fin.season);
  assert.deepEqual(computeWhatIf(fin, fmt, { [key]: "HOME" }), computeWhatIf(fin, fmt, {}));
});

for (const year of [2019, 2024, 2025]) {
  test(`after the season (${year}): no picks gives the real seeds in that season's format, exactly`, () => {
    const lg = load(`./fixtures/history/espn-${year}.json`);
    const fmt = formatForSeason(year);
    const w = computeWhatIf(lg, fmt, {});
    const real = computeStandings(lg);
    assert.equal(w.exact, true);
    assert.equal(w.sims, 0);
    assert.deepEqual(w.standings.seeds.map((t) => t.id), real.seeds.map((t) => t.id));
    for (const t of real.seeds) assert.equal(w.teams[t.id].playoff, 1);
    assert.ok(isSeasonSettled(lg));
  });
}

test("after the season: flipping one played game changes the seeds; later rounds are tbd", () => {
  const lg = load("./fixtures/history/espn-2024.json");
  const fmt = formatForSeason(lg.season);
  const real = computeStandings(lg);
  const inIds = new Set(real.seeds.map((t) => t.id));
  const firstOut = real.overall.find((t) => !inIds.has(t.id));
  // Some single loss of the first team out, flipped, puts it in.
  const found = playedGamesOf(lg, firstOut.id).filter(lostBy(firstOut.id)).map((g) => {
    const w = computeWhatIf(lg, fmt, { [gameKey(g)]: winFor(g, firstOut.id) });
    return w.standings.seeds.some((t) => t.id === firstOut.id) ? w : null;
  }).find(Boolean);
  assert.ok(found, `one flipped game puts team ${firstOut.id} in`);
  assert.equal(found.exact, true);
  assert.equal(found.teams[firstOut.id].playoff, 1);
  assert.equal(found.standings.seeds.length, 6);
  const nowOut = real.seeds.filter((t) => !found.standings.seeds.some((s) => s.id === t.id));
  assert.equal(nowOut.length, 1, "exactly one team drops out");
  assert.equal(found.teams[nowOut[0].id].playoff, 0);

  // The bracket starts from the new seeds, with nothing played.
  const b = found.standings.bracket;
  assert.equal(b.kind, "projected");
  assert.equal(b.result, null);
  for (const m of [b.left.wildcard, b.right.wildcard, b.left.semifinal, b.right.semifinal, b.final]) assert.equal(m.status, "upcoming");
  const wcIds = [...b.left.wildcard.teams, ...b.right.wildcard.teams].map((t) => t.id);
  assert.deepEqual(new Set(wcIds), new Set(found.standings.seeds.slice(2).map((t) => t.id)));
  assert.equal(found.standings.lastPlace.basis, "standings");
  assert.equal(found.standings.lastPlace.id, found.standings.overall.at(-1).id);
});

test("the league response lists every regular-season game for the picker", () => {
  const st = computeStandings(mid);
  const reg = mid.games.filter(isReg(mid));
  assert.equal(st.schedule.length, reg.length);
  assert.ok(st.schedule.every((g) => g.week <= mid.regularSeasonWeeks && g.key === `${g.week}-${g.homeId}-${g.awayId}`));
  assert.ok(st.schedule.some((g) => g.winner === "UNDECIDED") && st.schedule.some((g) => g.winner !== "UNDECIDED"));
});
