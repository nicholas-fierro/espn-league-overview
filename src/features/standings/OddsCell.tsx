import { cx } from "../../lib/css";
import { pct } from "../../lib/format";
import { useSeasonView } from "../../state/SeasonContext";
import type { Odds, TeamId } from "../../types/api";

/**
 * A team's playoff odds: a thin bar and the figure (IN/OUT once clinched either way).
 * odds: the season's own unless given (the final table after the regular season).
 * settled: the odds are the outcome (after the regular season), so they read IN or OUT.
 */
export function OddsCell({ id, className, odds, settled = false }: { id: TeamId; className?: string; odds?: Odds | null; settled?: boolean }) {
  const { data, clinchOf } = useSeasonView();
  const p = (odds ?? data.odds)?.teams?.[id]?.playoff;
  if (p == null) return <td className={cx("od", className)}></td>;
  const txt = settled ? (p >= 1 ? "IN" : "OUT") : pct(p, clinchOf(id));
  return (
    <td className={cx("od", txt === "IN" && "sure", txt === "OUT" && "gone", className)}>
      <span className="ow">
        <span className="ob"><i className={p >= 0.5 ? "hi" : ""} style={{ width: `${(p * 100).toFixed(1)}%` }}></i></span>
        <b>{txt}</b>
      </span>
    </td>
  );
}
