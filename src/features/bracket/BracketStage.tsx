import { useRef, type ReactNode } from "react";
import { rec } from "../../lib/format";
import { useSeasonView } from "../../state/SeasonContext";
import type { Bracket, Match } from "../../types/api";
import { MatchPair, type TileMatch } from "./MatchPair";
import { useBracketWires } from "./useBracketWires";

export interface StageOptions {
  id: string;
  cls?: string;
  title: string;
  /** First-round label: "Wild Card" or "Round 1". */
  r1: string;
  finalLabel: string;
  resultLabel: string;
  icon: ReactNode;
  footer?: ReactNode;
  /** Replaces the "Projected · if the season ended today" tag on a projected bracket. */
  projectedTag?: ReactNode;
}

/** A 6-team bracket (playoffs or Sacko Bowl) on its field, with wires between rounds. */
export function BracketStage({ bracket: b, opts }: { bracket: Bracket; opts: StageOptions }) {
  const { data, byId } = useSeasonView();
  const rootRef = useRef<HTMLDivElement>(null);
  const wires = useBracketWires(rootRef, b);
  const projected = b.kind === "projected"; // ink locked seeds; matchups aren't set yet

  // Projected playoff bracket: each seeded team also shows its chance of keeping that exact seed.
  const holdOf = (seed: number, id: number) =>
    projected && b.mode !== "losers" && seed ? data.odds?.teams?.[id]?.seeds?.[seed - 1] ?? null : null;
  const withRec = (m: Match): TileMatch => ({
    ...m,
    teams: m.teams.map((t) => t && {
      ...t,
      rec: projected || t.score == null ? rec(byId.get(t.id)!) : null,
      hold: holdOf(t.seed, t.id),
    }) as TileMatch["teams"],
  });
  const L = { wc: withRec(b.left.wildcard), sf: withRec(b.left.semifinal) };
  const R = { wc: withRec(b.right.wildcard), sf: withRec(b.right.semifinal) };
  const F = withRec(b.final);
  const live = [L.wc, L.sf, R.wc, R.sf, F].some((m) => m.status === "live");
  const mode = b.mode;

  return (
    <section className={`stage ${opts.cls ?? ""}`}>
      <div className="stage-title">
        <div className="yr">{data.season}</div>
        <div className="big">{opts.title}</div>
        {b.result ? <span className="tag final">Final</span>
          : projected ? opts.projectedTag ?? <><span className="tag">Projected · if the season ended today</span><span className="stc"><i></i>Subject to change</span></>
          : <span className="tag">{live ? "Live" : "In progress"}</span>}
      </div>
      <div className="bracket" id={opts.id} ref={rootRef}>
        <svg className="wires" aria-hidden="true">
          {wires.map((w, i) => <path key={i} className={w.hot ? "hot" : ""} d={w.d} />)}
        </svg>
        <div className="col wc"><div className="round" data-short="Round 1">{opts.r1}</div><MatchPair m={L.wc} k="lw" mode={mode} projected={projected} /></div>
        <div className="col sf"><div className="round" data-short="Semis">Semifinal</div><MatchPair m={L.sf} k="ls" mode={mode} projected={projected} /></div>
        <div className="center">
          {opts.icon}
          <div className="round" data-short="Final">{opts.finalLabel}</div>
          <MatchPair m={F} k="f" mode={mode} projected={projected} />
          {b.result && <div className="champ"><div className="lbl">{opts.resultLabel}</div><div className="who">{b.result.name}</div></div>}
        </div>
        <div className="col sf right"><div className="round" data-short="Semis">Semifinal</div><MatchPair m={R.sf} k="rs" mode={mode} projected={projected} /></div>
        <div className="col wc right"><div className="round" data-short="Round 1">{opts.r1}</div><MatchPair m={R.wc} k="rw" mode={mode} projected={projected} /></div>
      </div>
      {opts.footer}
    </section>
  );
}
