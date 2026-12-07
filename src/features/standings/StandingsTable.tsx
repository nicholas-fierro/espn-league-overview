import { cx } from "../../lib/css";
import { ordinal, pts, rec } from "../../lib/format";
import { useSeasonView } from "../../state/SeasonContext";
import type { StandingsTeam } from "../../types/api";
import { OddsCell } from "./OddsCell";
import { TeamCell } from "./TeamCell";

/** Rank, team, record, points, seed (and odds while the regular season is on). */
export function StandingsTable({ teams }: { teams: StandingsTeam[] }) {
  const { data, lastId, clinchOf } = useSeasonView();
  const odds = Boolean(data.odds);
  return (
    <table>
      <tbody>
        <tr><th>#</th><th>Team</th><th>Rec</th><th>PF</th><th className="opt">PA</th><th>Seed</th>{odds && <th>Odds</th>}</tr>
        {teams.map((t, i) => (
          <tr key={t.id} className={cx(t.seed && "in", t.id === lastId && "last", clinchOf(t.id) === "e" && "elim")}>
            <td>{i + 1}</td><td><TeamCell team={t} /></td>
            <td>{rec(t)}</td><td>{pts(t.pointsFor)}</td><td className="opt">{pts(t.pointsAgainst)}</td>
            <td>{t.seed ? ordinal(t.seed) : ""}</td>{odds && <OddsCell id={t.id} />}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
