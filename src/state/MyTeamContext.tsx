import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { myTeamCookie, parseMyTeam, validTeam } from "../lib/myTeamCookie";
import type { TeamId, TeamLike } from "../types/api";

// The visitor's own team ("My team"), picked on the My team tab and kept in a cookie.
// Components read it here and never touch the cookie. Provided by App.
export interface MyTeam {
  /** The picked team, if it's in the current league; null when none is picked. */
  id: TeamId | null;
  /** That team as the current season knows it (name, logo). */
  team: TeamLike | null;
  /** Save a pick (null forgets it). */
  pick: (id: TeamId | null) => void;
}

const Ctx = createContext<MyTeam>({ id: null, team: null, pick: () => {} });

export function MyTeamProvider({ teams, children }: {
  /** The current league's teams; null until they arrive (nothing counts as picked till then). */
  teams: TeamLike[] | null;
  children: ReactNode;
}) {
  const [saved, setSaved] = useState(() => parseMyTeam(document.cookie));
  const pick = useCallback((id: TeamId | null) => {
    document.cookie = myTeamCookie(id);
    setSaved(id);
  }, []);
  const value = useMemo<MyTeam>(() => {
    const id = validTeam(saved, teams);
    return { id, team: teams?.find((t) => t.id === id) ?? null, pick };
  }, [saved, teams, pick]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useMyTeam = () => useContext(Ctx);
