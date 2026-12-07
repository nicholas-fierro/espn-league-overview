import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { whatIfQuery } from "../../api/queries";
import { centerInTrack, HScroll } from "../../components/HScroll";
import { SectionHead } from "../../components/SectionHead";
import { TeamLogo } from "../../components/TeamLogo";
import { Trophy } from "../../components/icons";
import { WHAT_IF_DEBOUNCE_MS } from "../../config/league";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { cx } from "../../lib/css";
import { pct, pts, rec } from "../../lib/format";
import { useMyTeam } from "../../state/MyTeamContext";
import { SeasonProvider, useSeasonView } from "../../state/SeasonContext";
import type { LeagueSeason, Odds, ScheduleGame, Side, TeamId, WhatIfOdds, WhatIfStandings } from "../../types/api";
import { BracketStage } from "../bracket/BracketStage";
import { TeamCell } from "../standings/TeamCell";
import { liveStamp } from "./live";
import {
  changes, gamesOf, isPlayed, livePicks, openingWeek, picksKey, playoffMoves, realWinner, scheduleWeeks,
  shownWinner, tapPick, undoPick, type Picks,
} from "./picks";
import { byPlayoffOdds } from "./seedPaths";

// What if: change the winner of any regular-season game, played or not, and see what
// follows. While games are left the server reruns the odds; once the regular season is
// over it answers exactly with the seeds and the bracket they'd have started. Picks live
// in this component (callers key it by season). Results are cached by pick set.
export function WhatIf() {
  const { data: d, byId } = useSeasonView();
  const { id: myId } = useMyTeam();
  const mine = myId != null && byId.has(myId) ? myId : null;
  const schedule = useMemo(() => d.schedule ?? [], [d.schedule]);
  const [rawPicks, setPicks] = useState<Picks>({});
  const picks = useMemo(() => livePicks(rawPicks, schedule), [rawPicks, schedule]);
  const weeks = scheduleWeeks(schedule);
  const [week, setWeek] = useState(() => openingWeek(schedule));
  const [onlyMine, setOnlyMine] = useState(false);
  const mineOnly = onlyMine && mine != null;
  const shown = mineOnly ? gamesOf(schedule, mine) : schedule.filter((g) => g.week === week);
  const changedWeeks = new Set(changes(picks, schedule).map((c) => c.game.week));

  // Keep the selected week in view in its scroller.
  const track = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    centerInTrack(track.current?.querySelector<HTMLElement>("[aria-pressed=true]"), true);
  }, [week, mineOnly]);

  if (!schedule.length) return null;
  return (
    <section className="sec">
      <SectionHead title="What if" aside={d.odds ? "Change any result" : "Replay the season"} />
      <div className="wi">
        <WhatIfResults picks={picks} schedule={schedule} odds={d.odds}
          onUndo={(key) => setPicks(undoPick(picks, key))} onReset={() => setPicks({})} />
        <div className="wi-pickers">
          <div className="wi-bar">
            {mineOnly
              ? <span className="wi-bar-k">Every {byId.get(mine)!.name} game</span>
              : (
                <HScroll className="wi-wkscroll" trackClassName="wi-wkbtns" trackAs="nav" trackLabel="Weeks" trackRef={track}
                  prevLabel="Earlier weeks" nextLabel="Later weeks">
                  {weeks.map((w) => (
                    <button key={w} type="button" aria-pressed={w === week} aria-label={`Week ${w}`} className={cx(changedWeeks.has(w) && "has-chg")}
                      onClick={() => setWeek(w)}>
                      <span className="k">Wk</span>{w}
                    </button>
                  ))}
                </HScroll>
              )}
            {mine != null && (
              <button type="button" className="wi-mine" aria-pressed={onlyMine} onClick={() => setOnlyMine(!onlyMine)}>Only mine</button>
            )}
          </div>
          <div className="wi-weeks">
            {shown.map((g) => (
              <WhatIfGame key={g.key} g={g} picks={picks} mine={mine} weekLabel={mineOnly}
                onPick={(side) => setPicks(tapPick(picks, g, side))} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** One game: two buttons, the winner shown in gold. Played games start on the real winner. */
function WhatIfGame({ g, picks, mine, weekLabel, onPick }: {
  g: ScheduleGame; picks: Picks; mine: TeamId | null; weekLabel: boolean; onPick: (side: Side) => void;
}) {
  const { byId } = useSeasonView();
  const winner = shownWinner(picks, g);
  const played = isPlayed(g);
  const changed = picks[g.key] != null && played;
  const button = (side: Side) => {
    const t = byId.get(side === "HOME" ? g.homeId : g.awayId)!;
    const other = byId.get(side === "HOME" ? g.awayId : g.homeId)!;
    // A flipped result shows the scores swapped, as the server counts them (lib/odds.js forceWinner).
    const score = (side === "HOME") !== changed ? g.homePts : g.awayPts;
    return (
      <button type="button" className={cx("wi-pick", winner && winner !== side && "lost", t.id === mine && "mine")} aria-pressed={winner === side}
        aria-label={`${t.name} beats ${other.name}, week ${g.week}${played && realWinner(g) === side ? " (the real result)" : ""}`} onClick={() => onPick(side)}>
        <span className="lg"><TeamLogo team={t} /></span>
        <span className="nm">{t.name}</span>
        {played && <span className="sc">{pts(score)}</span>}
      </button>
    );
  };
  return (
    <div className={cx("wi-game", (g.homeId === mine || g.awayId === mine) && "mine", changed && "changed")}>
      {/* The "Changed" tag floats over the game's top edge, so flipping a result never moves the rows. */}
      {changed && <span className="wi-chg">Changed</span>}
      {weekLabel && (
        <div className="wi-meta"><span>Week {g.week}</span></div>
      )}
      {button("HOME")}<span className="vs" aria-hidden="true">vs</span>{button("AWAY")}
    </div>
  );
}

function WhatIfResults({ picks, schedule, odds, onUndo, onReset }: {
  picks: Picks; schedule: ScheduleGame[]; odds: Odds | null; onUndo: (key: string) => void; onReset: () => void;
}) {
  const { data: d, byId } = useSeasonView();
  const list = changes(picks, schedule);
  const n = list.length;
  const key = picksKey(picks);
  const settledKey = useDebouncedValue(key, WHAT_IF_DEBOUNCE_MS);
  // Reads the cache for the picks on screen (instant when seen before)...
  const asOf = odds ? liveStamp(odds) : "";
  const current = useQuery({ ...whatIfQuery(d.season, key, asOf), enabled: false });
  // ...and asks the server once the taps have settled.
  const settled = useQuery({ ...whatIfQuery(d.season, settledKey, asOf), enabled: n > 0 && settledKey === key });
  // While a new pick set is on its way, the last answer stays up, dimmed.
  const last = useRef<WhatIfOdds | null>(null);

  let body, busy = false, answer: WhatIfOdds | null = null;
  if (!n) {
    last.current = null;
    body = <p className="msg">{odds
      ? "Tap who wins any game, played or not. Played games start on the real winner; tap the other team to flip it. The playoff odds are rerun with your results locked in."
      : "Tap the other team in any game to flip its result, and see the seeds and playoff bracket that would have followed."}</p>;
  } else if (current.data) {
    answer = last.current = current.data;
  } else if (settledKey === key && settled.isError) {
    last.current = null;
    body = <p className="msg">Couldn't work it out: {settled.error.message}</p>;
  } else {
    busy = true;
    answer = last.current;
    if (!answer) body = <p className="msg">{odds ? `Rerunning ${odds.sims.toLocaleString()} seasons…` : "Reseeding…"}</p>;
  }
  if (answer) body = answer.exact && answer.standings ? <WhatIfSeeds st={answer.standings} /> : odds ? <WhatIfTable data={answer} odds={odds} playedChanged={list.some((c) => c.played)} /> : null;

  // The card sits beside the games on wide screens and above them on phones; the bracket
  // takes the full width under both.
  return (
    <>
      <div className={cx("card wi-out", busy && "busy")} aria-live="polite">
        <div className="wi-out-h">
          <h3>If that happens{n ? ` · ${n} change${n === 1 ? "" : "s"}` : ""}</h3>
          <button type="button" className="wi-reset" disabled={!n} onClick={onReset}>Reset</button>
        </div>
        {n > 0 && (
          <div className="wi-chips">
            {list.map(({ game: g, side }) => {
              const w = byId.get(side === "HOME" ? g.homeId : g.awayId)!, l = byId.get(side === "HOME" ? g.awayId : g.homeId)!;
              return (
                <button key={g.key} type="button" className="wi-chip" aria-label={`Undo: ${w.name} over ${l.name}, week ${g.week}`} onClick={() => onUndo(g.key)}>
                  <span className="wk">Wk {g.week}</span><b>{w.abbrev ?? w.name}</b> over {l.abbrev ?? l.name}<span className="x" aria-hidden="true">×</span>
                </button>
              );
            })}
          </div>
        )}
        {body}
      </div>
      {answer?.exact && answer.standings?.bracket && <div className={cx("wi-bracket", busy && "busy")}><WhatIfBracket st={answer.standings} /></div>}
    </>
  );
}

/** Mid-season: the odds with the picks, against today's. */
function WhatIfTable({ data, odds, playedChanged }: { data: WhatIfOdds; odds: Odds; playedChanged: boolean }) {
  const { data: d, clinchOf } = useSeasonView();
  const { id: mine } = useMyTeam();
  const delta = (a: number, b: number, cls = "") => {
    const x = Math.round((b - a) * 100);
    return x ? <td className={cx("dl", cls, x > 0 ? "up" : "down")}>{x > 0 ? "+" : "−"}{Math.abs(x)}</td> : <td className={cx("dl", cls)}></td>;
  };
  return (
    <>
      <div className="tablewrap"><table><tbody>
        <tr><th></th><th>Team</th><th>Playoffs</th><th></th><th>Bye</th><th></th><th className="opt">Div</th><th className="opt"></th></tr>
        {byPlayoffOdds(d.overall, data.teams).map((t, i) => {
          const a = odds.teams[t.id], b = data.teams[t.id];
          return (
            <tr key={t.id} className={t.id === mine ? "mine" : undefined}>
              <td>{i + 1}</td><td><TeamCell team={t} /></td>
              {/* Today's clinch letters can't settle IN/OUT once a played result has changed. */}
              <td><b>{pct(b.playoff, playedChanged ? null : clinchOf(t.id))}</b></td>{delta(a.playoff, b.playoff)}
              <td>{b.bye ? pct(b.bye) : ""}</td>{delta(a.bye, b.bye)}
              <td className="opt">{b.division ? pct(b.division) : ""}</td>{delta(a.division, b.division, "opt")}
            </tr>
          );
        })}
      </tbody></table></div>
      <p className="odds-note">Change against today's odds, in percentage points.</p>
    </>
  );
}

/** After the regular season: the seeds the changed results give, exactly. */
function WhatIfSeeds({ st }: { st: WhatIfStandings }) {
  const { data: d, byId } = useSeasonView();
  const { id: mine } = useMyTeam();
  const realSeed = new Map(d.seeds.map((t) => [t.id, t.seed]));
  const { into, outOf } = playoffMoves(d.seeds.map((t) => t.id), st.seeds.map((t) => t.id));
  const realLast = d.overall[d.overall.length - 1]?.id;
  const newLast = st.lastPlace?.id;
  const name = (id: TeamId) => byId.get(id)?.name ?? "";
  const seedNote = (id: TeamId, seed: number) => {
    const was = realSeed.get(id);
    if (was == null) return <span className="wi-mv in">In</span>;
    return was === seed ? null : <span className="wi-mv">was {was}</span>;
  };
  return (
    <>
      <div className="tablewrap"><table className="wi-seeds"><tbody>
        <tr><th>Seed</th><th>Team</th><th>Record</th><th className="opt">How</th><th></th></tr>
        {st.seeds.map((t) => (
          <tr key={t.id} className={cx(t.id === mine && "mine", into.includes(t.id) && "moved-in")}>
            <td>{t.seed}</td><td><TeamCell team={t} /></td><td>{rec(t)}</td>
            <td className="opt">{t.via}</td><td>{seedNote(t.id, t.seed)}</td>
          </tr>
        ))}
      </tbody></table></div>
      {outOf.length > 0 && <p className="wi-note"><span className="wi-mv out">Out</span> {outOf.map(name).join(", ")}</p>}
      {!into.length && !outOf.length && <p className="wi-note">The same six teams make the playoffs.</p>}
      {newLast != null && realLast != null && newLast !== realLast && (
        <p className="wi-note">Last by the standings: <b>{name(newLast)}</b> instead of {name(realLast)}.</p>
      )}
    </>
  );
}

/** The bracket those seeds would have started, every round after the seeding still to play. */
function WhatIfBracket({ st }: { st: WhatIfStandings }) {
  const { data: d } = useSeasonView();
  // The bracket's tiles read records, seeds and last place from the season view: give it the changed ones.
  const changed = useMemo<LeagueSeason>(() => ({
    ...d, seeds: st.seeds, overall: st.overall, bracket: st.bracket, toiletBowl: st.toiletBowl, lastPlace: st.lastPlace, clinch: null, odds: null,
  }), [d, st]);
  return (
    <SeasonProvider data={changed}>
      <BracketStage bracket={st.bracket!} opts={{
        id: "wi-bracket", cls: "wi-stage", title: "Playoffs", r1: "Wild Card", finalLabel: "Championship", resultLabel: "Champion", icon: <Trophy />,
        projectedTag: <span className="tag">What if · later rounds tbd</span>,
      }} />
    </SeasonProvider>
  );
}
