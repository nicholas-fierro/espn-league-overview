# ESPN League Overview

Live playoff picture for an ESPN fantasy football league with a custom format:
division winners, then the 2 best remaining records (with tiebreakers), then the
highest scorer of everyone left as the 6th seed.

## How it works

- `api/league.js` – Vercel function. Fetches ESPN server-side (no CORS issues,
  cookies stay secret), computes standings, caches 5 min at the edge.
- `lib/espn.js` – calls `lm-api-reads.fantasy.espn.com` (views `mTeam`, `mSettings`,
  `mMatchupScore`, `mStatus`) and normalizes the payload.
- `lib/standings.js` – records are rebuilt from completed regular-season matchups
  (so head-to-head is exact), then seeding + tiebreakers.
- `lib/config.js` – playoff format and tiebreaker order. **Edit this to match your league.**
- `public/index.html` – the page. `?season=2024` shows past seasons (2018+).

## Tiebreakers

Ties on win % go through `tiebreakers` in order. Whenever one removes a team from a
multi-way tie, it restarts from the top with the smaller group (NFL-style), and after a
team is placed the rest are re-evaluated. Head-to-head only applies when every tied team
has played at least one of the others. A final tie falls to lowest team id.

## Setup

```bash
npm test             # standings logic tests (Node 20+)
npm run dev:mock     # http://localhost:3000 with a fake league
cp .env.example .env.local   # fill in LEAGUE_ID (and cookies if private)
npm run dev          # real ESPN data
```

Deploy: `vercel` (framework preset "Other"), then set env vars in the project:
`LEAGUE_ID`, optional `SEASON`, and for private leagues `ESPN_S2` + `SWID`
(from your browser cookies on espn.com while signed in). Cookies expire periodically;
a 401/403 error on the page means refresh them.

ESPN's API is unofficial and can change without notice.
