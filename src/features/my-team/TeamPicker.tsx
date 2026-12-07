import { TeamLogo } from "../../components/TeamLogo";
import { useSeasonView } from "../../state/SeasonContext";
import type { TeamId } from "../../types/api";

/** "Which team is yours?": every team in the current league; a tap saves it. */
export function TeamPicker({ picked, onPick, onCancel }: {
  picked: TeamId | null;
  onPick: (id: TeamId) => void;
  /** Present when switching: keep the team you had. */
  onCancel?: () => void;
}) {
  const { data } = useSeasonView();
  const teams = [...data.overall].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <section className="sec mt-pick">
      <h2>Which team is yours?</h2>
      <p>Pick it once and My team follows it: odds, this week's game, your path in, and its history. Your team is marked everywhere else on the page too. Saved on this device only; switch any time.</p>
      <div className="mt-grid">
        {teams.map((t) => (
          <button key={t.id} type="button" aria-pressed={t.id === picked} onClick={() => onPick(t.id)}>
            <span className="lg"><TeamLogo team={t} /></span><span className="n">{t.name}</span>
          </button>
        ))}
      </div>
      {onCancel && <button type="button" className="mt-cancel" onClick={onCancel}>Keep my team</button>}
    </section>
  );
}
