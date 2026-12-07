import { useLayoutEffect, useRef } from "react";
import { TeamLogo } from "../../components/TeamLogo";
import { FINISH_ICON } from "../../config/theme";
import type { Franchise } from "../../types/api";
import { CareerTiles } from "./CareerTiles";
import { useModalDispatch } from "./ModalActions";

/** Left rail (desktop) / pinned header (phones): who the franchise is, its career, its seasons. */
export function FranchiseRail({ f, year, years }: { f: Franchise; year: number; years: number[] }) {
  const dispatch = useModalDispatch();
  const s = f.seasons[year];
  const strip = useRef<HTMLDivElement>(null);

  // Keep the picked season in view in the year strip.
  useLayoutEffect(() => {
    strip.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  });

  return (
    <aside className="tm-rail">
      <div className="tmod-head">
        <div className="lg"><TeamLogo team={{ id: f.id, ...s }} /></div>
        <div>
          <div className="tmod-k">Franchise</div>
          <div className="tmod-org">{f.org ?? s.name}</div>
          <div className="tmod-team"><b>{s.name}</b> · {year}</div>
        </div>
      </div>
      <CareerTiles c={f.career} since={years[years.length - 1]} />
      <div className="tmod-years-h">Seasons</div>
      <div className="tmod-years" role="group" aria-label="Season" ref={strip}>
        {years.map((y) => {
          const ys = f.seasons[y];
          const icon = ys.finish.done ? FINISH_ICON[ys.finish.kind] ?? "" : "";
          return (
            <button key={y} type="button" aria-pressed={y === year} title={`${ys.name} · ${ys.finish.label}`} onClick={() => dispatch({ type: "pickYear", year: y })}>
              <span className="yl"><TeamLogo team={{ id: f.id, ...ys }} /></span><span className="yy">{y}</span><span className="yf">{ys.finish.label}</span><span className="yi">{icon}</span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
