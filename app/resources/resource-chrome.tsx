import type { ReactNode } from "react";
import { SiteSignature } from "../site-signature";
import Link from "next/link";
import styles from "./resources.module.css";
import { SiteHeader } from "../site-header";

type Current = "resources" | "certifications" | "start-here" | "pathways" | "educators";

/**
 * Header shared by the Resource Center pages: the homepage header, so every
 * page shows the same logo, colored shortcuts and look. On the Resource
 * Center index, its "Resources" shortcut is marked as the current page.
 */
export function ResourceHeader({ current }: { current: Current }) {
  return <SiteHeader current={current === "resources" ? "/resources" : undefined} />;
}

/** Responsive industrial footer shared by all pages except the homepage. */
export function ResourceFooter({
  joinHref = "/join",
  ctaLocation = "resources_footer",
  builderHref = "/resume-builder/start",
  children,
}: {
  joinHref?: string;
  ctaLocation?: string;
  builderHref?: string;
  children?: ReactNode;
} = {}) {
  return (
    <>
    <SiteSignature />
    <footer data-th3-footer="" className={styles.footer}>
      <div className={styles.footerInner}>
        <div className={styles.footerBrand}>
          <Link href="/" className={styles.footerLogo}>TRADE <i className="brand-hustl3">HUSTL3</i></Link>
          <div className={styles.footerMotto}>ENTER <b>•</b> EARN <b>•</b> ELEVATE</div>
          <p className={styles.footerTag}>BUILT BY <i className="brand-hustl3">HUSTL3</i>. BACKED BY TRADES.</p>
          <p className={styles.footerIntro}>Real trades. Real credentials. Real opportunities.</p>
        </div>
        <div className={styles.footerSectionTitle}>EXPLORE RESOURCES</div>
        <nav className={styles.footerResources} aria-label="Footer resources">
          <Link href="/resources/certifications"><span aria-hidden="true">▣</span>Certifications</Link>
          <Link href="/book"><span aria-hidden="true">▤</span>The Book</Link>
          <Link href="/resume-examples"><span aria-hidden="true">⚒</span>Career Paths</Link>
          <Link href={builderHref}><span aria-hidden="true">▦</span>Resume Builder</Link>
          <Link href="/start-here"><span aria-hidden="true">➜</span>Start Here</Link>
          <Link href="/educators"><span aria-hidden="true">✎</span>For Educators</Link>
        </nav>
        <Link className={styles.footerMovement} href={joinHref} data-analytics-event="cta_click" data-location={ctaLocation} data-destination={joinHref} data-item="join_the_hustl3">JOIN THE <i className="brand-hustl3">HUSTL3</i> <span aria-hidden="true">→</span></Link>
        <p className={styles.footerContact}>Have a question? <a href="mailto:support@tradehustl3.com">Email TRADE <i className="brand-hustl3">HUSTL3</i></a></p>
        <div className={styles.footerDisclosure}>
          <span aria-hidden="true">✓</span>
          <p>Our guides cite official sources and show when they were last checked. Partners and sponsors never edit guide content.</p>
        </div>
        <nav className={styles.footerLegal} aria-label="Footer legal and support">
          <Link href="/resources">Resource Center</Link>
          {children}
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/contact">Support</Link>
        </nav>
        <p className={styles.footerCopyright}>© {new Date().getFullYear()} TRADE <i className="brand-hustl3">HUSTL3</i> LLC · Atlanta, Georgia</p>
      </div>
    </footer>
    </>
  );
}
