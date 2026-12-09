import { describe, expect, it } from "vitest";
import type { Scenarios, TeamScenario } from "../../types/api";
import { groupTeams, literalParts, orderLiterals, routeLabel, topClinch } from "./scenarios";

const lit = (a: number, b: number, margin: number, game = false) => ({ a, b, margin, game });

describe("scenario wording", () => {
  it("results from the team's side", () => {
    expect(literalParts(lit(1, 2, 0, true), 1)).toEqual(["Win"]);
    expect(literalParts(lit(3, 4, 0, true), 1)).toEqual([{ team: 4 }, " loses"]);
  });

  it("points races: a lead to keep, or a margin to beat", () => {
    expect(literalParts(lit(1, 2, -1.9), 1)).toEqual(["Stay ahead of ", { team: 2 }, " in total points (lead 1.90)"]);
    expect(literalParts(lit(1, 2, 19.42), 1)).toEqual(["Outscore ", { team: 2 }, " by 19.43+"]);
    expect(literalParts(lit(2, 1, 5), 1)).toEqual([{ team: 2 }, " outscores you", " by 5.01+"]);
    expect(literalParts(lit(3, 4, -10), 1)).toEqual([{ team: 3 }, " stays ahead of ", { team: 4 }, " in total points (lead 10.00)"]);
  });

  it("own result first, then other results, then points", () => {
    const l = [lit(3, 4, -2), lit(5, 6, 0, true), lit(1, 2, 0, true)];
    expect(orderLiterals(l, 1).map((x) => x.a)).toEqual([1, 5, 3]);
  });

  it("badge: only the biggest thing clinched", () => {
    expect(topClinch(["playoffs", "division"])).toBe("division");
    expect(topClinch([])).toBeNull();
  });

  it("route labels by mode", () => {
    expect(routeLabel({ target: "bye", includes: ["division"] }, "final")).toBe("Bye + division");
    expect(routeLabel({ target: "playoffs", includes: [] }, "canClinch")).toBe("Clinch a playoff spot");
  });
});

describe("grouping", () => {
  const team = (teamId: number, target: TeamScenario["routes"][number]["target"]): TeamScenario => ({
    teamId, clinched: [], hidden: [], games: [],
    routes: [{ target, includes: [], chance: 0.5, holdsNow: false, common: [], anyOf: [], moreWays: 0 }],
  });
  const sc: Scenarios = { week: 14, mode: "final", others: [], teams: [team(1, "pointsSpot"), team(2, "bye"), team(3, "pointsSpot")] };

  it("groups by best route, races in order, your team pulled out", () => {
    const { own, groups } = groupTeams(sc, 3);
    expect(own?.teamId).toBe(3);
    expect(groups.map((g) => [g.key, g.teams.map((t) => t.teamId)])).toEqual([["bye", [2]], ["pointsSpot", [1]]]);
  });
});
