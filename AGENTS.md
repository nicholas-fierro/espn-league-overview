# Contributing (agents and humans)

Read this before changing anything. `README.md` explains what the site does and how the
league's rules work; this file explains how the code is laid out and the rules for changing it.

## Stack

- **Page:** React 19 + TypeScript, built with Vite. Server data through TanStack Query.
- **Server:** Vercel functions in `api/` and plain-JS domain logic in `lib/` (no framework,
  no dependencies). `middleware.js` is Vercel Routing Middleware (the password gate).
- **Tests:** `node --test` for `lib/` (`tests/`), Vitest for `src/` (`*.test.ts` next to the code).

## Commands

```bash
npm run dev        # http://localhost:3000: Vite + the real /api handlers, real ESPN data (.env.local)
npm run dev:mock   # same, with a fake league for /api/league and /api/odds
npm test           # server tests, then frontend tests
npm run typecheck  # tsc, no emit
npm run build      # typecheck + production build into dist/
```

Before you hand work back: `npm test` and `npm run build` pass, and you have looked at the
change in the browser at desktop width and at phone width (375px).

## Layout

```
api/                 Vercel functions (one file per endpoint). Thin: auth, params, cache headers.
lib/                 Domain logic: ESPN fetch + normalize, standings, brackets, clinch, odds, history.
middleware.js        Password gate for every path except the login page.
public/login.html    The login page. Static and self-contained on purpose (see Rules).
index.html           Vite entry for the app.
scripts/dev-api.mjs  Mounts api/ and middleware.js inside the Vite dev server.
src/
  main.tsx, App.tsx  Entry; App owns the season, the page query and the team pop-up.
  api/               client.ts: the only code that calls fetch. queries.ts: cache keys and rules.
  types/api.ts       Response shapes of every /api endpoint.
  config/            league.ts (season rules from lib/config.js, API_VERSION, timings), theme.ts (colours, labels, breakpoints).
  lib/               Pure helpers (format, teams, css). No React, no DOM.
  hooks/             Reusable hooks (media queries, URL season, prefetch, masthead collapse, ...).
  state/             React contexts: SeasonContext (the season on screen), TeamModalContext (open the pop-up).
  components/        Shared UI: TeamLogo, HScroll, SectionHead, icons.
  features/          One folder per part of the page:
    masthead/        title, status, help, season picker
    season/          SeasonPage: composes the sections below for one season
    bracket/         playoff and Sacko Bowl brackets, tiles, wires
    standings/       tables, team cell, odds cell, bubble, divisions
    odds/            playoff odds grid, what-if picker
    shame/           hall of shame
    team-modal/      the team pop-up: state reducer, rail, season pane, game logs, box score
  styles/            Global CSS, split into partials; index.css imports them in cascade order.
tests/               Server tests and ESPN fixtures.
```

## How data flows

1. A component calls a hook such as `useQuery(leagueQuery(season))`.
2. `src/api/queries.ts` says how that data is cached (finished seasons forever, a season in
   play refreshed after 5 minutes, box scores once per page load, what-if results by pick set).
3. `src/api/client.ts` does the HTTP call; on a 401 for the page's main data it sends the
   browser to the login page.
4. `api/*.js` checks the password cookie, calls `lib/`, and sets cache headers.

Season-wide lookups (team by id, how a team got in, last place, clinch letters) come from
`useSeasonView()`; don't pass them down by hand. Open the team pop-up with
`useTeamModal().openTeam(id)` / `.openMatchup(week, a, b)`. Everything the pop-up can do is an
action in `features/team-modal/modalState.ts`; change behaviour there, not in components.

## Rules

**Changing an API response.** `lib/` is the source of truth. Update `src/types/api.ts` to
match and bump `API_VERSION` in `src/config/league.ts` (it busts browser caches).

**League rules live on the server.** Seeding, tiebreaks, brackets, clinching and odds are
computed in `lib/`. The page only displays them. `FIRST_SEASON` and `LEAGUE_FORMAT_SINCE`
are imported from `lib/config.js`; never copy them.

**Privacy.** Owner nicknames (`ORG_NAMES`), ESPN cookies (`ESPN_S2`, `SWID`) and
`SITE_PASSWORD` live only in `.env.local` and Vercel env vars. Never commit them, print them,
or put real owner names in fixtures, tests or docs. ESPN logos on its private image host go
through `/api/logo`, which allows that one host only.

**The login page stays static.** Everything except `/login.html`, `/api/login` and
`/favicon.ico` is behind the password, including the app's JS and CSS bundles, so
`public/login.html` must not depend on them. Keep it a single self-contained file.

**Styling.** Class names are global (no CSS modules), so the markup and the CSS partials in
`src/styles/` must agree. Put a rule in the partial that owns the component; `index.css`
imports partials in cascade order, so don't reorder it. Set per-element colours with CSS
custom properties through `cssVars({ "--c": ... })`. Layout breakpoints: 899px (bracket goes
compact), 719px (pop-up becomes a full-screen sheet: `PHONE_QUERY`), 520px (small phones).

**Measured layout.** The sticky masthead (`useMastheadCollapse`), the phone sheet header
(`useSheetHeaderCollapse`) and the bracket wires (`useBracketWires`) measure the DOM and write
CSS variables or transforms. Scroll-linked animation must use only `transform` and `opacity`
(layout changes per scroll frame stutter on phones). If you change the markup these hooks
measure, check both widths again.

**Clickable things.** Use a `<button>` where the markup allows. When a `div` must act as a
button (tiles, table cells), spread `activateProps(onActivate)` so it gets `role`,
`tabIndex` and Enter/Space handling.

**Components.** Function components, typed props, no default exports. Keep a component's
logic that has no React in a sibling `.ts` file with a test (see `games.ts`, `picks.ts`,
`modalState.ts`). Prefer derived values over extra state.

**Tests.** Pure logic gets a Vitest test next to it. Standings, bracket and history logic is
tested against real (anonymized) ESPN fixtures in `tests/`; add a fixture when you fix a
real-data bug.

## Deploy

GitHub `main` deploys to production on Vercel; other branches get preview deploys.
`vercel.json` builds with Vite into `dist/`; `api/` and `middleware.js` deploy as functions.
Builds never load `scripts/` or `tests/` (they're dev-only, and `tests/` isn't uploaded).
