import type { LeagueSeason } from "../../types/api";

/** Every regular-season week has been played. */
export const isRegularSeasonDone = (d: LeagueSeason) => Boolean(d.regularSeasonWeeks && d.weeksPlayed >= d.regularSeasonWeeks);
