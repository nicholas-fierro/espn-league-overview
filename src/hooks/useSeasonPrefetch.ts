import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { leagueQuery } from "../api/queries";

// After the current season loads, fetch History's seasons one at a time while the browser
// is idle, nearest first, so opening a season is instant.
export function useSeasonPrefetch(ready: boolean, season: number, years: number[]) {
  const qc = useQueryClient();
  const started = useRef(false);
  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    const todo = years
      .filter((y) => !qc.getQueryData(leagueQuery(y).queryKey))
      .sort((a, b) => Math.abs(a - season) - Math.abs(b - season));
    const idle: (fn: () => void) => void = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 200));
    const next = () => {
      const y = todo.shift();
      if (y == null) return;
      if (qc.getQueryData(leagueQuery(y).queryKey)) return next();
      idle(() => qc.fetchQuery(leagueQuery(y)).catch(() => {}).then(next));
    };
    next();
  }, [ready, season, years, qc]);
}
