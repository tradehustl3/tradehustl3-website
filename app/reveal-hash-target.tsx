"use client";

import { useEffect } from "react";

/**
 * Homepage sections that are folded inside <details> are not rendered, so a
 * plain anchor such as "#book-preview", "#trade-guides" or "/#resume-start"
 * cannot scroll to them and the click looks dead. This opens every closed
 * <details> around the target, then scrolls to it. It runs for same-page link
 * clicks and for a hash in the address on arrival (for example the /resume
 * redirect to /#resume-start).
 */

type FoldableNode = {
  tagName?: string;
  open?: boolean;
  parentElement: FoldableNode | null;
};

/** Opens every closed <details> that contains the node. Returns how many it opened. */
export function openCollapsedAncestors(node: FoldableNode): number {
  let opened = 0;
  for (let current = node.parentElement; current; current = current.parentElement) {
    if (current.tagName?.toUpperCase() === "DETAILS" && !current.open) {
      current.open = true;
      opened += 1;
    }
  }
  return opened;
}

/**
 * Returns the element id a link points to when the link stays on the current
 * page (same origin, path and query), or null when it leaves the page.
 */
export function samePageHashId(href: string, currentUrl: string): string | null {
  let target: URL;
  let current: URL;
  try {
    target = new URL(href, currentUrl);
    current = new URL(currentUrl);
  } catch {
    return null;
  }
  if (target.origin !== current.origin || target.pathname !== current.pathname || target.search !== current.search) {
    return null;
  }
  const raw = target.hash.slice(1);
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function RevealHashTarget() {
  useEffect(() => {
    const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    function reveal(id: string) {
      const target = document.getElementById(id);
      if (!target) return;
      // Visible targets keep the browser's own anchor scroll.
      if (openCollapsedAncestors(target) === 0) return;
      requestAnimationFrame(() => target.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" }));
    }

    function onClick(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.target && link.target !== "_self") return;
      const id = samePageHashId(link.getAttribute("href") ?? "", window.location.href);
      if (id) reveal(id);
    }

    function fromAddress() {
      const id = samePageHashId(window.location.hash, window.location.href);
      if (id) reveal(id);
    }

    // Capture phase: open the section before the link's own scroll runs.
    document.addEventListener("click", onClick, { capture: true });
    window.addEventListener("hashchange", fromAddress);
    fromAddress();
    return () => {
      document.removeEventListener("click", onClick, { capture: true });
      window.removeEventListener("hashchange", fromAddress);
    };
  }, []);

  return null;
}
