import { SiteSignature } from "../site-signature";
import Link from "next/link";
import styles from "./resources.module.css";
import { BrandLockup } from "../brand-lockup";

type Current = "resources" | "certifications" | "start-here" | "pathways" | "educators";

/** Header shared by the Resource Center pages. */
export function ResourceHeader({ current }: { current: Current }) {
  return (
    <header data-th3-bar="" className={styles.header}>
      <div className={styles.headerInner}>
        <Link className={styles.brand} href="/" aria-label="TRADE HUSTL3 home">
          <BrandLockup />
        </Link>
        <nav className={styles.nav} aria-label="Resource Center navigation">
          <Link className={styles.navLink} href="/start-here" aria-current={current === "start-here" ? "page" : undefined}>Start Here</Link>
          <Link className={styles.navLink} href="/resources" aria-current={current === "resources" ? "page" : undefined}>Resource Center</Link>
          <Link className={styles.navLink} href="/resume-examples">Explore Trades</Link>
          <Link className={styles.navLink} href="/resources/certifications" aria-current={current === "certifications" ? "page" : undefined}>Certifications &amp; Licenses</Link>
          <Link className={styles.navLink} href="/book">The Book</Link>
          <Link
            data-th3-action="" className={styles.navCta}
            href="/resume-builder/start"
            data-analytics-event="cta_click"
            data-location={`${current}_header`}
            data-destination="/resume-builder/start"
            data-item="resume_builder"
          >
            Resume Builder
          </Link>
        </nav>
      </div>
    </header>
  );
}

/** Responsive industrial footer shared by resource and community pages. */
export function ResourceFooter({
  joinHref = "/join",
  ctaLocation = "resources_footer",
}: { joinHref?: string; ctaLocation?: string } = {}) {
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
          <Link href="/resume-builder/start"><span aria-hidden="true">▦</span>Resume Builder</Link>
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
