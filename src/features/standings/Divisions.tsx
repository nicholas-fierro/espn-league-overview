import { SectionHead } from "../../components/SectionHead";
import { useSeasonView } from "../../state/SeasonContext";
import { StandingsTable } from "./StandingsTable";

export function Divisions() {
  const { data, byId } = useSeasonView();
  if (data.divisions.length <= 1) return null;
  return (
    <section className="sec">
      <SectionHead title="Divisions" />
      <div className="divs">
        {data.divisions.map((dv) => (
          <div className="card" key={dv.id}>
            <h3>{dv.name}</h3>
            <div className="tablewrap"><StandingsTable teams={dv.teams.map((t) => byId.get(t.id)!)} /></div>
          </div>
        ))}
      </div>
    </section>
  );
}
