import type { ReactNode } from "react";
import { SectionHead } from "../../components/SectionHead";
import { TeamLogo } from "../../components/TeamLogo";
import { SHAME_L, SHAME_R } from "../../config/theme";
import { activateProps } from "../../hooks/useActivate";
import { pts, rec } from "../../lib/format";
import { useSeasonView } from "../../state/SeasonContext";
import { useTeamModal } from "../../state/TeamModalContext";

/** Last place, shamed, with the Sacko Bowl under it. */
export function HallOfShame({ children }: { children?: ReactNode }) {
  const { data: d, lastId, byId } = useSeasonView();
  const { openTeam } = useTeamModal();
  const last = lastId != null ? byId.get(lastId) : undefined;
  if (!last || !d.lastPlace) return null;
  const basis = d.lastPlace.basis;
  return (
    <section className="sec">
      <SectionHead title="Hall of Shame" />
      <div className="shame" {...activateProps(() => openTeam(last.id))}>
        <span className="flies" aria-hidden="true">🪰 🪰</span>
        <div className="lg"><TeamLogo team={last} /></div>
        <div>
          <div className="k">{basis === "standings" ? "Currently clogging last place" : `${d.season} last place · forever`}</div>
          <div className="who">{SHAME_L} {last.name} {SHAME_R}</div>
          <div className="ln">{rec(last)} · {pts(last.pointsFor)} PF · {pts(last.pointsAgainst)} PA · {
            basis === "toilet" ? "lost the Sacko Bowl" : basis === "record" ? "per the league's records" : "still time to flush it"}</div>
        </div>
      </div>
      {children}
    </section>
  );
}
