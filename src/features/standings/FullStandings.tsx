import { SectionHead } from "../../components/SectionHead";
import { useSeasonView } from "../../state/SeasonContext";
import { StandingsTable } from "./StandingsTable";

export function FullStandings() {
  const { data } = useSeasonView();
  return (
    <section className="sec">
      <SectionHead title="Full standings" />
      {data.clinch && (
        <div className="legend cl-legend">
          <span><b className="cl cl-z">z</b>clinched bye</span>
          <span><b className="cl cl-y">y</b>clinched division</span>
          <span><b className="cl cl-x">x</b>clinched playoffs</span>
          <span><b className="cl cl-e">e</b>eliminated</span>
        </div>
      )}
      <div className="card tablewrap"><StandingsTable teams={data.overall} /></div>
    </section>
  );
}
