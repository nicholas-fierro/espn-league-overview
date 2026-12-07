import { describe, expect, it } from "vitest";
import { ordinal, pct, plural, pts, pts1, rec, signedMargin } from "./format";

describe("format", () => {
  it("records", () => {
    expect(rec({ wins: 9, losses: 4, ties: 0 })).toBe("9-4");
    expect(rec({ wins: 9, losses: 3, ties: 1 })).toBe("9-3-1");
  });

  it("points", () => {
    expect(pts(101.256)).toBe("101.26");
    expect(pts(null)).toBe("0.00");
    expect(pts1(99.94)).toBe("99.9");
  });

  it("ordinals", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 102].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "102nd"]);
  });

  it("percentages never claim certainty without a clinch", () => {
    expect(pct(1)).toBe(">99%");
    expect(pct(0)).toBe("<1%");
    expect(pct(0.456)).toBe("46%");
    expect(pct(null)).toBe("–");
    expect(pct(1, "x")).toBe("IN");
    expect(pct(0.97, "x")).toBe("97%");
    expect(pct(0, "e")).toBe("OUT");
  });

  it("margins", () => {
    expect(signedMargin(17.06)).toEqual({ sign: 1, text: "+17.1" });
    expect(signedMargin(-3.04)).toEqual({ sign: -1, text: "−3.0" });
    expect(signedMargin(0.01)).toEqual({ sign: 0, text: "0.0" });
  });

  it("plural", () => {
    expect(plural(1, "week")).toBe("1 week");
    expect(plural(2, "week")).toBe("2 weeks");
  });
});
