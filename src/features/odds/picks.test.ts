import { describe, expect, it } from "vitest";
import type { ScheduleGame } from "../../types/api";
import { changes, gamesOf, livePicks, openingWeek, picksKey, playoffMoves, shownWinner, tapPick, undoPick } from "./picks";

const game = (week: number, homeId: number, awayId: number, winner: ScheduleGame["winner"]): ScheduleGame => ({
  key: `${week}-${homeId}-${awayId}`, week, homeId, awayId,
  homePts: winner === "UNDECIDED" ? 0 : 100, awayPts: winner === "UNDECIDED" ? 0 : winner === "TIE" ? 100 : 90, winner,
});
const played = game(9, 4, 5, "HOME");
const tie = game(10, 4, 6, "TIE");
const open = game(13, 4, 5, "UNDECIDED");
const schedule = [game(13, 1, 2, "UNDECIDED"), open, played, tie];

describe("what-if picks", () => {
  it("key is sorted so the same picks share a cache entry", () => {
    expect(picksKey({ "14-3-1": "HOME", "13-4-5": "AWAY" })).toBe("13-4-5:AWAY,14-3-1:HOME");
    expect(picksKey({})).toBe("");
  });

  it("unplayed games: tapping picks, tapping again undoes, tapping the other side switches", () => {
    let p = tapPick({}, open, "AWAY");
    expect(p).toEqual({ "13-4-5": "AWAY" });
    p = tapPick(p, open, "HOME");
    expect(p).toEqual({ "13-4-5": "HOME" });
    expect(tapPick(p, open, "HOME")).toEqual({});
    expect(shownWinner({}, open)).toBeNull();
  });

  it("played games: the real winner shows picked and is never a change", () => {
    expect(shownWinner({}, played)).toBe("HOME");
    expect(tapPick({}, played, "HOME")).toEqual({});
    const flipped = tapPick({}, played, "AWAY");
    expect(flipped).toEqual({ "9-4-5": "AWAY" });
    expect(shownWinner(flipped, played)).toBe("AWAY");
    // Tapping the flipped side again, or the real winner, undoes it.
    expect(tapPick(flipped, played, "AWAY")).toEqual({});
    expect(tapPick(flipped, played, "HOME")).toEqual({});
  });

  it("a tie has no winner shown; picking either side is a change", () => {
    expect(shownWinner({}, tie)).toBeNull();
    expect(tapPick({}, tie, "HOME")).toEqual({ "10-4-6": "HOME" });
  });

  it("drops picks for games gone from the schedule, and ones the real result now matches", () => {
    const nowPlayed = { ...open, winner: "AWAY" as const, homePts: 80, awayPts: 99 };
    expect(livePicks({ "13-4-5": "AWAY", "9-4-5": "AWAY", "1-1-1": "HOME" }, [nowPlayed, played])).toEqual({ "9-4-5": "AWAY" });
    expect(livePicks({ "13-4-5": "HOME" }, [nowPlayed])).toEqual({ "13-4-5": "HOME" });
  });

  it("chips list changes by week and undo one at a time", () => {
    const p = { "13-4-5": "AWAY", "9-4-5": "AWAY" } as const;
    expect(changes(p, [played, open]).map((c) => [c.game.week, c.side, c.played])).toEqual([[9, "AWAY", true], [13, "AWAY", false]]);
    expect(undoPick(p, "9-4-5")).toEqual({ "13-4-5": "AWAY" });
  });

  it("opens on the first week with games left, else the last week", () => {
    expect(openingWeek(schedule)).toBe(13);
    expect(openingWeek([played, tie])).toBe(10);
    expect(openingWeek([])).toBeNull();
  });

  it("only mine, and who moves in or out of the playoffs", () => {
    expect(gamesOf(schedule, 6)).toEqual([tie]);
    expect(playoffMoves([1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 7])).toEqual({ into: [7], outOf: [6] });
  });
});
