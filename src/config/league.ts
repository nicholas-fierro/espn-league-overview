// League constants the page needs. Season rules come straight from the server's config,
// so the page and the API can't disagree about them.
export { FIRST_SEASON, LEAGUE_FORMAT_SINCE } from "../../lib/config.js";

/**
 * Sent as ?v= on API calls. It busts responses browsers cached before the API sent
 * max-age=0; bump it whenever an API response changes shape.
 */
export const API_VERSION = 10;

/** A season still in play is refetched in the background once its data is this old. */
export const STALE_MS = 5 * 60 * 1000;

/** While games are live the page refreshes itself this often (only while it's in view). */
export const LIVE_REFRESH_MS = 90 * 1000;

/** What-if picks wait this long for more taps before asking the server. */
export const WHAT_IF_DEBOUNCE_MS = 220;
