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
  ["Shop", "/shop"],
  ["Resume Builder", "/resume-builder/start"],
  ["Tools", "/tools"],
  ["Find Your Lane", "#lane-title"],
  ["Resources", "/resources"],
] as const;

/** One underline follows the hovered or keyboard-focused navigation link. */
export function HomeNavigation({ campaign = false }: { campaign?: boolean }) {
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
    setAccent({ x: bounds.left - parent.left, y: bounds.bottom - parent.top - 4, width: bounds.width, color });
  }

  return (
    <nav className={campaign ? styles.nav : `${styles.nav} ${styles.hubNav}`} aria-label="Primary navigation">
      <div
        className={styles.navLinks}
        ref={group}
        data-tracking={accent !== null}
        onPointerOver={(event) => follow(event.target)}
        onPointerLeave={() => follow(document.activeElement)}
        onFocus={(event) => follow(event.target)}
        onBlur={(event) => follow(event.relatedTarget)}
      >
        {(campaign ? CAMPAIGN_LINKS : HUB_LINKS).map(([label, href]) => href === "/resume-builder/start"
          ? <Link key={href} className={styles.navLink} href={href} data-analytics-event="cta_click"
              data-location="header_nav" data-item="resume_builder">{label}</Link>
          : <Link key={href} className={styles.navLink} href={href}>{label}</Link>)}
        {!campaign ? (
          <details className={styles.moreNav}>
            <summary>More</summary>
            <div className={styles.moreNavMenu}>
              <Link href="/tools" onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}>Tools</Link>
              <Link href="#lane-title" onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}>Find Your Lane</Link>
              <Link href="/resources" onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}>Resources</Link>
            </div>
          </details>
        ) : null}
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
        <ConversionCta href="#book-preview" variant="secondary" className={styles.hubSampleLink} data-analytics-event="cta_click"
          data-location="sticky_header" data-item="book_sample">Free book sample</ConversionCta>
      )}
    </nav>
  );
}
