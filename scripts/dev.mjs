// Local dev server without the Vercel CLI.
//   npm run dev        -> real ESPN data (reads .env.local)
//   npm run dev:mock   -> fake league from tests/fixture.mjs
import http from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { GET } from "../api/league.js";
import { GET as historyGET } from "../api/history.js";
import { GET as weekGET } from "../api/week.js";
import { GET as oddsGET } from "../api/odds.js";
import { computeOdds, parsePicks } from "../lib/odds.js";
import { formatForSeason } from "../lib/config.js";
import { GET as logoGET } from "../api/logo.js";
import { POST as loginPOST } from "../api/login.js";
import middleware, { config as mwConfig } from "../middleware.js";
import { normalize } from "../lib/espn.js";
import { computeStandings } from "../lib/standings.js";
import { makeFixture } from "../tests/fixture.mjs";

if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const PORT = Number(process.env.PORT || 3000);
http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const send = async (r) => {
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
    };
    const headers = new Headers(Object.entries(req.headers).filter(([, v]) => typeof v === "string"));

    // Same order as Vercel: routing middleware first, for matched paths.
    if (new RegExp(`^${mwConfig.matcher[0]}$`).test(url.pathname)) {
      const blocked = await middleware(new Request(url, { headers }));
      if (blocked) return send(blocked);
    }
    if (url.pathname === "/api/login" && req.method === "POST") {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      return send(await loginPOST(new Request(url, { method: "POST", headers, body: Buffer.concat(chunks) })));
    }
    if (url.pathname === "/login.html") {
      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end(await readFile(new URL("../public/login.html", import.meta.url)));
    }
    if (url.pathname === "/api/logo") {
      const r = await logoGET(new Request(url, { headers }));
      res.writeHead(r.status, Object.fromEntries(r.headers));
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    if (url.pathname === "/api/week") {
      const r = await weekGET(new Request(url, { headers }));
      res.writeHead(r.status, Object.fromEntries(r.headers));
      return res.end(await r.text());
    }
    if (url.pathname === "/api/odds") {
      if (process.env.MOCK) {
        const league = normalize(makeFixture());
        const o = computeOdds(league, formatForSeason(league.season), { picks: parsePicks(url.searchParams.get("picks")) });
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ teams: o.teams, sims: o.sims }));
      }
      const r = await oddsGET(new Request(url, { headers }));
      res.writeHead(r.status, Object.fromEntries(r.headers));
      return res.end(await r.text());
    }
    if (url.pathname === "/api/history") {
      const r = await historyGET(new Request(url, { headers }));
      res.writeHead(r.status, Object.fromEntries(r.headers));
      return res.end(await r.text());
    }
    if (url.pathname === "/api/league") {
      if (process.env.MOCK) {
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify(computeStandings(normalize(makeFixture()))));
      }
      const r = await GET(new Request(url, { headers }));
      res.writeHead(r.status, Object.fromEntries(r.headers));
      return res.end(await r.text());
    }
    try {
      const html = await readFile(new URL("../public/index.html", import.meta.url));
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(html);
    } catch {
      res.writeHead(404).end();
    }
  })
  .listen(PORT, () => console.log(`http://localhost:${PORT}${process.env.MOCK ? " (mock data)" : ""}`));
