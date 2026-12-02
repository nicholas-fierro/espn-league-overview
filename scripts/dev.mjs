// Local dev server without the Vercel CLI.
//   npm run dev        -> real ESPN data (reads .env.local)
//   npm run dev:mock   -> fake league from tests/fixture.mjs
import http from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { GET } from "../api/league.js";
import { GET as logoGET } from "../api/logo.js";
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
    if (url.pathname === "/api/logo") {
      const r = await logoGET(new Request(url));
      res.writeHead(r.status, Object.fromEntries(r.headers));
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    if (url.pathname === "/api/league") {
      if (process.env.MOCK) {
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify(computeStandings(normalize(makeFixture()))));
      }
      const r = await GET(new Request(url));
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
