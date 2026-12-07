import { useEffect, useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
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
  const league = useQuery(leagueQuery(season));
  useSeasonPrefetch(league.isSuccess, season, years);
  useScrollbarWidthVar();

  // The title and help stay on the last season shown while the next one loads.
  const shown = useRef<LeagueSeason | null>(null);
  if (league.data) shown.current = league.data;
  useEffect(() => {
    if (league.data) document.title = `${league.data.leagueName} · ${league.data.season}`;
  }, [league.data]);

  const modal = useRef<TeamModalApi>(null);
  const modalApi = useMemo<TeamModalApi>(() => ({
    openTeam: (id) => modal.current?.openTeam(id),
    openMatchup: (week, a, b) => modal.current?.openMatchup(week, a, b),
  }), []);

  return (
    <TeamModalContext.Provider value={modalApi}>
      <main>
        <Masthead shown={shown.current} current={league.data ?? null} years={years} season={season} onPickSeason={setSeason} />
        <div id="app">
          {league.data ? <SeasonPage data={league.data} />
            : league.isError ? <div className="card err" style={{ marginTop: 30 }}>Couldn't load league data: {league.error.message}</div>
            : <div className="skeleton"></div>}
        </div>
        <TeamModal ref={modal} season={season} pageData={league.data ?? null} />
        <footer>Unofficial · data from ESPN fantasy · refreshed every 5 minutes</footer>
      </main>
    </TeamModalContext.Provider>
  );
}
