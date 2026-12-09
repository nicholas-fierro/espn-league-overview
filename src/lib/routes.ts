// The page's URLs. Pure: paths in, routes out (and back). Unit-tested in routes.test.ts.
//
//   /, /playoffs            Playoffs › Bracket      /standings          Standings › Divisions
//   /playoffs/odds          Playoffs › Odds         /standings/league   Standings › League
//   /playoffs/scenarios     Playoffs › Scenarios    /history            History › All-time
//   /playoffs/whatif        Playoffs › What if
//   /team                   My team › This season   /history/2019       History › one season
//   /team/games, /team/history
//
// Anything else is Playoffs › Bracket. Query strings (old ?season= links) are ignored.

export type PlayoffsView = "bracket" | "odds" | "scenarios" | "whatif";
export type StandingsView = "divisions" | "league";
export type TeamView = "season" | "games" | "history";

export type Route =
  | { tab: "playoffs"; view: PlayoffsView }
  | { tab: "standings"; view: StandingsView }
  /** year null: All-time. */
  | { tab: "history"; year: number | null }
  | { tab: "team"; view: TeamView };

export type Tab = Route["tab"];

export const HOME: Route = { tab: "playoffs", view: "bracket" };

const PLAYOFFS: Record<string, PlayoffsView> = { "": "bracket", odds: "odds", scenarios: "scenarios", whatif: "whatif" };
const STANDINGS: Record<string, StandingsView> = { "": "divisions", league: "league" };
const TEAM: Record<string, TeamView> = { "": "season", games: "games", history: "history" };

/** The route for a pathname; null when the path isn't one of ours (the caller sends it home). */
export function parsePath(pathname: string): Route | null {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length > 2) return null;
  const [head = "", rest = ""] = parts;
  const pick = <T,>(table: Record<string, T>) => (Object.hasOwn(table, rest) ? table[rest] : null);
  switch (head) {
    case "": return HOME;
    case "playoffs": { const view = pick(PLAYOFFS); return view && { tab: "playoffs", view }; }
    case "standings": { const view = pick(STANDINGS); return view && { tab: "standings", view }; }
    case "team": { const view = pick(TEAM); return view && { tab: "team", view }; }
    case "history":
      if (!rest) return { tab: "history", year: null };
      return /^\d{4}$/.test(rest) ? { tab: "history", year: Number(rest) } : null;
    default: return null;
  }
}

const suffix = (s: string) => (s ? "/" + s : "");
const key = <T,>(table: Record<string, T>, v: T) => Object.keys(table).find((k) => table[k] === v) ?? "";

/** The canonical path for a route. */
export function routePath(r: Route): string {
  switch (r.tab) {
    case "playoffs": return "/playoffs" + suffix(key(PLAYOFFS, r.view));
    case "standings": return "/standings" + suffix(key(STANDINGS, r.view));
    case "history": return "/history" + suffix(r.year == null ? "" : String(r.year));
    case "team": return "/team" + suffix(key(TEAM, r.view));
  }
}

/** Where each tab opens. */
export const TAB_HOME: Record<Tab, Route> = {
  playoffs: HOME,
  standings: { tab: "standings", view: "divisions" },
  history: { tab: "history", year: null },
  team: { tab: "team", view: "season" },
};

export interface ViewLink {
  label: string;
  route: Route;
}

/**
 * The view buttons under the masthead for a tab. Odds exists while the regular season has
 * odds and again once it's over (the odds chart and the final table); Scenarios only while
 * there are odds; What if is there all year. My team has views once a team is picked.
 * History has the season strip instead.
 */
export function viewsFor(tab: Tab, { hasOdds, hasTeam, regularSeasonDone = false }: { hasOdds: boolean; hasTeam: boolean; regularSeasonDone?: boolean }): ViewLink[] {
  switch (tab) {
    case "playoffs":
      return [
        { label: "Bracket", route: { tab, view: "bracket" } },
        ...(hasOddsView({ hasOdds, regularSeasonDone }) ? [{ label: "Odds", route: { tab, view: "odds" } } as ViewLink] : []),
        ...(hasOdds ? [{ label: "Scenarios", route: { tab, view: "scenarios" } } as ViewLink] : []),
        { label: "What if", route: { tab, view: "whatif" } },
      ];
    case "standings":
      return [
        { label: "Divisions", route: { tab, view: "divisions" } },
        { label: "League", route: { tab, view: "league" } },
      ];
    case "team":
      return hasTeam ? [
        { label: "This season", route: { tab, view: "season" } },
        { label: "Games", route: { tab, view: "games" } },
        { label: "History", route: { tab, view: "history" } },
      ] : [];
    case "history":
      return [];
  }
}

/** Odds shows while there are odds, and after the regular season (chart and final table). */
const hasOddsView = ({ hasOdds, regularSeasonDone = false }: { hasOdds: boolean; regularSeasonDone?: boolean }) => hasOdds || regularSeasonDone;

/**
 * The route to actually show, once the data is in: Odds falls back to the bracket when
 * there are no odds and the regular season isn't over (no games yet), Scenarios whenever
 * there are no odds, and a History year
 * that isn't a finished season falls back to All-time. What if stays all year. Returns the
 * same route when nothing changes.
 */
export function settleRoute(r: Route, { hasOdds, historyYears, regularSeasonDone = false }: { hasOdds: boolean; historyYears: number[]; regularSeasonDone?: boolean }): Route {
  if (r.tab === "playoffs" && r.view === "odds" && !hasOddsView({ hasOdds, regularSeasonDone })) return HOME;
  if (r.tab === "playoffs" && r.view === "scenarios" && !hasOdds) return HOME;
  if (r.tab === "history" && r.year != null && !historyYears.includes(r.year)) return TAB_HOME.history;
  return r;
}

/** Every season the league has played, newest first. */
export function seasonYears(first: number, current: number) {
  const out: number[] = [];
  for (let y = current; y >= first; y--) out.push(y);
  return out;
}

/** The seasons History offers: every one before the current season, newest first. */
export const historyYears = (first: number, current: number) => seasonYears(first, current - 1);
