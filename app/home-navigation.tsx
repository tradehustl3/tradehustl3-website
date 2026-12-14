"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import styles from "./home-first-impression.module.css";
import { ConversionCta } from "./conversion-cta";

const CAMPAIGN_LINKS = [
  ["Explore Trades", "/resume-examples"],
  ["Certifications", "/resources/certifications"],
  ["Resources", "/resources"],
  ["The Book", "/book"],
] as const;

// The Resume Builder link goes straight to the builder entry page, so it is
// reachable from the phone header without scrolling to the resume section.
const HUB_LINKS = [
  ["The Book", "/book"],
  ["Resume Builder", "/resume-builder/start"],
  ["Tools", "#tools"],
  ["Find Your Lane", "#trade-guides"],
  ["Resources", "/resources"],
] as const;

/**
 * On any other page the homepage's in-page shortcuts (#tools, #trade-guides,
 * #book-preview) must point back at the homepage.
 */
function hubHref(href: string, onHome: boolean): string {
  return !onHome && href.startsWith("#") ? `/${href}` : href;
}

/**
 * One underline follows the hovered or keyboard-focused navigation link.
 * `onHome` is false when the header is used on another page (see SiteHeader);
 * `current` marks the link for the section the page belongs to.
 */
export function HomeNavigation({
  campaign = false,
  onHome = true,
  current,
}: {
  campaign?: boolean;
  onHome?: boolean;
  current?: string;
}) {
  const group = useRef<HTMLDivElement>(null);
  const [accent, setAccent] = useState<{ x: number; y: number; width: number; color: string } | null>(null);

  function follow(target: EventTarget | null) {
    const link = target instanceof Element ? target.closest("a") : null;
    if (!link || !group.current?.contains(link)) {
      setAccent(null);
      return;
    }
    const parent = group.current.getBoundingClientRect();
    const bounds = link.getBoundingClientRect();
    const color = getComputedStyle(link).getPropertyValue("--nav-link-accent").trim();
    // On small phones the link row scrolls sideways; the underline lives inside it.
    const x = bounds.left - parent.left + group.current.scrollLeft;
    setAccent({ x, y: bounds.bottom - parent.top - 4, width: bounds.width, color });
  }

  return (
    <nav data-site-nav="" className={campaign ? styles.nav : `${styles.nav} ${styles.hubNav}`} aria-label="Primary navigation">
      <div
        className={styles.navLinks}
        ref={group}
        data-tracking={accent !== null}
        onPointerOver={(event) => follow(event.target)}
        onPointerLeave={() => follow(document.activeElement)}
        onFocus={(event) => follow(event.target)}
        onBlur={(event) => follow(event.relatedTarget)}
      >
        {(campaign ? CAMPAIGN_LINKS : HUB_LINKS).map(([label, href]) => {
          const ariaCurrent = current === href ? "page" : undefined;
          return href === "/resume-builder/start"
            ? <Link key={href} className={styles.navLink} href={href} aria-current={ariaCurrent} data-analytics-event="cta_click"
                data-location="header_nav" data-item="resume_builder">{label}</Link>
            : <Link key={href} className={styles.navLink} href={hubHref(href, onHome)} aria-current={ariaCurrent}>{label}</Link>;
        })}
        <span
          className={styles.navIndicator}
          aria-hidden="true"
          style={{
            width: accent?.width ?? 0,
            transform: `translate(${accent?.x ?? 0}px, ${accent?.y ?? 0}px)`,
            opacity: accent ? 1 : 0,
            backgroundColor: accent?.color || undefined,
          }}
        />
      </div>
      {campaign ? (
        <Link href="#resume-start" className={styles.headerCta} data-analytics-event="cta_click"
          data-location="sticky_header" data-item="resume_builder">Build my free preview</Link>
      ) : (
        <ConversionCta href={hubHref("#book-preview", onHome)} variant="secondary" className={styles.hubSampleLink} data-analytics-event="cta_click"
          data-location="sticky_header" data-item="book_sample">Free book sample</ConversionCta>
      )}
    </nav>
  );
}
