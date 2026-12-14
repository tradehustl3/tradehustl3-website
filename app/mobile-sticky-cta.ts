/**
 * Rules for the phone-only sticky action button (homepage "Free Resume Preview",
 * the /book quick-buy bar). CtaAnalytics owns the DOM wiring; the decisions live
 * here so they can be tested without a browser.
 *
 * The button keeps the bottom STICKY_BAND_PX of the viewport (phone safe area
 * included) for itself and stays hidden while a page control rests in that band,
 * so it never sits on top of a link the visitor is about to tap.
 *
 * That "is a control in the band?" check only runs once scrolling has settled.
 * Running it on every scroll frame made the button blink on and off as each link
 * passed through the band, and the floating help launcher jumped up and down
 * with it (Dec 2026 phone report).
 */

/** Height of the bottom band the sticky button keeps clear of page controls. */
export const STICKY_BAND_PX = 96;

/** Controls hugging the screen edge (scrollbars, edge gutters) are not counted. */
export const STICKY_EDGE_PX = 12;

/** Quiet time after the last scroll event before the band is checked again. */
export const SCROLL_SETTLE_MS = 140;

export type ControlBox = Pick<DOMRectReadOnly, "top" | "bottom" | "left" | "right" | "width" | "height">;

/**
 * True when a visible control's box overlaps the reserved bottom band.
 * `viewportBottom` is the visible viewport height (visualViewport on phones).
 */
export function sitsInStickyBand(box: ControlBox, viewportWidth: number, viewportBottom: number): boolean {
  return (
    box.width > 0 &&
    box.height > 0 &&
    box.right > STICKY_EDGE_PX &&
    box.left < viewportWidth - STICKY_EDGE_PX &&
    box.bottom > viewportBottom - STICKY_BAND_PX &&
    box.top < viewportBottom
  );
}

export type StickyCtaState = {
  /** The phone media query matches. */
  isPhone: boolean;
  /** The page's boundary (hero or homepage action group) has scrolled past. */
  pastBoundary: boolean;
  /** The page's own final call to action is on screen. */
  finalCtaVisible: boolean;
  /** An offer section the button must not cover is on screen. */
  exclusionVisible: boolean;
  /** The visitor is typing in a field (the phone keyboard is up). */
  editing: boolean;
  /** At the last scroll rest, a page control sat in the reserved band. */
  bandBlocked: boolean;
};

export function shouldShowStickyCta(state: StickyCtaState): boolean {
  return (
    state.isPhone &&
    state.pastBoundary &&
    !state.finalCtaVisible &&
    !state.exclusionVisible &&
    !state.editing &&
    !state.bandBlocked
  );
}
