import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { historyQuery } from "../../api/queries";
import { PHONE_QUERY } from "../../config/theme";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { useSeasonView } from "../../state/SeasonContext";
import { useTeamModal } from "../../state/TeamModalContext";
import type { TeamId } from "../../types/api";
import { GameLog } from "../team-modal/GameLog";
import { ModalDispatch } from "../team-modal/ModalActions";
import type { ModalAction } from "../team-modal/modalState";

/**
 * My team › Games: the team's game log for the current season, the pop-up's own GameLog.
 * Picking a week shows its box score inline (desktop); opening a game, or another team,
 * goes to the team pop-up.
 */
export function MyTeamGames({ id }: { id: TeamId }) {
  const { data: d } = useSeasonView();
  const history = useQuery(historyQuery());
  const phone = useMediaQuery(PHONE_QUERY);
  const { openTeam, openMatchup } = useTeamModal();
  const [week, setWeek] = useState<number | null>(null);
  const dispatch = (a: ModalAction) => {
    if (a.type === "pickWeek") setWeek(a.week);
    else if (a.type === "openGame" && a.match.b != null) openMatchup(a.match.week, a.match.a, a.match.b);
    else if (a.type === "pickTeam") openTeam(a.id);
  };
  const h = history.data;
  const f = h?.franchises.find((x) => x.id === id);
  if (history.isError && !h) return <div className="card err" style={{ marginTop: 30 }}>Couldn't load the game log: {history.error.message}</div>;
  if (!h || !f?.seasons[d.season]) return <div className="skeleton"></div>;
  return (
    <section className="sec">
      <div className="card mt-log">
        <ModalDispatch.Provider value={dispatch}>
          <GameLog history={h} f={f} year={d.season} week={week} phone={phone} />
        </ModalDispatch.Provider>
      </div>
    </section>
  );
}
