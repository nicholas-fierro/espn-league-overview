# Playoff scenarios: engine requirements

Goal: for each team, list in plain words what has to happen **this week** for it to clinch a
bye, its division, a playoff spot, or a Sacko bye (and what eliminates it), like Sleeper's
"Clinches playoffs with: Win · plus any one of …".

Chosen design: **A, scenario cards** (Playoffs › Scenarios). Two modes:

- **Final week:** one card per team still in play. A card lists its **routes**, one per target
  it can realistically reach: bye (seeds 1-2), division, record spot (4-5), points spot (6).
  A team holding a record spot also sees its points-spot route as the backup if it misses.
- **Earlier weeks:** only teams that can **lock something up this week, whatever happens
  after it** get a card (playoff spot, division, bye), plus teams that can be eliminated this
  week. Everyone else gets one line pointing to Odds.

**Only realistic outcomes.** A route or an option is shown only if it is realistic (rules below).
Hidden routes are named in one line ("Not realistic: division"), never spelled out. Designs: canvas "MFFL Playoff Scenarios"
(https://claude.ai/artifact/W7zuZqXriUSLSPR7hW5qms).

This is server work in `lib/` (league rules live on the server). The page only displays it.

## What we already have

- `lib/standings.js` `computeStandings(league, format, { lite, order })`: seeds a league
  from a set of finished games. Fast enough to call thousands of times.
- `lib/clinch.js`: enumerates W/L outcomes of remaining games and treats points as two
  bounds (season low / high). It answers *whether* a team has clinched, not *what it needs*.
- `lib/odds.js`: 20k Monte Carlo sims with a per-team score model and deterministic seeding.
  Already tracks playoff/bye odds conditional on this week's win or loss.

## The key observation

Everything the league's rules read from this week's scores is a **pairwise comparison**:

- A game result: `s_home - s_away > 0`.
- A total-points comparison (record tiebreak, and the 6th "most points" seed):
  `PF_i + s_i > PF_j + s_j`, i.e. `s_i - s_j > PF_j - PF_i`.

So the outcome of the week is fully decided by the signs of a finite set of difference
constraints `s_i - s_j > c`. Every literal Sleeper shows maps onto one:

| Literal | Constraint | Wording |
|---|---|---|
| Game result | `s_me - s_opp > 0` | "Win" / "Kittle loses" |
| Points, I lead by L | `s_me - s_j > -L` | "Stay ahead of J in total points (lead L)" |
| Points, I trail by D | `s_me - s_j > D` | "Outscore J by D+ this week" |
| Third-party points | `s_j - s_k > c` | "J finishes ahead of K on points" |

A region of score space defined by such constraints is feasible iff the difference-constraint
graph has no negative cycle (Bellman-Ford on 12 nodes, plus score bounds `lo <= s_i <= hi` as
edges from a source node). That check is microseconds.

## Algorithm (final week, exact)

For each team T and each target (bye, division, playoffs, seed 11-12 Sacko bye, eliminated):

1. **Trace the comparisons.** Add a recording mode to `computeStandings`: every time it
   compares two teams' `pointsFor` (in `rankTeams` tiebreaks and the points-wildcard sort),
   it records `(i, j, result)`. Game winners are inputs, so they are literals by construction.
2. **Explore regions, concolic style.** Start from any score vector (for example everyone at
   their average). Run standings with tracing; the conjunction of game results plus traced
   comparisons is a region where the outcome is constant. Push the negation of each literal
   (keeping the ones before it) onto a work list, skip it if infeasible (Bellman-Ford), else
   pick a witness score vector inside it (the shortest-path solution) and recurse. This walks
   the decision tree of the seeding procedure and visits only regions that matter. 64 W/L
   outcomes times a handful of points splits per outcome: hundreds of standings calls per team.
3. **Label leaves** true/false for the target.
4. **Minimise.** The true leaves form a DNF over literals. Simplify:
   - Drop literals implied by others (`Outscore Kittle by 19.4+` implies `Kittle loses` when
     they play each other; `outscore by 5` implies `outscore by 2`).
   - Merge terms that differ in one literal (Quine-McCluskey style), using infeasible regions
     as don't-cares.
   - Factor the literals common to every term: "Win · plus any one of: (1)… (2)…".
   - Cap at ~6 paths; beyond that, show the top paths by probability and "and N other ways".
5. **Score each path.** Reuse the odds sims: for each sim, evaluate which paths hold; a path's
   chance is the fraction of sims where it holds. Sort paths by chance and flag long shots.
   This needs `runOdds` to keep the per-sim week scores (or evaluate paths inline in the loop).

Ties (equal scores) are ignored as measure zero, same as today.

### As built (notes from implementation)

- **Score bounds.** The routes are exact for any scores in a range, tried widest first:
  0 to twice the season's best week (if the week splits into at most 6,000 regions), then
  0.8 × the season's lowest to 1.15 × its highest (20,000), then the season's own range
  (`MAX_LEAVES`); past that, `scenarios` is null. Bounds only rule combinations out; how
  likely one is comes from the sims. Most weeks get the widest range.
- **Practically settled.** A route the team misses in under 3% of sims isn't shown (only
  freak scores take it away); a team that's practically in on record shows no points-spot
  route. With nothing left to show, the team is listed as settled or out of reach.
- **Tracing only what decides seeds.** With the tracer on, `computeStandings` orders only
  the places that set seeds (each division's winner, the record wildcards); the rest stay
  unranked. Each pick of "most total points" from a group is reported once, as
  trace(best, others).
- **Walk.** Run the seeding at a witness point of a region; each points pick it made is a
  choice. The leaf is the region with every choice as made; the rest splits, per choice i,
  into one part per other team that could have led that group (choices 1..i-1 as made).
  The parts are disjoint and cover the region. Splitting per leader keeps a pick among k
  teams at k regions; splitting one comparison at a time cut it into up to 2^(k-1).
- **Nested targets.** Final week: bye (seed 1–2), division, record spot (in on record or
  better), points spot. Record and points routes are skipped once a team has clinched a
  playoff spot. A route whose conditions are identical to the one before it is merged into
  that route's `includes` ("Bye + division").
- **Page.** Playoffs › Scenarios (`/playoffs/scenarios`, only while odds exist). Cards are
  grouped by each team's best route, your own team first; the Show matchups switch shows
  each card's deciding games on the same Sleeper-style halves as the Odds tab
  (`features/odds/MatchupHalves.tsx`), with a NEED tag on the side the team roots for.

## Realism filter

Every option (a path in "any one of") gets a chance from the odds sims (step 5). Then:

- Drop an option under **3%** (`MIN_PATH_CHANCE`, in `lib/config.js` or `lib/scenarios.js`).
- Drop an option with a points literal whose margin is beyond what the score model makes
  plausible: `|margin| > 2 x sd of the weekly score difference` for that pair (about 50-60
  points with today's model). This catches "outscore X by 195" even when its sim chance rounds
  above zero because of other paths.
- Drop a route when all its options are dropped, and say so in one line
  (`hidden: [{ target, reason }]`) so the card can print "Not realistic: division".
- A team is listed at all only if it has a realistic route, or is in the final week and can
  still miss (so a team that is in can see its bye route).

The chances come from the same sims as Odds, so a route's percentage always agrees with the
Odds tab (both are "of 20,000 sims").

## Weeks before the final week: "can clinch this week"

Here the question is different: does this week's result **guarantee** the target for every
possible outcome of the later weeks? A team that is far ahead can then see "Clinch a playoff
spot with: Win, or Breece Lightning loses" in week 11.

For each team and target, over this week's 64 W/L outcomes (points are rarely decisive this
early, so handle them as below):

1. **Cheap pre-filter.** Skip a target the team has already clinched. Skip it too when even
   the team's best case this week (it wins, every rival it needs to lose loses) can't
   guarantee it, which one guarantee check with that single outcome answers. In practice 0-4
   teams per week get past this.
2. **Guarantee check for one outcome of this week.** The target must hold whatever happens
   later. Reuse `clinch.js`'s worst case: the team loses every later game at the season's low
   score, rivals score the high bound, and the later games' winners are enumerated. That is
   exact when the later games number 16 or fewer (about 2.5 weeks). With more games left,
   use a **record bound** instead: count, division by division, the rivals whose best possible
   record can reach the team's worst possible record (ties counted against the team, since
   they'd go to total points). If the seats left over still include the team, it is clinched.
   The bound can only under-claim (say "not yet" when it is), never over-claim.
3. **Group the outcomes** that guarantee the target into the same "all of" chips plus "any one
   of" options, with chances, and apply the realism filter.
4. **Elimination** is the mirror image: the best case for the team (it wins out at the high
   bound) still leaves it out.

Points-based seeds (the 6th seed, total-points tiebreaks) can't be guaranteed weeks ahead
with any realistic margin, so early clinches will be record-based. That's expected.

## Output shape (`/api/league` → `scenarios`)

```ts
type Literal =
  | { kind: "result"; team: number; win: boolean }
  | { kind: "points"; a: number; b: number; margin: number }; // s_a - s_b > margin this week

type Path = { all: Literal[]; chance: number | null; live?: "met" | "on-track" | "off-track" | "failed" };

type Target = "bye" | "division" | "recordSpot" | "pointsSpot" | "playoffs" | "eliminated";

type Route = {
  target: Target;
  chance: number;      // share of sims where this route happens
  holdsNow: boolean;   // the team holds this spot today ("holds it now")
  backup?: boolean;    // points spot when the team holds a record spot today
  common: Literal[];   // "all of" chips
  anyOf: Path[];       // "plus any one of" (empty = common alone is enough)
  moreWays: number;    // realistic paths beyond the shown cap
};

// One of this week's games that decides at least one of the team's shown routes,
// for the card's "Matchups" toggle.
type KeyGame = {
  key: string;                       // gameKey "week-homeId-awayId" (live scores come from the league data)
  need: number | null;               // team id whose win the card's team needs; null = only the points margin matters
  routes: Target[];                  // which routes this game decides
  margin?: { a: number; b: number; atLeast: number }; // points literal tied to this game, if any
};

type TeamScenario = {
  teamId: number;
  clinched: Target[];                                   // "✓ Division", "✓ In"
  routes: Route[];                                      // realistic ones only
  games: KeyGame[];                                     // "Matchups": games in any shown route, own game first
  hidden: { target: Target; reason: "chance" | "margin" }[];
};

type Scenarios = {
  week: number;
  mode: "final" | "canClinch";   // final week: every team; earlier: only who can clinch now
  teams: TeamScenario[];
  others: number[];              // teams with nothing to show (rendered as one line)
};
```

Send literals, not sentences: the page renders wording, team names and margins, and can link
a path to What if (`picks` for the result literals).

## Matchups toggle

Each card has a "Matchups" toggle (open by default on your own team's card) that expands into
the games that decide its shown routes: the team's own game first, then the rest in route
order. In each game the side the team needs is marked "NEED"; a line under it says what the
game decides ("Kittle loses: you are in"). `games` is derived from the literals of the shown
routes, so a game that only matters to a hidden long-shot route isn't listed. Scores come from
the league data already on the page (live while games run), not from `scenarios`.

## Live games

`fetchLeague` already returns live scores and projections. For each literal, compute its
current margin from live scores, and mark a path `on-track` / `off-track`, and `met` /
`failed` once both teams' games are final. The page refetches on the 5-minute league refresh
(or the 60-second odds cadence while games run). The scenarios themselves don't change during
the week; only the live marks do, so they can be cached per week.

## Performance and caching

- Region walk: ~12 teams x 5 targets x a few hundred standings calls. Share one walk across
  targets (label each leaf with the full seeding, then test every target on it): one walk,
  ~1-3k `computeStandings` lite calls total. Well under a second.
- Path chances: one extra pass over the 20k sims already run for odds.
- Cache with the league response. A finished season returns `scenarios: null`.

## Tests

- Unit: difference-constraint feasibility; literal implication and merging; wording-free
  DNF checks.
- Property test: for random score vectors, a team's target holds **iff** some listed path
  holds (when nothing is truncated). This is the one test that proves the engine.
- Fixture: a real final week from `tests/fixtures/history` (anonymised), compared with what
  actually happened.

## Work items

1. `lib/standings.js`: optional comparison tracer (no behaviour change, no cost when off).
2. `lib/scenarios.js`: region walk, feasibility, minimiser, path chances. Pure, no deps.
3. `lib/odds.js`: expose per-sim week scores or a callback, so path chances share the sims.
4. `lib/scenarios.js`: realism filter; early-week "can clinch this week" mode with the
   worst-case and record-bound checks.
5. `api/league.js`: add `scenarios`; `src/types/api.ts` and bump `API_VERSION`.
6. Page: design A as a Playoffs › Scenarios view (final-week and mid-season layouts), live
   marks, "What if" link. Only shown while regular-season games remain.
