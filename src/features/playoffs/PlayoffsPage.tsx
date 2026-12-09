import type { PlayoffsView } from "../../lib/routes";
import { useSeasonView } from "../../state/SeasonContext";
import { LiveWeek } from "../odds/LiveWeek";
import { PlayoffOdds } from "../odds/PlayoffOdds";
import { WhatIf } from "../odds/WhatIf";
import { ScenariosPage } from "../scenarios/ScenariosPage";
import { PlayoffBracket, SackoBowl } from "../season/Brackets";
import { isRegularSeasonDone } from "../season/seasonState";
import { HallOfShame } from "../shame/HallOfShame";
import { Bubble } from "../standings/Bubble";

/**
 * The Playoffs tab (always the current season). Bracket: the bracket, the bubble while the
 * regular season is on, and the Hall of Shame with the Sacko Bowl. Odds, Scenarios and What if exist
 * while there are odds; without them the route has already fallen back to the bracket.
 */
export function PlayoffsPage({ view }: { view: PlayoffsView }) {
  const { data: d } = useSeasonView();
  if (view === "odds" && d.odds) {
    return (
      <>
        <LiveWeek odds={d.odds} />
        <PlayoffOdds odds={d.odds} />
      </>
    );
  }
  if (view === "scenarios" && d.odds) return <ScenariosPage scenarios={d.scenarios} odds={d.odds} />;
  if (view === "whatif" && d.odds) return <WhatIf key={d.season} odds={d.odds} />;
  return (
    <>
      {d.bracket && <PlayoffBracket />}
      {!isRegularSeasonDone(d) && <Bubble />}
      <HallOfShame>{d.toiletBowl && <SackoBowl />}</HallOfShame>
    </>
  );
}
