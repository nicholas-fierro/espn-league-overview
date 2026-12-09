import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { oddsHistoryQuery } from "../../api/queries";
import type { PlayoffsView } from "../../lib/routes";
import { useSeasonView } from "../../state/SeasonContext";
import type { Odds, TeamId } from "../../types/api";
import { LiveWeek } from "../odds/LiveWeek";
import { OddsChart } from "../odds/OddsChart";
import { PlayoffOdds } from "../odds/PlayoffOdds";
import { WhatIf } from "../odds/WhatIf";
import { ScenariosPage } from "../scenarios/ScenariosPage";
import { PlayoffBracket, SackoBowl } from "../season/Brackets";
import { isRegularSeasonDone } from "../season/seasonState";
import { HallOfShame } from "../shame/HallOfShame";
import { Bubble } from "../standings/Bubble";

/**
 * The Playoffs tab (always the current season). Bracket: the bracket, the bubble while the
 * regular season is on, and the Hall of Shame with the Sacko Bowl. Odds: the odds chart
 * and table, during the regular season and after it (then the table is final). Scenarios
 * while there are odds. What if is there all year.
 */
export function PlayoffsPage({ view }: { view: PlayoffsView }) {
  const { data: d } = useSeasonView();
  if (view === "odds" && (d.odds || isRegularSeasonDone(d))) return <OddsView />;
  if (view === "scenarios" && d.odds) return <ScenariosPage scenarios={d.scenarios} odds={d.odds} />;
  if (view === "whatif") return <WhatIf key={d.season} />;
  return (
    <>
      {d.bracket && <PlayoffBracket />}
      {!isRegularSeasonDone(d) && <Bubble />}
      <HallOfShame>{d.toiletBowl && <SackoBowl />}</HallOfShame>
    </>
  );
}

/**
 * Playoffs › Odds: the live week, the odds chart, then the odds table. Tapping a row of the
 * table brings that team's line forward in the chart. After the regular season the table
 * is the final one from the chart's data (everyone at 100% or 0%, with seeds).
 */
function OddsView() {
  const { data: d } = useSeasonView();
  const [focus, setFocus] = useState<TeamId | null>(null);
  const history = useQuery(oddsHistoryQuery(d.season)); // shared with the chart: one request
  const final: Odds | null = !d.odds && history.data?.final
    ? { sims: 0, weeksLeft: 0, live: false, remaining: [], teams: history.data.final }
    : null;
  const odds = d.odds ?? final;
  return (
    <>
      {d.odds && <LiveWeek odds={d.odds} />}
      <OddsChart season={d.season} focus={focus} onFocus={setFocus} />
      {odds && <PlayoffOdds odds={odds} focus={focus} onTap={(id) => setFocus((f) => (f === id ? null : id))} />}
    </>
  );
}
