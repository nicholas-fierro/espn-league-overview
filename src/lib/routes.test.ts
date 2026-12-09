import { describe, expect, it } from "vitest";
import { historyYears, parsePath, routePath, seasonYears, settleRoute, viewsFor, type Route } from "./routes";

describe("routes", () => {
  it("parses every path the page has", () => {
    expect(parsePath("/")).toEqual({ tab: "playoffs", view: "bracket" });
    expect(parsePath("/playoffs")).toEqual({ tab: "playoffs", view: "bracket" });
    expect(parsePath("/playoffs/odds")).toEqual({ tab: "playoffs", view: "odds" });
    expect(parsePath("/playoffs/whatif")).toEqual({ tab: "playoffs", view: "whatif" });
    expect(parsePath("/playoffs/scenarios")).toEqual({ tab: "playoffs", view: "scenarios" });
    expect(parsePath("/standings")).toEqual({ tab: "standings", view: "divisions" });
    expect(parsePath("/standings/league")).toEqual({ tab: "standings", view: "league" });
    expect(parsePath("/history")).toEqual({ tab: "history", year: null });
    expect(parsePath("/history/2019")).toEqual({ tab: "history", year: 2019 });
    expect(parsePath("/team")).toEqual({ tab: "team", view: "season" });
    expect(parsePath("/team/games")).toEqual({ tab: "team", view: "games" });
    expect(parsePath("/team/history")).toEqual({ tab: "team", view: "history" });
  });

  it("tolerates a trailing slash", () => {
    expect(parsePath("/standings/league/")).toEqual({ tab: "standings", view: "league" });
  });

  it("unknown paths are null (the page sends them home)", () => {
    for (const p of ["/nope", "/playoffs/bracket", "/history/19", "/history/2019/x", "/team/constructor", "/standings/toString"]) {
      expect(parsePath(p)).toBeNull();
    }
  });

  it("round-trips: every route has one canonical path", () => {
    const routes: Route[] = [
      { tab: "playoffs", view: "bracket" }, { tab: "playoffs", view: "odds" }, { tab: "playoffs", view: "scenarios" }, { tab: "playoffs", view: "whatif" },
      { tab: "standings", view: "divisions" }, { tab: "standings", view: "league" },
      { tab: "history", year: null }, { tab: "history", year: 2019 },
      { tab: "team", view: "season" }, { tab: "team", view: "games" }, { tab: "team", view: "history" },
    ];
    for (const r of routes) expect(parsePath(routePath(r))).toEqual(r);
    expect(routePath({ tab: "playoffs", view: "bracket" })).toBe("/playoffs");
    expect(routePath({ tab: "history", year: 2019 })).toBe("/history/2019");
  });

  it("views: Odds and What if only with odds; My team only with a team", () => {
    expect(viewsFor("playoffs", { hasOdds: true, hasTeam: false }).map((v) => v.label)).toEqual(["Bracket", "Odds", "Scenarios", "What if"]);
    expect(viewsFor("playoffs", { hasOdds: false, hasTeam: false }).map((v) => v.label)).toEqual(["Bracket", "What if"]);
    // After the regular season: Odds comes back (chart and final table); What if is there all year.
    expect(viewsFor("playoffs", { hasOdds: false, hasTeam: false, regularSeasonDone: true }).map((v) => v.label)).toEqual(["Bracket", "Odds", "What if"]);
    expect(viewsFor("team", { hasOdds: true, hasTeam: false })).toEqual([]);
    expect(viewsFor("team", { hasOdds: true, hasTeam: true }).map((v) => v.label)).toEqual(["This season", "Games", "History"]);
  });

  it("settles routes the data can't show", () => {
    const years = [2025, 2024];
    expect(settleRoute({ tab: "playoffs", view: "odds" }, { hasOdds: false, historyYears: years })).toEqual({ tab: "playoffs", view: "bracket" });
    expect(settleRoute({ tab: "playoffs", view: "scenarios" }, { hasOdds: false, historyYears: years, regularSeasonDone: true })).toEqual({ tab: "playoffs", view: "bracket" });
    const after: Route = { tab: "playoffs", view: "odds" };
    expect(settleRoute(after, { hasOdds: false, historyYears: years, regularSeasonDone: true })).toBe(after);
    const wi: Route = { tab: "playoffs", view: "whatif" };
    expect(settleRoute(wi, { hasOdds: false, historyYears: years, regularSeasonDone: true })).toBe(wi);
    const odds: Route = { tab: "playoffs", view: "whatif" };
    expect(settleRoute(odds, { hasOdds: true, historyYears: years })).toBe(odds);
    expect(settleRoute(odds, { hasOdds: false, historyYears: years })).toBe(odds); // What if all year
    expect(settleRoute({ tab: "history", year: 2026 }, { hasOdds: true, historyYears: years })).toEqual({ tab: "history", year: null });
    const y: Route = { tab: "history", year: 2024 };
    expect(settleRoute(y, { hasOdds: false, historyYears: years })).toBe(y);
  });

  it("season lists come from the current season, not the calendar", () => {
    expect(seasonYears(2016, 2019)).toEqual([2019, 2018, 2017, 2016]);
    expect(historyYears(2016, 2019)).toEqual([2018, 2017, 2016]);
  });
});
