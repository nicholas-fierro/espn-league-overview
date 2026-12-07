import type { CSSProperties } from "react";

/** Inline style with CSS custom properties: cssVars({ "--c": "#fff" }). */
export const cssVars = (vars: Record<`--${string}`, string | number | undefined>) => vars as CSSProperties;

/** Join class names, skipping falsy ones. */
export const cx = (...names: (string | number | false | null | undefined)[]) => names.filter(Boolean).join(" ");
