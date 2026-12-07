import type { LeagueSeason } from "../../types/api";
import { isRegularSeasonDone } from "../season/seasonState";

/**
 * "2026 · week 13 of 14 in the books", or "regular season final". While a season loads
 * it says so (keeping the line's height), and a background refresh adds "updating".
 */
export function StatusTicker({ d, season, loading, refreshing }: {
  d: LeagueSeason | null;
  season: number | null;
  loading: boolean;
  refreshing: boolean;
}) {
  return (
    <div className="ticker" aria-live="polite">
      {d ? (isRegularSeasonDone(d)
        ? <><span className="done"></span><b>{d.season}</b> regular season final</>
        : <><span className="live"></span><b>{d.season}</b> · week {d.weeksPlayed} of {d.regularSeasonWeeks ?? "?"} in the books{d.odds?.live && <> · week {d.weeksPlayed + 1} live</>}</>)
        : loading ? <><span className="spin" aria-hidden="true"></span>{season && <><b>{season}</b> · </>}loading…</> : null}
      {d && refreshing && <span className="upd"> · updating…</span>}
    </div>
  );
}
