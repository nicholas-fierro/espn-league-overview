import type { ReactNode } from "react";

/** A section's title bar: heading, a rule, and an optional note on the right. */
export function SectionHead({ title, aside }: { title: string; aside?: ReactNode }) {
  return (
    <div className="sec-h">
      <h2>{title}</h2>
      <span className="rule"></span>
      {aside != null && <span className="aside">{aside}</span>}
    </div>
  );
}
