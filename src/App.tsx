import { useEffect, useMemo, useRef } from "react";
import { cx } from "./lib/css";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { leagueQuery } from "./api/queries";
import { FIRST_SEASON } from "./config/league";
import { Masthead } from "./features/masthead/Masthead";
import { SeasonPage } from "./features/season/SeasonPage";
import { TeamModal } from "./features/team-modal/TeamModal";
import { seasonYears, useSeasonParam } from "./hooks/useSeasonParam";
import { useScrollbarWidthVar } from "./hooks/useScrollbarWidthVar";
import { useSeasonPrefetch } from "./hooks/useSeasonPrefetch";
import type { LeagueSeason } from "./types/api";
import { TeamModalContext, type TeamModalApi } from "./state/TeamModalContext";

export function App() {
  const years = useMemo(() => seasonYears(FIRST_SEASON), []);
  const [season, setSeason] = useSeasonParam();
  // While a season that isn't cached yet loads, the last one stays up (dimmed) so the
  // page keeps its height and scroll position instead of collapsing to a placeholder.
  const league = useQuery({ ...leagueQuery(season), placeholderData: keepPreviousData });
  const current = league.isPlaceholderData ? null : league.data ?? null;
  const switching = league.isPlaceholderData && league.isFetching;
  useSeasonPrefetch(league.isSuccess && !league.isPlaceholderData, season, years);
  useScrollbarWidthVar();

  // The title and help stay on the last season shown while the next one loads.
  const shown = useRef<LeagueSeason | null>(null);
  if (league.data) shown.current = league.data;
  useEffect(() => {
    if (current) document.title = `${current.leagueName} · ${current.season}`;
  }, [current]);

  const modal = useRef<TeamModalApi>(null);
  const modalApi = useMemo<TeamModalApi>(() => ({
    openTeam: (id) => modal.current?.openTeam(id),
    openMatchup: (week, a, b) => modal.current?.openMatchup(week, a, b),
  }), []);

  return (
    <TeamModalContext.Provider value={modalApi}>
      <main>
        <Masthead shown={shown.current} current={current} season={season} years={years} onPickSeason={setSeason}
          loading={!current && !league.isError} refreshing={Boolean(current) && league.isFetching} />
        <div id="app" className={cx(switching && "switching")} aria-busy={switching || league.isPending}>
          {league.isError && !current
            ? <div className="card err" style={{ marginTop: 30 }}>Couldn't load the {season} season: {league.error.message}</div>
            : league.data ? <SeasonPage data={league.data} />
            : <div className="skeleton"></div>}
        </div>
        <TeamModal ref={modal} season={season} pageData={current} />
        <footer>Unofficial · data from ESPN fantasy · refreshed every 5 minutes</footer>
      </main>
    </TeamModalContext.Provider>
  );
}
