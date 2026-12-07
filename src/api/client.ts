// The only place the page talks HTTP. Every /api call goes through getJSON.
import { API_VERSION } from "../config/league";
import { clearPersistedCache } from "./persist";
import type { History, LeagueSeason, OddsHistory, WeekLineups, WhatIfOdds } from "../types/api";

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** Send the browser to the password page, coming back here afterwards. */
export async function goToLogin() {
  // Signed out (or the password changed): drop the league data kept on this device.
  await clearPersistedCache();
  location.href = "/login.html?next=" + encodeURIComponent(location.pathname + location.search);
}

interface Options {
  /** On 401, leave for the login page (used by the page's main data). */
  loginOn401?: boolean;
}

async function getJSON<T>(path: string, params: Record<string, string | number>, { loginOn401 = false }: Options = {}): Promise<T> {
  const q = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  const res = await fetch(`${path}?${q}`);
  if (res.status === 401 && loginOn401) {
    void goToLogin();
    throw new ApiError("Password required", 401);
  }
  const data = await res.json();
  if (!res.ok) throw new ApiError(data.error || res.statusText, res.status);
  return data as T;
}

export const api = {
  /** Standings, brackets, clinch and odds for one season (no season: the current one). */
  league: (season?: number) => getJSON<LeagueSeason>("/api/league", season == null ? { v: API_VERSION } : { season, v: API_VERSION }, { loginOn401: true }),
  /** Every franchise's season-by-season history (one call for all seasons). */
  history: () => getJSON<History>("/api/history", { v: API_VERSION }, { loginOn401: true }),
  /** Every team's lineup for one week. */
  week: (season: number, week: number) => getJSON<WeekLineups>("/api/week", { season, week }),
  /** Playoff odds with some remaining games' winners forced. picks: "13-4-5:AWAY,..." */
  odds: (season: number, picks: string) => getJSON<WhatIfOdds>("/api/odds", { season, picks, v: API_VERSION }),
  /** Every team's odds after each final regular-season week (the odds chart). */
  oddsHistory: (season: number) => getJSON<OddsHistory>("/api/odds-history", { season, v: API_VERSION }),
};
