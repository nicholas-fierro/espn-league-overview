import { SectionHead } from "../../components/SectionHead";
import { cssVars, cx } from "../../lib/css";
import { pct, plural, pts1 } from "../../lib/format";
import { useMyTeam } from "../../state/MyTeamContext";
import { useSeasonView } from "../../state/SeasonContext";
import type { Odds } from "../../types/api";
import { OddsCell } from "../standings/OddsCell";
import { TeamCell } from "../standings/TeamCell";
import { sinceKickoff, teamThisWeek } from "./live";
import { byPlayoffOdds, seedPaths } from "./seedPaths";

/** Simulated playoff odds: one row per team, a heat cell per seed in that seed's path colour. */
export function PlayoffOdds({ odds }: { odds: Odds }) {
  const { data: d, clinchOf } = useSeasonView();
  const { id: mine } = useMyTeam();
  const f = d.format, paths = seedPaths(f);
  const teams = byPlayoffOdds(d.overall, odds.teams);
  const cell = (p: number, i: number) => {
    const c = paths[i] ?? "var(--muted)";
    if (!p) return <td key={i} className="sd" style={cssVars({ "--c": c, "--a": "4%" })}></td>;
    return <td key={i} className={cx("sd", p >= 0.45 && "dk")} style={cssVars({ "--c": c, "--a": `${Math.round(12 + p * 70)}%` })}>{pct(p)}</td>;
  };
  const live = odds.live && Boolean(odds.kickoff);
  // While games are live: each team's score this week, and how far its odds have moved since kickoff.
  const week = (id: number) => {
    const t = teamThisWeek(odds, id);
    if (!t || t.me.pts == null || t.opp.pts == null) return <td className="wk opt"></td>;
    const d = t.me.pts - t.opp.pts;
    return (
      <td className="wk opt" title={t.me.state === "done" ? "Done for the week" : "Still playing"}>
        <b className={d > 0 ? "up" : d < 0 ? "down" : ""}>{d > 0 ? "Up" : d < 0 ? "Down" : "Level"}</b>{pts1(t.me.pts)}–{pts1(t.opp.pts)}
      </td>
    );
  };
  const move = (id: number) => {
    const x = sinceKickoff(odds, id);
    return <td className={cx("mv", x > 0 ? "up" : x < 0 ? "down" : "")}>{x ? `${x > 0 ? "+" : "−"}${Math.abs(x)}` : ""}</td>;
  };
  return (
    <section className="sec">
      <SectionHead title="Playoff odds" aside={`${live ? "Live · " : ""}${plural(odds.weeksLeft, "week")} left · ${odds.sims.toLocaleString()} sims`} />
      <div className="legend">
        <span style={cssVars({ "--c": "var(--div)" })}><i></i>Seeds 1–{f.divisions} · division winners</span>
        <span style={cssVars({ "--c": "var(--rec)" })}><i></i>Seeds {f.divisions + 1}–{f.divisions + f.recordWildcards} · best records</span>
        {f.pointsWildcards ? <span style={cssVars({ "--c": "var(--pts)" })}><i></i>Seed {paths.length} · top scorer left</span> : null}
      </div>
      <div className="card tablewrap">
        <table className="oddsgrid"><tbody>
          <tr><th></th><th>Team</th>{live && <th className="opt">This week</th>}<th>Playoffs</th>{live && <th title="Change in playoff odds since kickoff, in percentage points">±<span className="mvh"> kickoff</span></th>}<th>Bye</th><th>Div</th>{paths.map((c, i) => <th key={i} className="sh" style={cssVars({ "--c": c })}>{i + 1}</th>)}</tr>
          {teams.map((t) => {
            const o = odds.teams[t.id];
            return (
              <tr key={t.id} className={cx(t.seed && "in", clinchOf(t.id) === "e" && "elim", t.id === mine && "mine")}>
                <td>{t.seed ?? ""}</td><td><TeamCell team={t} /></td>{live && week(t.id)}<OddsCell id={t.id} className="big" />{live && move(t.id)}
                <td>{o.bye ? pct(o.bye) : ""}</td><td>{o.division ? pct(o.division) : ""}</td>{o.seeds.map(cell)}
              </tr>
            );
          })}
        </tbody></table>
      </div>
      <p className="odds-note">Every remaining game is played out {odds.sims.toLocaleString()} times from both teams' {d.season} weekly scores, then seeded with the league's rules and tiebreaks. {live ? "Games in progress are played out from their live scores; ± kickoff is how far that has moved each team's playoff odds, in percentage points." : ""} Clinch letters are proven; these are estimates. Tap a team for its history.</p>
    </section>
  );
}
