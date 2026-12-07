import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { ClinchStatus, LeagueSeason, SeedTeam, StandingsTeam, TeamId } from "../types/api";

// The season on screen, plus lookups most components need. Provided by SeasonPage so
// tiles and table cells deep in the tree don't need these passed down.
export interface SeasonView {
  data: LeagueSeason;
  byId: Map<TeamId, StandingsTeam>;
  /** Playoff teams: how they got in (division, record, points) and any tiebreak. */
  viaById: Map<TeamId, SeedTeam>;
  /** The team being shamed in last place, if any. */
  lastId: TeamId | null;
  clinchOf: (id: TeamId) => ClinchStatus | null;
}

const Ctx = createContext<SeasonView | null>(null);

export function SeasonProvider({ data, children }: { data: LeagueSeason; children: ReactNode }) {
  const value = useMemo<SeasonView>(() => ({
    data,
    byId: new Map(data.overall.map((t) => [t.id, t])),
    viaById: new Map(data.seeds.map((t) => [t.id, t])),
    lastId: data.lastPlace?.id ?? null,
    clinchOf: (id) => data.clinch?.status?.[id] ?? null,
  }), [data]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSeasonView() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSeasonView outside SeasonProvider");
  return v;
}
