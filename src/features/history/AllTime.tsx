import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { historyQuery } from "../../api/queries";
import { SectionHead } from "../../components/SectionHead";
import { TeamLogo } from "../../components/TeamLogo";
import { activateProps } from "../../hooks/useActivate";
import { cx } from "../../lib/css";
import { pts1, rec } from "../../lib/format";
import { useMyTeam } from "../../state/MyTeamContext";
import { useTeamModal } from "../../state/TeamModalContext";
import { allTimeRows, DEFAULT_SORT, nextSort, sortRows, type Sort, type SortKey } from "./allTimeTable";

const COLS: { key: SortKey; label: string; title: string; cls?: string }[] = [
  { key: "name", label: "Franchise", title: "Sort by name" },
  { key: "titles", label: "Titles", title: "Championships" },
  { key: "playoffs", label: "Playoffs", title: "Playoff trips" },
  { key: "sackos", label: "Sackos", title: "Last-place finishes" },
  { key: "record", label: "W–L", title: "All-time record (by win share)" },
  { key: "pointsFor", label: "PF", title: "All-time points for", cls: "opt" },
];

/** History › All-time: every franchise's titles, playoff trips, last places and record. */
export function AllTime() {
  const history = useQuery(historyQuery());
  const { id: mine } = useMyTeam();
  const { openTeam } = useTeamModal();
  const [sort, setSort] = useState<Sort>(DEFAULT_SORT);
  const rows = useMemo(() => (history.data ? sortRows(allTimeRows(history.data), sort) : []), [history.data, sort]);

  if (history.isError && !history.data) return <div className="card err" style={{ marginTop: 30 }}>Couldn't load the record books: {history.error.message}</div>;
  if (!history.data) return <div className="skeleton"></div>;
  const seasons = history.data.seasons.filter((y) => y < history.data.current);
  return (
    <section className="sec">
      <SectionHead title="All-time" aside={seasons.length ? `${seasons.length} finished seasons · since ${seasons[0]}` : undefined} />
      <div className="card tablewrap">
        <table className="alltime">
          <thead>
            <tr>
              <th></th>
              {COLS.map((c) => {
                const on = sort.key === c.key;
                return (
                  <th key={c.key} className={c.cls} aria-sort={on ? (sort.desc ? "descending" : "ascending") : undefined}>
                    <button type="button" className={cx("sort", on && "on")} title={c.title} onClick={() => setSort(nextSort(sort, c.key))}>
                      {c.label}<span className="ar" aria-hidden="true">{on ? (sort.desc ? "▾" : "▴") : ""}</span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id} className={r.id === mine ? "mine" : undefined}>
                <td>{i + 1}</td>
                <td>
                  <div className="tm" {...activateProps(() => openTeam(r.id))} title={`${r.name}: seasons and record`}>
                    <div className="lg"><TeamLogo team={r} /></div><span className="t">{r.name}</span>
                  </div>
                </td>
                <td className={r.titles ? "gold" : "dim"}>{r.titles}</td>
                <td>{r.playoffs}</td>
                <td className={r.sackos ? "poo" : "dim"}>{r.sackos}</td>
                <td>{rec(r)}</td>
                <td className="opt">{pts1(r.pointsFor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="odds-note">Tap a column to sort, a franchise for its seasons. Records and points include the season in play.</p>
    </section>
  );
}
