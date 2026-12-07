import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { historyQuery, leagueQuery } from "../../api/queries";
import { centerInTrack, HScroll } from "../../components/HScroll";
import { LEAGUE_FORMAT_SINCE } from "../../config/league";
import { ERA_NOTE } from "../../config/theme";
import { RouteLink } from "../../components/RouteLink";
import { cx } from "../../lib/css";
import type { FinishKind, History } from "../../types/api";

/** Who finished a season a given way (franchise name, steady across renames), from the history. */
function finisher(history: History, year: number, kind: FinishKind) {
  for (const f of history.franchises) {
    const s = f.seasons[year];
    if (s?.finish.done && s.finish.kind === kind) return f.org || s.name;
  }
  return null;
}

// History's season picker: a strip of trophy cards that scrolls sideways. "All-time" first,
// then each finished season (year, champion, last place), newest first. Year-only (same
// size) until the history arrives. Each card is a link to its page.
export function SeasonPicker({ years, year }: {
  /** The seasons History offers (not the current one), newest first. */
  years: number[];
  /** The season on screen; null for All-time. */
  year: number | null;
}) {
  const { data: history } = useQuery(historyQuery());
  const qc = useQueryClient();
  // Start loading a season as soon as the pointer or focus lands on its card.
  const warm = (y: number) => { void qc.prefetchQuery(leagueQuery(y)); };
  const trackRef = useRef<HTMLElement | null>(null);

  // Keep the picked season in view.
  useEffect(() => {
    centerInTrack(trackRef.current?.querySelector<HTMLElement>('[aria-current="page"]'), true);
  }, [year]);

  return (
    <HScroll className="seasons-wrap" trackAs="nav" trackClassName="seasons" trackLabel="Season" trackRef={trackRef} prevLabel="Newer seasons" nextLabel="Older seasons">
        <RouteLink to={{ tab: "history", year: null }} className="all" aria-current={year == null ? "page" : undefined} aria-label="All-time records">
          <span className="sy">All-time</span><span className="sl all-l">Every franchise</span><span className="sl all-l">{years.length ? `since ${years[years.length - 1]}` : ""}</span>
        </RouteLink>
        {years.map((y) => {
          const era = y >= LEAGUE_FORMAT_SINCE ? `\n${ERA_NOTE}` : "";
          const champ = history && finisher(history, y, "champion");
          const last = history && finisher(history, y, "last");
          let lines, label, title;
          if (!history) {
            lines = <><span className="sl"></span><span className="sl"></span></>;
            label = `${y} season`; title = era.trim();
          } else if (!champ) {
            lines = <><span className="sl play-l"><span className="live" aria-hidden="true"></span>In play</span><span className="sl tbd">tbd</span></>;
            label = `${y} season, in progress`; title = `${y}: in play${era}`;
          } else {
            lines = <>
              <span className="sl champ-l"><span className="i" aria-hidden="true">🏆</span><span className="n">{champ}</span></span>
              {last ? <span className="sl sacko-l"><span className="i" aria-hidden="true">💩</span><span className="n">{last}</span></span> : <span className="sl tbd">tbd</span>}
            </>;
            label = `${y} season: champion ${champ}, last place ${last ?? "to be decided"}`;
            title = `${y} · 🏆 ${champ} · 💩 ${last ?? "tbd"}${era}`;
          }
          return (
            <RouteLink key={y} to={{ tab: "history", year: y }} className={cx(y >= LEAGUE_FORMAT_SINCE && "era")} aria-current={y === year ? "page" : undefined}
              aria-label={label} title={title || undefined}
              onPointerEnter={() => warm(y)} onPointerDown={() => warm(y)} onFocus={() => warm(y)}>
              <span className="sy">{y}</span>{lines}
            </RouteLink>
          );
        })}
    </HScroll>
  );
}
