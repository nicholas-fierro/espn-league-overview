// League playoff format. Edit these to match your league's constitution.
export const PLAYOFF_FORMAT = {
  // Seeds handed out by best record after division winners.
  recordWildcards: 2,
  // Seeds handed out by most total points among teams not yet in.
  pointsWildcards: 1,
  // true: division winners take the top seeds (1..D) regardless of record.
  // false: division winners are guaranteed a spot but seeded by record with the wildcards.
  divisionWinnersTopSeeds: true,
  // Tiebreakers applied in order when win percentage is tied.
  // Available: "h2h" (head-to-head win % among tied teams),
  //            "pointsFor", "divisionRecord", "pointsAgainst" (fewer is better)
  tiebreakers: ["h2h", "pointsFor"],
};
