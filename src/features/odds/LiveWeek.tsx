import { SectionHead } from "../../components/SectionHead";
import { LIVE_REFRESH_MS } from "../../config/league";
import { cx } from "../../lib/css";
import { pct } from "../../lib/format";
import { useMyTeam } from "../../state/MyTeamContext";
import { useSeasonView } from "../../state/SeasonContext";
import { useTeamModal } from "../../state/TeamModalContext";
import type { Odds, RemainingGame } from "../../types/api";
import { biggestStake, isDecided, sides, thisWeek } from "./live";
import { MatchupHalves } from "./MatchupHalves";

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
  return (
    <button type="button" className={cx("lw-g", decided && "decided", (g.homeId === mine || g.awayId === mine) && "mine")} onClick={() => openMatchup(g.week, g.homeId, g.awayId)}
      aria-label={`${name(g.homeId)} vs ${name(g.awayId)}, week ${g.week}`}>
      <MatchupHalves g={g} />
      <span className="lw-foot">
        <span className="lw-st">{finished ? "Final, not yet official" : decided ? "All but decided" : started ? "In progress" : "Not started"}</span>
        {stake && !decided
          ? <span className="lw-stake"><b>{name(stake.id)}</b> {stake.kind === "bye" ? "bye" : "playoffs"} {pct(stake.ifWin)} with a W · {pct(stake.ifLose)} with an L</span>
          : <span className="lw-stake quiet">{decided ? "" : "Nothing riding on it"}</span>}
      </span>
    </button>
  );
}
