import { useQuery } from "@tanstack/react-query";
import { historyQuery } from "../../api/queries";
import { RouteLink } from "../../components/RouteLink";
import { TeamLogo } from "../../components/TeamLogo";
import { cx } from "../../lib/css";
import { ordinal, pct, pts1 } from "../../lib/format";
import { useSeasonView } from "../../state/SeasonContext";
import { useTeamModal } from "../../state/TeamModalContext";
import type { TeamId } from "../../types/api";
import { sinceKickoff } from "../odds/live";
import { OddsChart } from "../odds/OddsChart";
import { pathIn, pfRank, recentResults, weekCard } from "./myTeam";

/**
 * My team › This season: odds tiles, this week's game (opens its box score), the path in,
 * recent results, and a small odds chart with only this team's line.
 */
export function ThisSeason({ id }: { id: TeamId }) {
  const { data: d, byId, clinchOf } = useSeasonView();
  const { openMatchup } = useTeamModal();
  const history = useQuery(historyQuery());
  const games = history.data?.franchises.find((f) => f.id === id)?.seasons[d.season]?.games;
  const t = byId.get(id)!;
  const o = d.odds?.teams[id];
  const status = clinchOf(id);
  const pf = pfRank(d.overall, id);
  const move = d.odds?.live ? sinceKickoff(d.odds, id) : 0;
  const wk = weekCard(d, games, id);
  const path = pathIn(d, id, (x) => byId.get(x)?.name ?? "?");
  const opp = wk?.opp != null ? byId.get(wk.opp) : undefined;
  const recent = recentResults(games);

  const playoffTile = o
    ? { v: pct(o.playoff, status), sub: move ? `${move > 0 ? "+" : "−"}${Math.abs(move)} since kickoff` : status === "e" ? "Eliminated" : `${pct(o.division)} division`, tone: move > 0 ? "up" : move < 0 ? "down" : "" }
    : { v: t.seed ? "IN" : "OUT", sub: t.seed ? `${ordinal(t.seed)} seed` : "Sacko Bowl", tone: "" };
  const byeTile = o
    ? { v: pct(o.bye, status === "z" || status === "e" ? status : null), sub: status === "z" ? "Clinched" : o.bye ? "Top two seeds" : "Out of reach" }
    : { v: t.seed && t.seed <= 2 ? "YES" : "NO", sub: "Top two seeds" };

  return (
    <div className="mt-season">
      <div className="mt-tiles">
        <div className="mt-tile"><div className="l">Playoffs</div><div className="v">{playoffTile.v}</div><div className={cx("s", playoffTile.tone)}>{playoffTile.sub}</div></div>
        <div className="mt-tile"><div className="l">Bye</div><div className="v">{byeTile.v}</div><div className="s">{byeTile.sub}</div></div>
        <div className="mt-tile"><div className="l">Points for</div><div className="v">{pts1(t.pointsFor)}</div><div className="s">{ordinal(pf.rank)} of {pf.of}</div></div>
      </div>

      {wk && (
        <button type="button" className={cx("mt-week", wk.state)} disabled={!wk.opp} onClick={() => wk.opp && openMatchup(wk.week, id, wk.opp)}>
          <span className="k">
            {wk.state === "live" && <span className="lw-dot" aria-hidden="true"></span>}
            Week {wk.week}{wk.round ? ` · ${wk.round}` : ""} · {wk.state === "live" ? "live" : wk.state === "final" ? "final" : "up next"}{wk.opp ? " · box score ›" : ""}
          </span>
          <span className="mu">
            <span className="lg"><TeamLogo team={t} /></span>
            <span className={cx("pt", wk.me != null && wk.them != null && wk.me > wk.them && "lead")}>{wk.me != null && wk.state !== "upcoming" ? pts1(wk.me) : "–"}</span>
            <span className="vs">vs</span>
            <span className={cx("pt", wk.me != null && wk.them != null && wk.them > wk.me && "lead")}>{wk.them != null && wk.state !== "upcoming" ? pts1(wk.them) : "–"}</span>
            <span className="lg">{opp && <TeamLogo team={opp} />}</span>
          </span>
          <span className="nm"><span>{t.name}</span><span>{opp?.name ?? "Bye"}</span></span>
        </button>
      )}

      <div className="mt-path">
        <div className="k">Your path in</div>
        <div className="hl">{path.headline}</div>
        {path.rows.map((r) => (
          <div key={r.label} className="row"><span>{r.label}</span><b className={r.tone}>{r.value}</b></div>
        ))}
        {d.odds && <RouteLink to={{ tab: "playoffs", view: "whatif" }} className="go">Play it out in What if →</RouteLink>}
      </div>

      {recent.length > 0 && (
        <div className="mt-recent">
          <div className="k">Last {recent.length}</div>
          <div className="res">
            {recent.map((g) => (
              <span key={g.week} className={cx("r", g.result)} title={`Week ${g.week}: ${g.result} ${pts1(g.pts)}–${pts1(g.oppPts)} vs ${byId.get(g.opp)?.name ?? "?"}`}>{g.result}</span>
            ))}
          </div>
        </div>
      )}

      <OddsChart season={d.season} only={id} />
    </div>
  );
}
