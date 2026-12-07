import { Toilet, Trophy } from "../../components/icons";
import { cssVars } from "../../lib/css";
import { SeasonProvider, useSeasonView } from "../../state/SeasonContext";
import type { LeagueSeason } from "../../types/api";
import { BracketStage } from "../bracket/BracketStage";
import { LiveWeek } from "../odds/LiveWeek";
import { PlayoffOdds } from "../odds/PlayoffOdds";
import { WhatIf } from "../odds/WhatIf";
import { HallOfShame } from "../shame/HallOfShame";
import { Bubble } from "../standings/Bubble";
import { Divisions } from "../standings/Divisions";
import { FullStandings } from "../standings/FullStandings";

/** Everything under the masthead for one season. */
export function SeasonPage({ data }: { data: LeagueSeason }) {
  return (
    <SeasonProvider data={data}>
      <SeasonSections />
    </SeasonProvider>
  );
}

export const isRegularSeasonDone = (d: LeagueSeason) => Boolean(d.regularSeasonWeeks && d.weeksPlayed >= d.regularSeasonWeeks);

function SeasonSections() {
  const { data: d } = useSeasonView();
  const done = isRegularSeasonDone(d);
  return (
    <>
      {d.bracket && <Playoffs />}
      {d.odds && <LiveWeek odds={d.odds} />}
      {d.odds && <PlayoffOdds odds={d.odds} />}
      {d.odds && <WhatIf key={d.season} odds={d.odds} />}
      {!done && <Bubble />}
      <HallOfShame>{d.toiletBowl && <SackoBowl />}</HallOfShame>
      <Divisions />
      <FullStandings />
    </>
  );
}

function Playoffs() {
  const { data: d } = useSeasonView();
  const b = d.bracket!, f = d.format;
  // How each seed got in is shown by colour on the bracket itself.
  const legend = (
    <div className="legend bracket-legend">
      <span style={cssVars({ "--c": "var(--div)" })}><i></i>Division winners</span>
      <span style={cssVars({ "--c": "var(--rec)" })}><i></i>{f.recordWildcards} best records</span>
      {f.pointsWildcards ? <span style={cssVars({ "--c": "var(--pts)" })}><i></i>Top scorer left</span> : null}
      <span>Tiebreak {f.tiebreakers.map((t) => t === "h2h" ? "head-to-head" : t === "pointsFor" ? "points for" : t).join(" → ")}</span>
    </div>
  );
  const reseedPending = b.reseed && !(b.left.wildcard.status === "final" && b.right.wildcard.status === "final");
  return (
    <BracketStage bracket={b} opts={{
      id: "bracket", title: "Playoffs", r1: "Wild Card", finalLabel: "Championship", resultLabel: "Champion", icon: <Trophy />,
      footer: <>
        {legend}
        {reseedPending && <p className="bowl-note reseed-note">Reseeded after the wild cards: the 1 seed plays the lowest seed left, so the lines into the semifinals can still swap.</p>}
      </>,
    }} />
  );
}

function SackoBowl() {
  const { data: d, byId } = useSeasonView();
  const tb = d.toiletBowl!;
  // When the league's record overrides the replay (2025), say so instead of contradicting it.
  const overridden = d.lastPlace?.basis === "record" && tb.result && tb.result.id !== d.lastPlace.id;
  return (
    <>
      <BracketStage bracket={tb} opts={{
        id: "toilet", cls: "bowl", title: "Sacko Bowl", r1: "Round 1", finalLabel: "Sacko game",
        resultLabel: overridden ? "Lost the replay" : "Last place", icon: <Toilet />,
      }} />
      {overridden && <p className="bowl-note">Replayed from the weekly scores, this bracket sinks {tb.result!.name}. The league's records name {byId.get(d.lastPlace!.id)?.name} last for {d.season}, so that's who's shamed.</p>}
    </>
  );
}
