import { describe, expect, it } from "vitest";
import type { Game, History } from "../../types/api";
import { gameSays, isLive, leagueWeek, scoreTxt, tally, teamIn } from "./games";

const g = (o: Partial<Game>): Game => ({ week: 1, opp: 2, pts: null, oppPts: null, result: null, kind: "reg", ...o });

const season = (name: string, games: Game[]) => ({ name, logo: null, games } as unknown as History["franchises"][0]["seasons"][0]);
const history = {
  seasons: [2025],
  franchises: [
    { id: 1, org: "Ann", career: {}, seasons: { 2025: season("Aces", [g({ opp: 2, pts: 100, oppPts: 90, result: "W" })]) } },
    { id: 2, org: null, career: {}, seasons: { 2025: season("Bees", [g({ opp: 1, pts: 90, oppPts: 100, result: "L" })]) } },
    { id: 3, org: null, career: {}, seasons: { 2025: season("Cats", [g({ opp: 4, pts: 0, oppPts: 0 })]) } },
    { id: 4, org: null, career: {}, seasons: { 2025: season("Dogs", [g({ opp: 3, pts: 0, oppPts: 0 })]) } },
  ],
} as unknown as History;

describe("game helpers", () => {
  it("live means points on the board and no result", () => {
    expect(isLive(g({ pts: 50, oppPts: 0 }))).toBe(true);
    expect(isLive(g({ pts: 0, oppPts: 0 }))).toBe(false);
    expect(isLive(g({ pts: 50, oppPts: 40, result: "W" }))).toBe(false);
  });

  it("score text and tallies", () => {
    expect(scoreTxt(g({ pts: 101.26, oppPts: 99 }))).toBe("101.3–99.0");
    expect(scoreTxt(g({}))).toBe("");
    expect(tally([g({ result: "W" }), g({ result: "L" }), g({ result: "W" })])).toBe("2-1");
    expect(tally([g({ result: "T" })])).toBe("0-0-1");
  });

  it("describes games", () => {
    expect(gameSays(g({ week: 3, pts: 100, oppPts: 90, result: "W" }), { name: "Bees" })).toBe("Week 3, won 100.0–90.0 vs Bees");
    expect(gameSays(g({ week: 15, kind: "toilet", round: "Round 1" }), { name: "Bees" })).toBe("Week 15, Sacko Bowl Round 1, not played yet vs Bees");
    expect(gameSays(g({ week: 15, kind: "bye", pts: 88 }))).toBe("Week 15, first-round bye, 88.0 points");
  });

  it("teamIn falls back for unknown teams", () => {
    expect(teamIn(history, 1, 2025)).toMatchObject({ name: "Aces", org: "Ann" });
    expect(teamIn(history, 9, 2025)).toMatchObject({ name: "?", org: null });
  });

  it("leagueWeek lists each game once", () => {
    const rows = leagueWeek(history, 2025, 1);
    expect(rows.map((r) => [r.a, r.b, r.done])).toEqual([[1, 2, true], [3, 4, false]]);
  });
});
