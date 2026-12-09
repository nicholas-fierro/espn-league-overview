// Shapes returned by the /api functions. The server code (lib/*.js) is the source of
// truth; keep these in step when it changes, and bump API_VERSION in src/config/league.ts.

export type TeamId = number;
export type Via = "Division winner" | "Best record" | "Most points";
/** Clinch letters: z bye, y division, x playoff spot, e eliminated. */
export type ClinchStatus = "z" | "y" | "x" | "e";
export type GameResult = "W" | "L" | "T";
export type Side = "HOME" | "AWAY";

/** Anything a logo can be drawn for. */
export interface TeamLike {
  id: TeamId;
  name: string;
  abbrev?: string;
  logo?: string | null;
}

export interface StandingsTeam extends TeamLike {
  divisionId: number;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  seed: number | null;
  via: Via | null;
  tiebreak?: string | null;
  tiedWith?: number;
}

export interface SeedTeam extends StandingsTeam {
  seed: number;
  via: Via;
}

export interface Format {
  name: string;
  recordWildcards: number;
  pointsWildcards: number;
  divisionWinnersTopSeeds: boolean;
  tiebreakers: string[];
  reseed?: boolean;
  divisions: number;
}

export interface Division {
  id: number;
  name: string;
  teams: StandingsTeam[];
}

export interface BracketTeam extends TeamLike {
  seed: number;
  score: number | null;
  won: boolean | null;
  advanced: boolean | null;
}

export interface Match {
  round: "wildcard" | "semifinal" | "final";
  week: number;
  teams: [BracketTeam | null, BracketTeam | null];
  status: "upcoming" | "live" | "final";
}

export interface BracketHalf {
  wildcard: Match;
  semifinal: Match;
}

export interface Bracket {
  mode: "winners" | "losers";
  reseed: boolean;
  kind: "actual" | "projected";
  weeks: [number, number, number];
  left: BracketHalf;
  right: BracketHalf;
  final: Match;
  result: BracketTeam | null;
  champion?: BracketTeam | null;
}

export interface LastPlace {
  id: TeamId;
  basis: "standings" | "toilet" | "record";
  note?: string;
}

export interface Clinch {
  status: Record<TeamId, ClinchStatus | null>;
  seedLock: Record<TeamId, number>;
  complete: boolean;
  gamesLeft: number;
  bounds: { low: number; high: number };
}

export interface TeamOdds {
  playoff: number;
  bye: number;
  division: number;
  seeds: number[];
}

/** Playoff and bye odds given one result this week (null: the sims never saw it). */
export interface IfResult {
  playoff: number | null;
  bye: number | null;
}

/** One side of a game this week: how often it wins in the sims, and its odds either way. */
export interface Stakes {
  win: number;
  ifWin: IfResult;
  ifLose: IfResult;
}

export interface RemainingGame {
  key: string;
  week: number;
  homeId: TeamId;
  awayId: TeamId;
  /** This week's games only. */
  home?: Stakes;
  away?: Stakes;
  /** Games in progress: running scores and ESPN's projected finals. */
  homePts?: number;
  awayPts?: number;
  homeProj?: number | null;
  awayProj?: number | null;
}

export interface Odds {
  sims: number;
  weeksLeft: number;
  /** True while any of this week's games has points on the board. */
  live: boolean;
  remaining: RemainingGame[];
  teams: Record<TeamId, TeamOdds>;
  /** While live: the same sims with live scores ignored (the odds at kickoff). */
  kickoff?: Record<TeamId, Omit<TeamOdds, "seeds">>;
}

/** One regular-season game, played or not (the What if picker). */
export interface ScheduleGame {
  /** "week-homeId-awayId", the key picks use. */
  key: string;
  week: number;
  homeId: TeamId;
  awayId: TeamId;
  homePts: number;
  awayPts: number;
  winner: Side | "TIE" | "UNDECIDED";
}

/** GET /api/league?season= (without season: the current season, the newest with games played) */
export interface LeagueSeason {
  leagueName: string;
  season: number;
  currentWeek: number;
  weeksPlayed: number;
  regularSeasonWeeks: number | null;
  format: Format;
  seeds: SeedTeam[];
  divisions: Division[];
  bubble: {
    record: (StandingsTeam & { gamesBack: number | null })[];
    points: (StandingsTeam & { pointsBack: number | null })[];
  };
  overall: StandingsTeam[];
  bracket?: Bracket | null;
  toiletBowl?: Bracket | null;
  lastPlace?: LastPlace | null;
  clinch: Clinch | null;
  odds: Odds | null;
  /** Every regular-season game, played or not. */
  schedule: ScheduleGame[];
  scenarios: Scenarios | null;
}

/** What a team can lock up this week. Each target includes the ones listed after it. */
export type ScenarioTarget = "bye" | "division" | "recordSpot" | "pointsSpot" | "playoffs" | "eliminated";

/**
 * One condition on this week: a's score minus b's is above margin. game: a simply beats b
 * (margin 0). Otherwise it's a total-points race: margin < 0 means a keeps a lead of -margin,
 * margin >= 0 means a must outscore b by more than margin.
 */
export interface ScenarioLiteral {
  a: TeamId;
  b: TeamId;
  margin: number;
  game: boolean;
}

export interface ScenarioPath {
  all: ScenarioLiteral[];
  /** Share of the odds sims where this option happens. */
  chance: number;
}

export interface ScenarioRoute {
  target: ScenarioTarget;
  /** Targets that come with this one on exactly the same conditions (a bye that means the division). */
  includes: ScenarioTarget[];
  /** Share of the sims where the target is reached this way (earlier weeks: locked up this week). */
  chance: number;
  /** The team holds this spot today. */
  holdsNow: boolean;
  /** Must all happen. */
  common: ScenarioLiteral[];
  /** Plus any one of these (empty: common alone is enough). Realistic options only. */
  anyOf: ScenarioPath[];
  /** Realistic options beyond the ones shown. */
  moreWays: number;
}

/** One of this week's games that decides a shown route. */
export interface ScenarioGame {
  key: string;
  /** The team whose win this team needs (null: only a points margin, or either result, matters). */
  need: TeamId | null;
  routes: ScenarioTarget[];
}

export interface TeamScenario {
  teamId: TeamId;
  clinched: ScenarioTarget[];
  routes: ScenarioRoute[];
  /** Routes that exist only as long shots. */
  hidden: { target: ScenarioTarget; reason: "chance" | "margin" }[];
  games: ScenarioGame[];
}

export interface Scenarios {
  week: number;
  /** final: every route for every team; canClinch: earlier weeks, only what can be locked up now. */
  mode: "final" | "canClinch";
  teams: TeamScenario[];
  /** Teams with nothing realistic to show this week. */
  others: TeamId[];
}

/** What if, once the regular season is over: the seeds and brackets the changed results give. */
export interface WhatIfStandings {
  seeds: SeedTeam[];
  overall: StandingsTeam[];
  /** Started from the new seeds: every round "upcoming" (kind "projected"). */
  bracket: Bracket | null;
  toiletBowl: Bracket | null;
  /** Last by the changed standings. */
  lastPlace: LastPlace | null;
}

/**
 * GET /api/odds?season=&picks= (What if). Picks may change played regular-season games.
 * exact false: odds rerun with the picks (games left). exact true: the regular season is
 * over, nothing is simulated (sims 0), every team's odds are 0 or 1, and `standings` is set.
 */
export interface WhatIfOdds {
  exact: boolean;
  sims: number;
  live: boolean;
  teams: Record<TeamId, TeamOdds>;
  standings?: WhatIfStandings;
}

export type FinishKind =
  | "champion" | "runnerUp" | "semifinal" | "wildcard" | "playoffs" | "last" | "toilet" | "out";

export interface Game {
  week: number;
  opp: TeamId;
  pts: number | null;
  oppPts: number | null;
  result: GameResult | null;
  kind: "reg" | "playoff" | "toilet" | "bye";
  round?: string;
}

export interface FranchiseSeason {
  name: string;
  logo: string | null;
  abbrev?: string;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  rank: number;
  teams: number;
  division: { name: string; rank: number; size: number } | null;
  seed: number | null;
  via: Via | null;
  final: boolean;
  finish: { kind: FinishKind; label: string; done: boolean };
  games: Game[];
}

export interface Career {
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  titles: number[];
  runnerUps: number[];
  lastPlaces: number[];
  playoffs: number[];
  seasons: number;
  completed: number;
}

export interface Franchise {
  id: TeamId;
  org: string | null;
  seasons: Record<number, FranchiseSeason>;
  career: Career;
}

/** GET /api/history */
export interface History {
  /** The current season: the newest with games played (lib/season.js). */
  current: number;
  seasons: number[];
  franchises: Franchise[];
}

export interface Player {
  slot: string;
  pos: string;
  name: string;
  pts: number;
}

export interface WeekTeam {
  total: number;
  starters: Player[];
  bench: Player[];
  hasBench: boolean;
}

/** GET /api/week?season=&week= */
export interface WeekLineups {
  season: number;
  week: number;
  teams: Record<TeamId, WeekTeam>;
}

/** One measure's odds for a team at one point of the odds chart. */
export type OddsMeasure = "playoff" | "bye" | "division";

/** The odds after one final regular-season week (week 0: before any games). */
export interface OddsPoint {
  week: number;
  teams: Record<TeamId, Record<OddsMeasure, number>>;
}

/** GET /api/odds-history?season= (real results only, never what-if picks) */
export interface OddsHistory {
  season: number;
  regularSeasonWeeks: number | null;
  /** Sims per point (fewer than the odds table's). */
  sims: number;
  /** Every regular-season week is final: the last point is the outcome (1 or 0). */
  complete: boolean;
  /** Week 0 to the last final week, in order. A week with games live or unplayed isn't here. */
  weeks: OddsPoint[];
  /** Once complete: the outcome as odds (everyone at 1 or 0, with seeds), for the final table. */
  final: Record<TeamId, TeamOdds> | null;
}
