import type { ReactNode } from "react";
import { TeamLogo } from "../../components/TeamLogo";
import { SHAME_L, SHAME_R } from "../../config/theme";
import { activateProps } from "../../hooks/useActivate";
import { prefersReducedMotion } from "../../hooks/useMediaQuery";
import { rec } from "../../lib/format";
import { cx } from "../../lib/css";
import { useMyTeam } from "../../state/MyTeamContext";
import { SeasonProvider, useSeasonView } from "../../state/SeasonContext";
import { useTeamModal } from "../../state/TeamModalContext";
import type { LeagueSeason, StandingsTeam } from "../../types/api";
import { PlayoffBracket, SackoBowl } from "../season/Brackets";
import { WhatIf } from "../odds/WhatIf";
import { OddsChart } from "../odds/OddsChart";
import { HallOfShame } from "../shame/HallOfShame";
import { Divisions } from "../standings/Divisions";
import { FullStandings } from "../standings/FullStandings";

/**
 * History › one season, as one scrolling page: champion, bracket, Hall of Shame and Sacko
 * Bowl, the odds chart, divisions, full standings, and What if (replay the season with any
 * result changed). Jump buttons at the top scroll to each part.
 */
export function HistorySeason({ data }: { data: LeagueSeason }) {
  return (
    <SeasonProvider data={data}>
      <SeasonParts />
    </SeasonProvider>
  );
}

const PARTS: { id: string; label: string }[] = [
  { id: "hs-bracket", label: "Bracket" },
  { id: "hs-shame", label: "Hall of Shame" },
  { id: "hs-odds", label: "Odds" },
  { id: "hs-divisions", label: "Divisions" },
  { id: "hs-standings", label: "Standings" },
  { id: "hs-whatif", label: "What if" },
];

function jump(id: string) {
  document.getElementById(id)?.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

function SeasonParts() {
  const { data: d } = useSeasonView();
  const parts = PARTS.filter((p) => p.id !== "hs-divisions" || d.divisions.length > 1);
  return (
    <>
      <nav className="jumps" aria-label={`Parts of the ${d.season} season`}>
        {parts.map((p) => <button key={p.id} type="button" onClick={() => jump(p.id)}>{p.label}</button>)}
      </nav>
      <SeasonSummary />
      <div id="hs-bracket" className="jump-to">{d.bracket && <PlayoffBracket />}</div>
      <div id="hs-shame" className="jump-to"><HallOfShame>{d.toiletBowl && <SackoBowl />}</HallOfShame></div>
      <div id="hs-odds" className="jump-to"><OddsChart season={d.season} /></div>
      {d.divisions.length > 1 && <div id="hs-divisions" className="jump-to"><Divisions /></div>}
      <div id="hs-standings" className="jump-to"><FullStandings /></div>
      <div id="hs-whatif" className="jump-to"><WhatIf key={d.season} /></div>
    </>
  );
}

/** The season in two cards: its champion and its last place. */
function SeasonSummary() {
  const { data: d, byId, lastId } = useSeasonView();
  const champ = d.bracket?.champion ? byId.get(d.bracket.champion.id) : undefined;
  const last = lastId != null ? byId.get(lastId) : undefined;
  if (!champ && !last) return null;
  return (
    <div className="season-sum">
      {champ && <SumCard team={champ} cls="sum-champ" k={`${d.season} champion`}>🏆 {champ.name}</SumCard>}
      {last && <SumCard team={last} cls="sum-last" k={`${d.season} last place`}>{SHAME_L} {last.name} {SHAME_R}</SumCard>}
    </div>
  );
}

function SumCard({ team, cls, k, children }: { team: StandingsTeam; cls: string; k: string; children: ReactNode }) {
  const { openTeam } = useTeamModal();
  const { id: mine } = useMyTeam();
  return (
    <div className={cx("sum-card", cls, team.id === mine && "mine")} {...activateProps(() => openTeam(team.id))}>
      <div className="lg"><TeamLogo team={team} /></div>
      <div>
        <div className="k">{k}</div>
        <div className="who">{children}</div>
        <div className="ln">{rec(team)} regular season{team.seed ? ` · ${team.seed} seed` : ""}</div>
      </div>
    </div>
  );
}
