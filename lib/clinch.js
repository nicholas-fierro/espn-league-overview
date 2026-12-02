// Who has clinched what, and who is out, with regular-season games still to play.
//
// For each team we play out every way the remaining games could go (win/loss) and
// re-seed the league each time:
//   z  clinched a first-round bye (seed 1 or 2 in every scenario)
//   y  clinched its division
//   x  clinched a playoff spot
//   e  eliminated (out in every scenario)
//
// Separately, seedLock marks teams whose exact bracket position (1-12) can't change:
// clinching the playoffs doesn't mean a team keeps the seed it holds today. A team's
// position is checked at both extremes of its own games (loses out at the low score,
// wins out at the high score) against every outcome of the other games.
//
// Points can't be enumerated, so they're bounded by the lowest and highest single-week
// scores so far this season. To test a clinch we give the team the worst case (it loses
// every remaining game scoring the low bound, everyone else scores the high bound); to
// test elimination, the best case (it wins out at the high bound, everyone else low).
// A team winning can only help it, so only the other games need enumerating.
import { computeStandings } from "./standings.js";

const MAX_OTHER_GAMES = 16; // 65k scenarios per check at most; beyond that, skip

export function computeClinch(league, format) {
  const R = league.regularSeasonWeeks;
  if (!R) return null;
  const isReg = (g) => !g.playoff && g.week <= R;
  const remaining = league.games.filter((g) => isReg(g) && g.winner === "UNDECIDED");
  if (!remaining.length) return null; // regular season over: seeds are final

  const done = league.games.filter((g) => isReg(g) && g.winner !== "UNDECIDED");
  const scores = done.flatMap((g) => [g.homePts, g.awayPts]).filter((p) => p > 0);
  if (!scores.length) return null;
  const low = Math.min(...scores), high = Math.max(...scores);

  const status = {};
  const seedLock = {};
  const today = computeStandings(league, format, { lite: true, order: true }).order;
  let complete = true;
  for (const team of league.teams) {
    const mine = remaining.filter((g) => g.homeId === team.id || g.awayId === team.id);
    const others = remaining.filter((g) => !mine.includes(g));
    if (others.length > MAX_OTHER_GAMES) { complete = false; continue; }

    // Worst case for this team: it loses everything, scores low; others score high.
    const worst = (mask) => play(league, format, done, mine, others, mask, team.id, false, low, high);
    // Best case: it wins everything, scores high; others score low.
    const best = (mask) => play(league, format, done, mine, others, mask, team.id, true, low, high);

    const n = 1 << others.length;
    const always = (fn, pred) => { for (let m = 0; m < n; m++) if (!pred(fn(m))) return false; return true; };
    const seedOf = (r) => r.seeds.find((t) => t.id === team.id)?.seed ?? null;

    if (always(worst, (r) => { const s = seedOf(r); return s != null && s <= 2; })) status[team.id] = "z";
    else if (always(worst, (r) => r.divWinnerIds.has(team.id))) status[team.id] = "y";
    else if (always(worst, (r) => seedOf(r) != null)) status[team.id] = "x";
    else if (always(best, (r) => seedOf(r) == null)) status[team.id] = "e";
    else status[team.id] = null;

    // Only a team that's clinched in or out can have its position locked.
    if (status[team.id]) {
      const pos = today.indexOf(team.id) + 1;
      const at = (r) => r.order.indexOf(team.id) + 1 === pos;
      const worstO = (m) => play(league, format, done, mine, others, m, team.id, false, low, high, true);
      const bestO = (m) => play(league, format, done, mine, others, m, team.id, true, low, high, true);
      if (always(worstO, at) && always(bestO, at)) seedLock[team.id] = pos;
    }
  }

  return {
    status, // teamId -> "z" | "y" | "x" | "e" | null (still open)
    seedLock, // teamId -> bracket position 1-12 it can no longer leave
    complete, // false when too many games remain to check every scenario
    gamesLeft: remaining.length,
    bounds: { low, high },
  };
}

function play(league, format, done, mine, others, mask, teamId, teamWins, low, high, order = false) {
  const hiFor = (id) => (id === teamId) === teamWins; // who gets the high score
  const settle = (g, homeWins) => {
    const hp = hiFor(g.homeId) ? high : low, ap = hiFor(g.awayId) ? high : low;
    return { ...g, homePts: hp, awayPts: ap, winner: homeWins ? "HOME" : "AWAY" };
  };
  const games = [
    ...done,
    ...mine.map((g) => settle(g, (g.homeId === teamId) === teamWins)),
    ...others.map((g, i) => settle(g, Boolean(mask & (1 << i)))),
  ];
  return computeStandings({ ...league, games }, format, { lite: true, order });
}
