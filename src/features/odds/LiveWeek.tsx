import { SectionHead } from "../../components/SectionHead";
import { TeamLogo } from "../../components/TeamLogo";
import { LIVE_REFRESH_MS } from "../../config/league";
import { cssVars, cx } from "../../lib/css";
import { pct, pts1 } from "../../lib/format";
import { useMyTeam } from "../../state/MyTeamContext";
import { useSeasonView } from "../../state/SeasonContext";
import { useTeamModal } from "../../state/TeamModalContext";
import type { Odds, RemainingGame } from "../../types/api";
import { biggestStake, isDecided, sides, thisWeek, type SideLine } from "./live";

/**
 * This week's games: live scores and ESPN projections, how often each side wins in the
 * sims (which start from the live scores), and what each game decides for the playoffs.
 * Shown all week, from kickoff odds before the games start to near-finals on Monday night.
 */
export function LiveWeek({ odds }: { odds: Odds }) {
  const games = thisWeek(odds);
  if (!games.length) return null;
  const week = games[0].week;
  const aside = odds.live
    ? <><span className="lw-dot" aria-hidden="true"></span>Live · refreshes every {Math.round(LIVE_REFRESH_MS / 1000)}s</>
    : "Before kickoff";
  return (
    <section className="sec">
      <SectionHead title={`Week ${week}`} aside={aside} />
      <div className="lw">
        {games.map((g) => <LiveGame key={g.key} g={g} />)}
      </div>
      <p className="odds-note">Win chances play out each game from its live score, with each team's points still to come centred on ESPN's projection. Stakes are a team's playoff odds if it wins this game and if it loses. Tap a game for the box score.</p>
    </section>
  );
}

function LiveGame({ g }: { g: RemainingGame }) {
  const { byId } = useSeasonView();
  const { openMatchup } = useTeamModal();
  const { id: mine } = useMyTeam();
  const [h, a] = sides(g);
  const decided = isDecided(g);
  const started = h.state !== "upcoming" || a.state !== "upcoming";
  const finished = h.state === "done" && a.state === "done";
  const name = (id: number) => byId.get(id)?.name ?? "";
  const stake = biggestStake(g);
  const hw = g.home!.win, aw = g.away!.win;
  return (
    <button type="button" className={cx("lw-g", decided && "decided", (g.homeId === mine || g.awayId === mine) && "mine")} onClick={() => openMatchup(g.week, g.homeId, g.awayId)}
      aria-label={`${name(g.homeId)} vs ${name(g.awayId)}, week ${g.week}`}>
      <Side s={h} winP={hw} lead={started && (h.pts ?? 0) > (a.pts ?? 0)} />
      <Side s={a} winP={aw} lead={started && (a.pts ?? 0) > (h.pts ?? 0)} />
      <span className="lw-bar" aria-hidden="true" style={cssVars({ "--h": `${(hw / (hw + aw || 1)) * 100}%` })}><i></i></span>
      <span className="lw-foot">
        <span className="lw-st">{finished ? "Final, not yet official" : decided ? "All but decided" : started ? "In progress" : "Not started"}</span>
        {stake && !decided
          ? <span className="lw-stake"><b>{name(stake.id)}</b> {stake.kind === "bye" ? "bye" : "playoffs"} {pct(stake.ifWin)} with a W · {pct(stake.ifLose)} with an L</span>
          : <span className="lw-stake quiet">{decided ? "" : "Nothing riding on it"}</span>}
      </span>
    </button>
  );
}

function Side({ s, winP, lead }: { s: SideLine; winP: number; lead: boolean }) {
  const { byId } = useSeasonView();
  const t = byId.get(s.id);
  if (!t) return null;
  return (
    <span className={cx("lw-s", lead && "lead")}>
      <span className="lg"><TeamLogo team={t} /></span>
      <span className="t">{t.name}</span>
      <span className="pc">{pct(winP)}</span>
      <span className="sc">
        {s.pts != null ? <b>{pts1(s.pts)}</b> : <b className="dim">–</b>}
        <small>{s.state === "done" ? "done" : s.proj != null ? `proj ${pts1(s.proj)}` : ""}</small>
      </span>
    </span>
  );
}
