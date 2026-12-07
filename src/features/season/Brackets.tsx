import { Toilet, Trophy } from "../../components/icons";
import { cssVars } from "../../lib/css";
import { useSeasonView } from "../../state/SeasonContext";
import { BracketStage } from "../bracket/BracketStage";

// The two brackets as the Playoffs tab and History season pages show them.

/** The playoff bracket, with how each seed got in. */
export function PlayoffBracket() {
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

/** The Sacko Bowl bracket (losers advance), under the Hall of Shame. */
export function SackoBowl() {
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
