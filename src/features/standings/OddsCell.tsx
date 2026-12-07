import { cx } from "../../lib/css";
import { pct } from "../../lib/format";
import { useSeasonView } from "../../state/SeasonContext";
import type { TeamId } from "../../types/api";

/** A team's playoff odds: a thin bar and the figure (IN/OUT once clinched either way). */
export function OddsCell({ id, className }: { id: TeamId; className?: string }) {
  const { data, clinchOf } = useSeasonView();
  const p = data.odds?.teams?.[id]?.playoff;
  if (p == null) return <td className={cx("od", className)}></td>;
  const txt = pct(p, clinchOf(id));
  return (
    <td className={cx("od", txt === "IN" && "sure", txt === "OUT" && "gone", className)}>
      <span className="ow">
        <span className="ob"><i className={p >= 0.5 ? "hi" : ""} style={{ width: `${(p * 100).toFixed(1)}%` }}></i></span>
        <b>{txt}</b>
      </span>
    </td>
  );
}
