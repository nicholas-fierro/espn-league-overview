// 6-team playoff bracket: seeds 1 and 2 get byes, 4 v 5 and 3 v 6 in round one,
// then 1 v (4/5 winner) and 2 v (3/6 winner), then the final. No reseeding.
//
// Once ESPN has winners-bracket games, the bracket is the real one: seeds come from
// ESPN's playoffSeed (what ESPN actually ran) and scores fill in as games are played.
// Before that it's a projection from the computed seeds.

const TEMPLATE = {
  left: { bye: 1, wildcard: [4, 5] },
  right: { bye: 2, wildcard: [3, 6] },
};

export function buildBracket(league, standings) {
  if (league.playoffTeamCount !== 6) return null;

  const bracketGames = league.games.filter((g) => g.tier === "WINNERS_BRACKET");
  const actual = bracketGames.length > 0;
  const byId = new Map(standings.overall.map((t) => [t.id, t]));

  let seedToTeam;
  if (actual) {
    const ids = new Set(bracketGames.flatMap((g) => [g.homeId, g.awayId]));
    seedToTeam = new Map(
      league.teams
        .filter((t) => ids.has(t.id) && t.espnSeed)
        .map((t) => [t.espnSeed, byId.get(t.id)])
    );
    if (seedToTeam.size !== 6) return null; // bracket shape we don't understand
  } else {
    seedToTeam = new Map(standings.seeds.map((t) => [t.seed, t]));
    if (seedToTeam.size !== 6) return null;
  }

  const slot = (team, game) => {
    if (!team) return null;
    const s = {
      id: team.id,
      seed: [...seedToTeam].find(([, t]) => t.id === team.id)?.[0] ?? null,
      name: team.name,
      abbrev: team.abbrev,
      logo: team.logo,
      score: null,
      won: null,
    };
    if (game) {
      const home = game.homeId === team.id;
      s.score = home ? game.homePts : game.awayPts;
      if (game.winner === "HOME" || game.winner === "AWAY") {
        s.won = (game.winner === "HOME") === home;
      }
    }
    return s;
  };

  const findGame = (a, b) =>
    a && b
      ? bracketGames.find(
          (g) =>
            (g.homeId === a.id && g.awayId === b.id) || (g.homeId === b.id && g.awayId === a.id)
        )
      : null;

  const decided = (g) => g && (g.winner === "HOME" || g.winner === "AWAY");
  const winnerOf = (a, b) => {
    const g = findGame(a, b);
    if (!decided(g)) return null;
    return byId.get(g.winner === "HOME" ? g.homeId : g.awayId);
  };

  const match = (a, b, round) => {
    const g = findGame(a, b);
    return {
      round,
      week: g?.week ?? null,
      teams: [slot(a, g), slot(b, g)],
      status: decided(g) ? "final" : g && (g.homePts || g.awayPts) ? "live" : "upcoming",
    };
  };

  const half = ({ bye, wildcard }) => {
    const [a, b] = wildcard.map((s) => seedToTeam.get(s));
    const top = seedToTeam.get(bye);
    const wc = match(a, b, "wildcard");
    const wcWinner = winnerOf(a, b);
    const semi = match(top, wcWinner, "semifinal");
    return { wildcard: wc, semifinal: semi, winner: wcWinner ? winnerOf(top, wcWinner) : null };
  };

  const left = half(TEMPLATE.left);
  const right = half(TEMPLATE.right);
  const final = match(left.winner, right.winner, "final");
  const champId = winnerOf(left.winner, right.winner)?.id ?? null;
  const champion = champId ? final.teams.find((t) => t?.id === champId) : null;

  return {
    kind: actual ? "actual" : "projected",
    left: { wildcard: left.wildcard, semifinal: left.semifinal },
    right: { wildcard: right.wildcard, semifinal: right.semifinal },
    final,
    champion,
  };
}
