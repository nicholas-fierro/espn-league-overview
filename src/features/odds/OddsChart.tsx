import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { oddsHistoryQuery } from "../../api/queries";
import { SectionHead } from "../../components/SectionHead";
import { PHONE_QUERY } from "../../config/theme";
import { useElementWidth } from "../../hooks/useElementWidth";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { cssVars, cx } from "../../lib/css";
import { pct } from "../../lib/format";
import { initials, teamColor } from "../../lib/teams";
import { useMyTeam } from "../../state/MyTeamContext";
import { useSeasonView } from "../../state/SeasonContext";
import type { OddsMeasure, TeamId } from "../../types/api";
import { ODDS_TICKS, drawOrder, linePath, scales, seriesOf, spreadLabels, weekTicks, type Box } from "./chart";

const MEASURES: { key: OddsMeasure; label: string }[] = [
  { key: "playoff", label: "Playoffs" },
  { key: "bye", label: "Bye" },
  { key: "division", label: "Division" },
];

const LABEL_GAP = 13;

export interface OddsChartProps {
  season: number;
  /** The tapped team (brought forward), when the parent shares it with a table. */
  focus?: TeamId | null;
  onFocus?: (id: TeamId | null) => void;
  /** Draw only this team's line (My team's small chart). */
  only?: TeamId;
}

/**
 * Odds over time: each team's playoff (or bye, or division) odds after every final
 * regular-season week, one line per team. Real results only, never What if picks.
 * The picked team's line is bold in its jersey colour, the rest faint; tapping a team in
 * the legend (or a line, or a row of the table beside it) brings its line forward.
 */
export function OddsChart({ season, focus: focusProp, onFocus, only }: OddsChartProps) {
  const { data: d, byId } = useSeasonView();
  const { id: mine } = useMyTeam();
  const q = useQuery(oddsHistoryQuery(season));
  const [measure, setMeasure] = useState<OddsMeasure>("playoff");
  const [ownFocus, setOwnFocus] = useState<TeamId | null>(null);
  const focus = focusProp !== undefined ? focusProp : ownFocus;
  const setFocus = (id: TeamId | null) => (onFocus ? onFocus(id) : setOwnFocus(id));
  const toggle = (id: TeamId) => setFocus(focus === id ? null : id);

  const phone = useMediaQuery(PHONE_QUERY);
  const [plotRef, width] = useElementWidth<HTMLDivElement>();
  const height = only ? 150 : phone ? 220 : 280;

  const h = q.data;
  const weeks = h?.regularSeasonWeeks ?? d.regularSeasonWeeks ?? 14;
  const series = useMemo(() => (h ? seriesOf(h, measure) : new Map<TeamId, [number, number][]>()), [h, measure]);
  const lastWeek = h?.weeks.at(-1)?.week ?? 0;
  const exactEnd = Boolean(h?.complete); // the last point is the outcome, not an estimate
  const valueAt = (id: TeamId) => series.get(id)?.at(-1)?.[1] ?? 0;
  const label = (v: number) => (exactEnd ? `${Math.round(v * 100)}%` : pct(v));

  const ids = only != null ? (series.has(only) ? [only] : []) : [...series.keys()];
  const highlighted = only != null ? ids : [focus, mine].filter((x, i, a): x is TeamId => x != null && series.has(x) && a.indexOf(x) === i);
  const measures = MEASURES.filter((m) => m.key !== "division" || d.divisions.length > 1);
  const name = (id: TeamId) => byId.get(id)?.name ?? `Team ${id}`;
  const short = (id: TeamId) => { const t = byId.get(id); return t ? initials(t) : String(id); };

  const box: Box = { width, height, pad: { top: 10, right: 62, bottom: 24, left: 38 } };
  const { x, y } = scales(box, weeks);
  const ticks = weekTicks(weeks, width - box.pad.left - box.pad.right);
  const labelYs = spreadLabels(highlighted.map((id) => y(valueAt(id))), LABEL_GAP, box.pad.top, height - box.pad.bottom);
  const lineOf = (id: TeamId) => linePath((series.get(id) ?? []).map(([w, v]) => [x(w), y(v)]));

  const legend = only == null && h
    ? [...series.keys()].sort((a, b) => valueAt(b) - valueAt(a) || name(a).localeCompare(name(b)))
    : [];
  const aside = !h ? null
    : h.complete ? `${weeks} weeks · final`
    : lastWeek ? `Through week ${lastWeek}` : "Before week 1";

  return (
    <section className={cx("sec oc", only != null && "oc-small")}>
      <SectionHead title="Odds by week" aside={aside} />
      <div className="card oc-card">
        <div className="oc-switch" role="group" aria-label="Which odds">
          {measures.map((m) => (
            <button key={m.key} type="button" aria-pressed={measure === m.key} onClick={() => setMeasure(m.key)}>{m.label}</button>
          ))}
        </div>
        <div ref={plotRef} className="oc-plot" style={{ height }}>
          {q.isError && <div className="oc-msg">Couldn't load the odds history: {q.error.message}</div>}
          {h && width > 0 && (
            <svg width={width} height={height} role="img" aria-label={`${MEASURES.find((m) => m.key === measure)!.label} odds after each week of ${season}`}>
              {ODDS_TICKS.map((t) => (
                <g key={t} className={cx("oc-grid", t === 0.5 && "mid")}>
                  <line x1={box.pad.left} x2={width - box.pad.right} y1={y(t)} y2={y(t)} />
                  <text x={box.pad.left - 6} y={y(t)} dy="0.32em" textAnchor="end">{Math.round(t * 100)}%</text>
                </g>
              ))}
              <g className="oc-x">
                {ticks.map((w) => <text key={w} x={x(w)} y={height - 6} textAnchor="middle">{w}</text>)}
                <text className="oc-xt" x={box.pad.left - 6} y={height - 6} textAnchor="end">Wk</text>
              </g>
              {drawOrder(ids, highlighted).map((id) => {
                const hi = highlighted.includes(id);
                const path = lineOf(id);
                return (
                  <g key={id} className={cx("oc-line", hi && "hi")} style={cssVars({ "--c": teamColor(id) })}>
                    {hi && <path className="halo" d={path} />}
                    <path className="ln" d={path} />
                    {hi && <circle cx={x(lastWeek)} cy={y(valueAt(id))} r={3.5} />}
                    {only == null && <path className="hit" d={path} onClick={() => toggle(id)}><title>{name(id)}</title></path>}
                  </g>
                );
              })}
              {highlighted.map((id, i) => (
                <text key={id} className="oc-label" x={x(lastWeek) + 8} y={labelYs[i]} dy="0.32em" style={cssVars({ "--c": teamColor(id) })}>
                  {short(id)} <tspan>{label(valueAt(id))}</tspan>
                </text>
              ))}
            </svg>
          )}
          {h && h.weeks.length < 2 && <div className="oc-msg">The lines start once week 1 is final.</div>}
        </div>
        {legend.length > 0 && (
          <div className="oc-legend">
            {legend.map((id) => (
              <button key={id} type="button" aria-pressed={focus === id} className={cx(highlighted.includes(id) && "hi", id === mine && "mine")}
                style={cssVars({ "--c": teamColor(id) })} onClick={() => toggle(id)}>
                <i aria-hidden="true"></i><span className="n">{name(id)}</span><b>{label(valueAt(id))}</b>
              </button>
            ))}
          </div>
        )}
      </div>
      {only == null && h && (
        <p className="odds-note">
          Each point is the odds going into the next week: the season as it stood then, played out {h.sims.toLocaleString()} times. A week shows up once all its games are final. Real results only: What if picks never move these lines. Tap a team to bring its line forward.
        </p>
      )}
    </section>
  );
}
