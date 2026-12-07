// TanStack Query definitions: cache keys and caching rules for each API call.
// Components use these through hooks (useQuery(leagueQuery(2025))), never fetch directly.
import { QueryClient, queryOptions } from "@tanstack/react-query";
import { LIVE_REFRESH_MS, STALE_MS } from "../config/league";
import type { LeagueSeason } from "../types/api";
import { api } from "./client";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Data is kept for the life of the page and only refetched when the rules below say so.
      gcTime: Infinity,
      retry: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  },
});

/** A season is over once it has a champion and a last place that isn't just the standings. */
export const isSeasonOver = (d: LeagueSeason) => Boolean(d.bracket?.champion && d.lastPlace && d.lastPlace.basis !== "standings");

/** True while this week's games are in progress. */
export const isLiveNow = (d: LeagueSeason | undefined) => Boolean(d?.odds?.live);

// A finished season never changes; one still in play is refreshed in the background when
// it's shown again more than 5 minutes after it was fetched. While games are live it
// refreshes itself every 90 seconds the page is visible.
export const leagueQuery = (season: number) =>
  queryOptions({
    queryKey: ["league", season],
    queryFn: () => api.league(season),
    staleTime: (q) => (q.state.data && isSeasonOver(q.state.data) ? Infinity : isLiveNow(q.state.data) ? LIVE_REFRESH_MS : STALE_MS),
    refetchInterval: (q) => (isLiveNow(q.state.data) ? LIVE_REFRESH_MS : false),
  });

// The current season (the newest with games played; the server decides). Playoffs, Standings
// and My team show it. Never cached for good, even once over: it changes when the next
// season kicks off.
export const currentLeagueQuery = () =>
  queryOptions({
    queryKey: ["league", "current"],
    queryFn: () => api.league(),
    staleTime: (q) => (isLiveNow(q.state.data) ? LIVE_REFRESH_MS : STALE_MS),
    refetchInterval: (q) => (isLiveNow(q.state.data) ? LIVE_REFRESH_MS : false),
  });

/** True once the cached data for `season` says it's over (its box scores can't change). */
const seasonOverInCache = (season: number) => {
  const d = queryClient.getQueryData<LeagueSeason>(["league", season]);
  return Boolean(d && isSeasonOver(d));
};

// Every season in one response, the one in play included, so it's refreshed like that
// season. The cache is kept across visits (persist.ts), so "Infinity" would mean forever.
export const historyQuery = () =>
  queryOptions({
    queryKey: ["history"],
    queryFn: api.history,
    staleTime: STALE_MS,
  });

// Lineups: a finished season's never change; a season in play is refreshed like the
// league. A failure is shown, not retried.
export const weekQuery = (season: number, week: number) =>
  queryOptions({
    queryKey: ["week", season, week],
    queryFn: () => api.week(season, week),
    staleTime: () => (seasonOverInCache(season) ? Infinity : STALE_MS),
    retryOnMount: false,
  });

// The odds chart. Once every regular-season week is final it can't change: kept for good.
// Before that a new point appears only when a week goes final, so it's refreshed like the
// league (the server leaves live weeks off, so there's no need to follow live scores).
export const oddsHistoryQuery = (season: number) =>
  queryOptions({
    queryKey: ["oddsHistory", season],
    queryFn: () => api.oddsHistory(season),
    staleTime: (q) => (q.state.data?.complete ? Infinity : STALE_MS),
  });

// What-if odds by pick set, so stepping back to an earlier set is instant. While games
// are live, `asOf` (the live scores they were run from) keeps results from going stale.
export const whatIfQuery = (season: number, picks: string, asOf = "") =>
  queryOptions({
    queryKey: ["odds", season, picks, asOf],
    queryFn: () => api.odds(season, picks),
    staleTime: Infinity,
  });
