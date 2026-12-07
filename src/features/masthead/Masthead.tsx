import { useRef, type ReactNode } from "react";
import { cx } from "../../lib/css";
import { useMastheadCollapse } from "../../hooks/useMastheadCollapse";
import type { Tab } from "../../lib/routes";
import type { LeagueSeason } from "../../types/api";
import { MainTabs } from "../nav/MainTabs";
import { HelpPopover } from "./HelpPopover";
import { SeasonExplainer } from "./SeasonExplainer";
import { StatusTicker } from "./StatusTicker";

/**
 * League name, status line, help, then the bar that stays when the masthead collapses: the
 * tabs (wider screens; phones have the bottom tab bar) and the tab's views or season strip.
 * Sticks and collapses as the page scrolls (masthead.css + useMastheadCollapse).
 */
export function Masthead({ shown, current, season, loading, refreshing, tab, bar }: {
  /** The last season rendered (title and help stay up while the next one loads). */
  shown: LeagueSeason | null;
  /** The season on screen right now; null while it loads. */
  current: LeagueSeason | null;
  season: number | null;
  /** The season on screen isn't here yet. */
  loading: boolean;
  /** The season on screen is being refreshed in the background. */
  refreshing: boolean;
  tab: Tab;
  /** The tab's views (buttons) or, on History, the season strip. */
  bar: ReactNode;
}) {
  const mast = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  useMastheadCollapse(mast, title, barRef);
  return (
    <header className="mast" ref={mast}>
      <div>
        <div className="kicker">League overview</div>
        <h1 ref={title}>{shown?.leagueName ?? " "}</h1>
        <div className="ticker-row">
          <StatusTicker d={current} season={season} loading={loading} refreshing={refreshing} />
          <HelpPopover>{shown && <SeasonExplainer d={shown} />}</HelpPopover>
        </div>
      </div>
      <div className="mast-bar" ref={barRef}>
        <MainTabs active={tab} variant="pills" />
        {bar}
      </div>
      <span className={cx("load-bar", loading && "on")} aria-hidden="true"></span>
    </header>
  );
}
