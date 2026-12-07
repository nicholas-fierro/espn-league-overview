import type { ReactNode } from "react";
import { BracketIcon, CupIcon, ListIcon, ShieldIcon } from "../../components/icons";
import { RouteLink } from "../../components/RouteLink";
import { TeamLogo } from "../../components/TeamLogo";
import { cx } from "../../lib/css";
import { TAB_HOME, type Tab } from "../../lib/routes";
import { useMyTeam } from "../../state/MyTeamContext";

const TABS: { tab: Tab; label: string; icon: () => ReactNode }[] = [
  { tab: "playoffs", label: "Playoffs", icon: BracketIcon },
  { tab: "standings", label: "Standings", icon: ListIcon },
  { tab: "history", label: "History", icon: CupIcon },
  { tab: "team", label: "My team", icon: ShieldIcon },
];

/**
 * The four tabs. "pills": in the masthead on wider screens. "bar": the fixed bottom tab bar
 * on phones. CSS shows one or the other (tabs.css). My team's icon is your team's logo.
 */
export function MainTabs({ active, variant }: { active: Tab; variant: "pills" | "bar" }) {
  const { team } = useMyTeam();
  return (
    <nav className={cx("tabs", variant === "bar" ? "tabbar" : "tabpills")} aria-label="Main">
      {TABS.map(({ tab, label, icon: Icon }) => (
        <RouteLink key={tab} to={TAB_HOME[tab]} className={cx("tab", tab === active && "on")} aria-current={tab === active ? "page" : undefined}>
          {tab === "team" && team ? <span className="tl"><TeamLogo team={team} /></span> : variant === "bar" ? <Icon /> : null}
          <span className="tx">{label}</span>
        </RouteLink>
      ))}
    </nav>
  );
}
