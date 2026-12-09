import { Fragment } from "react";
import { TeamLogo } from "../../components/TeamLogo";
import { cx } from "../../lib/css";
import { ordinal, pct, rec } from "../../lib/format";
import { useSeasonView } from "../../state/SeasonContext";
import { useTeamModal } from "../../state/TeamModalContext";
import type { Odds, ScenarioLiteral, ScenarioRoute, Scenarios, TeamId, TeamScenario } from "../../types/api";
import { MatchupHalves } from "../odds/MatchupHalves";
import { CLINCHED_BADGE, topClinch, isOwnWin, literalParts, orderLiterals, routeLabel, targetName, type Part } from "./scenarios";

interface Props {
  t: TeamScenario;
  mode: Scenarios["mode"];
  odds: Odds;
  mine: boolean;
  showMatchups: boolean;
}

/** One team: its header, each realistic route, and (switched on) the games that decide them. */
export function ScenarioCard({ t, mode, odds, mine, showMatchups }: Props) {
  const { byId, data, clinchOf } = useSeasonView();
  const { openTeam, openMatchup } = useTeamModal();
  const team = byId.get(t.teamId);
  if (!team) return null;
  const place = data.overall.findIndex((x) => x.id === t.teamId) + 1;
  const where = team.seed ? `seed ${team.seed}` : ordinal(place);
  const p = odds.teams[t.teamId]?.playoff;
  const top = topClinch(t.clinched);
  const games = t.games.map((k) => ({ k, g: odds.remaining.find((r) => r.key === k.key) })).filter((x) => x.g?.home);
  return (
    <article className={cx("scn-card", mine && "mine", t.routes[0]?.target === "eliminated" && "sinking")}>
      <header className="scn-hd">
        <button type="button" className="lg" onClick={() => openTeam(t.teamId)} aria-label={`${team.name}: team details`}><TeamLogo team={team} /></button>
        <div className="who">
          <span className="nm">{team.name}{mine && <em className="you">your team</em>}</span>
          <span className="sub">{rec(team)} · {where}</span>
        </div>
        {top && <span className={cx("scn-badge", top === "eliminated" && "out")}>{CLINCHED_BADGE[top]}</span>}
        {!t.clinched.length && p != null && <span className="scn-in"><b>{pct(p, clinchOf(t.teamId))}</b><small>in</small></span>}
      </header>
      {t.routes.map((r) => <Route key={r.target} r={r} mode={mode} subject={t.teamId} />)}
      {t.hidden.length > 0 && (
        <p className="scn-hidden">Not realistic: {t.hidden.map((h) => targetName(h.target)).join(", ")}{t.hidden.some((h) => h.reason === "margin") ? " (needs an unlikely points swing)" : ""}.</p>
      )}
      {showMatchups && games.length > 0 && (
        <div className="scn-mus">
          {games.map(({ k, g }) => (
            <button key={k.key} type="button" className="scn-mu" onClick={() => openMatchup(g!.week, g!.homeId, g!.awayId)}
              aria-label={`${byId.get(g!.homeId)?.name} vs ${byId.get(g!.awayId)?.name}`}>
              <MatchupHalves g={g!} need={k.need} />
              <span className="why">Decides: {k.routes.map(targetName).join(", ")}</span>
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

function Route({ r, mode, subject }: { r: ScenarioRoute; mode: Scenarios["mode"]; subject: TeamId }) {
  const common = orderLiterals(r.common, subject);
  return (
    <section className={cx("scn-route", r.target)}>
      <div className="rh">
        <i className={cx("sw", r.target)} aria-hidden="true"></i>
        <h4>{routeLabel(r, mode)}</h4>
        {r.holdsNow && mode === "final" && r.target !== "eliminated" && <span className="now">holds it now</span>}
        <span className="pc">{pct(r.chance)}</span>
      </div>
      {common.length > 0 && (
        <>
          {r.anyOf.length === 0 && common.length > 1 && <p className="lead">All of</p>}
          <ul className="chips">{common.map((l, i) => <li key={i} className={cx(isOwnWin(l, subject) && "win")}><Lit l={l} subject={subject} /></li>)}</ul>
        </>
      )}
      {r.anyOf.length > 0 && (
        <>
          <p className="lead">{common.length ? "plus any one of" : "Any one of"}</p>
          <ol className="paths">
            {r.anyOf.map((path, i) => (
              <li key={i}>
                <span className="txt">
                  {orderLiterals(path.all, subject).map((l, j) => (
                    <Fragment key={j}>{j > 0 && <span className="dot"> · </span>}<span className={cx(isOwnWin(l, subject) && "win")}><Lit l={l} subject={subject} /></span></Fragment>
                  ))}
                </span>
                <span className="pc">{pct(path.chance)}</span>
              </li>
            ))}
          </ol>
        </>
      )}
      {r.moreWays > 0 && <p className="lead">and {r.moreWays} more {r.moreWays === 1 ? "way" : "ways"}</p>}
    </section>
  );
}

function Lit({ l, subject }: { l: ScenarioLiteral; subject: TeamId }) {
  const { byId } = useSeasonView();
  return <>{literalParts(l, subject).map((p: Part, i) => (typeof p === "string" ? <Fragment key={i}>{p}</Fragment> : <b key={i}>{byId.get(p.team)?.name}</b>))}</>;
}
