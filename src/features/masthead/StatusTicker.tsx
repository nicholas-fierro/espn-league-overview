import type { LeagueSeason } from "../../types/api";
import { isRegularSeasonDone } from "../season/SeasonPage";

/** "2026 · week 13 of 14 in the books", or "regular season final". Empty while loading. */
export function StatusTicker({ d }: { d: LeagueSeason | null }) {
  return (
    <div className="ticker">
      {d && (isRegularSeasonDone(d)
        ? <><span className="done"></span><b>{d.season}</b> regular season final</>
        : <><span className="live"></span><b>{d.season}</b> · week {d.weeksPlayed} of {d.regularSeasonWeeks ?? "?"} in the books</>)}
    </div>
  );
}
