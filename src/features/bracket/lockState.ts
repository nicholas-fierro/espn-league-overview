import { STAMP } from "../../config/theme";
import type { BracketTeam, Clinch } from "../../types/api";

export interface Lock {
  stamp: [string, string];
  tip: string;
}

// Projected brackets: a team whose exact seed is locked is inked in with a stamp.
// Everything else looks normal; the bracket as a whole is marked as subject to change.
export function lockState(t: BracketTeam | null, mode: "winners" | "losers", projected: boolean, clinch: Clinch | null): Lock | null {
  if (!projected || !t) return null;
  const st = clinch?.status?.[t.id] ?? null;
  const sameSide = mode === "losers" ? st === "e" : st === "x" || st === "y" || st === "z";
  return st && sameSide && clinch?.seedLock?.[t.id] === t.seed
    ? { stamp: STAMP[st], tip: `Seed ${t.seed} locked. ${STAMP[st][1]}` }
    : null;
}
