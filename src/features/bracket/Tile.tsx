import { TeamLogo } from "../../components/TeamLogo";
import { SHAME_L, SHAME_R, VIA } from "../../config/theme";
import { activateProps } from "../../hooks/useActivate";
import { cssVars, cx } from "../../lib/css";
import { ordinal, pct, pts } from "../../lib/format";
import { teamColor } from "../../lib/teams";
import { useMyTeam } from "../../state/MyTeamContext";
import { useSeasonView } from "../../state/SeasonContext";
import { useTeamModal } from "../../state/TeamModalContext";
import type { BracketTeam } from "../../types/api";
import { lockState } from "./lockState";

/** A bracket team, with its record (projected/unplayed) and chance of holding its seed. */
export type TileTeam = BracketTeam & { rec: string | null; hold: number | null };

/** One team in a bracket slot. `k` anchors the wires (see useBracketWires). */
export function Tile({ team: t, k, mode, projected, link = true }: {
  team: TileTeam | null;
  k: string;
  mode: "winners" | "losers";
  projected: boolean;
  /** Clickable to open the team; off when the whole matchup is the button. */
  link?: boolean;
}) {
  const { viaById, lastId, data } = useSeasonView();
  const { openTeam } = useTeamModal();
  const { id: mine } = useMyTeam();
  if (!t) return <div className="tile tbd" data-k={k}><div className="meta">TBD</div></div>;

  // Playoffs: advancing = won. Sacko Bowl: advancing = lost (sinking toward last).
  const cls = t.advanced == null ? "" : mode === "losers" ? (t.advanced ? "sunk" : "safe") : (t.advanced ? "won" : "lost");
  const shame = t.id === lastId;
  const lock = lockState(t, mode, projected, data.clinch);
  const via = mode === "winners" ? viaById.get(t.id) : undefined;
  const hold = !lock && t.hold != null ? pct(t.hold) : null;
  const tips = [
    lock?.tip,
    via && `${via.via}${via.tiebreak ? ` (won a ${(via.tiedWith ?? 0) + 1}-way tie on ${via.tiebreak})` : ""}`,
    hold && `${hold} to finish as the ${ordinal(t.seed)} seed`,
  ].filter(Boolean);

  return (
    <div
      {...(link ? activateProps(() => openTeam(t.id)) : {})}
      className={cx("tile", cls, shame && "shamed", lock && "inked", via && "via", t.id === mine && "mine")}
      style={cssVars({ "--c": teamColor(t.id), "--v": via ? VIA[via.via].c : undefined })}
      data-k={k}
      title={[t.name, ...tips].join(" · ")}
    >
      {lock && <span className="stamp">{lock.stamp[0]}</span>}
      <div className="logo">{t.seed ? <span className="seed">{t.seed}</span> : null}<TeamLogo team={t} /></div>
      <div className="meta">
        <div className="nm">
          {shame && <span className="em">{SHAME_L} </span>}{t.name}{shame && <span className="em"> {SHAME_R}</span>}
        </div>
        {t.score != null
          ? <div className="sc">{pts(t.score)}</div>
          : t.rec ? <div className="rc">{t.rec}{hold && <> · <span className="hold">{hold} hold</span></>}</div> : null}
      </div>
    </div>
  );
}
