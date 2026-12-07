import { FINISH_ICON, VIA } from "../../config/theme";
import { cssVars } from "../../lib/css";
import { ordinal, pts, rec } from "../../lib/format";
import type { Franchise, History } from "../../types/api";
import { GameLog } from "./GameLog";

/** A franchise's season: how it finished, its numbers, and its game log. */
export function SeasonPane({ history, f, year, week, phone }: { history: History; f: Franchise; year: number; week: number | null; phone: boolean }) {
  const r = f.seasons[year];
  const fin = r.finish;
  const icon = fin.done ? FINISH_ICON[fin.kind] : undefined;
  return (
    <div className="tmod-season">
      <div className="ss-top">
        <span className="ss-k">{year} season</span>
        <span className={`tmod-finish ${fin.done ? fin.kind : "pending"}`}>{icon ? icon + " " : ""}{fin.label}</span>
      </div>
      <div className="tmod-stats">
        <div><div className="l">Record</div><div className="v">{rec(r)}</div></div>
        <div><div className="l">Points for</div><div className="v">{pts(r.pointsFor)}</div></div>
        <div><div className="l">Points against</div><div className="v">{pts(r.pointsAgainst)}</div></div>
        <div><div className="l">{r.final ? "Regular season" : "Standing now"}</div><div className="v">{ordinal(r.rank)} of {r.teams}</div></div>
        <div><div className="l">Division</div><div className="v">{r.division ? `${ordinal(r.division.rank)} in ${r.division.name}` : "–"}</div></div>
        <div><div className="l">{r.final ? "Seed" : "Projected seed"}</div><div className="v">{r.seed && r.via
          ? <>{ordinal(r.seed)}<span className="pill" style={cssVars({ "--c": VIA[r.via].c })}>{VIA[r.via].short}</span></>
          : "–"}</div></div>
      </div>
      <GameLog history={history} f={f} year={year} week={week} phone={phone} />
    </div>
  );
}
