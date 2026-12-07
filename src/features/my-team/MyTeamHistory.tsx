import { useQuery } from "@tanstack/react-query";
import { historyQuery } from "../../api/queries";
import { RouteLink } from "../../components/RouteLink";
import { SectionHead } from "../../components/SectionHead";
import { TeamLogo } from "../../components/TeamLogo";
import { FINISH_ICON } from "../../config/theme";
import { cx } from "../../lib/css";
import { rec } from "../../lib/format";
import type { TeamId } from "../../types/api";
import { CareerTiles } from "../team-modal/CareerTiles";

/**
 * My team › History: career tiles and every season, newest first. A finished season goes to
 * its History page; the season in play goes to This season.
 */
export function MyTeamHistory({ id }: { id: TeamId }) {
  const history = useQuery(historyQuery());
  const h = history.data;
  const f = h?.franchises.find((x) => x.id === id);
  if (history.isError && !h) return <div className="card err" style={{ marginTop: 30 }}>Couldn't load the record books: {history.error.message}</div>;
  if (!h || !f) return <div className="skeleton"></div>;
  const years = Object.keys(f.seasons).map(Number).sort((a, b) => b - a);
  return (
    <section className="sec mt-hist">
      <CareerTiles c={f.career} since={years[years.length - 1]} />
      <SectionHead title="Seasons" />
      <div className="mt-years">
        {years.map((y) => {
          const s = f.seasons[y];
          const icon = s.finish.done ? FINISH_ICON[s.finish.kind] ?? "" : "";
          const to = y < h.current ? { tab: "history", year: y } as const : { tab: "team", view: "season" } as const;
          return (
            <RouteLink key={y} to={to} className={cx(s.finish.done && s.finish.kind)} title={`${y}: ${s.name} · ${s.finish.label}`}>
              <span className="yy">{y}</span>
              <span className="lg"><TeamLogo team={{ id, ...s }} /></span>
              <span className="n">{s.name}</span>
              <span className="rc">{rec(s)}</span>
              <span className="fn">{icon && <span aria-hidden="true">{icon} </span>}{s.finish.label}</span>
            </RouteLink>
          );
        })}
      </div>
    </section>
  );
}
