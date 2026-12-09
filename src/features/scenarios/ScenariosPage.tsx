import { useState } from "react";
import { SectionHead } from "../../components/SectionHead";
import { useMyTeam } from "../../state/MyTeamContext";
import { useSeasonView } from "../../state/SeasonContext";
import type { Odds, Scenarios } from "../../types/api";
import { ScenarioCard } from "./ScenarioCard";
import { groupTeams } from "./scenarios";

/**
 * Playoffs › Scenarios: what each team needs this week. In the final week every team still
 * in play gets a card with its realistic routes (bye, division, record spot, points spot);
 * before that, only teams that can lock something up (or be knocked out) this week.
 */
export function ScenariosPage({ scenarios: sc, odds }: { scenarios: Scenarios | null; odds: Odds }) {
  const { byId } = useSeasonView();
  const { id: mine } = useMyTeam();
  const [showMatchups, setShowMatchups] = useState(true);
  if (!sc) {
    return (
      <section className="sec">
        <SectionHead title="Scenarios" />
        <p className="odds-note">No scenarios this week: the league's tiebreakers can't be played out here.</p>
      </section>
    );
  }
  const { own, groups } = groupTeams(sc, mine);
  const toggle = (
    <button type="button" role="switch" aria-checked={showMatchups} className="sc-switch" onClick={() => setShowMatchups((v) => !v)}>
      Show matchups<span className="track" aria-hidden="true"><span className="knob"></span></span>
    </button>
  );
  const card = (t: (typeof sc.teams)[number]) => (
    <ScenarioCard key={t.teamId} t={t} mode={sc.mode} odds={odds} mine={t.teamId === mine} showMatchups={showMatchups} />
  );
  const othersNames = sc.others.map((id) => byId.get(id)?.name).filter(Boolean);
  return (
    <section className="sec scn">
      <SectionHead title={`Week ${sc.week} scenarios`} aside={toggle} />
      <p className="scn-intro">
        {sc.mode === "final"
          ? "Final week: every realistic way in for each team still in play. Long shots under 3% are left out."
          : "Who can lock something up this week, whatever happens after it. Long shots under 3% are left out."}
      </p>
      {sc.mode === "final" && (
        <ul className="scn-legend" aria-label="Routes">
          <li><i className="sw bye"></i>Bye · seeds 1–2</li>
          <li><i className="sw division"></i>Division</li>
          <li><i className="sw recordSpot"></i>Record spot</li>
          <li><i className="sw pointsSpot"></i>Points spot · 6th seed</li>
        </ul>
      )}
      {own && <div className="scn-cards">{card(own)}</div>}
      {groups.map((g) => (
        <div key={g.key} className="scn-group">
          <h3 className="scn-race">{g.title}</h3>
          <div className="scn-cards">{g.teams.map(card)}</div>
        </div>
      ))}
      {!sc.teams.length && <p className="scn-intro">Nobody can lock anything up this week. Chances are on Odds.</p>}
      {othersNames.length > 0 && (
        <p className="scn-others">
          <b>{sc.mode === "final" ? "Settled or out of reach" : "Nothing to settle this week"}:</b> {othersNames.join(", ")}.
        </p>
      )}
    </section>
  );
}
