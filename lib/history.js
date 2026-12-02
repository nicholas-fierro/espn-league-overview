// Franchise history: every team's season, every season, keyed by ESPN team id.
//
// Each franchise has kept the same ESPN team id since 2016 (slot 7 changed hands after
// 2016, but the league counts it as one franchise), so the id is the franchise.
// Owner nicknames come from the ORG_NAMES env var (JSON, {"1": "Zack", ...}) and are
// never stored in the repo.

// One season's standings (from computeStandings) and league (from normalize)
// -> { teamId: summary }.
export function seasonSummary(s, league) {
  const logs = league ? gameLogs(s, league) : {};
  const out = {};
  const b = s.bracket, tb = s.toiletBowl;
  const R = s.regularSeasonWeeks;
  const regDone = Boolean(R && s.weeksPlayed >= R);
  const divRank = new Map();
  for (const d of s.divisions) d.teams.forEach((t, i) => divRank.set(t.id, { name: d.name, rank: i + 1, size: d.teams.length }));

  s.overall.forEach((t, i) => {
    out[t.id] = {
      name: t.name,
      logo: t.logo,
      wins: t.wins, losses: t.losses, ties: t.ties ?? 0,
      pointsFor: t.pointsFor, pointsAgainst: t.pointsAgainst,
      rank: i + 1,
      teams: s.overall.length,
      division: divRank.get(t.id) ?? null,
      seed: t.seed,
      via: t.via,
      final: regDone,
      finish: finish(t.id, s, b, tb),
      games: logs[t.id] ?? [],
    };
  });
  return out;
}

// How the season ended (or where it stands) for one team.
function finish(id, s, b, tb) {
  const inMatch = (m) => m?.teams?.find((t) => t?.id === id);
  if (b && s.seeds.some((t) => t.id === id)) {
    const seed = s.seeds.find((t) => t.id === id).seed;
    if (b.kind === "projected") return { kind: "playoffs", label: `Projected ${ordinal(seed)} seed`, done: false };
    if (b.champion?.id === id) return { kind: "champion", label: "Champion", done: true };
    const f = inMatch(b.final);
    if (f) return f.won === false ? { kind: "runnerUp", label: "Runner-up", done: true } : { kind: "playoffs", label: "In the championship", done: false };
    const sf = inMatch(b.left.semifinal) ?? inMatch(b.right.semifinal);
    if (sf?.won === false) return { kind: "semifinal", label: "Lost in the semifinals", done: true };
    const wc = inMatch(b.left.wildcard) ?? inMatch(b.right.wildcard);
    if (wc?.won === false) return { kind: "wildcard", label: "Lost in the wild card round", done: true };
    return { kind: "playoffs", label: "Alive in the playoffs", done: false };
  }
  if (s.lastPlace?.id === id && s.lastPlace.basis !== "standings") return { kind: "last", label: "Last place", done: true };
  if (tb && tb.kind !== "projected") {
    const f = inMatch(tb.final);
    if (f?.advanced === false) return { kind: "toilet", label: "Survived the Sacko game", done: true };
    const sf = inMatch(tb.left.semifinal) ?? inMatch(tb.right.semifinal);
    if (sf?.advanced === false) return { kind: "toilet", label: "Escaped the toilet bowl in round 2", done: true };
    const r1 = inMatch(tb.left.wildcard) ?? inMatch(tb.right.wildcard);
    if (r1?.advanced === false) return { kind: "toilet", label: "Escaped the toilet bowl in round 1", done: true };
    if (f || sf || r1) return { kind: "toilet", label: "Still in the toilet bowl", done: false };
  }
  const R = s.regularSeasonWeeks;
  if (R && s.weeksPlayed < R) {
    return s.clinch?.status?.[id] === "e"
      ? { kind: "toilet", label: "Eliminated, headed for the toilet bowl", done: false }
      : { kind: "out", label: "Outside the playoff picture", done: false };
  }
  return { kind: "toilet", label: "Missed the playoffs", done: true };
}

// Every team's games, week by week: the regular season as ESPN scheduled it, then the
// postseason as the league plays it (its own bracket pairings, not ESPN's).
//   { week, opp, pts, oppPts, result: "W"|"L"|"T"|null, kind: "reg"|"playoff"|"toilet"|"bye", round }
function gameLogs(s, league) {
  const logs = {};
  const add = (id, g) => (logs[id] ??= []).push(g);
  const R = league.regularSeasonWeeks;
  const scoreOf = new Map(league.weekScores.map((w) => [`${w.week}|${w.teamId}`, w.pts]));
  for (const g of league.games) {
    if (g.playoff || (R && g.week > R)) continue;
    const decided = g.winner && g.winner !== "UNDECIDED";
    const res = (home) => !decided ? null : g.winner === "TIE" ? "T" : (g.winner === "HOME") === home ? "W" : "L";
    const started = decided || g.homePts || g.awayPts;
    add(g.homeId, { week: g.week, opp: g.awayId, pts: started ? g.homePts : null, oppPts: started ? g.awayPts : null, result: res(true), kind: "reg" });
    add(g.awayId, { week: g.week, opp: g.homeId, pts: started ? g.awayPts : null, oppPts: started ? g.homePts : null, result: res(false), kind: "reg" });
  }
  const ROUND = { wildcard: "Round 1", semifinal: "Semifinal", final: "Final" };
  for (const [br, kind, names] of [[s.bracket, "playoff", { ...ROUND, wildcard: "Wild card", final: "Championship" }], [s.toiletBowl, "toilet", { ...ROUND, final: "Sacko game" }]]) {
    if (!br || br.kind === "projected") continue;
    const matches = [br.left.wildcard, br.right.wildcard, br.left.semifinal, br.right.semifinal, br.final];
    const played = new Set();
    for (const m of matches) {
      const [a, c] = m.teams;
      if (!a || !c) continue;
      for (const [me, op] of [[a, c], [c, a]]) {
        played.add(`${m.week}|${me.id}`);
        add(me.id, {
          week: m.week, opp: op.id, pts: me.score, oppPts: op.score,
          result: m.status !== "final" ? null : me.score === op.score ? (me.won ? "W" : "L") : me.score > op.score ? "W" : "L",
          kind, round: names[m.round],
        });
      }
    }
    // Byes in the first round (seeds 1-2, and 11-12 in the toilet bowl).
    const first = br.weeks[0];
    for (const m of [br.left.semifinal, br.right.semifinal]) {
      const t = m.teams[0];
      if (t && !played.has(`${first}|${t.id}`)) add(t.id, { week: first, opp: null, pts: scoreOf.get(`${first}|${t.id}`) ?? null, oppPts: null, result: null, kind: "bye", round: "Bye" });
    }
  }
  for (const list of Object.values(logs)) list.sort((x, y) => x.week - y.week);
  return logs;
}

// All seasons -> { franchises: [{ id, org, seasons: { year: summary } }], seasons: [years] }.
// bySeason: { year: { standings, league } }.
export function buildHistory(bySeason, orgNames = {}) {
  const years = Object.keys(bySeason).map(Number).sort((a, b) => a - b);
  const byId = new Map();
  for (const y of years) {
    const sum = seasonSummary(bySeason[y].standings, bySeason[y].league);
    for (const [id, row] of Object.entries(sum)) {
      if (!byId.has(+id)) byId.set(+id, { id: +id, org: orgNames[id] ?? null, seasons: {} });
      byId.get(+id).seasons[y] = row;
    }
  }
  const franchises = [...byId.values()].sort((a, b) => a.id - b.id);
  for (const f of franchises) f.career = career(f.seasons);
  return { seasons: years, franchises };
}

function career(seasons) {
  const rows = Object.entries(seasons).map(([y, r]) => ({ y: +y, ...r }));
  const done = rows.filter((r) => r.finish.done || r.final);
  const sum = (k) => rows.reduce((a, r) => a + (r[k] ?? 0), 0);
  const years = (kind) => rows.filter((r) => r.finish.kind === kind).map((r) => r.y);
  return {
    wins: sum("wins"), losses: sum("losses"), ties: sum("ties"),
    pointsFor: Math.round(sum("pointsFor") * 100) / 100,
    titles: years("champion"),
    runnerUps: years("runnerUp"),
    lastPlaces: years("last"),
    playoffs: rows.filter((r) => r.seed && r.final).map((r) => r.y),
    seasons: rows.length,
    completed: done.length,
  };
}

function ordinal(n) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function parseOrgNames(raw) {
  if (!raw) return {};
  try {
    const o = JSON.parse(raw);
    return o && typeof o === "object" ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v)])) : {};
  } catch {
    return {};
  }
}
