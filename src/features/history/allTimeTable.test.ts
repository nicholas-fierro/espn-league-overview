import { describe, expect, it } from "vitest";
import type { History } from "../../types/api";
import { allTimeRows, DEFAULT_SORT, nextSort, sortRows } from "./allTimeTable";

const fr = (id: number, org: string | null, c: Partial<History["franchises"][0]["career"]>, name = `Team ${id}`) => ({
  id, org,
  seasons: { 2024: { name: `Old ${id}`, logo: null }, 2025: { name, logo: null } },
  career: { wins: 0, losses: 0, ties: 0, pointsFor: 0, titles: [], runnerUps: [], lastPlaces: [], playoffs: [], seasons: 2, completed: 2, ...c },
});
const history = {
  current: 2025,
  seasons: [2024, 2025],
  franchises: [
    fr(1, null, { titles: [2024], playoffs: [2024], wins: 10, losses: 16, pointsFor: 2500 }),
    fr(2, "Ace", { titles: [2025], playoffs: [2024, 2025], wins: 18, losses: 8, pointsFor: 2900 }),
    fr(3, null, { lastPlaces: [2024, 2025], wins: 6, losses: 19, ties: 1, pointsFor: 2100 }),
    fr(4, null, { playoffs: [2025], wins: 14, losses: 12, pointsFor: 2700 }),
  ],
} as unknown as History;

const ids = (rows: { id: number }[]) => rows.map((r) => r.id);

describe("all-time table", () => {
  it("one row per franchise, named by owner nickname or latest team name", () => {
    const rows = allTimeRows(history);
    expect(rows.map((r) => r.name)).toEqual(["Team 1", "Ace", "Team 3", "Team 4"]);
    expect(rows[2]).toMatchObject({ sackos: 2, wins: 6, losses: 19, ties: 1 });
    expect(rows[2].pct).toBeCloseTo(6.5 / 26);
  });

  it("titles first by default, ties broken by playoff trips", () => {
    expect(ids(sortRows(allTimeRows(history), DEFAULT_SORT))).toEqual([2, 1, 4, 3]);
  });

  it("sorts by record (win share), sackos and names", () => {
    const rows = allTimeRows(history);
    expect(ids(sortRows(rows, { key: "record", desc: true }))).toEqual([2, 4, 1, 3]);
    expect(ids(sortRows(rows, { key: "record", desc: false }))).toEqual([3, 1, 4, 2]);
    expect(ids(sortRows(rows, { key: "sackos", desc: true }))[0]).toBe(3);
    expect(ids(sortRows(rows, { key: "name", desc: false }))).toEqual([2, 1, 3, 4]);
  });

  it("tapping a column flips it; a new column starts its own way", () => {
    expect(nextSort(DEFAULT_SORT, "titles")).toEqual({ key: "titles", desc: false });
    expect(nextSort(DEFAULT_SORT, "name")).toEqual({ key: "name", desc: false });
    expect(nextSort(DEFAULT_SORT, "record")).toEqual({ key: "record", desc: true });
  });
});
