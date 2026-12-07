import { TeamLogo } from "../../components/TeamLogo";
import { SHAME_L, SHAME_R, STAMP, VIA } from "../../config/theme";
import { activateProps } from "../../hooks/useActivate";
import { cssVars } from "../../lib/css";
import { useSeasonView } from "../../state/SeasonContext";
import { useTeamModal } from "../../state/TeamModalContext";
import type { StandingsTeam } from "../../types/api";

/** A team in a table: logo, how it got in (dot), name, clinch letter. Opens the team pop-up. */
export function TeamCell({ team: t }: { team: StandingsTeam }) {
  const { lastId, clinchOf } = useSeasonView();
  const { openTeam } = useTeamModal();
  const st = clinchOf(t.id);
  return (
    <div className="tm" {...activateProps(() => openTeam(t.id))}>
      <div className="lg"><TeamLogo team={t} /></div>
      {t.seed && t.via && VIA[t.via] ? <i className="dot" style={cssVars({ "--c": VIA[t.via].c })} title={t.via}></i> : null}
      {t.id === lastId
        ? <span className="shame-name" title="Last place">{SHAME_L} <span className="t">{t.name}</span> {SHAME_R}</span>
        : <span className="t">{t.name}</span>}
      {st && <b className={`cl cl-${st}`} title={STAMP[st][1]}>{st}</b>}
    </div>
  );
}
