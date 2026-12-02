// POST /api/login  (form fields: password, next)
// Sets the auth cookie on a correct password, then sends the browser on to `next`.
import { COOKIE, MAX_AGE, checkPassword, safeNext, sitePassword, tokenFor } from "../lib/auth.js";

export async function POST(request) {
  let password = "", next = "/";
  try {
    const form = await request.formData();
    password = String(form.get("password") ?? "");
    next = safeNext(String(form.get("next") ?? "/"));
  } catch {
    // fall through as a wrong password
  }

  const back = (path) => new Response(null, { status: 303, headers: { Location: path, "Cache-Control": "no-store" } });

  if (!(await checkPassword(password))) {
    // Small delay to slow down guessing.
    await new Promise((r) => setTimeout(r, 600));
    return back(`/login.html?error=1&next=${encodeURIComponent(next)}`);
  }

  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  const res = back(next);
  res.headers.append(
    "Set-Cookie",
    `${COOKIE}=${await tokenFor(sitePassword())}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; SameSite=Lax${secure}`
  );
  return res;
}

export function GET() {
  return new Response(null, { status: 303, headers: { Location: "/login.html" } });
}
