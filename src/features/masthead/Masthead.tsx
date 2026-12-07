import { useRef } from "react";
import { cx } from "../../lib/css";
import { useMastheadCollapse } from "../../hooks/useMastheadCollapse";
import type { LeagueSeason } from "../../types/api";
import { HelpPopover } from "./HelpPopover";
import { SeasonExplainer } from "./SeasonExplainer";
import { SeasonPicker } from "./SeasonPicker";
import { StatusTicker } from "./StatusTicker";

/**
 * League name, status line, help, and the season picker. Sticks and collapses as the
 * page scrolls (masthead.css + useMastheadCollapse).
 */
export function Masthead({ shown, current, years, season, onPickSeason, loading, refreshing }: {
  /** The last season rendered (title and help stay up while the next one loads). */
  shown: LeagueSeason | null;
  /** The season on screen right now; null while it loads. */
  current: LeagueSeason | null;
  years: number[];
  season: number;
  onPickSeason: (y: number) => void;
  /** The picked season isn't here yet. */
  loading: boolean;
  /** The season on screen is being refreshed in the background. */
  refreshing: boolean;
}) {
  const mast = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const seasons = useRef<HTMLDivElement>(null);
  useMastheadCollapse(mast, title, seasons);
  return (
    <header className="mast" ref={mast}>
      <div>
        <div className="kicker">League overview</div>
        <h1 ref={title}>{shown?.leagueName ?? "\u00a0"}</h1>
        <div className="ticker-row">
          <StatusTicker d={current} season={season} loading={loading} refreshing={refreshing} />
          <HelpPopover>{shown && <SeasonExplainer d={shown} />}</HelpPopover>
        </div>
      </div>
      <SeasonPicker years={years} season={season} onPick={onPickSeason} wrapRef={seasons} />
      <span className={cx("load-bar", loading && "on")} aria-hidden="true"></span>
    </header>
  );
}
