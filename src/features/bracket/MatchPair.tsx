import { activateProps } from "../../hooks/useActivate";
import { useTeamModal } from "../../state/TeamModalContext";
import type { Match } from "../../types/api";
import { Tile, type TileTeam } from "./Tile";

export type TileMatch = Omit<Match, "teams"> & { teams: [TileTeam | null, TileTeam | null] };

/**
 * A bracket game. Once both teams are set (not a projection), the pair is one button that
 * opens the game's box score; otherwise each tile opens its team.
 */
export function MatchPair({ m, k, mode, projected }: { m: TileMatch; k: string; mode: "winners" | "losers"; projected: boolean }) {
  const { openMatchup } = useTeamModal();
  const [a, b] = m.teams;
  if (!projected && a && b && m.week) {
    const label = `${a.name} vs ${b.name}, week ${m.week}: open the box score`;
    return (
      <div className="match go" data-m={k} {...activateProps(() => openMatchup(m.week, a.id, b.id))} aria-label={label} title={label}>
        <Tile team={a} k={k + "a"} mode={mode} projected={projected} link={false} />
        <span className="vs">vs</span>
        <Tile team={b} k={k + "b"} mode={mode} projected={projected} link={false} />
      </div>
    );
  }
  return (
    <div className="match" data-m={k}>
      <Tile team={a} k={k + "a"} mode={mode} projected={projected} />
      <Tile team={b} k={k + "b"} mode={mode} projected={projected} />
    </div>
  );
}
