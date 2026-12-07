import { pts } from "../../lib/format";
import type { LeagueSeason } from "../../types/api";

/** "How this season works": the rules behind everything on the page, for one season. */
export function SeasonExplainer({ d }: { d: LeagueSeason }) {
  const f = d.format, D = f.divisions, b = d.bracket;
  const espnDefault = f.name === "ESPN default";
  const wk = b ? `weeks ${b.weeks[0]}–${b.weeks[2]}` : "the weeks after the regular season";
  const tb = f.tiebreakers.map((t) => (t === "h2h" ? "head-to-head (only when every tied team has played the others)" : t === "pointsFor" ? "total points" : t)).join(", then ");
  const seeding = f.pointsWildcards
    ? `The ${D} division winners take seeds 1–${D}, the ${f.recordWildcards} best remaining records take seeds ${D + 1}–${D + f.recordWildcards}, and the highest scorer among everyone left gets seed ${D + f.recordWildcards + 1}.`
    : `The ${D} division winners take seeds 1–${D}, and the ${f.recordWildcards} best remaining records take seeds ${D + 1}–${D + f.recordWildcards}.`;
  const last = d.lastPlace;
  return (
    <>
      <h4>{d.season} · {f.name}</h4>
      <p><b>Regular season.</b> {d.regularSeasonWeeks} weeks. Records are rebuilt from every game result, so head-to-head records are exact.</p>
      <p><b>Playoff seeding.</b> {seeding} Record ties are broken by {tb}, and seeds 7–12 are ordered the same way.{espnDefault ? " This is ESPN's built-in format." : " This is the league's own format, used since 2025."}</p>
      <p><b>Playoffs</b> ({wk}). {b?.reseed
        ? "4 vs 5 and 3 vs 6, then the bracket is reseeded: the 1 seed plays the lowest seed left and the 2 seed plays the other, then the championship."
        : "A fixed bracket with no reseeding: 4 vs 5 and 3 vs 6, then 1 vs the 4/5 winner and 2 vs the 3/6 winner, then the championship."} Each game goes to whichever team scored more that week, regardless of who ESPN matched them against.{espnDefault ? "" : " ESPN's own bracket used its default seeding, so ESPN shows a different result; the bracket here is the league's."}</p>
      <p><b>Sacko Bowl</b> (same weeks). Seeds 7–12 in standings order, and the loser of each game moves on: 8 vs 9 and 7 vs 10 while the worst two (11 and 12) sit out, then {b?.reseed ? "reseeded: 12 vs the best seed still sinking and 11 vs the other" : "12 vs the 8/9 loser and 11 vs the 7/10 loser"}, then the Sacko game. Its loser finishes last. ESPN's consolation bracket isn't used.</p>
      {last?.basis === "record" && <p><b>{d.season} exception.</b> {last.note}</p>}
      {last?.basis === "standings" && <p>Until the Sacko Bowl is played, the team shown in last place is simply the bottom of the standings.</p>}
      {d.clinch && <p><b>Clinched or not.</b> With {d.clinch.gamesLeft} regular-season games left, every win/loss combination is played out. On the brackets, a team gets a gold stamp once its exact seed is locked in all of them; the rest of the projected bracket is subject to change. In the standings: z clinched a bye, y the division, x a playoff spot, e eliminated. Points can't be enumerated, so they're bounded by this season's lowest and highest weekly scores ({pts(d.clinch.bounds.low)}–{pts(d.clinch.bounds.high)}).{d.clinch.complete ? "" : " Too many games remain to check every team yet."}</p>}
      {d.odds && <p><b>Playoff odds.</b> The rest of the regular season is played out {d.odds.sims.toLocaleString()} times. Each team's score in a game is drawn around its average this season, pulled a little toward the league average (a few weeks of luck shouldn't count for everything), with its own week-to-week swing. Every finish is seeded with the rules above, and the odds are how often each team landed where. On the projected bracket, "hold" is the chance a team finishes in exactly that seed. In What if, tap the winners you want and the odds are rerun with those games decided.</p>}
      <p className="src">Checked against the league's records: every champion and every last place, 2016–2025.</p>
    </>
  );
}
