import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { weekQuery } from "../../api/queries";
import { TeamLogo } from "../../components/TeamLogo";
import { activateProps } from "../../hooks/useActivate";
import { cx } from "../../lib/css";
import { pts, pts1 } from "../../lib/format";
import type { Franchise, History, Player, WeekTeam } from "../../types/api";
import { isLive, leagueWeek, teamIn, type SeasonTeam } from "./games";
import { useModalDispatch } from "./ModalActions";
import type { MatchRef } from "./modalState";

/**
 * One game's box score: both lineups and that week around the league.
 * Full: its own view, with "back" to the game log when a franchise is in context.
 * Inline: under the desktop week strip.
 */
export function Matchup({ history, f, year, m, inline = false }: {
  history: History;
  /** The franchise in the rail, if any. */
  f: Franchise | null;
  year: number;
  m: MatchRef;
  inline?: boolean;
}) {
  const dispatch = useModalDispatch();
  const wk = useQuery(weekQuery(year, m.week));
  usePrefetchNeighbourWeeks(year, m.week, wk.isSuccess);
  const a = teamIn(history, m.a, year), b = m.b ? teamIn(history, m.b, year) : null;
  const myGame = (history.franchises.find((x) => x.id === m.a)?.seasons[year]?.games ?? []).find((g) => g.week === m.week);
  const label = `Week ${m.week}${myGame && myGame.kind !== "reg" ? ` · ${myGame.kind === "toilet" ? "Sacko Bowl" : "Playoffs"} ${myGame.round}` : ""}`;
  const ta = wk.data?.teams?.[m.a], tb = m.b ? wk.data?.teams?.[m.b] : undefined;
  const totA = myGame?.pts ?? ta?.total, totB = myGame?.oppPts ?? tb?.total;
  const final = Boolean(myGame?.result);
  const aWins = final && (totA ?? 0) >= (totB ?? 0), bWins = final && (totB ?? 0) > (totA ?? 0);

  // Name and logo pick that team: it becomes the pop-up's team, with this game still open.
  const pick = (t: SeasonTeam) => t.id === f?.id ? {} : {
    ...activateProps(() => dispatch({ type: "pickTeam", id: t.id, from: m })),
    title: `${t.name}: team history`,
    "data-pick": t.id,
  };
  const side = (t: SeasonTeam, tot: number | undefined, win: boolean, r: boolean) => (
    <div className={cx("mu-side", r && "r", win && "win")}>
      <div className="lg" {...pick(t)}><TeamLogo team={t} /></div>
      <div>
        <div {...pick(t)}>
          <div className="nm">{t.name}</div>
          {t.org && t.org.toLowerCase() !== t.name.toLowerCase() && <div className="org">{t.org}</div>}
        </div>
        <div className="tot">{tot != null ? pts(tot) : "–"}</div>
      </div>
    </div>
  );
  const board = (
    <div className="mu-board">
      {side(a, totA, aWins, false)}<span className="mu-vs">vs</span>{b ? side(b, totB, bWins, true) : <div></div>}
    </div>
  );
  const lines = wk.isError ? <div className="tmod-msg">Couldn't load the box score: {wk.error.message}</div>
    : !wk.data ? <LineupsLoading two={Boolean(b)} />
    : <>
        <div className="mu-lines"><Lineup team={ta} />{b ? <Lineup team={tb} /> : <div></div>}</div>
        {ta && !ta.hasBench && <p className="mu-note">ESPN only kept starters for {year}, so there's no bench, and slots show each player's position.</p>}
      </>;
  const league = <LeagueWeek history={history} year={year} m={m} inline={inline} />;

  if (inline) {
    const g = myGame, rs = g?.result;
    return (
      <>
        <div className="gpanel">
          <div className="gp-top">
            <span>Week {m.week}</span>
            {g && g.kind !== "reg" && <span className={cx("tg", g.kind === "toilet" && "sacko")}>{g.kind === "toilet" ? "🚽 " : ""}{g.round}</span>}
            {rs
              ? <><span className={`rs ${rs}`}>{rs}</span>{rs !== "T" && <span className={`by ${rs}`}>by {pts1(Math.abs((g!.pts ?? 0) - (g!.oppPts ?? 0)))}</span>}</>
              : <span className="nf">{g && isLive(g) ? "In progress · not final" : "Not played yet"}</span>}
          </div>
          {board}
          {lines}
        </div>
        {league}
      </>
    );
  }
  return (
    <div className="tmod-season">
      <div className="mu-top">
        {f && <button type="button" className="mu-back" onClick={() => dispatch({ type: "back" })}>← {year} game log</button>}
        <div className="mu-title">{label}{final ? "" : " · not final"}</div>
      </div>
      {board}
      {lines}
      {league}
    </div>
  );
}

// How big the last lineups were, so the placeholder takes the same room (no jump when
// the real ones arrive). Most seasons start nine and bench seven.
const lastShape = { starters: 9, bench: true };

/** Once a week's box score is in, fetch the weeks either side, so stepping through is instant. */
function usePrefetchNeighbourWeeks(year: number, week: number, ready: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      for (const w of [week + 1, week - 1]) if (w >= 1) void qc.prefetchQuery(weekQuery(year, w));
    }, 300);
    return () => clearTimeout(t);
  }, [qc, year, week, ready]);
}

/** Placeholder lineups, the size of the last ones shown, while the box score loads. */
function LineupsLoading({ two }: { two: boolean }) {
  const col = (
    <div>
      <ul>{Array.from({ length: lastShape.starters }, (_, i) => (
        <li key={i} className="sk"><span className="sl">&nbsp;</span><span className="p"><i></i></span><span className="pp">&nbsp;</span></li>
      ))}</ul>
      {lastShape.bench && <div className="sk-sum">&nbsp;</div>}
    </div>
  );
  return (
    <div className="mu-lines loading" role="status" aria-label="Pulling the box score">
      {col}{two ? col : <div></div>}
    </div>
  );
}

function Lineup({ team }: { team: WeekTeam | undefined }) {
  if (!team) return <ul></ul>;
  lastShape.starters = team.starters.length;
  lastShape.bench = team.bench.length > 0;
  const best = Math.max(...team.starters.map((p) => p.pts));
  const li = (p: Player, top: boolean, i: number) => (
    <li key={i} className={top ? "top" : ""}>
      <span className="sl">{p.slot}</span>
      <span className="p" title={`${p.name}${p.slot !== p.pos && p.pos ? " · " + p.pos : ""}`}>{p.name}</span>
      <span className="pp">{pts1(p.pts)}</span>
    </li>
  );
  return (
    <div>
      <ul>{team.starters.map((p, i) => li(p, p.pts === best && best > 0, i))}</ul>
      {team.bench.length > 0 && (
        <details>
          <summary>Bench · {pts1(team.bench.reduce((x, p) => x + p.pts, 0))}</summary>
          <ul>{team.bench.map((p, i) => li(p, false, i))}</ul>
        </details>
      )}
    </div>
  );
}

/** Every game that week; tapping one opens it. */
function LeagueWeek({ history, year, m, inline }: { history: History; year: number; m: MatchRef; inline: boolean }) {
  const dispatch = useModalDispatch();
  const rows = leagueWeek(history, year, m.week);
  if (rows.length <= 1) return null;
  return (
    <div className={cx("mu-league", inline && "compact")}>
      <div className="glog-h">Week {m.week} around the league</div>
      <div className="rows">
        {rows.map((r) => {
          const x = teamIn(history, r.a, year), y = teamIn(history, r.b, year);
          const cur = (r.a === m.a && r.b === m.b) || (r.a === m.b && r.b === m.a);
          const aw = r.done && (r.pa ?? 0) >= (r.pb ?? 0), bw = r.done && (r.pb ?? 0) > (r.pa ?? 0);
          const what = r.kind !== "reg" ? `${r.kind === "toilet" ? "Sacko Bowl" : "Playoffs"} · ${r.round}` : "";
          return (
            <button key={`${r.a}-${r.b}`} type="button" className={r.kind === "reg" ? "" : r.kind} aria-current={cur}
              title={`${what ? what + ": " : ""}${x.name} vs ${y.name}`}
              // The game shown inline is already open.
              onClick={() => { if (!(inline && cur)) dispatch({ type: "openGame", match: { week: m.week, a: r.a, b: r.b } }); }}>
              {what && <span className="k">{what}</span>}
              <span className={`n ${aw ? "w" : "l"}`}>{x.name}</span><span className={`s ${aw ? "w" : "l"}`}>{r.pa != null ? pts1(r.pa) : ""}</span>
              <span className={`n ${bw ? "w" : "l"}`}>{y.name}</span><span className={`s ${bw ? "w" : "l"}`}>{r.pb != null ? pts1(r.pb) : ""}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
