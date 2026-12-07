import { SectionHead } from "../../components/SectionHead";
import { pts, rec } from "../../lib/format";
import { cx } from "../../lib/css";
import { useMyTeam } from "../../state/MyTeamContext";
import { useSeasonView } from "../../state/SeasonContext";
import { OddsCell } from "./OddsCell";
import { TeamCell } from "./TeamCell";

/** The closest teams outside each race (record spots, points spot). Regular season only. */
export function Bubble() {
  const { data: d, lastId } = useSeasonView();
  const { id: mine } = useMyTeam();
  const odds = Boolean(d.odds);
  return (
    <section className="sec">
      <SectionHead title="On the bubble" />
      <div className="cards">
        <div className="card"><h3>Chasing the record spots</h3>
          <table><tbody>
            <tr><th></th><th>Team</th><th>Rec</th><th>GB</th>{odds && <th>Odds</th>}</tr>
            {d.bubble.record.map((t, i) => (
              <tr key={t.id} className={cx(t.id === lastId && "last", t.id === mine && "mine") || undefined}>
                <td>{i + 1}</td><td><TeamCell team={t} /></td><td>{rec(t)}</td><td className="bad">{t.gamesBack ?? "–"}</td>{odds && <OddsCell id={t.id} />}
              </tr>
            ))}
          </tbody></table>
        </div>
        {d.format.pointsWildcards ? (
          <div className="card"><h3>Chasing the points spot</h3>
            <table><tbody>
              <tr><th></th><th>Team</th><th>PF</th><th>Back</th>{odds && <th>Odds</th>}</tr>
              {d.bubble.points.map((t, i) => (
                <tr key={t.id} className={cx(t.id === lastId && "last", t.id === mine && "mine") || undefined}>
                  <td>{i + 1}</td><td><TeamCell team={t} /></td><td>{pts(t.pointsFor)}</td><td className="bad">{t.pointsBack != null ? pts(t.pointsBack) : "–"}</td>{odds && <OddsCell id={t.id} />}
                </tr>
              ))}
            </tbody></table>
          </div>
        ) : null}
      </div>
    </section>
  );
}
