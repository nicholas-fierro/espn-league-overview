import { Fragment, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { whatIfQuery } from "../../api/queries";
import { SectionHead } from "../../components/SectionHead";
import { TeamLogo } from "../../components/TeamLogo";
import { WHAT_IF_DEBOUNCE_MS } from "../../config/league";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { cx } from "../../lib/css";
import { pct } from "../../lib/format";
import { useMyTeam } from "../../state/MyTeamContext";
import { useSeasonView } from "../../state/SeasonContext";
import type { Odds, RemainingGame, Side, WhatIfOdds } from "../../types/api";
import { TeamCell } from "../standings/TeamCell";
import { liveStamp } from "./live";
import { livePicks, picksKey, togglePick, type Picks } from "./picks";
import { byPlayoffOdds } from "./seedPaths";

// What-if: tap who wins remaining games; the server reruns the odds with those winners
// forced. Picks live in this component, so they last until reset or a season change
// (SeasonPage keys it by season). Results are cached by pick set.
export function WhatIf({ odds }: { odds: Odds }) {
  const { data: d, byId } = useSeasonView();
  const { id: mine } = useMyTeam();
  const [rawPicks, setPicks] = useState<Picks>({});
  const remaining = useMemo(() => new Set(odds.remaining.map((g) => g.key)), [odds]);
  const picks = livePicks(rawPicks, remaining);
  const weeks = [...new Set(odds.remaining.map((g) => g.week))];
  const n = Object.keys(picks).length;

  const pickButton = (g: RemainingGame, side: Side) => {
    const t = byId.get(side === "HOME" ? g.homeId : g.awayId)!;
    const other = byId.get(side === "HOME" ? g.awayId : g.homeId)!;
    const p = picks[g.key];
    return (
      <button type="button" className={cx("wi-pick", p && p !== side && "lost", t.id === mine && "mine")} aria-pressed={p === side}
        aria-label={`${t.name} beats ${other.name}, week ${g.week}`} onClick={() => setPicks(togglePick(picks, g.key, side))}>
        <span className="lg"><TeamLogo team={t} /></span><span>{t.name}</span>
      </button>
    );
  };

  return (
    <section className="sec">
      <SectionHead title="What if" aside="Pick the winners" />
      <div className="wi">
        <div className="wi-weeks">
          {weeks.map((w, i) => (
            <Fragment key={w}>
              <div className="wi-wk">
                <span>Week {w}</span>
                {i === 0 && <button type="button" className="wi-reset" disabled={!n} onClick={() => setPicks({})}>Reset picks</button>}
              </div>
              {odds.remaining.filter((g) => g.week === w).map((g) => (
                <div className={cx("wi-game", (g.homeId === mine || g.awayId === mine) && "mine")} key={g.key}>{pickButton(g, "HOME")}<span className="vs" aria-hidden="true">vs</span>{pickButton(g, "AWAY")}</div>
              ))}
            </Fragment>
          ))}
        </div>
        <WhatIfResults season={d.season} picks={picks} n={n} odds={odds} />
      </div>
    </section>
  );
}

function WhatIfResults({ season, picks, n, odds }: { season: number; picks: Picks; n: number; odds: Odds }) {
  const key = picksKey(picks);
  const settledKey = useDebouncedValue(key, WHAT_IF_DEBOUNCE_MS);
  // Reads the cache for the picks on screen (instant when seen before)...
  const asOf = liveStamp(odds);
  const current = useQuery({ ...whatIfQuery(season, key, asOf), enabled: false });
  // ...and asks the server once the taps have settled.
  const settled = useQuery({ ...whatIfQuery(season, settledKey, asOf), enabled: n > 0 && settledKey === key });
  // While a new pick set is on its way, the last table stays up, dimmed.
  const shown = useRef<{ data: WhatIfOdds; n: number } | null>(null);

  let body, busy = false;
  if (!n) {
    shown.current = null;
    body = <><h3>If that happens</h3><p className="msg">Tap who wins any remaining game and the playoff odds are rerun with those results locked in. Tap again to undo.</p></>;
  } else if (current.data) {
    shown.current = { data: current.data, n };
    body = <WhatIfTable data={current.data} n={n} odds={odds} />;
  } else if (settledKey === key && settled.isError) {
    shown.current = null;
    body = <><h3>If that happens</h3><p className="msg">Couldn't rerun the odds: {settled.error.message}</p></>;
  } else {
    busy = true;
    body = shown.current
      ? <WhatIfTable data={shown.current.data} n={shown.current.n} odds={odds} />
      : <><h3>If that happens</h3><p className="msg">Rerunning {odds.sims.toLocaleString()} seasons…</p></>;
  }
  return <div className={cx("card wi-out", busy && "busy")} aria-live="polite">{body}</div>;
}

function WhatIfTable({ data, n, odds }: { data: WhatIfOdds; n: number; odds: Odds }) {
  const { data: d, clinchOf } = useSeasonView();
  const { id: mine } = useMyTeam();
  const delta = (a: number, b: number, cls = "") => {
    const x = Math.round((b - a) * 100);
    return x ? <td className={cx("dl", cls, x > 0 ? "up" : "down")}>{x > 0 ? "+" : "−"}{Math.abs(x)}</td> : <td className={cx("dl", cls)}></td>;
  };
  return (
    <>
      <h3>If that happens · {n} pick{n === 1 ? "" : "s"}</h3>
      <div className="tablewrap"><table><tbody>
        <tr><th></th><th>Team</th><th>Playoffs</th><th></th><th>Bye</th><th></th><th className="opt">Div</th><th className="opt"></th></tr>
        {byPlayoffOdds(d.overall, data.teams).map((t, i) => {
          const a = odds.teams[t.id], b = data.teams[t.id];
          return (
            <tr key={t.id} className={t.id === mine ? "mine" : undefined}>
              <td>{i + 1}</td><td><TeamCell team={t} /></td>
              <td><b>{pct(b.playoff, clinchOf(t.id))}</b></td>{delta(a.playoff, b.playoff)}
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
