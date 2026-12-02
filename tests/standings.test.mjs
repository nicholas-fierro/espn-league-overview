import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize } from "../lib/espn.js";
import { computeStandings } from "../lib/standings.js";
import { makeFixture } from "./fixture.mjs";

const FORMAT = { recordWildcards: 2, pointsWildcards: 1, divisionWinnersTopSeeds: true, tiebreakers: ["h2h", "pointsFor"] };

// Small hand-built league helper.
function league(teams, games, divisions = [{ id: 0, name: "A" }, { id: 1, name: "B" }, { id: 2, name: "C" }]) {
  return {
    leagueName: "T", season: 2026, currentWeek: 99, regularSeasonWeeks: 14, playoffTeamCount: 6,
    divisions,
    teams: teams.map(([id, divisionId]) => ({ id, name: `T${id}`, divisionId })),
    games: games.map(([week, homeId, awayId, homePts, awayPts]) => ({
      week, homeId, awayId, homePts, awayPts, playoff: false,
      winner: homePts > awayPts ? "HOME" : awayPts > homePts ? "AWAY" : "TIE",
    })),
  };
}

test("fixture: 6 seeds, unique teams, division winners on top, points seed is top PF of the rest", () => {
  const r = computeStandings(normalize(makeFixture()), FORMAT);
  assert.equal(r.seeds.length, 6);
  assert.equal(new Set(r.seeds.map((t) => t.id)).size, 6);
  assert.deepEqual(r.seeds.map((t) => t.via), [
    "Division winner", "Division winner", "Division winner", "Best record", "Best record", "Most points",
  ]);
  const inIds = new Set(r.seeds.slice(0, 5).map((t) => t.id));
  const rest = r.overall.filter((t) => !inIds.has(t.id));
  const maxPF = Math.max(...rest.map((t) => t.pointsFor));
  assert.equal(r.seeds[5].pointsFor, maxPF);
  assert.equal(r.weeksPlayed, 12);
});

test("playoff and unplayed games are excluded from records", () => {
  const r = computeStandings(normalize(makeFixture({ weeksPlayed: 17 })), FORMAT);
  const games = r.overall.reduce((n, t) => n + t.wins + t.losses + t.ties, 0);
  assert.equal(games, 12 * 14); // 14 regular-season weeks only
});

test("two-way tie broken by head-to-head even with fewer points", () => {
  // T1 and T2 both 1-1; T1 beat T2 but has fewer points.
  const l = league([[1, 0], [2, 0], [3, 1]], [
    [1, 1, 2, 100, 90],
    [2, 3, 1, 200, 50],
    [3, 2, 3, 300, 10],
  ]);
  const div = computeStandings(l, FORMAT).divisions.find((d) => d.id === 0);
  assert.equal(div.teams[0].id, 1);
  assert.equal(div.teams[0].tiebreak, "head-to-head");
});

test("falls back to points for when teams never played", () => {
  const l = league([[1, 0], [2, 0], [3, 1], [4, 1]], [
    [1, 1, 3, 100, 90],
    [1, 2, 4, 150, 90],
  ]);
  const div = computeStandings(l, FORMAT).divisions.find((d) => d.id === 0);
  assert.equal(div.teams[0].id, 2);
  assert.equal(div.teams[0].tiebreak, "points for");
});

test("3-way tie: H2H narrows, then re-evaluates the remaining pair", () => {
  // T1,T2,T3 all 2-2. Among the three: T1 2-0, T2 1-1, T3 0-2? No - make T2 and T3 split.
  // H2H among trio: T1 beats T2 and T3 (2-0). T2 vs T3 split 1-1 -> next restart is 2-way: H2H tied -> PF.
  const l = league([[1, 0], [2, 0], [3, 0], [9, 1]], [
    [1, 1, 2, 100, 90],
    [2, 1, 3, 100, 90],
    [3, 2, 3, 120, 80],
    [4, 3, 2, 130, 70],
    [5, 9, 1, 200, 10],
    [6, 9, 1, 200, 10],
    [7, 2, 9, 200, 100],
    [8, 3, 9, 300, 100],
  ]);
  // Records: T1 2-2, T2 2-2, T3 2-2.
  const div = computeStandings(l, FORMAT).divisions.find((d) => d.id === 0);
  assert.deepEqual(div.teams.slice(0, 3).map((t) => [t.wins, t.losses]), [[2, 2], [2, 2], [2, 2]]);
  assert.equal(div.teams[0].id, 1);
  assert.equal(div.teams[0].tiebreak, "head-to-head");
  // T2 PF = 90+120+70+200 = 480, T3 PF = 90+80+130+300 = 600 -> T3 second.
  assert.equal(div.teams[1].id, 3);
  assert.equal(div.teams[1].tiebreak, "points for");
});

// Trimmed real ESPN response (2026, mid week 13). League, team and owner names anonymized;
// team 12 keeps messy whitespace to exercise name cleanup.
import { readFileSync } from "node:fs";
const real = JSON.parse(readFileSync(new URL("./fixtures/espn-2026-week13.json", import.meta.url)));

test("real ESPN payload: normalize maps fields and names are trimmed", () => {
  const n = normalize(real);
  assert.equal(n.season, 2026);
  assert.equal(n.currentWeek, 13);
  assert.equal(n.regularSeasonWeeks, 14);
  assert.equal(n.playoffTeamCount, 6);
  assert.equal(n.divisions.length, 3);
  assert.equal(n.teams.length, 12);
  assert.ok(n.teams.every((t) => t.name === t.name.trim()));
  assert.ok(n.teams.every((t) => !("owner" in t)), "owner names must never reach the API");
  assert.equal(n.games.filter((g) => g.playoff).length, 0);
});

test("real ESPN payload: rebuilt records match ESPN's own records", () => {
  const r = computeStandings(normalize(real), FORMAT);
  assert.equal(r.weeksPlayed, 12);
  for (const t of real.teams) {
    const o = t.record.overall;
    const m = r.overall.find((x) => x.id === t.id);
    assert.equal(m.wins, o.wins, `team ${t.id} wins`);
    assert.equal(m.losses, o.losses, `team ${t.id} losses`);
    assert.ok(Math.abs(m.pointsFor - o.pointsFor) < 0.01, `team ${t.id} PF`);
    assert.ok(Math.abs(m.pointsAgainst - o.pointsAgainst) < 0.01, `team ${t.id} PA`);
  }
});

test("real ESPN payload: seeds after week 12 (H2H breaks ties, unlike ESPN's points rule)", () => {
  const r = computeStandings(normalize(real), FORMAT);
  assert.deepEqual(r.seeds.map((t) => t.id), [6, 10, 4, 11, 5, 7]);
  assert.deepEqual(r.seeds.map((t) => t.via), [
    "Division winner", "Division winner", "Division winner", "Best record", "Best record", "Most points",
  ]);
});

// Trimmed real ESPN response for a completed season (2024), names anonymized.
// Before 2025 the league used ESPN's default format, so seeds must equal ESPN's own.
const real2024 = JSON.parse(readFileSync(new URL("./fixtures/espn-2024-final.json", import.meta.url)));

test("seasons before 2025 use ESPN's default format and reproduce ESPN's seeds", () => {
  const r = computeStandings(normalize(real2024)); // format picked by season
  assert.equal(r.format.name, "ESPN default");
  const espnSeeds = real2024.teams
    .filter((t) => t.playoffSeed <= 6)
    .sort((a, b) => a.playoffSeed - b.playoffSeed)
    .map((t) => t.id);
  assert.deepEqual(r.seeds.map((t) => t.id), espnSeeds);
  assert.ok(r.seeds.every((t) => t.via !== "Most points"));
  assert.equal(r.bubble.points.length, 0);
});

test("seasons from 2025 use the league format", () => {
  assert.equal(computeStandings(normalize(real)).format.name, "League format");
});

// Every season on ESPN, anonymized (ids and scores only), with the champion and last
// place from the league's own records. The league settles both brackets itself.
const expected = JSON.parse(readFileSync(new URL("./fixtures/history/expected.json", import.meta.url)));
const season = (y) => JSON.parse(readFileSync(new URL(`./fixtures/history/espn-${y}.json`, import.meta.url)));

test("history: replayed playoff bracket gives the league's champion every season 2016-2025", () => {
  for (const [y, want] of Object.entries(expected)) {
    const r = computeStandings(normalize(season(y)));
    assert.equal(r.bracket.kind, "actual", y);
    assert.equal(r.bracket.champion?.id, want.champion, `${y} champion`);
  }
});

test("history: toilet bowl gives the league's last place every season 2016-2025", () => {
  for (const [y, want] of Object.entries(expected)) {
    const r = computeStandings(normalize(season(y)));
    assert.equal(r.lastPlace.id, want.last, `${y} last place`);
    assert.equal(r.lastPlace.basis, "toilet", y);
    assert.equal(r.toiletBowl.result.id, want.last, `${y} toilet bowl loser`);
  }
});

test("history: 2016-2017 had 4 divisions, so 4 division winners and 2 wildcards", () => {
  for (const y of [2016, 2017]) {
    const r = computeStandings(normalize(season(y)));
    assert.deepEqual(r.seeds.map((t) => t.via), [
      "Division winner", "Division winner", "Division winner", "Division winner", "Best record", "Best record",
    ]);
  }
});

test("2025: the league's bracket uses its own seeds, not the ones ESPN ran", () => {
  const r = computeStandings(normalize(season(2025)));
  const tiers = season(2025).schedule.filter((g) => g.playoffTierType === "WINNERS_BRACKET");
  const espnFinal = tiers.filter((g) => g.matchupPeriodId === 17)[0];
  const espnChamp = espnFinal.winner === "HOME" ? espnFinal.home.teamId : espnFinal.away.teamId;
  assert.notEqual(r.bracket.champion.id, espnChamp);
  assert.equal(r.seeds[5].via, "Most points");
});

test("in-progress season: bracket is projected from computed seeds", () => {
  const r = computeStandings(normalize(real));
  const b = r.bracket;
  assert.equal(b.kind, "projected");
  assert.deepEqual(b.left.wildcard.teams.map((t) => t.id), [r.seeds[3].id, r.seeds[4].id]);
  assert.deepEqual(b.right.wildcard.teams.map((t) => t.id), [r.seeds[2].id, r.seeds[5].id]);
  assert.equal(b.left.semifinal.teams[0].id, r.seeds[0].id);
  assert.equal(b.left.semifinal.teams[1], null); // waiting on the wild card
  assert.equal(b.champion, null);
});

test("in-progress season: toilet bowl is projected and last place is the bottom of the standings", () => {
  const live = computeStandings(normalize(real));
  assert.equal(live.toiletBowl.kind, "projected");
  assert.deepEqual(live.toiletBowl.left.wildcard.teams.map((t) => t.seed), [8, 9]);
  assert.deepEqual(live.toiletBowl.right.wildcard.teams.map((t) => t.seed), [7, 10]);
  assert.deepEqual(live.lastPlace, { id: live.overall.at(-1).id, basis: "standings" });
});

test("ESPN-hosted custom logos go through the proxy; others are left alone", async () => {
  const { proxiedLogo } = await import("../api/logo.js");
  assert.match(proxiedLogo("https://mystique-api.fantasy.espn.com/apis/v1/domains/lm/images/x"), /^\/api\/logo\?u=/);
  assert.equal(proxiedLogo("https://i.imgur.com/a.png"), "https://i.imgur.com/a.png");
  const { GET } = await import("../api/logo.js");
  const res = await GET(new Request("http://x/api/logo?u=" + encodeURIComponent("https://evil.example.com/a.png")));
  assert.equal(res.status, 403);
});

test("auth: only the right password gets a cookie that passes; next can't leave the site", async () => {
  process.env.SITE_PASSWORD = "test-pw";
  const { POST } = await import("../api/login.js");
  const { isAuthed, safeNext, COOKIE } = await import("../lib/auth.js");
  const post = (pw, next = "/") => POST(new Request("https://x/api/login", {
    method: "POST", body: new URLSearchParams({ password: pw, next }),
  }));

  const bad = await post("nope");
  assert.equal(bad.status, 303);
  assert.match(bad.headers.get("location"), /error=1/);
  assert.equal(bad.headers.get("set-cookie"), null);

  const good = await post("test-pw", "/?season=2024");
  assert.equal(good.headers.get("location"), "/?season=2024");
  const cookie = good.headers.get("set-cookie").split(";")[0];
  assert.match(good.headers.get("set-cookie"), /HttpOnly/);
  assert.ok(await isAuthed(new Request("https://x/", { headers: { cookie } })));
  assert.ok(!(await isAuthed(new Request("https://x/", { headers: { cookie: `${COOKIE}=forged` } }))));
  assert.ok(!(await isAuthed(new Request("https://x/"))));

  for (const n of ["//evil.com", "https://evil.com", "/\\evil.com"]) assert.equal(safeNext(n), "/");
  delete process.env.SITE_PASSWORD;
});

test("clinch: mid-season statuses are consistent with every remaining outcome", () => {
  const r = computeStandings(normalize(real)); // 2026, 2 weeks left
  const st = r.clinch.status;
  assert.equal(r.clinch.gamesLeft, 12);
  assert.ok(r.clinch.complete);
  // 4-8 with the league's lowest points can't get in. The 9-3 leader isn't safe yet: if it
  // loses both games at the season's low score, a 7-5 team winning out at the high score
  // can pass it on points in a 9-5 tie, since ties go to points alone.
  const top = r.overall[0], worstPF = [...r.overall].sort((a, b) => a.pointsFor - b.pointsFor)[0];
  assert.equal(st[top.id], null);
  assert.equal(st[worstPF.id], "e");
  // Clinched teams are seeded today; eliminated teams aren't.
  for (const t of r.overall) {
    if (["x", "y", "z"].includes(st[t.id])) assert.ok(t.seed, `${t.id} clinched but unseeded`);
    if (st[t.id] === "e") assert.equal(t.seed, null);
  }
});

test("clinch: nothing to compute once the regular season is over", () => {
  assert.equal(computeStandings(normalize(season(2024))).clinch, null);
});

test("league format: record ties go to total points (commissioner's rules)", () => {
  // 2026 (real fixture, after week 12): 7-5 tie between ids 5 and 7, id 5 won their one
  // meeting but id 7 has more points -> id 7 is the 5th seed; id 5 falls out and the
  // top scorer left (id 1) is 6th. 8-4 division winners 4 and 10: points put 4 at 2.
  const r = computeStandings(normalize(real));
  assert.deepEqual(r.seeds.map((t) => t.id), [6, 4, 10, 11, 7, 1]);
  assert.equal(r.seeds[4].tiebreak, "points for");
  // 2025: four 8-6 teams. Division winner 3 takes seed 3; of the rest, 4 and 12 have the
  // most points for seeds 4-5; 2 falls out and the top scorer left (11) is 6th.
  const y = computeStandings(normalize(season(2025)));
  assert.deepEqual(y.seeds.map((t) => t.id), [10, 1, 3, 4, 12, 11]);
  assert.equal(y.seeds[5].via, "Most points");
});

test("reseeding from 2025: the 1 seed plays the lowest seed left after the wild cards", () => {
  // 2025 wild cards: 4 beat 5, 6 beat 3. Reseeded: 1 v 6, 2 v 4. Fixed it would be 1 v 4,
  // and the 4 seed outscored the 1 seed that week, so Benny's title depends on it.
  const y = computeStandings(normalize(season(2025)));
  assert.equal(y.bracket.reseed, true);
  assert.deepEqual(y.bracket.left.semifinal.teams.map((t) => t.seed), [1, 6]);
  assert.deepEqual(y.bracket.right.semifinal.teams.map((t) => t.seed), [2, 4]);
  assert.deepEqual(y.bracket.left.wildcard.teams.map((t) => t.seed), [3, 6]);
  assert.equal(y.bracket.champion.id, expected[2025].champion);
  // Before 2025 the bracket is fixed: 1 meets the 4/5 winner even when 3/6 gives a lower seed.
  const old = computeStandings(normalize(season(2024)));
  assert.equal(old.bracket.reseed, false);
  assert.deepEqual(old.bracket.left.wildcard.teams.map((t) => t.seed), [4, 5]);
});

test("reseeding from 2025 applies to the toilet bowl too, mirrored", () => {
  // 2025 round 1 losers (who sink on): 8 and 10. The 12 seed takes the best seed still
  // sinking (8), the 11 seed the other (10).
  const t = computeStandings(normalize(season(2025))).toiletBowl;
  assert.equal(t.reseed, true);
  assert.deepEqual(t.left.semifinal.teams.map((x) => x.seed), [12, 8]);
  assert.deepEqual(t.right.semifinal.teams.map((x) => x.seed), [11, 10]);
  assert.equal(computeStandings(normalize(season(2024))).toiletBowl.reseed, false);
});

test("clinch: seed lock is separate from clinching a side", () => {
  const r = computeStandings(normalize(real));
  const { status, seedLock } = r.clinch;
  // Only teams that have clinched in or out can have a locked position, and a locked
  // position is the one they hold today.
  const order = [...r.seeds.map((t) => t.id), ...r.overall.filter((t) => !t.seed).map((t) => t.id)];
  for (const [id, pos] of Object.entries(seedLock)) {
    assert.ok(status[id], `${id} locked without clinching`);
    assert.equal(order.indexOf(+id) + 1, pos);
  }
  // 2026 after week 12: Gronky Kong (9) is eliminated but could still finish anywhere 7-12.
  assert.equal(status[9], "e");
  assert.equal(seedLock[9], undefined);
});

test("history: franchises carry titles and last places from every replayed season", async () => {
  const { buildHistory, parseOrgNames } = await import("../lib/history.js");
  const entry = (raw) => { const league = normalize(raw); return { league, standings: computeStandings(league) }; };
  const bySeason = Object.fromEntries(Object.keys(expected).map((y) => [y, entry(season(y))]));
  bySeason[2026] = entry(real);
  const h = buildHistory(bySeason, parseOrgNames('{"10":"Org Ten"}'));
  assert.deepEqual(h.seasons, [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026]);
  assert.equal(h.franchises.length, 12);
  for (const [y, want] of Object.entries(expected)) {
    assert.ok(h.franchises.find((f) => f.id === want.champion).career.titles.includes(+y), `${y} title`);
    assert.ok(h.franchises.find((f) => f.id === want.last).career.lastPlaces.includes(+y), `${y} last`);
  }
  const ten = h.franchises.find((f) => f.id === 10);
  assert.equal(ten.org, "Org Ten");
  assert.equal(h.franchises.find((f) => f.id === 1).org, null);
  assert.equal(ten.seasons[2025].finish.kind, "champion");
  // 2026 is still in the regular season: nothing final, and it doesn't count as a finished season.
  assert.equal(ten.seasons[2026].finish.done, false);
  assert.equal(ten.career.completed, 10);
  // Game log: 14 regular-season games, then the league's own bracket. 2025's champion
  // played the wild card week as a bye, then the reseeded semifinal against the 6 seed.
  const g = ten.seasons[2025].games;
  assert.equal(g.filter((x) => x.kind === "reg").length, 14);
  assert.deepEqual(g.filter((x) => x.kind !== "reg").map((x) => [x.week, x.kind, x.round, x.result]),
    [[15, "bye", "Bye", null], [16, "playoff", "Semifinal", "W"], [17, "playoff", "Championship", "W"]]);
  assert.equal(g.find((x) => x.week === 16).opp, 11);
  // 2026 so far: 12 results, 2 still to play.
  const g26 = ten.seasons[2026].games;
  assert.equal(g26.filter((x) => x.result).length, 12);
  assert.equal(g26.filter((x) => !x.result).length, 2);
  // Bad JSON in the env var just means no nicknames.
  assert.deepEqual(parseOrgNames("{oops"), {});
});

test("week lineups: starters sorted by slot, bench apart, pre-2018 seasons starters only", async () => {
  const { normalizeWeek } = await import("../lib/espn.js");
  const player = (slot, pos, name, pts) => ({ lineupSlotId: slot, playerPoolEntry: { appliedStatTotal: pts, player: { defaultPositionId: pos, fullName: name } } });
  const raw = { seasonId: 2025, schedule: [{ matchupPeriodId: 3,
    home: { teamId: 1, totalPoints: 30, rosterForCurrentScoringPeriod: { entries: [player(17, 5, "Kicker", 5), player(20, 2, "Bench RB", 12), player(0, 1, "QB", 25)] } },
    away: { teamId: 2, totalPoints: 9, rosterForMatchupPeriod: { entries: [player(0, 3, "Old WR", 9)] } } }] };
  const w = normalizeWeek(raw, 3);
  assert.deepEqual(w.teams[1].starters.map((p) => p.slot), ["QB", "K"]);
  assert.deepEqual(w.teams[1].bench.map((p) => p.name), ["Bench RB"]);
  assert.equal(w.teams[1].hasBench, true);
  // No current-period roster: starters only, slot falls back to the player's position.
  assert.deepEqual(w.teams[2].starters.map((p) => [p.slot, p.name]), [["WR", "Old WR"]]);
  assert.equal(w.teams[2].hasBench, false);
});
