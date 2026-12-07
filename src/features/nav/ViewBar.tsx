import { RouteLink } from "../../components/RouteLink";
import { routePath, type Route, type ViewLink } from "../../lib/routes";

/** The views inside a tab: a row of buttons under the masthead, the one on screen filled in chalk. */
export function ViewBar({ views, route }: { views: ViewLink[]; route: Route }) {
  if (views.length < 2) return null;
  const here = routePath(route);
  return (
    <nav className="views" aria-label="Views">
      {views.map((v) => {
        const on = routePath(v.route) === here;
        return <RouteLink key={v.label} to={v.route} className={on ? "on" : undefined} aria-current={on ? "page" : undefined}>{v.label}</RouteLink>;
      })}
    </nav>
  );
}
