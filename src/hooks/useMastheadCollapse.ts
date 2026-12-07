import { useEffect, type RefObject } from "react";
import { SCROLL_TIMELINE } from "./scrollTimeline";

// Sticky masthead: measure how far it collapses (D: the part that scrolls away) and where
// the title ends up; CSS (masthead.css) does the animating. See the comment there.
// barRef is the part that stays (tabs, views, season strip). Also publishes the height of the
// stuck masthead as --mast-stuck on the root, so jump links can scroll clear of it.
export function useMastheadCollapse(
  mastRef: RefObject<HTMLElement | null>,
  titleRef: RefObject<HTMLElement | null>,
  barRef: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    const mast = mastRef.current, title = titleRef.current, bar = barRef.current;
    if (!mast || !title || !bar) return;
    let end = 140;
    let raf = 0;
    const check = () => {
      raf = 0;
      if (!SCROLL_TIMELINE) mast.style.setProperty("--p", Math.min(1, Math.max(0, scrollY / end)).toFixed(3));
    };
    const measure = () => {
      mast.classList.add("sx-measure");
      const m = mast.getBoundingClientRect(), t = title.getBoundingClientRect(), sw = bar.getBoundingClientRect();
      const k = Math.min(1, (1.6 * parseFloat(getComputedStyle(document.documentElement).fontSize)) / parseFloat(getComputedStyle(title).fontSize));
      mast.classList.remove("sx-measure");
      const main = mast.parentElement!;
      const top0 = main.getBoundingClientRect().top + scrollY + parseFloat(getComputedStyle(main).paddingTop);
      const d = Math.max(0, Math.round(sw.top - m.top - 8 - t.height * k - 10));
      end = Math.max(1, top0 + d);
      mast.style.setProperty("--mast-d", d + "px");
      mast.style.setProperty("--mast-end", end + "px");
      mast.style.setProperty("--t-y", (d + 10 - (t.top - m.top)).toFixed(1) + "px");
      mast.style.setProperty("--t-k", k.toFixed(3));
      document.documentElement.style.setProperty("--mast-stuck", Math.round(m.height - d) + "px");
      check();
    };
    const onScroll = () => { raf ||= requestAnimationFrame(check); };
    if (!SCROLL_TIMELINE) addEventListener("scroll", onScroll, { passive: true });
    const ro = new ResizeObserver(measure);
    ro.observe(mast);
    let alive = true;
    document.fonts?.ready.then(() => alive && measure());
    return () => {
      alive = false;
      ro.disconnect();
      removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [mastRef, titleRef, barRef]);
}
