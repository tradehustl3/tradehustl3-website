import { Fragment } from "react";
import type { ReactNode } from "react";

/** Format visible brand copy only; keep metadata, form values and URLs as strings. */
export function brandText(text: ReactNode) {
  if (typeof text !== "string" || !/\bHUSTL3\b/i.test(text)) return text;
  return text.split(/(\bHUSTL3\b)/gi).map((part, index) =>
    index % 2 ? <i key={index} className="brand-hustl3">{part}</i> : <Fragment key={index}>{part}</Fragment>,
  );
}
