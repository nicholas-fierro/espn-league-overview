import { useCallback, useState } from "react";

// The season shown, kept in ?season= (replaceState: switching seasons adds no history).
export function useSeasonParam() {
  const [season, setSeasonState] = useState(() => Number(new URLSearchParams(location.search).get("season")) || new Date().getFullYear());
  const setSeason = useCallback((y: number) => {
    const params = new URLSearchParams(location.search);
    params.set("season", String(y));
    history.replaceState(null, "", "?" + params);
    setSeasonState(y);
  }, []);
  return [season, setSeason] as const;
}

/** Every season the picker offers, newest first. */
export function seasonYears(first: number) {
  const out: number[] = [];
  for (let y = new Date().getFullYear(); y >= first; y--) out.push(y);
  return out;
}
