// Franchise history: every team's season, every season, keyed by ESPN team id.
//
// Each franchise has kept the same ESPN team id since 2016 (slot 7 changed hands after
// 2016, but the league counts it as one franchise), so the id is the franchise.
// Owner nicknames come from the ORG_NAMES env var (JSON, {"1": "Zack", ...}) and are
// never stored in the repo.

// One season's standings (from computeStandings) -> { teamId: summary }.
export function seasonSummary(s) {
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

// All seasons -> { franchises: [{ id, org, seasons: { year: summary } }], seasons: [years] }.
export function buildHistory(standingsBySeason, orgNames = {}) {
  const years = Object.keys(standingsBySeason).map(Number).sort((a, b) => a - b);
  const byId = new Map();
  for (const y of years) {
    const sum = seasonSummary(standingsBySeason[y]);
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
