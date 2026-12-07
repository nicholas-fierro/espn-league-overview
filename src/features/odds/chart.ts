// The odds chart's maths: scales, ticks, line paths and end labels. No React, no DOM.
import type { OddsHistory, OddsMeasure, TeamId } from "../../types/api";

export interface Box {
  width: number;
  height: number;
  /** Space around the plot for the axes and the end labels. */
  pad: { top: number; right: number; bottom: number; left: number };
}

/** A linear map from [d0, d1] onto [r0, r1]. */
export const scale = (d0: number, d1: number, r0: number, r1: number) =>
  (v: number) => (d1 === d0 ? r0 : r0 + ((v - d0) / (d1 - d0)) * (r1 - r0));

/** Week (0..weeks) to x, and odds (0..1) to y, inside the box's padding. */
export function scales(box: Box, weeks: number) {
  const { width, height, pad } = box;
  return {
    x: scale(0, Math.max(1, weeks), pad.left, width - pad.right),
    y: scale(0, 1, height - pad.bottom, pad.top),
  };
}

/** Each team's line for one measure: [week, odds] pairs in week order. */
export function seriesOf(h: Pick<OddsHistory, "weeks">, measure: OddsMeasure): Map<TeamId, [number, number][]> {
  const out = new Map<TeamId, [number, number][]>();
  for (const p of h.weeks) {
    for (const [id, t] of Object.entries(p.teams)) {
      const key = Number(id);
      if (!out.has(key)) out.set(key, []);
      out.get(key)!.push([p.week, t[measure]]);
    }
  }
  for (const line of out.values()) line.sort((a, b) => a[0] - b[0]);
  return out;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** An SVG path through the points ("M x y L x y ..."), to a tenth of a pixel. */
export function linePath(points: [number, number][]): string {
  return points.map(([x, y], i) => `${i ? "L" : "M"}${r1(x)} ${r1(y)}`).join("");
}

/**
 * Week ticks: 0, then every `step` weeks, and the last week, where step is the smallest
 * of 1, 2, 3, 4... that leaves at least `minGap` pixels between ticks.
 */
export function weekTicks(weeks: number, plotWidth: number, minGap = 24): number[] {
  if (weeks <= 0) return [0];
  const per = plotWidth / weeks;
  const step = Math.max(1, Math.ceil(minGap / Math.max(per, 1e-6)));
  const out: number[] = [];
  for (let w = 0; w <= weeks; w += step) out.push(w);
  // The last week always gets a tick; drop the one before it if they'd touch.
  if (out.at(-1) !== weeks) {
    if ((weeks - out.at(-1)!) * per < minGap) out.pop();
    out.push(weeks);
  }
  return out;
}

/** The y-axis ticks: 0, 25, 50, 75 and 100%. */
export const ODDS_TICKS = [0, 0.25, 0.5, 0.75, 1];

/**
 * Vertical positions for end labels that would otherwise overlap: in order of y, each
 * label sits at least `gap` below the one above it, and the stack is pulled back up if it
 * runs past `max` (and never above `min`). Returns ys in the input order.
 */
export function spreadLabels(ys: number[], gap: number, min: number, max: number): number[] {
  const order = ys.map((y, i) => [y, i] as const).sort((a, b) => a[0] - b[0]);
  const placed = order.map(([y]) => y);
  for (let k = 0; k < placed.length; k++) {
    placed[k] = Math.max(placed[k], min, k ? placed[k - 1] + gap : -Infinity);
  }
  for (let k = placed.length - 1; k >= 0; k--) {
    placed[k] = Math.min(placed[k], k < placed.length - 1 ? placed[k + 1] - gap : max);
    placed[k] = Math.max(placed[k], min);
  }
  const out = Array<number>(ys.length);
  order.forEach(([, i], k) => (out[i] = placed[k]));
  return out;
}

/** Draw order: faint lines first, then the highlighted ones (last drawn is on top). */
export function drawOrder(ids: TeamId[], highlighted: TeamId[]): TeamId[] {
  const hi = ids.filter((id) => highlighted.includes(id)).sort((a, b) => highlighted.indexOf(b) - highlighted.indexOf(a));
  return [...ids.filter((id) => !highlighted.includes(id)), ...hi];
}
