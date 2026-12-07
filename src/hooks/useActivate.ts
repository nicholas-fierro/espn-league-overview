import type { KeyboardEvent, MouseEvent } from "react";

/**
 * Props that make a non-button element act like one: clickable, focusable, and opened
 * with Enter or Space. Use a real <button> where the markup allows it.
 */
export function activateProps(onActivate: () => void) {
  return {
    role: "button" as const,
    tabIndex: 0,
    onClick: (_e: MouseEvent) => onActivate(),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      onActivate();
    },
  };
}
