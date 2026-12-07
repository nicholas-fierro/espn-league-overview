// Builds a fake ESPN league payload (raw API shape) for local dev and tests.
// 12 teams, 3 divisions, 14-week regular season, 12 weeks played.
// live: the week after weeksPlayed is in progress (running scores and ESPN projections,
// some teams finished, some with players left).
export function makeFixture({ seed = 7, weeksPlayed = 12, live = false, season = 2026 } = {}) {
  let s = seed;
  const rand = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const names = [
    "Bad News Beers", "Taco Corp", "Mahomes Alone", "Kittle Me This", "Hurts Donut",
    "Lamb Chops", "Chubb Club", "Bijan Mustard", "Dak to the Future", "Puka Shells",
    "Saquon Deez", "Nacua Matata",
  ];
  const teams = names.map((name, i) => ({
    id: i + 1, name, abbrev: name.slice(0, 4).toUpperCase(), divisionId: i % 3,
    primaryOwner: `{M${i + 1}}`,
  }));
  const members = teams.map((t) => ({ id: t.primaryOwner, firstName: "Owner", lastName: String(t.id) }));
  const strength = teams.map(() => 95 + rand() * 30);

  const schedule = [];
  const ids = teams.map((t) => t.id);
  for (let week = 1; week <= 17; week++) {
    // Round-robin rotation.
    const rot = [ids[0], ...ids.slice(1).map((_, k) => ids[1 + ((k + week - 1) % (ids.length - 1))])];
    for (let k = 0; k < rot.length / 2; k++) {
      const home = rot[k], away = rot[rot.length - 1 - k];
      const played = week <= weeksPlayed;
      const hp = played ? +(strength[home - 1] + (rand() - 0.5) * 50).toFixed(2) : 0;
      const ap = played ? +(strength[away - 1] + (rand() - 0.5) * 50).toFixed(2) : 0;
      const side = (teamId, totalPoints) => {
        if (!live || week !== weeksPlayed + 1) return { teamId, totalPoints };
        const proj = +(strength[teamId - 1] + (rand() - 0.5) * 30).toFixed(2);
        const left = teamId % 3 === 0 ? 0 : proj * (0.15 + rand() * 0.5); // every third team is done
        return { teamId, totalPoints: 0, totalPointsLive: +(proj - left).toFixed(2), totalProjectedPointsLive: proj };
      };
      schedule.push({
        matchupPeriodId: week,
        home: side(home, hp),
        away: side(away, ap),
        winner: !played ? "UNDECIDED" : hp > ap ? "HOME" : ap > hp ? "AWAY" : "TIE",
        playoffTierType: week > 14 ? "WINNERS_BRACKET" : "NONE",
      });
    }
  }
  return {
    seasonId: season,
    status: { currentMatchupPeriod: weeksPlayed + 1 },
    settings: {
      name: "Test League",
      scheduleSettings: {
        matchupPeriodCount: 14,
        playoffTeamCount: 6,
        divisions: [{ id: 0, name: "East" }, { id: 1, name: "West" }, { id: 2, name: "North" }],
      },
    },
    members,
    teams,
    schedule,
  };
}
