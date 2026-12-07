import { useState } from "react";
import { cssVars } from "../lib/css";
import { initials, logoUrl, teamColor } from "../lib/teams";
import type { TeamLike } from "../types/api";

/** A team's logo, or a monogram in its jersey colour when there's none or it fails to load. */
export function TeamLogo({ team }: { team: Pick<TeamLike, "id" | "name" | "abbrev" | "logo"> }) {
  const url = logoUrl(team);
  const [broken, setBroken] = useState<string | null>(null);
  if (!url || broken === url) {
    return <div className="mono" style={cssVars({ "--c": teamColor(team.id) })}>{initials(team)}</div>;
  }
  return <img loading="lazy" referrerPolicy="no-referrer" alt="" src={url} onError={() => setBroken(url)} />;
}
