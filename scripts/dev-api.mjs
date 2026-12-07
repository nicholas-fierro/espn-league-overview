// Local stand-in for Vercel's routing middleware and /api functions, mounted inside the
// Vite dev server (see vite.config.ts) so `npm run dev` serves the React app and the API
// from one origin, the same way Vercel does in production.
//   npm run dev        -> real ESPN data (reads .env.local)
//   npm run dev:mock   -> fake league from tests/fixture.mjs
import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { GET as leagueGET } from "../api/league.js";
import { GET as historyGET } from "../api/history.js";
import { GET as weekGET } from "../api/week.js";
import { GET as oddsGET } from "../api/odds.js";
import { GET as logoGET } from "../api/logo.js";
import { POST as loginPOST } from "../api/login.js";
import middleware, { config as mwConfig } from "../middleware.js";
import { computeOdds, parsePicks } from "../lib/odds.js";
import { formatForSeason } from "../lib/config.js";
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

// Mock mode answers /api/league and /api/odds from the fixture; everything else is real.
// The mock league is mid-week: week 13 is live.
const fixture = async () => normalize((await import("../tests/fixture.mjs")).makeFixture({ live: true }));
const mock = {
  "/api/league": async () => json(computeStandings(await fixture())),
  "/api/odds": async (url) => {
    const league = await fixture();
    const o = computeOdds(league, formatForSeason(league.season), { picks: parsePicks(url.searchParams.get("picks")) });
    return json({ teams: o.teams, sims: o.sims });
  },
};

const routes = {
  "/api/league": leagueGET,
  "/api/history": historyGET,
  "/api/week": weekGET,
  "/api/odds": oddsGET,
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
