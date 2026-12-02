// Vercel Routing Middleware: runs before the CDN cache on every matched request.
// Anyone without the auth cookie gets the login page (or a 401 for API calls).
// The API functions check the cookie again, so this isn't the only gate.
import { isAuthed } from "./lib/auth.js";

export const config = {
  // Everything except the login page, its form handler, and the favicon.
  matcher: ["/((?!login\\.html|api/login|favicon\\.ico).*)"],
};

export default async function middleware(request) {
  if (await isAuthed(request)) return; // continue to the page / function

  const url = new URL(request.url);
  if (url.pathname.startsWith("/api/")) {
    return new Response(JSON.stringify({ error: "Password required" }), {
      status: 401,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }
  const login = new URL("/login.html", url);
  login.searchParams.set("next", url.pathname + url.search);
  return Response.redirect(login, 302);
}
