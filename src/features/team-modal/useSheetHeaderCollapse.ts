import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { SCROLL_TIMELINE } from "../../hooks/scrollTimeline";

const VARS = ["--h-d", "--h-end", "--tmh", "--lg-x", "--lg-y", "--lg-k", "--org-x", "--org-y", "--org-k", "--tm-x", "--tm-y"];

// Phone sheet: the franchise header collapses like the masthead. Measure how far (D) and
// where the logo, name and team line end up; the season picker sticks just under the strip
// that stays (--tmh). CSS (team-modal-responsive.css) does the animating.
export function useSheetHeaderCollapse(boxRef: RefObject<HTMLElement | null>, phone: boolean) {
  const end = useRef(90);
  const ro = useRef<ResizeObserver | null>(null);

  const measure = () => {
    const box = boxRef.current;
    if (!box) return;
    const head = box.querySelector<HTMLElement>(".tmod-head");
    if (!head || !phone) { VARS.forEach((v) => box.style.removeProperty(v)); return; }
    head.classList.add("sx-measure");
    const hb = head.getBoundingClientRect();
    const rel = (el: Element | null) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left - hb.left, y: r.top - hb.top, w: r.width, h: r.height };
    };
    const H = head.offsetHeight, lg = rel(head.querySelector(".lg"))!, org = rel(head.querySelector(".tmod-org"))!, tm = rel(head.querySelector(".tmod-team"));
    const orgFs = parseFloat(getComputedStyle(head.querySelector(".tmod-org")!).fontSize);
    const safe = parseFloat(getComputedStyle(head).paddingTop) - 16;
    head.classList.remove("sx-measure");
    const LG = 36, PAD = 8, orgK = Math.min(1, 19.2 / orgFs), textX = lg.x + LG + 10;
    const tmTop = tm ? H - PAD - tm.h : H - PAD;
    const orgTop = tmTop - (tm ? 2 : 0) - org.h * orgK;
    const d = Math.max(0, Math.round(Math.min(orgTop, tmTop - LG + (tm ? tm.h : 0)) - safe - PAD));
    const mid = (d + safe + PAD + H - PAD) / 2;
    const set = (k: string, v: string) => box.style.setProperty(k, v);
    set("--h-d", d + "px"); set("--h-end", Math.max(1, head.offsetTop + d) + "px"); set("--tmh", H - d + "px");
    set("--lg-x", "0px"); set("--lg-y", (mid - LG / 2 - lg.y).toFixed(1) + "px"); set("--lg-k", (LG / lg.w).toFixed(3));
    set("--org-x", (textX - org.x).toFixed(1) + "px"); set("--org-y", (orgTop - org.y).toFixed(1) + "px"); set("--org-k", orgK.toFixed(3));
    if (tm) { set("--tm-x", (textX - tm.x).toFixed(1) + "px"); set("--tm-y", (tmTop - tm.y).toFixed(1) + "px"); }
    end.current = Math.max(1, head.offsetTop + d);
  };
  const measureRef = useRef(measure);
  measureRef.current = measure;

  // Re-observe the header after every render (it is replaced when the pop-up's content changes).
  useLayoutEffect(() => {
    ro.current ??= new ResizeObserver(() => measureRef.current());
    ro.current.disconnect();
    const head = boxRef.current?.querySelector(".tmod-head");
    if (head) ro.current.observe(head);
    else measureRef.current();
  });
  useEffect(() => () => ro.current?.disconnect(), []);
  useEffect(() => measureRef.current(), [phone]);

  // Without scroll timelines, drive the collapse from the sheet's scroll position.
  useEffect(() => {
    const box = boxRef.current;
    if (SCROLL_TIMELINE || !box) return;
    let raf = 0;
    const onScroll = () => {
      raf ||= requestAnimationFrame(() => {
        raf = 0;
        box.style.setProperty("--p", (phone ? Math.min(1, box.scrollTop / end.current) : 0).toFixed(3));
      });
    };
    box.addEventListener("scroll", onScroll, { passive: true });
    return () => { box.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, [boxRef, phone]);
}
