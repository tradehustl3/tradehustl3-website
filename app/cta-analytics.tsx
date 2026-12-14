"use client";

import { useEffect } from "react";
import { readCampaignAttribution } from "./campaign-attribution";
import { trackNavigationEvent } from "./meta-pixel";
import { SCROLL_SETTLE_MS, shouldShowStickyCta, sitsInStickyBand } from "./mobile-sticky-cta";

/**
 * Fires centralized GA4 + Meta navigation events. Homepage cards use
 * select_content; buttons and text links use cta_click.
 *
 * Also keeps the mobile sticky CTA out of the hero so visitors never see
 * the header CTA, hero CTA, and sticky CTA stacked together. The sticky CTA
 * appears only after the hero has been scrolled past and hides again when
 * the final CTA is visible. The rules themselves live in ./mobile-sticky-cta.
 */
export function CtaAnalytics({ stickyLayout = "default" }: { stickyLayout?: "default" | "hub" | "campaign" } = {}) {
  useEffect(() => {
    function onClick(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      const el = target?.closest<HTMLElement>("[data-analytics-event], [data-cta]");
      if (!el) return;

      if (el.getAttribute("href") === "#book-preview") {
        requestAnimationFrame(() => document.querySelector<HTMLInputElement>("#book-preview input[type=email]")?.focus({ preventScroll: true }));
      }
      const taggedEvent = el.dataset.analyticsEvent;
      const eventName = taggedEvent === "select_content" || taggedEvent === "resource_open" ? taggedEvent : "cta_click";
      const destination = el.dataset.destination || el.getAttribute("href") || "unknown";
      const location = el.dataset.location || el.dataset.ctaLocation || "unknown";
      const item = el.dataset.item || el.dataset.cta;
      const offerPlacement = location.startsWith("homepage_") || (stickyLayout === "hub" && ["sticky_header", "mobile_sticky"].includes(location));
      const params = {
        location,
        destination,
        item,
        ...(offerPlacement || taggedEvent === "resource_open"
          ? { offer_id: location === "homepage_book_formats" ? "the_book" : item, placement: location }
          : readCampaignAttribution()),
      };
      trackNavigationEvent(eventName, params);
    }

    document.addEventListener("click", onClick, { capture: true });

    // Primary offer impressions require half of the control to be visible for a second.
    // The hidden book form is mounted from the start and observed when revealed.
    const viewTimers = new Map<Element, ReturnType<typeof setTimeout>>();
    const viewed = new Set<string>();
    const viewObserver = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const timer = viewTimers.get(entry.target);
        if (timer) clearTimeout(timer);
        viewTimers.delete(entry.target);
        if (!entry.isIntersecting || entry.intersectionRatio < 0.5) continue;
        const element = entry.target as HTMLElement;
        const item = element.dataset.item || "unknown";
        const location = element.dataset.location || element.dataset.ctaLocation || "unknown";
        const key = `${item}:${location}`;
        if (viewed.has(key)) continue;
        viewTimers.set(element, setTimeout(() => {
          viewTimers.delete(element);
          if (viewed.has(key) || !element.isConnected || document.visibilityState !== "visible") return;
          const sent = trackNavigationEvent("cta_view", {
            item, location, offer_id: item, placement: location,
            destination: element.dataset.destination || element.getAttribute("href") || "unknown",
          });
          if (sent) viewed.add(key);
        }, 1000));
      }
    }, { threshold: [0, 0.5] });
    document.querySelectorAll('[data-primary-cta="true"]').forEach(element => viewObserver?.observe(element));
    const refreshViewTimers = () => {
      viewTimers.forEach(clearTimeout);
      viewTimers.clear();
      if (document.visibilityState === "visible") {
        document.querySelectorAll('[data-primary-cta="true"]').forEach(element => {
          viewObserver?.unobserve(element);
          viewObserver?.observe(element);
        });
      }
    };
    document.addEventListener("visibilitychange", refreshViewTimers);
    const cleanupViews = () => {
      document.removeEventListener("visibilitychange", refreshViewTimers);
      viewObserver?.disconnect();
      viewTimers.forEach(clearTimeout);
    };

    const stickyCta = document.querySelector<HTMLElement>('[data-location="mobile_sticky"]');
    const hero = document.getElementById("top");
    const finalCta = document.querySelector<HTMLElement>('[aria-labelledby="final-cta-title"]');
    const stickyBoundary = stickyLayout === "hub" ? document.getElementById("homepage-help") : hero;
    const stickyExclusions = stickyLayout === "hub"
      // The inline bot closes the first-screen action group. Keep other offers unobstructed.
      ? document.querySelectorAll<HTMLElement>('#book, #book-preview, .aftercv, #free-guides form, #resume-quick-start, [aria-labelledby="book-next-move"], #opportunity, #resume-start, #join-the-movement')
      : [];
    const visibleExclusions = new Set<Element>();
    const mobileQuery = window.matchMedia("(max-width: 720px)");

    let heroPassed = false;
    let finalCtaVisible = false;
    // Whether a page control sat in the reserved bottom band at the last scroll
    // rest. Checked only when scrolling settles (see refreshBandBlocked), never
    // per frame: a per-frame check made the button blink as each link passed.
    let bandBlocked = false;

    const syncStickyCta = () => {
      if (!stickyCta) return;
      const editing = document.activeElement?.matches("input, textarea, select, [contenteditable=true]") ?? false;
      const shouldShow = shouldShowStickyCta({
        isPhone: mobileQuery.matches,
        pastBoundary: heroPassed,
        finalCtaVisible,
        exclusionVisible: visibleExclusions.size > 0,
        editing,
        bandBlocked,
      });
      const nextDisplay = shouldShow ? "flex" : "none";
      // Only touch the DOM on a real change, so observers and scroll frames that
      // agree with the current state cost nothing and restart no transitions.
      if (stickyCta.style.display === nextDisplay) return;
      stickyCta.style.display = nextDisplay;
      stickyCta.setAttribute("aria-hidden", shouldShow ? "false" : "true");
      // A hidden control must not take keyboard focus. The /book bar is a plain
      // container: its own links tab normally and display:none removes them.
      if (stickyCta.matches("a[href], button")) stickyCta.tabIndex = shouldShow ? 0 : -1;
      // Lets other fixed elements (the help launcher) step out of the button's way.
      if (shouldShow) document.documentElement.dataset.mobileSticky = "shown";
      else delete document.documentElement.dataset.mobileSticky;
    };

    // Also protect controls outside the named offer sections (path cards,
    // footer links, newly revealed forms). Reserve the bottom band including
    // the phone safe area; hidden elements have no layout rectangle.
    const refreshBandBlocked = () => {
      if (!stickyCta || !mobileQuery.matches) {
        bandBlocked = false;
        return;
      }
      const viewportBottom = window.visualViewport?.height ?? window.innerHeight;
      bandBlocked = Array.from(document.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary")).some((control) => {
        // The sticky element's own links (the /book bar holds two) never block it:
        // counting them hid the bar on every frame it showed, then showed it again.
        // The floating help launcher moves up above the sticky button whenever the
        // button shows (see help-bot.module.css), so it never blocks the button.
        if (stickyCta.contains(control) || control.closest('[aria-hidden="true"], [hidden], [data-floating-help]')) return false;
        return sitsInStickyBand(control.getBoundingClientRect(), window.innerWidth, viewportBottom);
      });
    };

    const settle = () => {
      refreshBandBlocked();
      syncStickyCta();
    };

    settle();
    if (!stickyCta || typeof IntersectionObserver === "undefined") {
      return () => {
        cleanupViews();
        document.removeEventListener("click", onClick, { capture: true });
      };
    }

    // Read the boundary's real position rather than trusting the last observer
    // entry: a jump back to the top (e.g. the #top logo link) can move a boundary
    // that sits below the first screen from "above" to "below" without ever
    // intersecting, so no observer callback fires and the button would stay up.
    const updateHeroPassed = () => {
      const wasPassed = heroPassed;
      heroPassed = stickyBoundary ? stickyBoundary.getBoundingClientRect().bottom <= 62 : false;
      // Check the band once at the moment the boundary is passed, so the button
      // can appear right away instead of waiting for the scroll to stop.
      if (heroPassed && !wasPassed) refreshBandBlocked();
      syncStickyCta();
    };
    const heroObserver = stickyBoundary
      ? new IntersectionObserver(updateHeroPassed, { threshold: 0, rootMargin: "-62px 0px 0px 0px" })
      : null;

    if (stickyBoundary && heroObserver) heroObserver.observe(stickyBoundary);
    let scrollFrame = 0;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    const settleSoon = () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, SCROLL_SETTLE_MS);
    };
    const onScroll = () => {
      // The band is checked again once the page stops moving; until then the
      // button keeps its last settled state instead of blinking per link.
      settleSoon();
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        updateHeroPassed();
      });
    };
    const onScrollEnd = () => {
      clearTimeout(settleTimer);
      settle();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    // Browsers with scrollend settle at once; the timer covers the rest (older iOS Safari).
    window.addEventListener("scrollend", onScrollEnd);
    // The phone address bar and keyboard change the visible height without a scroll.
    window.visualViewport?.addEventListener("resize", settleSoon);
    window.addEventListener("resize", settleSoon);

    const finalCtaObserver = finalCta
      ? new IntersectionObserver(
          ([entry]) => {
            finalCtaVisible = entry.isIntersecting;
            syncStickyCta();
          },
          { threshold: 0.08 },
        )
      : null;

    if (finalCta && finalCtaObserver) finalCtaObserver.observe(finalCta);

    const exclusionObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visibleExclusions.add(entry.target);
        else visibleExclusions.delete(entry.target);
      }
      syncStickyCta();
    });
    for (const element of stickyExclusions) exclusionObserver.observe(element);

    // Focus can reveal a form or bring up the keyboard: settle against the new layout.
    const onFocusChange = () => queueMicrotask(settle);
    mobileQuery.addEventListener("change", settle);
    document.addEventListener("focusin", onFocusChange);
    document.addEventListener("focusout", onFocusChange);

    return () => {
      cleanupViews();
      document.removeEventListener("click", onClick, { capture: true });
      heroObserver?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("scrollend", onScrollEnd);
      window.visualViewport?.removeEventListener("resize", settleSoon);
      window.removeEventListener("resize", settleSoon);
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      clearTimeout(settleTimer);
      finalCtaObserver?.disconnect();
      exclusionObserver.disconnect();
      mobileQuery.removeEventListener("change", settle);
      document.removeEventListener("focusin", onFocusChange);
      document.removeEventListener("focusout", onFocusChange);
      delete document.documentElement.dataset.mobileSticky;
    };
  }, [stickyLayout]);

  return null;
}
