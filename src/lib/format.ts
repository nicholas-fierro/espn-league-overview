// Pure formatting helpers. No React, no DOM: unit-tested in format.test.ts.
import type { ClinchStatus } from "../types/api";

export const rec = (t: { wins: number; losses: number; ties?: number }) =>
  `${t.wins}-${t.losses}${t.ties ? "-" + t.ties : ""}`;

export const pts = (n: number | null | undefined) => (n ?? 0).toFixed(2);
export const pts1 = (n: number | null | undefined) => (n ?? 0).toFixed(1);

export function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

/**
 * A probability as the page shows it. The simulation can't prove anything, so 0 and 1
 * read "<1%" and ">99%" unless the exact clinch check settled it (then IN / OUT).
 * Pass the team's clinch status only where IN/OUT should show.
 */
export function pct(p: number | null | undefined, status?: ClinchStatus | null) {
  if (status === "e") return "OUT";
  if (status && p != null && p >= 1) return "IN";
  if (p == null) return "–";
  if (p >= 0.995) return ">99%";
  if (p < 0.005) return "<1%";
  return Math.round(p * 100) + "%";
}

/** "+17.1" / "−17.1" / "0.0" from a points difference, with the sign as its own field. */
export function signedMargin(diff: number) {
  const d = Math.round(diff * 10) / 10;
  return { sign: d > 0 ? 1 : d < 0 ? -1 : 0, text: `${d > 0 ? "+" : d < 0 ? "−" : ""}${pts1(Math.abs(d))}` };
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
