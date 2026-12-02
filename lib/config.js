// League playoff formats by season. Edit these to match your league's constitution.
//
// Fields:
//   recordWildcards: seeds handed out by best record after division winners.
//   pointsWildcards: seeds handed out by most total points among teams not yet in.
//   divisionWinnersTopSeeds: true = division winners take the top seeds (1..D) regardless
//     of record; false = guaranteed a spot but seeded by record with the wildcards.
//   tiebreakers: applied in order when win percentage is tied.
//     Available: "h2h" (head-to-head win % among tied teams),
//                "pointsFor", "divisionRecord", "pointsAgainst" (fewer is better)

// ESPN's out-of-the-box format, used through 2024: division winners seeded 1-3,
// then the 3 best records, every tie broken by total points.
// Verified against ESPN's own playoffSeed for 2018-2024.
export const ESPN_DEFAULT_FORMAT = {
  name: "ESPN default",
  recordWildcards: 3,
  pointsWildcards: 0,
  divisionWinnersTopSeeds: true,
  tiebreakers: ["pointsFor"],
};

// League format from 2025: division winners, 2 best records, then the highest
// scorer of everyone left as the 6th seed.
export const PLAYOFF_FORMAT = {
  name: "League format",
  recordWildcards: 2,
  pointsWildcards: 1,
  divisionWinnersTopSeeds: true,
  tiebreakers: ["h2h", "pointsFor"],
};

export const LEAGUE_FORMAT_SINCE = 2025;

export function formatForSeason(season) {
  return season >= LEAGUE_FORMAT_SINCE ? PLAYOFF_FORMAT : ESPN_DEFAULT_FORMAT;
}
