import { useSyncExternalStore } from "react";
import { HOME, parsePath, routePath, type Route } from "../lib/routes";

// A small path router: the route is the URL's pathname (routes.ts). Moving between tabs and
// views pushes history entries, so the back button walks back through them.
const CHANGE = "routechange";

let cached: { path: string; route: Route } | null = null;
function read(): Route {
  const path = location.pathname;
  if (cached?.path !== path) cached = { path, route: parsePath(path) ?? HOME };
  return cached.route;
}

function subscribe(cb: () => void) {
  addEventListener("popstate", cb);
  addEventListener(CHANGE, cb);
  return () => {
    removeEventListener("popstate", cb);
    removeEventListener(CHANGE, cb);
  };
}

/** The route on screen; re-renders when it changes. Unknown paths read as Playoffs › Bracket. */
export function useRoute() {
  return useSyncExternalStore(subscribe, read);
}

/** Go to a route (a new history entry, or replacing this one). */
export function navigate(to: Route | string, { replace = false } = {}) {
  const path = typeof to === "string" ? to : routePath(to);
  if (path === location.pathname && !location.search) return;
  history[replace ? "replaceState" : "pushState"](null, "", path);
  dispatchEvent(new Event(CHANGE));
  // A new page starts at the top; a replaced URL (a fallback) keeps its place.
  if (!replace) scrollTo({ top: 0 });
}
