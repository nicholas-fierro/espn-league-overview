import { describe, expect, it } from "vitest";
import type { Game, LeagueSeason, Odds, RemainingGame, StandingsTeam } from "../../types/api";
import { pathIn, pfRank, recentResults, weekCard } from "./myTeam";

const team = (id: number, pointsFor: number, seed: number | null = null): StandingsTeam =>
  ({ id, name: `Team ${id}`, divisionId: 0, wins: 0, losses: 0, ties: 0, pointsFor, pointsAgainst: 0, seed, via: seed ? "Best record" : null });
const stakes = (win: number, ifWin: number, ifLose: number, byeWin = 0, byeLose = 0) =>
  ({ win, ifWin: { playoff: ifWin, bye: byeWin }, ifLose: { playoff: ifLose, bye: byeLose } });
const game = (o: Partial<RemainingGame>): RemainingGame => ({ key: "13-1-2", week: 13, homeId: 1, awayId: 2, home: stakes(0.6, 0.9, 0.5), away: stakes(0.4, 0.3, 0.1), ...o });
const odds = (remaining: RemainingGame[], teams: Odds["teams"] = { 1: { playoff: 0.71, bye: 0, division: 0, seeds: [] } }): Odds =>
  ({ sims: 100, weeksLeft: 2, live: false, remaining, teams });
const season = (o: Partial<LeagueSeason>) => ({ overall: [team(1, 1500), team(2, 1600), team(3, 1400)], clinch: null, odds: null, ...o }) as LeagueSeason;
const g = (o: Partial<Game>): Game => ({ week: 1, opp: 2, pts: 100, oppPts: 90, result: "W", kind: "reg", ...o });
const name = (id: number) => `Team ${id}`;

describe("my team", () => {
  it("points-for rank", () => {
    expect(pfRank(season({}).overall, 1)).toEqual({ rank: 2, of: 3 });
  });

  it("this week's game comes from the odds while there are any", () => {
    const d = season({ odds: odds([game({ homePts: 50.5, awayPts: 40 })]) });
    expect(weekCard(d, [], 1)).toEqual({ week: 13, opp: 2, me: 50.5, them: 40, state: "live" });
    expect(weekCard(season({ odds: odds([game({})]) }), [], 2)).toMatchObject({ opp: 1, state: "upcoming" });
  });

  it("after the regular season it's the next postseason game, else the last one", () => {
    const games = [g({ week: 14 }), g({ week: 15, kind: "bye", result: null }), g({ week: 16, kind: "playoff", round: "Semifinal", result: null, pts: 0, oppPts: 0, opp: 3 })];
    expect(weekCard(season({}), games, 1)).toMatchObject({ week: 16, opp: 3, state: "upcoming", round: "Playoffs · Semifinal" });
    expect(weekCard(season({}), games.slice(0, 2), 1)).toMatchObject({ week: 14, state: "final" });
    expect(weekCard(season({}), [], 1)).toBeNull();
  });

  it("path in: this week's playoff stakes while not clinched", () => {
    const p = pathIn(season({ odds: odds([game({})]) }), 1, name);
    expect(p.headline).toBe("71% to make the playoffs");
    expect(p.rows).toEqual([
      { label: "Playoffs if you beat Team 2", value: "90%", tone: undefined },
      { label: "Playoffs if you lose", value: "50%", tone: undefined },
    ]);
  });

  it("path in: a result the sims never saw gets no row", () => {
    const decided = game({ home: { win: 1, ifWin: { playoff: 0.83, bye: 0 }, ifLose: { playoff: null, bye: null } } });
    expect(pathIn(season({ odds: odds([decided]) }), 1, name).rows.map((r) => r.label)).toEqual(["Playoffs if you beat Team 2"]);
  });

  it("path in: once in, the bye race if it's open; nothing if it isn't", () => {
    const clinch = { status: { 1: "x" as const }, seedLock: {}, complete: true, gamesLeft: 2, bounds: { low: 0, high: 0 } };
    const open = season({ clinch, odds: odds([game({ home: stakes(0.6, 1, 1, 0.4, 0) })], { 1: { playoff: 1, bye: 0.2, division: 0, seeds: [] } }) });
    expect(pathIn(open, 1, name)).toEqual({
      headline: "Clinched a playoff spot",
      rows: [{ label: "Bye if you beat Team 2", value: "40%", tone: undefined }, { label: "Bye if you lose", value: "<1%", tone: "out" }],
    });
    const shut = season({ clinch, odds: odds([game({})], { 1: { playoff: 1, bye: 0, division: 0, seeds: [] } }) });
    expect(pathIn(shut, 1, name).rows).toEqual([]);
  });

  it("path in after the regular season: the seed, or the Sacko Bowl", () => {
    const d = season({ overall: [team(1, 1500, 4), team(2, 1600)] });
    expect(pathIn(d, 1, name).headline).toBe("In as the 4th seed · Best record");
    expect(pathIn(d, 2, name).headline).toBe("Missed the playoffs: into the Sacko Bowl");
  });

  it("recent results skip byes and unplayed games", () => {
    const games = [g({ week: 1 }), g({ week: 2, result: "L" }), g({ week: 3, kind: "bye" }), g({ week: 4, result: null })];
    expect(recentResults(games, 5).map((x) => x.week)).toEqual([1, 2]);
  });
});
