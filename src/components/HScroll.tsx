import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { prefersReducedMotion } from "../hooks/useMediaQuery";
import { cx } from "../lib/css";
import { Chevron } from "./icons";

/**
 * Sideways scroller (season cards, game-log weeks): the track hides its scrollbar and an
 * arrow (over a fade) shows on each side while there's more that way. Styles: hscroll.css.
 */
export function HScroll({
  className, trackClassName, trackAs: Track = "div", trackLabel, prevLabel, nextLabel, trackRef, rootRef, children,
}: {
  className?: string;
  trackClassName?: string;
  trackAs?: "div" | "nav";
  trackLabel?: string;
  prevLabel: string;
  nextLabel: string;
  trackRef?: RefObject<HTMLElement | null>;
  rootRef?: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  const ownRef = useRef<HTMLElement | null>(null);
  const ref = trackRef ?? ownRef;
  const [edges, setEdges] = useState({ prev: false, next: false });

  const update = useCallback(() => {
    const t = ref.current;
    if (!t) return;
    const prev = t.scrollLeft > 2, next = t.scrollLeft + t.clientWidth < t.scrollWidth - 2;
    setEdges((e) => (e.prev === prev && e.next === next ? e : { prev, next }));
  }, [ref]);

  useEffect(() => {
    const t = ref.current;
    if (!t) return;
    update();
    const ro = new ResizeObserver(update);
    ro.observe(t);
    for (const c of t.children) ro.observe(c);
    addEventListener("resize", update);
    return () => {
      ro.disconnect();
      removeEventListener("resize", update);
    };
  });

  const step = (dir: number) => {
    const t = ref.current;
    t?.scrollBy({ left: dir * t.clientWidth * 0.8, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  };

  return (
    <div ref={rootRef} className={cx(className, "hscroll", edges.prev && "can-prev", edges.next && "can-next")}>
      <button type="button" className="hs-btn prev" tabIndex={-1} aria-label={prevLabel} onClick={() => step(-1)}><Chevron dir="left" /></button>
      <Track className={cx(trackClassName, "hs-track")} aria-label={trackLabel} ref={ref as RefObject<HTMLDivElement>} onScroll={update}>
        {children}
      </Track>
      <button type="button" className="hs-btn next" tabIndex={-1} aria-label={nextLabel} onClick={() => step(1)}><Chevron dir="right" /></button>
    </div>
  );
}

/** Scroll an item to the middle of its track without moving the page. */
export function centerInTrack(el: HTMLElement | null | undefined, smooth = false) {
  const t = el?.closest<HTMLElement>(".hs-track");
  if (!el || !t) return;
  t.scrollTo({ left: el.offsetLeft - (t.clientWidth - el.offsetWidth) / 2, behavior: smooth && !prefersReducedMotion() ? "smooth" : "auto" });
}
