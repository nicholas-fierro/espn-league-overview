import { useLayoutEffect, useState, type RefObject } from "react";
import type { Bracket } from "../../types/api";

export interface Wire { d: string; hot: boolean }

// Elbow connectors between rounds, measured from the laid-out tiles (data-m on a match,
// data-k on a tile slot). Also slides each wild-card column so its game lines up with the
// semifinal slot its winner goes to. Re-measures on resize and once fonts load.
export function useBracketWires(rootRef: RefObject<HTMLElement | null>, b: Bracket) {
  const [wires, setWires] = useState<Wire[]>([]);

  useLayoutEffect(() => {
    const draw = () => {
      const root = rootRef.current;
      if (!root) return;
      let extra = 0;
      for (const side of ["l", "r"]) {
        const col = root.querySelector(`[data-m="${side}w"]`)?.closest<HTMLElement>(".col");
        const slot = root.querySelector(`[data-k="${side}sb"]`);
        if (!col || !slot) continue;
        col.style.transform = "";
        const m = col.querySelector(".match")!.getBoundingClientRect(), q = slot.getBoundingClientRect();
        const dy = q.top + q.height / 2 - (m.top + m.height / 2);
        col.style.transform = `translateY(${dy}px)`;
        extra = Math.max(extra, dy);
      }
      root.style.marginBottom = `${Math.max(0, extra)}px`; // margin, not padding: padding would shift the centered columns
      const box = root.getBoundingClientRect();
      const r = (sel: string) => {
        const el = root.querySelector(sel);
        if (!el) return null;
        const q = el.getBoundingClientRect();
        return { l: q.left - box.left, r: q.right - box.left, y: q.top - box.top + q.height / 2 };
      };
      const moved = (m: Bracket["final"]) => m.teams.some((t) => t?.advanced === true);
      const out: Wire[] = [];
      const link = (from: ReturnType<typeof r>, to: ReturnType<typeof r>, side: "L" | "R", hot: boolean) => {
        if (!from || !to) return;
        const x1 = side === "L" ? from.r : from.l, x2 = side === "L" ? to.l : to.r, mx = (x1 + x2) / 2;
        out.push({ d: `M${x1} ${from.y}H${mx}V${to.y}H${x2}`, hot });
      };
      link(r('[data-m="lw"]'), r('[data-k="lsb"]'), "L", moved(b.left.wildcard));
      link(r('[data-m="rw"]'), r('[data-k="rsb"]'), "R", moved(b.right.wildcard));
      link(r('[data-m="ls"]'), r('[data-k="fa"]'), "L", moved(b.left.semifinal));
      link(r('[data-m="rs"]'), r('[data-k="fb"]'), "R", moved(b.right.semifinal));
      setWires((prev) => (JSON.stringify(prev) === JSON.stringify(out) ? prev : out));
    };

    draw();
    const raf = requestAnimationFrame(draw);
    let alive = true;
    document.fonts?.ready.then(() => alive && draw());
    let t = 0;
    const onResize = () => { clearTimeout(t); t = window.setTimeout(draw, 80); };
    addEventListener("resize", onResize);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      clearTimeout(t);
      removeEventListener("resize", onResize);
    };
  }, [rootRef, b]);

  return wires;
}
