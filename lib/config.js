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

// ESPN's out-of-the-box format, used through 2024: division winners take the top
// seeds, the best records fill the rest, every tie broken by total points.
// 2016-2017 had 4 divisions (4 winners + 2 wildcards); 2018-2024 had 3 (3 + 3).
// Verified against ESPN's own playoffSeed for 2016-2024.
export const ESPN_DEFAULT_FORMAT = {
  name: "ESPN default",
  recordWildcards: "rest", // whatever playoff spots are left after division winners
  pointsWildcards: 0,
  divisionWinnersTopSeeds: true,
  tiebreakers: ["pointsFor"],
};

// League format from 2025, per the commissioner: division winners take seeds 1-3,
// the next 2 best records seeds 4-5, then the highest scorer of everyone left is the
// 6th seed. Every record tie (seeds and 7-12) goes to total points. The playoffs
// reseed after the wild-card round so the top seed plays the lowest seed left.
export const PLAYOFF_FORMAT = {
  name: "League format",
  recordWildcards: 2,
  pointsWildcards: 1,
  divisionWinnersTopSeeds: true,
  tiebreakers: ["pointsFor"],
  reseed: true,
};

export const LEAGUE_FORMAT_SINCE = 2025;

export function formatForSeason(season) {
  return season >= LEAGUE_FORMAT_SINCE ? PLAYOFF_FORMAT : ESPN_DEFAULT_FORMAT;
}

// First season on ESPN (2015 predates the league being there).
export const FIRST_SEASON = 2016;

// Last place as the league recorded it, where that differs from replaying the toilet
// bowl with the weekly scores. teamId is ESPN's team id for that season.
export const LAST_PLACE_OVERRIDES = {};
