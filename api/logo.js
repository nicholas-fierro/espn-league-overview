// Vercel function: GET /api/logo?u=<ESPN logo URL>
// Custom logos uploaded to a private league live on ESPN's image host and need the
// league cookies to load, so the browser can't fetch them directly. This proxies
// them, and only them: any other host is refused, so it can't be used to fetch
// arbitrary URLs with the league cookies attached.
import { isAuthed } from "../lib/auth.js";
export const LOGO_HOST = "mystique-api.fantasy.espn.com";

export function proxiedLogo(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname === LOGO_HOST
      ? `/api/logo?u=${encodeURIComponent(u.href)}`
      : url;
  } catch {
    return null;
  }
}

export async function GET(request) {
  if (!(await isAuthed(request))) return new Response(JSON.stringify({ error: "Password required" }), { status: 401, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  let target;
  try {
    target = new URL(new URL(request.url).searchParams.get("u") ?? "");
  } catch {
    return new Response("bad url", { status: 400 });
  }
  if (target.protocol !== "https:" || target.hostname !== LOGO_HOST) {
    return new Response("host not allowed", { status: 403 });
  }

  const headers = {};
  if (process.env.ESPN_S2 && process.env.SWID) {
    headers.Cookie = `espn_s2=${process.env.ESPN_S2}; SWID=${process.env.SWID}`;
  }
  const res = await fetch(target, { headers, redirect: "error" });
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !type.startsWith("image/")) {
    return new Response("not found", { status: 404, headers: { "Cache-Control": "public, s-maxage=3600" } });
  }
  return new Response(res.body, {
    status: 200,
    headers: {
      "Content-Type": type,
      // Logo URLs are content-addressed, so they can be cached hard.
      "Cache-Control": "public, max-age=86400, s-maxage=604800, immutable",
    },
  });
}
