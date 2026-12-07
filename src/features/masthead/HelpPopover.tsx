import { useEffect, useRef, useState, type ReactNode } from "react";

/** The "?" next to the status line; closes on Escape or a click anywhere outside it. */
export function HelpPopover({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pop = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!pop.current?.contains(t) && !btn.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div className="help">
      <button ref={btn} className="help-btn" aria-expanded={open} aria-controls="help-pop" title="How this season's standings work" onClick={() => setOpen((o) => !o)}>?</button>
      <div ref={pop} id="help-pop" className="help-pop" role="dialog" aria-label="How this season's standings work" hidden={!open}>
        <div>{children}</div>
      </div>
    </div>
  );
}
