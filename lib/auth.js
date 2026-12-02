// Shared-password gate for the whole site.
//
// The password lives only in the SITE_PASSWORD env var (never in the repo). After a
// correct login the browser gets an HttpOnly cookie holding an HMAC of a fixed
// message keyed by the password, so changing SITE_PASSWORD logs everyone out.
// Uses Web Crypto so it runs in both Routing Middleware and Node functions.

export const COOKIE = "league_auth";
export const MAX_AGE = 60 * 60 * 24 * 365; // 1 year: log in once per device

const enc = new TextEncoder();

async function hmac(key, msg) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Constant-time comparison of two strings via their HMACs (equal length).
async function safeEqual(a, b) {
  const [x, y] = await Promise.all([hmac("cmp", a), hmac("cmp", b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

export function sitePassword() {
  return process.env.SITE_PASSWORD || null;
}

// No password configured: open locally, but closed on Vercel so a missing env var
// never silently exposes the site.
export function authDisabled() {
  return !sitePassword() && !process.env.VERCEL;
}

export async function tokenFor(password) {
  return hmac(password, "league-overview-auth-v1");
}

export async function checkPassword(given) {
  const pw = sitePassword();
  if (!pw || typeof given !== "string") return false;
  return safeEqual(given, pw);
}

function cookieValue(request, name) {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

export async function isAuthed(request) {
  if (authDisabled()) return true;
  const pw = sitePassword();
  const got = cookieValue(request, COOKIE);
  if (!pw || !got) return false;
  return safeEqual(got, await tokenFor(pw));
}

// Only same-site relative paths, so ?next= can't redirect off-site.
export function safeNext(next) {
  return typeof next === "string" && /^\/(?!\/)[^\s\\]*$/.test(next) ? next : "/";
}
