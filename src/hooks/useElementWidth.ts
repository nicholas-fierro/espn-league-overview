import { useLayoutEffect, useRef, useState } from "react";

/**
 * An element's content width in pixels, kept up to date as it resizes (0 until measured).
 * For drawings that lay themselves out in pixels, such as the odds chart's SVG.
 */
export function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}
