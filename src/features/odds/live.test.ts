import { describe, expect, it } from "vitest";
import type { Odds, RemainingGame, Stakes } from "../../types/api";
import { biggestStake, isDecided, liveStamp, sides, sinceKickoff, teamThisWeek, thisWeek } from "./live";

const st = (win: number, w: [number | null, number | null], l: [number | null, number | null]): Stakes =>
  ({ win, ifWin: { playoff: w[0], bye: w[1] }, ifLose: { playoff: l[0], bye: l[1] } });

const game = (over: Partial<RemainingGame> = {}): RemainingGame => ({
  key: "13-1-2", week: 13, homeId: 1, awayId: 2,
  home: st(0.6, [0.8, 0.1], [0.4, 0.05]), away: st(0.4, [0.5, 0], [0.5, 0]),
  ...over,
});

const odds = (remaining: RemainingGame[], extra: Partial<Odds> = {}): Odds => ({
  sims: 100, weeksLeft: 2, live: true, remaining,
  teams: { 1: { playoff: 0.7, bye: 0, division: 0, seeds: [] }, 2: { playoff: 0.5, bye: 0, division: 0, seeds: [] } },
  ...extra,
});

describe("live week", () => {
  it("this week is the games with stakes", () => {
    const later: RemainingGame = { key: "14-1-2", week: 14, homeId: 1, awayId: 2 };
    expect(thisWeek(odds([game(), later]))).toHaveLength(1);
  });

  it("a side is done once its score reaches its projection", () => {
    const [h, a] = sides(game({ homePts: 133.5, homeProj: 133.5, awayPts: 57.8, awayProj: 88.3 }));
    expect(h.state).toBe("done");
    expect(a.state).toBe("playing");
    expect(sides(game())[0].state).toBe("upcoming");
  });

  it("decided once one side wins nearly every sim", () => {
    expect(isDecided(game({ home: st(0.999, [1, 0], [null, null]), away: st(0.001, [0, 0], [0, 0]) }))).toBe(true);
    expect(isDecided(game())).toBe(false);
  });

  it("stakes: the biggest playoff swing wins, falling back to the bye race", () => {
    expect(biggestStake(game())).toEqual({ id: 1, kind: "playoff", ifWin: 0.8, ifLose: 0.4 });
    const byeOnly = game({ home: st(0.5, [1, 0.6], [1, 0.2]), away: st(0.5, [1, 0.3], [1, 0.3]) });
    expect(biggestStake(byeOnly)).toEqual({ id: 1, kind: "bye", ifWin: 0.6, ifLose: 0.2 });
    const nothing = game({ home: st(0.5, [1, 0], [1, 0]), away: st(0.5, [0, 0], [0, 0]) });
    expect(biggestStake(nothing)).toBeNull();
  });

  it("stakes skip outcomes the sims never saw", () => {
    const g = game({ home: st(1, [0.9, 0], [null, null]), away: st(0, [null, null], [0.3, 0]) });
    expect(biggestStake(g)).toBeNull();
  });

  it("a team's game from its own side", () => {
    const t = teamThisWeek(odds([game({ homePts: 90, awayPts: 100, homeProj: 110, awayProj: 100 })]), 2)!;
    expect(t.me.id).toBe(2);
    expect(t.me.pts).toBe(100);
    expect(t.opp.pts).toBe(90);
  });

  it("movement since kickoff, in points", () => {
    const o = odds([game()], { kickoff: { 1: { playoff: 0.55, bye: 0, division: 0 }, 2: { playoff: 0.5, bye: 0, division: 0 } } });
    expect(sinceKickoff(o, 1)).toBe(15);
    expect(sinceKickoff(o, 2)).toBe(0);
    expect(sinceKickoff(odds([game()]), 1)).toBe(0);
  });

  it("the live stamp follows the scores, and is empty before kickoff", () => {
    expect(liveStamp(odds([game({ homePts: 10, awayPts: 5 })]))).toBe("10-5");
    expect(liveStamp(odds([game()], { live: false }))).toBe("");
  });
});
