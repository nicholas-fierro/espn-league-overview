import { describe, expect, it } from "vitest";
import { drawOrder, linePath, scale, scales, seriesOf, spreadLabels, weekTicks } from "./chart";

describe("odds chart maths", () => {
  it("scales map weeks left to right and odds bottom to top", () => {
    const { x, y } = scales({ width: 400, height: 200, pad: { top: 10, right: 50, bottom: 30, left: 40 } }, 14);
    expect(x(0)).toBe(40);
    expect(x(14)).toBe(350);
    expect(x(7)).toBe(195);
    expect(y(0)).toBe(170);
    expect(y(1)).toBe(10);
    expect(y(0.5)).toBe(90);
    expect(scale(3, 3, 5, 9)(3)).toBe(5); // an empty domain doesn't divide by zero
  });

  it("series: one line per team in week order", () => {
    const s = seriesOf({
      weeks: [
        { week: 1, teams: { 1: { playoff: 0.7, bye: 0.2, division: 0.4 }, 2: { playoff: 0.3, bye: 0.1, division: 0.6 } } },
        { week: 0, teams: { 1: { playoff: 0.5, bye: 0.17, division: 0.5 }, 2: { playoff: 0.5, bye: 0.17, division: 0.5 } } },
      ],
    }, "playoff");
    expect(s.get(1)).toEqual([[0, 0.5], [1, 0.7]]);
    expect(s.get(2)).toEqual([[0, 0.5], [1, 0.3]]);
  });

  it("paths round to a tenth of a pixel", () => {
    expect(linePath([[0, 10], [12.345, 6.789]])).toBe("M0 10L12.3 6.8");
    expect(linePath([])).toBe("");
  });

  it("week ticks: every week when there's room, sparser when not, always the last week", () => {
    expect(weekTicks(14, 560)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    expect(weekTicks(14, 280)).toEqual([0, 2, 4, 6, 8, 10, 12, 14]);
    expect(weekTicks(13, 200)).toEqual([0, 2, 4, 6, 8, 10, 13]); // 12 would touch 13
    expect(weekTicks(0, 300)).toEqual([0]);
  });

  it("end labels don't overlap and stay inside the plot", () => {
    const ys = spreadLabels([50, 52, 100, 51], 12, 0, 200);
    const sorted = [...ys].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i] - sorted[i - 1]).toBeGreaterThanOrEqual(12 - 1e-9);
    expect(ys[2]).toBe(100); // far from the others: untouched
    // Bunched at the bottom: pushed back up from the floor.
    const low = spreadLabels([199, 199, 199], 12, 0, 200);
    expect(Math.max(...low)).toBeLessThanOrEqual(200);
    expect(Math.min(...low)).toBe(176);
    // Bunched at the top: never above the ceiling.
    expect(Math.min(...spreadLabels([0, 0, 0], 12, 0, 200))).toBe(0);
  });

  it("draw order puts highlighted lines last, the first highlighted on top", () => {
    expect(drawOrder([1, 2, 3, 4], [3, 1])).toEqual([2, 4, 1, 3]);
    expect(drawOrder([1, 2], [])).toEqual([1, 2]);
  });
});
