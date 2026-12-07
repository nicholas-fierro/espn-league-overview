import { JERSEY } from "../config/theme";
import type { TeamLike } from "../types/api";

export const teamColor = (id: number) => JERSEY[(id - 1 + JERSEY.length) % JERSEY.length];

export const initials = (t: Pick<TeamLike, "abbrev" | "name">) =>
  (t.abbrev || t.name || "?").replace(/[^\p{L}\p{N}]/gu, "").slice(0, 4).toUpperCase() || "?";

/** Only ESPN/http logos and our own logo proxy are drawn; anything else gets the monogram. */
export const logoUrl = (t: Pick<TeamLike, "logo">) =>
  /^(https?:\/\/|\/api\/logo\?)/.test(t.logo || "") ? (t.logo as string) : null;
