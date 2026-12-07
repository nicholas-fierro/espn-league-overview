// Local stand-in for Vercel's routing middleware and /api functions, mounted inside the
// Vite dev server (see vite.config.ts) so `npm run dev` serves the React app and the API
// from one origin, the same way Vercel does in production.
//   npm run dev        -> real ESPN data (reads .env.local)
//   npm run dev:mock   -> fake league from tests/fixture.mjs (MOCK_WEEKS=17 for a finished
//                         season), past seasons and history from tests/fixtures/history
import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { buildHistory } from "../lib/history.js";
import { GET as leagueGET } from "../api/league.js";
import { GET as historyGET } from "../api/history.js";
import { GET as weekGET } from "../api/week.js";
import { GET as oddsGET } from "../api/odds.js";
import { GET as oddsHistoryGET } from "../api/odds-history.js";
import { GET as logoGET } from "../api/logo.js";
import { POST as loginPOST } from "../api/login.js";
import middleware, { config as mwConfig } from "../middleware.js";
import { computeOdds, parsePicks } from "../lib/odds.js";
import { weeklyOdds } from "../lib/oddsHistory.js";
import { FIRST_SEASON, formatForSeason } from "../lib/config.js";
import { normalize } from "../lib/espn.js";
import { computeStandings } from "../lib/standings.js";

// .env.local -> process.env (values already set in the shell win).
export function loadEnvLocal(file = ".env.local") {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const json = (body) => new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });

// Mock mode answers /api/league, /api/odds, /api/odds-history and /api/history from fixtures; everything else is
// real. The current (mock) season is mid-week: week 13 is live, unless MOCK_WEEKS says otherwise.
// Past seasons are the anonymized real seasons in tests/fixtures/history.
const MOCK_SEASON = 2026;
const mockWeeks = Number(process.env.MOCK_WEEKS) || 12;
const fixture = async () => normalize((await import("../tests/fixture.mjs")).makeFixture({ weeksPlayed: mockWeeks, live: mockWeeks < 14, season: MOCK_SEASON }));
const pastFile = (y) => new URL(`../tests/fixtures/history/espn-${y}.json`, import.meta.url);
const seasonFixture = async (y) => (!y || y === MOCK_SEASON || !existsSync(pastFile(y)) ? fixture() : normalize(JSON.parse(await readFile(pastFile(y), "utf8"))));
const oddsMemo = new Map();
const mock = {
  "/api/league": async (url) => json(computeStandings(await seasonFixture(Number(url.searchParams.get("season"))))),
  "/api/odds": async (url) => {
    const league = await seasonFixture(Number(url.searchParams.get("season")));
    const o = computeOdds(league, formatForSeason(league.season), { picks: parsePicks(url.searchParams.get("picks")) });
    return o ? json({ teams: o.teams, sims: o.sims }) : new Response(JSON.stringify({ error: "No regular-season games left to pick" }), { status: 409 });
  },
  "/api/odds-history": async (url) => {
    const league = await seasonFixture(Number(url.searchParams.get("season")));
    return json({ season: league.season, ...weeklyOdds(league, formatForSeason(league.season), { memo: oddsMemo }) });
  },
  "/api/history": async () => {
    const all = {};
    for (let y = FIRST_SEASON; y <= MOCK_SEASON; y++) {
      const league = await seasonFixture(y);
      all[y] = { league, standings: computeStandings(league) };
    }
    return json({ current: MOCK_SEASON, ...buildHistory(all) });
  },
};

const routes = {
  "/api/league": leagueGET,
  "/api/history": historyGET,
  "/api/week": weekGET,
  "/api/odds": oddsGET,
  "/api/odds-history": oddsHistoryGET,
  "/api/logo": logoGET,
};

const matcher = new RegExp(`^${mwConfig.matcher[0]}$`);

// Connect-style middleware: (req, res, next).
export function devApi({ loginPage }) {
  return async (req, res, next) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host ?? "localhost"}`);
      const headers = new Headers(Object.entries(req.headers).filter(([, v]) => typeof v === "string"));
      const send = async (r) => {
        res.writeHead(r.status, Object.fromEntries(r.headers));
        res.end(Buffer.from(await r.arrayBuffer()));
      };

      // Same order as Vercel: routing middleware first, for matched paths.
      if (matcher.test(url.pathname)) {
        const blocked = await middleware(new Request(url, { headers }));
        if (blocked) return send(blocked);
      }
      if (url.pathname === "/api/login") {
        if (req.method !== "POST") return next();
        const chunks = [];
        for await (const c of req) chunks.push(c);
        return send(await loginPOST(new Request(url, { method: "POST", headers, body: Buffer.concat(chunks) })));
      }
      if (url.pathname === "/login.html") {
        res.writeHead(200, { "Content-Type": "text/html" });
        return res.end(await readFile(loginPage));
      }
      if (process.env.MOCK && mock[url.pathname]) return send(await mock[url.pathname](url));
      const route = routes[url.pathname];
      if (route) return send(await route(new Request(url, { headers })));
      next();
    } catch (err) {
      next(err);
    }
  };
}
