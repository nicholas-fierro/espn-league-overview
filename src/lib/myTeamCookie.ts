// The visitor's own team, kept in a cookie (ESPN team id). Pure: unit-tested in myTeamCookie.test.ts.
// Only the page reads it (MyTeamContext); the server never needs it.

export const MY_TEAM_COOKIE = "my_team";
const ONE_YEAR = 365 * 24 * 60 * 60;

/** The team id saved in a document.cookie string, or null. */
export function parseMyTeam(cookie: string): number | null {
  for (const part of cookie.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k !== MY_TEAM_COOKIE) continue;
    const id = Number(v.join("="));
    return Number.isInteger(id) && id > 0 ? id : null;
  }
  return null;
}

/** The Set-Cookie string that saves a team (about a year) or forgets it (null). */
export function myTeamCookie(id: number | null) {
  return id == null
    ? `${MY_TEAM_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`
    : `${MY_TEAM_COOKIE}=${id}; Max-Age=${ONE_YEAR}; Path=/; SameSite=Lax`;
}

/** A saved team only counts while it's in the current league. */
export const validTeam = (id: number | null, teams: { id: number }[] | null) =>
  id != null && teams?.some((t) => t.id === id) ? id : null;
