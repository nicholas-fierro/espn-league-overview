// Team pop-up state. Pure reducer: every way the pop-up can change is an action here.
//
// It opens on the season selected on the page; the year strip inside switches seasons
// without touching the page. Closing forgets everything.
import type { History, TeamId } from "../../types/api";

export interface MatchRef {
  week: number;
  a: TeamId;
  b: TeamId | null;
}

export interface ModalState {
  open: boolean;
  /** The franchise in the rail; null for a game opened from a bracket (one pane, no rail). */
  team: TeamId | null;
  year: number | null;
  /** A game shown on its own (with "back" to the game log when there's a team). */
  match: MatchRef | null;
  /** The week picked in the desktop game log (its box score shows inline). */
  week: number | null;
  /** A bracket game waiting for the history to say whose side to show it from. */
  pending: MatchRef | null;
}

export const closedState: ModalState = { open: false, team: null, year: null, match: null, week: null, pending: null };

export type ModalAction =
  | { type: "openTeam"; id: TeamId; season: number }
  | { type: "openMatchup"; week: number; a: TeamId; b: TeamId; season: number }
  | { type: "resolveMatchup"; history: History; phone: boolean }
  | { type: "pickYear"; year: number }
  | { type: "pickWeek"; week: number }
  | { type: "openGame"; match: MatchRef }
  | { type: "pickTeam"; id: TeamId; from: MatchRef }
  | { type: "back" }
  | { type: "close" };

export function modalReducer(s: ModalState, a: ModalAction): ModalState {
  switch (a.type) {
    case "openTeam":
      return { ...closedState, open: true, team: a.id, year: a.season };
    case "openMatchup": {
      const m = { week: a.week, a: a.a, b: a.b };
      return { ...closedState, open: true, year: a.season, match: m, pending: m };
    }
    case "resolveMatchup": {
      // Skip if the person has moved on (picked a team or another game) since.
      const p = s.pending;
      if (!p || !s.open || s.team != null || s.match?.week !== p.week || s.match.a !== p.a) return { ...s, pending: null };
      const w = matchupSide(a.history, s.year!, p);
      // Desktop: the winner's season with that week picked (box score inline).
      // Phones: the box score, with "back" to the winner's game log.
      return a.phone
        ? { ...s, pending: null, team: w, match: { week: p.week, a: w, b: w === p.a ? p.b : p.a } }
        : { ...s, pending: null, team: w, match: null, week: p.week };
    }
    case "pickYear":
      return { ...s, year: a.year, match: null, week: null };
    case "pickWeek":
      return { ...s, week: a.week };
    case "openGame":
      return { ...s, match: a.match };
    case "pickTeam":
      // A team from the open game becomes the pop-up's team, seen from its side of that game.
      return { ...s, team: a.id, match: { week: a.from.week, a: a.id, b: a.from.a === a.id ? a.from.b : a.from.a } };
    case "back":
      return { ...s, week: s.match?.week ?? null, match: null };
    case "close":
      return closedState;
  }
}

/**
 * Whose side a bracket game opens from: the winner, or in the Sacko Bowl the loser (losers
 * advance, so the loser is the story). Team a while the game is undecided.
 */
export function matchupSide(history: History, year: number, m: MatchRef): TeamId {
  const g = history.franchises.find((x) => x.id === m.a)?.seasons[year]?.games?.find((x) => x.week === m.week);
  const aLost = g?.result === "L", sacko = g?.kind === "toilet";
  return m.b && (sacko ? g?.result === "W" : aLost) ? m.b : m.a;
}
