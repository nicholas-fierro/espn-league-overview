# ESPN League Overview

Live playoff picture for an ESPN fantasy football league with a custom format:
division winners, then the 2 best remaining records (with tiebreakers), then the
highest scorer of everyone left as the 6th seed. That format started in 2025; earlier
seasons are shown with ESPN's default format (division winners, then the 3 best records,
ties broken by total points), which reproduces ESPN's official seeds for 2018-2024.
Only team names are shown; owner names are never sent to the page. Last place (ESPN's
final rank once the season is over, otherwise the bottom of the standings) is shamed.

## How it works

- `api/league.js` – Vercel function. Fetches ESPN server-side (no CORS issues,
  cookies stay secret), computes standings, caches 5 min at the edge.
- `lib/espn.js` – calls `lm-api-reads.fantasy.espn.com` (views `mTeam`, `mSettings`,
  `mMatchupScore`, `mStatus`) and normalizes the payload.
- `lib/bracket.js` – the league settles both brackets itself from each team's weekly score
  (not ESPN's pairings). Playoffs: 4v5, 3v6, then 1 and 2 meet the winners: fixed through
  2024 (1 v the 4/5 winner), reseeded from 2025 (1 v the lowest seed left). Sacko Bowl
  (losers advance): 8v9, 7v10 while 11 and 12 sit out, then 12 and 11 meet the losers
  (from 2025 reseeded: 12 v the best seed still sinking); the final's loser is last place. Matches the league's records for every champion
  and last place 2016-2025 (`tests/fixtures/history`). `LAST_PLACE_OVERRIDES` in
  `lib/config.js` is there if the records ever disagree with the replay.
- `lib/clinch.js` – while regular-season games remain: who has clinched a bye, division,
  playoff spot or elimination (`status`), and separately whose exact 1-12 position is
  locked (`seedLock`). The bracket inks a team in only when its seed is locked.
- `api/history.js` + `lib/history.js` – every franchise's season-by-season record, finish,
  game log (postseason as the league's own bracket paired it) and career totals, for the team pop-up (click any team). A franchise is its ESPN team id, which
  hasn't changed since 2016. Owner nicknames come from the `ORG_NAMES` env var
  (`{"1":"Name",...}`), never the repo; without it the pop-up uses team names.
- `api/week.js` – one week's lineups for every team (`fetchWeek` in `lib/espn.js`), for the
  box score you get by tapping a game in the pop-up's game log. ESPN kept full rosters from
  2018 and only starters before that.
- `api/logo.js` – proxies custom logos from ESPN's image host, which need the league
  cookies. Only that host is allowed.
- `lib/standings.js` – records are rebuilt from completed regular-season matchups
  (so head-to-head is exact), then seeding + tiebreakers.
- `lib/config.js` – playoff format per season and tiebreaker order. **Edit this to match your league.**
- `src/` – the page: a React + TypeScript app built with Vite (`index.html` is its entry).
  `?season=2024` shows past seasons (2016+; 2016-2017 come from ESPN's leagueHistory endpoint).
  Layout and conventions are in `AGENTS.md`.
- `public/login.html` – the password page, a static file outside the app bundle.

## Tiebreakers

Per the commissioner: through 2024 ESPN's default (division winners on top, best records
fill the rest, ties to total points); from 2025 division winners take 1-3, the next two
records 4-5, the top scorer left 6, every record tie (including seeds 7-12) to total points.

Ties on win % go through `tiebreakers` in order. Whenever one removes a team from a
multi-way tie, it restarts from the top with the smaller group (NFL-style), and after a
team is placed the rest are re-evaluated. Head-to-head only applies when every tied team
has played at least one of the others. A final tie falls to lowest team id.

## Setup

```bash
npm install
npm test             # server logic tests, then frontend tests
npm run dev:mock     # http://localhost:3000 with a fake league
cp .env.example .env.local   # fill in LEAGUE_ID (and cookies if private)
npm run dev          # real ESPN data
npm run build        # typecheck + production build (dist/)
```

`npm run dev` is the Vite dev server with the real `api/` handlers and `middleware.js`
mounted in it (`scripts/dev-api.mjs`), so it behaves like Vercel.

## Deploy

The Vercel project is connected to this GitHub repo:

`vercel.json` builds the app with Vite (`npm run build` into `dist/`); `api/` and
`middleware.js` deploy as functions.

- Push to `main`: production deploy.
- Push any other branch or open a PR: preview deploy (behind Vercel login).

The whole site sits behind a shared password (`SITE_PASSWORD` env var, never in the repo).
`middleware.js` sends visitors without the cookie to `/login.html`; the API functions check
the cookie too. A correct login sets an HttpOnly cookie for 1 year. Changing
`SITE_PASSWORD` signs everyone out. Locally, leaving it unset turns the gate off.

Env vars live in the Vercel project (Production and Preview): `SITE_PASSWORD`, `LEAGUE_ID`, optional
`SEASON`, optional `ORG_NAMES` (owner nicknames for the team pop-up), and for private leagues `ESPN_S2` + `SWID` (from your browser cookies on
espn.com while signed in). `SWID` is a fixed account ID; `espn_s2` is a session token
that dies on sign-out, password change, or its cookie expiry. A 401/403 error on the
page means replace it in Vercel (`vercel env rm ESPN_S2` then `vercel env add ESPN_S2`
for each environment) and redeploy.

ESPN's API is unofficial and can change without notice.
