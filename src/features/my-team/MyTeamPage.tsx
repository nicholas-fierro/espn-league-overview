import { useState } from "react";
import { TeamLogo } from "../../components/TeamLogo";
import { ordinal, rec } from "../../lib/format";
import type { TeamView } from "../../lib/routes";
import { useMyTeam } from "../../state/MyTeamContext";
import { useSeasonView } from "../../state/SeasonContext";
import type { TeamId } from "../../types/api";
import { isRegularSeasonDone } from "../season/seasonState";
import { MyTeamGames } from "./MyTeamGames";
import { MyTeamHistory } from "./MyTeamHistory";
import { TeamPicker } from "./TeamPicker";
import { ThisSeason } from "./ThisSeason";

/**
 * The My team tab (current season). With no team picked, the "Which team is yours?" grid;
 * after that, the team's header (Switch reopens the grid) and one of three views.
 */
export function MyTeamPage({ view }: { view: TeamView }) {
  const { id, pick } = useMyTeam();
  const [choosing, setChoosing] = useState(false);
  if (id == null || choosing) {
    return <TeamPicker picked={id} onPick={(t) => { pick(t); setChoosing(false); }} onCancel={id == null ? undefined : () => setChoosing(false)} />;
  }
  return (
    <>
      <MyTeamHeader id={id} onSwitch={() => setChoosing(true)} />
      {view === "games" ? <MyTeamGames id={id} /> : view === "history" ? <MyTeamHistory id={id} /> : <ThisSeason id={id} />}
    </>
  );
}

function MyTeamHeader({ id, onSwitch }: { id: TeamId; onSwitch: () => void }) {
  const { data: d, byId } = useSeasonView();
  const t = byId.get(id)!;
  const div = d.divisions.find((x) => x.teams.some((y) => y.id === id));
  const divRank = div ? div.teams.findIndex((y) => y.id === id) + 1 : 0;
  const done = isRegularSeasonDone(d);
  const bits = [
    rec(t),
    div && d.divisions.length > 1 ? `${ordinal(divRank)} in ${div.name}` : null,
    t.seed ? `${ordinal(t.seed)} seed${done ? "" : " now"}` : done ? "Sacko Bowl" : null,
  ].filter(Boolean);
  return (
    <section className="mt-head">
      <div className="lg"><TeamLogo team={t} /></div>
      <div className="mt-id">
        <div className="tmod-k">{d.season} · My team</div>
        <h2>{t.name}</h2>
        <div className="mt-line">{bits.join(" · ")}</div>
      </div>
      <button type="button" className="mt-switch" onClick={onSwitch}>Switch</button>
    </section>
  );
}
