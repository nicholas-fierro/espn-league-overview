// Browsers with CSS scroll timelines run the collapsing headers off the main thread;
// the rest get a --p custom property (0..1) from a scroll listener.
export const SCROLL_TIMELINE = typeof CSS !== "undefined" && CSS.supports("animation-timeline: scroll()");
