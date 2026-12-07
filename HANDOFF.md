Pick up this project (espn-league-overview). It's a Vercel site that shows the real
playoff picture for my ESPN fantasy football league: division winners, then the 2 best
remaining records (with tiebreakers), then the highest scorer of everyone left as the 6th seed.

Already built and tested against a mock league (read README.md first):
- api/league.js (Vercel function), lib/espn.js (ESPN fetch + normalize),
  lib/standings.js (seeding + tiebreakers), lib/config.js (format), public/index.html.
- `npm test` passes; `npm run dev:mock` renders correctly.

What's left:
1. Ask me for my LEAGUE_ID, whether the league is private, and if so my espn_s2 and SWID
   cookies. Put them in .env.local (never commit it).
2. Run `npm run dev` and verify against the real ESPN response. The field mapping in
   lib/espn.js normalize() is from community docs and isn't confirmed yet. Check team names,
   owners, divisionId, settings.scheduleSettings.divisions/matchupPeriodCount, and
   schedule[].winner/playoffTierType. Save a trimmed real response as a test fixture.
3. Confirm my tiebreaker order and edit lib/config.js (default: head-to-head, then points for).
   Ask whether division-title ties use the same rules and whether division winners always
   take seeds 1-3.
4. Cross-check the output against ESPN's standings page for this week, and explain any
   difference (ESPN's own seeding uses different rules, so the seeds should differ).
5. Deploy to Vercel (preset "Other"), set the env vars, and ask whether to put it on a
   nicholasfierro.dev subdomain.
Nice-to-haves after that: clinch/elimination markers, a weekly scoring trend chart, past
champions and all-time records via the leagueHistory endpoint (seasons before 2018).

## Status (2026-12-01)
Steps 1-5 done, except the subdomain (owner chose the plain URL for now).
- Production: https://mffl-playoffs.vercel.app (old mfl-playoffs.vercel.app and espn-league-overview.vercel.app 308-redirect there; Vercel project espn-league-overview,
  preset Other). Env vars LEAGUE_ID, SEASON, ESPN_S2, SWID set for Production
  (cookies marked sensitive). Deploy: `vercel deploy --prod`.
- Real ESPN mapping confirmed; normalize() now trims whitespace in names.
  Real fixture (owners anonymized): tests/fixtures/espn-2026-week13.json.
- Seeds differ from ESPN's only by tiebreak order: ESPN breaks ties by total points
  (playoffSeedingRule TOTAL_POINTS_SCORED), this league uses H2H first.
- When cookies expire: update ESPN_S2/SWID in .env.local and in Vercel, then redeploy.
Remaining: nice-to-haves above.

## Playoff odds (2026-12-06)
- lib/odds.js: Monte Carlo over the remaining regular-season games, seeded with the real
  rules via computeStandings (lite). Team score ~ normal(season mean shrunk toward league
  mean by 4 games, team SD floored at 20). RNG seeded from scores played, so numbers are
  stable between reloads. 20,000 sims, ~0.2 s. Returned as `odds` from /api/league.
- api/odds.js: same with `picks=week-home-away:HOME|AWAY,...` forced (the What if section).
- Page: odds column in bubble cards, divisions and full standings; Playoff odds section
  (seed grid in path colours) under the bracket; "hold" % on projected bracket tiles;
  What if section (tap winners).
- Known gap: an in-progress week is simulated from scratch; live partial scores are ignored.

## React app (2026-12-06)
- The page moved from one `public/index.html` to a Vite + React 19 + TypeScript app in `src/`,
  split into features, shared components, hooks, an API client and TanStack Query caching.
  Conventions for contributors (agents included) are in `AGENTS.md`.
- Behaviour, markup and CSS were ported 1:1 and checked against the old page (same DOM for
  every season 2016-2026, the team pop-up flows, What if, desktop and phone).
- `npm run dev` now runs Vite with the API mounted in it; `vercel.json` sets the Vite build.
- Server code (`api/`, `lib/`, `middleware.js`) is unchanged.
