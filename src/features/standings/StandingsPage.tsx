import type { StandingsView } from "../../lib/routes";
import { useSeasonView } from "../../state/SeasonContext";
import { Divisions } from "./Divisions";
import { FullStandings } from "./FullStandings";

/** The Standings tab (always the current season): by division, or the whole league. */
export function StandingsPage({ view }: { view: StandingsView }) {
  const { data } = useSeasonView();
  return view === "league" || data.divisions.length <= 1 ? <FullStandings /> : <Divisions />;
}
