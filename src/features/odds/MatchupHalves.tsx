import { TeamLogo } from "../../components/TeamLogo";
import { cssVars, cx } from "../../lib/css";
import { pct, pts1 } from "../../lib/format";
import { useSeasonView } from "../../state/SeasonContext";
import type { RemainingGame, TeamId } from "../../types/api";
import { sides, type SideLine } from "./live";

/**
 * A game this week as two mirrored halves around a VS chip, Sleeper-style. Used by the
 * live week on Odds and the matchups on Scenarios. need: the side a team is rooting for
 * (tagged NEED).
 */
export function MatchupHalves({ g, need = null }: { g: RemainingGame; need?: TeamId | null }) {
  const [h, a] = sides(g);
  const started = h.state !== "upcoming" || a.state !== "upcoming";
  const hw = g.home!.win, aw = g.away!.win;
  return (
    <span className="lw-mu">
      <Side s={h} winP={hw} fav={hw >= aw} lead={started && (h.pts ?? 0) > (a.pts ?? 0)} need={need === h.id} />
      <span className="lw-vs" aria-hidden="true">vs</span>
      <Side s={a} winP={aw} fav={aw > hw} lead={started && (a.pts ?? 0) > (h.pts ?? 0)} need={need === a.id} away />
    </span>
  );
}

/**
 * One half of a matchup, Sleeper-style: logo, win chance and score on top, a bar filled to the
 * win chance from the outside edge (gold for the favourite), then the name. The away half is
 * mirrored so both bars grow from the card's edges.
 */
function Side({ s, winP, fav, lead, need, away = false }: { s: SideLine; winP: number; fav: boolean; lead: boolean; need: boolean; away?: boolean }) {
  const { byId } = useSeasonView();
  const t = byId.get(s.id);
  if (!t) return null;
  return (
    <span className={cx("lw-s", away && "away", fav && "fav", lead && "lead", need && "need")}>
      <span className="top">
        <span className="lg"><TeamLogo team={t} /></span>
        <span className="pc">{pct(winP)}<small> win</small></span>
        <span className="sc">
          {s.pts != null ? <b>{pts1(s.pts)}</b> : <b className="dim">–</b>}
          <small>{s.state === "done" ? "done" : s.proj != null ? `proj ${pts1(s.proj)}` : ""}</small>
        </span>
      </span>
      <span className="bar" aria-hidden="true"><i style={cssVars({ "--w": `${winP * 100}%` })}></i></span>
      <span className="t">{need && <em className="need-tag">Need</em>}{t.name}</span>
    </span>
  );
}
