import type { ClinchStatus, FinishKind, Via } from "../types/api";

// How each playoff seed got in, as a colour (CSS custom property) and a short label.
export const VIA: Record<Via, { c: string; short: string }> = {
  "Division winner": { c: "var(--div)", short: "Division" },
  "Best record": { c: "var(--rec)", short: "Record" },
  "Most points": { c: "var(--pts)", short: "Points" },
};

// Jersey-ish colors, assigned by team id so a team keeps its color across seasons.
export const JERSEY = ["#b3122e", "#0b3d91", "#1f7a4a", "#c98a00", "#5b2c83", "#d4561c", "#00788c", "#6b7280", "#2b4a3a", "#8e1d3c", "#0a6fb5", "#3d2a6b", "#7a4b1f", "#1d5c63"];

// Around last place's name.
export const SHAME_L = "🚽💩";
export const SHAME_R = "💩🪠";

// Clinch letters: [stamp text on a locked bracket tile, what it means].
export const STAMP: Record<ClinchStatus, [string, string]> = {
  z: ["Bye", "Clinched a first-round bye"],
  y: ["Div", "Clinched the division"],
  x: ["In", "Clinched a playoff spot"],
  e: ["Out", "Eliminated from the playoffs: locked into the Sacko Bowl"],
};

export const FINISH_ICON: Partial<Record<FinishKind, string>> = { champion: "🏆", runnerUp: "🥈", last: "💩" };

export const ERA_NOTE = "League format: 6th seed goes to the top scorer left";

/** Same breakpoint as the phone rules in team-modal-responsive.css. */
export const PHONE_QUERY = "(max-width: 719px)";
export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
