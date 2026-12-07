import { useEffect, useMemo, useRef } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { currentLeagueQuery, leagueQuery } from "./api/queries";
import { FIRST_SEASON } from "./config/league";
import { HistorySeason } from "./features/history/HistorySeason";
import { AllTime } from "./features/history/AllTime";
import { Masthead } from "./features/masthead/Masthead";
import { SeasonPicker } from "./features/masthead/SeasonPicker";
import { MyTeamPage } from "./features/my-team/MyTeamPage";
import { MainTabs } from "./features/nav/MainTabs";
import { ViewBar } from "./features/nav/ViewBar";
import { PlayoffsPage } from "./features/playoffs/PlayoffsPage";
import { isRegularSeasonDone } from "./features/season/seasonState";
import { StandingsPage } from "./features/standings/StandingsPage";
import { TeamModal } from "./features/team-modal/TeamModal";
import { navigate, useRoute } from "./hooks/useRoute";
import { useScrollbarWidthVar } from "./hooks/useScrollbarWidthVar";
import { useSeasonPrefetch } from "./hooks/useSeasonPrefetch";
import { cx } from "./lib/css";
import { historyYears, parsePath, settleRoute, viewsFor, type Route } from "./lib/routes";
import { MyTeamProvider, useMyTeam } from "./state/MyTeamContext";
import { SeasonProvider } from "./state/SeasonContext";
import { TeamModalContext, type TeamModalApi } from "./state/TeamModalContext";
import type { LeagueSeason } from "./types/api";

export function App() {
  // The current season (the newest with games played; the server decides) drives Playoffs,
  // Standings and My team, and says which seasons History offers.
  const cur = useQuery(currentLeagueQuery());
  return (
    <MyTeamProvider teams={cur.data?.overall ?? null}>
      <Page cur={cur.data ?? null} curError={cur.isError ? cur.error.message : null} curFetching={cur.isFetching} />
    </MyTeamProvider>
  );
}

function Page({ cur, curError, curFetching }: { cur: LeagueSeason | null; curError: string | null; curFetching: boolean }) {
  const route = useRoute();
  const { id: myTeam } = useMyTeam();
  const current = cur?.season ?? null;
  const years = useMemo(() => (current ? historyYears(FIRST_SEASON, current) : []), [current]);

  // Unknown paths go home, and routes the data can't show settle (What if with no odds, Odds
  // with neither odds nor a finished regular season, a History year that isn't a finished
  // season). Both rewrite the URL, without a new entry.
  useEffect(() => {
    if (!parsePath(location.pathname)) return navigate("/", { replace: true });
    if (!cur) return;
    const settled = settleRoute(route, { hasOdds: Boolean(cur.odds), historyYears: years, regularSeasonDone: isRegularSeasonDone(cur) });
    if (settled !== route) navigate(settled, { replace: true });
  }, [route, cur, years]);

  // A History season page. While a season that isn't cached yet loads, the last one stays
  // up (dimmed) so the page keeps its height instead of collapsing to a placeholder.
  const year = route.tab === "history" ? route.year : null;
  const past = useQuery({ ...leagueQuery(year ?? 0), enabled: year != null, placeholderData: keepPreviousData });
  const pastNow = year != null && !past.isPlaceholderData ? past.data ?? null : null;
  const switching = year != null && past.isPlaceholderData && past.isFetching;
  useSeasonPrefetch(Boolean(cur), year ?? current ?? 0, years);
  useScrollbarWidthVar();

  // The season on screen: a History year, or the current season everywhere else.
  const onScreen = year != null ? pastNow : cur;
  const season = year ?? current;
  const loading = !onScreen && !(year != null ? past.isError : curError);

  // The title and help stay on the last season shown while the next one loads.
  const shown = useRef<LeagueSeason | null>(null);
  if (onScreen) shown.current = onScreen;
  else if (!shown.current && cur) shown.current = cur;
  useEffect(() => {
    if (onScreen) document.title = `${onScreen.leagueName} · ${onScreen.season}`;
  }, [onScreen]);

  const modal = useRef<TeamModalApi>(null);
  const modalApi = useMemo<TeamModalApi>(() => ({
    openTeam: (id) => modal.current?.openTeam(id),
    openMatchup: (week, a, b) => modal.current?.openMatchup(week, a, b),
  }), []);

  const bar = route.tab === "history"
    ? <SeasonPicker years={years} year={year} />
    : <ViewBar route={route} views={viewsFor(route.tab, { hasOdds: Boolean(cur?.odds), hasTeam: myTeam != null, regularSeasonDone: Boolean(cur && isRegularSeasonDone(cur)) })} />;

  return (
    <TeamModalContext.Provider value={modalApi}>
      <main className={`tab-${route.tab}`}>
        <Masthead shown={shown.current} current={onScreen} season={season} tab={route.tab} bar={bar}
          loading={loading} refreshing={Boolean(onScreen) && (year != null ? past.isFetching : curFetching)} />
        <div id="app" className={cx(switching && "switching")} aria-busy={switching || loading}>
          <Content route={route} cur={cur} curError={curError} past={past.data ?? null} pastError={past.isError ? past.error.message : null} />
        </div>
        <TeamModal ref={modal} season={season ?? FIRST_SEASON} pageData={onScreen} />
        <footer>Unofficial · data from ESPN fantasy · refreshed every 5 minutes</footer>
      </main>
      <MainTabs active={route.tab} variant="bar" />
    </TeamModalContext.Provider>
  );
}

function Content({ route, cur, curError, past, pastError }: {
  route: Route;
  cur: LeagueSeason | null;
  curError: string | null;
  past: LeagueSeason | null;
  pastError: string | null;
}) {
  const failed = (what: string, msg: string) => <div className="card err" style={{ marginTop: 30 }}>Couldn't load {what}: {msg}</div>;
  if (route.tab === "history") {
    if (route.year == null) return <AllTime />;
    if (pastError && !past) return failed(`the ${route.year} season`, pastError);
    return past ? <HistorySeason data={past} /> : <div className="skeleton"></div>;
  }
  if (!cur) return curError ? failed("the season", curError) : <div className="skeleton"></div>;
  return (
    <SeasonProvider data={cur}>
      {route.tab === "playoffs" ? <PlayoffsPage view={route.view} />
        : route.tab === "standings" ? <StandingsPage view={route.view} />
        : <MyTeamPage view={route.view} />}
    </SeasonProvider>
  );
}
