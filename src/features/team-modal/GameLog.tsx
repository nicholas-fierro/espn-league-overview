import { useQueryClient } from "@tanstack/react-query";
import { weekQuery } from "../../api/queries";
import { HScroll } from "../../components/HScroll";
import { TeamLogo } from "../../components/TeamLogo";
import { cx } from "../../lib/css";
import { pts1, signedMargin } from "../../lib/format";
import type { Franchise, Game, History } from "../../types/api";
import { gameSays, isLive, scoreTxt, tally, teamIn } from "./games";
import { Matchup } from "./Matchup";
import { useModalDispatch } from "./ModalActions";

interface LogProps {
  history: History;
  f: Franchise;
  year: number;
  /** The week picked in the desktop log (null: none yet). */
  week: number | null;
  phone: boolean;
}

/**
 * A franchise's games in one season.
 * Desktop: a strip of week chips, with the picked week's box score inline.
 * Phones: a grouped list (regular season rows, postseason tiles); a tap opens the game.
 */
export function GameLog(p: LogProps) {
  const games = p.f.seasons[p.year].games ?? [];
  if (!games.length) return null;
  const reg = games.filter((g) => g.kind === "reg"), post = games.filter((g) => g.kind !== "reg");
  const sacko = post.some((g) => g.kind === "toilet");
  return p.phone
    ? <PhoneLog {...p} reg={reg} post={post} sacko={sacko} />
    : <ChipLog {...p} games={games} reg={reg} post={post} sacko={sacko} />;
}

type Split = { reg: Game[]; post: Game[]; sacko: boolean };

/** Margin under a chip's result: green when ahead, red when behind (live games too). */
function Margin({ g }: { g: Game }) {
  if (!(g.result || isLive(g))) return <span className="cd"></span>;
  const m = signedMargin((g.pts ?? 0) - (g.oppPts ?? 0));
  return <span className={cx("cd", m.sign > 0 && "pos", m.sign < 0 && "neg")}>{m.text}</span>;
}

/** Start loading a week's box score before it's opened (hover, focus, touch). */
function useWarmWeek(year: number) {
  const qc = useQueryClient();
  return (week: number) => { void qc.prefetchQuery(weekQuery(year, week)); };
}

function ChipLog({ history, f, year, week, games, reg, post, sacko }: LogProps & Split & { games: Game[] }) {
  const dispatch = useModalDispatch();
  const warm = useWarmWeek(year);
  const wk = games.some((g) => g.kind !== "bye" && g.week === week) ? week : null;
  const chip = (g: Game) => {
    if (g.kind === "bye") {
      const says = gameSays(g);
      return (
        <button key={g.week} type="button" className={cx("chip bye", sacko && "sacko")} disabled aria-label={says} title={says}>
          <span className="cw">{g.week}</span><span className="cb">BYE</span><span className="cr">–</span><span className="cd"></span>
        </button>
      );
    }
    const o = teamIn(history, g.opp, year), says = gameSays(g, o), up = !g.result;
    return (
      <button key={g.week} type="button" className={cx("chip", up ? "up" : g.result, g.kind !== "reg" && g.kind)} data-chip={g.week}
        aria-pressed={g.week === wk} aria-label={says} title={says} onClick={() => dispatch({ type: "pickWeek", week: g.week })}
        onPointerEnter={() => warm(g.week)} onFocus={() => warm(g.week)}>
        <span className="cw">{g.week}</span><span className="cl"><TeamLogo team={o} /></span>
        <span className="cr">{up ? (isLive(g) ? "live" : "vs") : g.result}</span><Margin g={g} />
      </button>
    );
  };
  const g = games.find((x) => x.week === wk && x.kind !== "bye");
  return (
    <>
      <HScroll className="wscroll" trackClassName="wstrip" prevLabel="Earlier weeks" nextLabel="Later weeks">
        {reg.length > 0 && (
          <div className="wgrp">
            <div className="wgrp-h">Regular season <span className="r">{tally(reg)}</span><span className="hint">tap a week</span></div>
            <div className="chips" role="group" aria-label="Regular season weeks">{reg.map(chip)}</div>
          </div>
        )}
        {post.length > 0 && (
          <div className="wgrp">
            <div className={cx("wgrp-h", sacko ? "sacko" : "po")}>{sacko ? "Sacko Bowl" : "Playoffs"}</div>
            <div className="chips" role="group" aria-label={`${sacko ? "Sacko Bowl" : "Playoff"} weeks`}>{post.map(chip)}</div>
          </div>
        )}
      </HScroll>
      {g
        ? <Matchup history={history} f={f} year={year} m={{ week: g.week, a: f.id, b: g.opp }} inline />
        : <div className="wpick"><span className="k">Box score</span><span>Select a week to see its box score and that week around the league.</span></div>}
    </>
  );
}

function PhoneLog({ history, f, year, reg, post, sacko }: LogProps & Split) {
  const dispatch = useModalDispatch();
  const warm = useWarmWeek(year);
  const open = (g: Game) => dispatch({ type: "openGame", match: { week: g.week, a: f.id, b: g.opp || null } });
  const row = (g: Game) => {
    const o = teamIn(history, g.opp, year), up = !g.result;
    return (
      <button key={g.week} type="button" className={up ? "up" : g.result!} aria-label={gameSays(g, o)} onClick={() => open(g)} onPointerDown={() => warm(g.week)}>
        <span className="wk">Wk {g.week}</span><span className="ol"><TeamLogo team={o} /></span><span className="n">{o.name}</span>
        <span className="rs">{up ? (isLive(g) ? "live" : "vs") : g.result}</span><span className="sc2">{scoreTxt(g)}</span>
      </button>
    );
  };
  const tile = (g: Game) => {
    if (g.kind === "bye") {
      return (
        <button key={g.week} type="button" className={cx("ptile bye", sacko && "sacko")} disabled aria-label={gameSays(g)}>
          <span className="pt1"><span className="pk">Wk {g.week} · First-round bye</span><span className="sc2">{g.pts != null ? pts1(g.pts) + " pts" : ""}</span></span>
        </button>
      );
    }
    const o = teamIn(history, g.opp, year), up = !g.result;
    return (
      <button key={g.week} type="button" className={cx("ptile", up ? "up" : g.result, g.kind)} aria-label={gameSays(g, o)} onClick={() => open(g)} onPointerDown={() => warm(g.week)}>
        <span className="pt1"><span className="pk">{g.kind === "toilet" ? "🚽 " : ""}Wk {g.week} · {g.round}</span><span className="rs">{up ? (isLive(g) ? "live" : "") : g.result}</span></span>
        <span className="pt2"><span className="ol"><TeamLogo team={o} /></span><span className="n">{o.name}</span><span className="sc2">{scoreTxt(g) || "tbd"}</span></span>
      </button>
    );
  };
  const pf = reg.reduce((x, g) => x + (g.pts ?? 0), 0);
  return (
    <>
      {reg.length > 0 && <>
        <div className="glog-sec">Regular season <span className="r">{tally(reg)}</span><span className="pf">{pts1(pf)} PF</span></div>
        <div className="glog">{reg.map(row)}</div>
      </>}
      {post.length > 0 && <>
        <div className={cx("glog-sec", sacko ? "sacko" : "po")}>{sacko ? "Sacko Bowl" : "Playoffs"}</div>
        <div className="ptiles">{post.map(tile)}</div>
      </>}
    </>
  );
}
