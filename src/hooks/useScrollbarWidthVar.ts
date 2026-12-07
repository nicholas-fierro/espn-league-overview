import { useEffect } from "react";

// 100vw counts the vertical scrollbar; the sticky header bar subtracts --sbw so the page
// never scrolls sideways.
export function useScrollbarWidthVar() {
  useEffect(() => {
    const root = document.documentElement;
    const set = () => root.style.setProperty("--sbw", innerWidth - root.clientWidth + "px");
    set();
    addEventListener("resize", set);
    const ro = new ResizeObserver(set);
    ro.observe(document.body);
    return () => {
      removeEventListener("resize", set);
      ro.disconnect();
    };
  }, []);
}
