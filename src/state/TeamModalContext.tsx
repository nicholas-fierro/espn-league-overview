import { createContext, useContext } from "react";
import type { TeamId } from "../types/api";

// Opens the team pop-up from anywhere on the page. Provided by App, which owns the modal.
export interface TeamModalApi {
  /** A franchise's history, on the season shown on the page. */
  openTeam: (id: TeamId) => void;
  /** One game's box score (from a bracket), seen from the winner's side once known. */
  openMatchup: (week: number, a: TeamId, b: TeamId) => void;
}

export const TeamModalContext = createContext<TeamModalApi>({ openTeam: () => {}, openMatchup: () => {} });
export const useTeamModal = () => useContext(TeamModalContext);
