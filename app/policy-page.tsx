import { SiteSignature } from "./site-signature";
import Link from "next/link";
import { BUILDER_START_HREF } from "./resume-builder/trade-preselect";
import type { ReactNode } from "react";
import "./page-shell.css";
import { BrandLockup } from "./brand-lockup";

export const LEGAL_UPDATED = "September 24, 2026";
export const SUPPORT_EMAIL = "support@tradehustl3.com";

export function PolicyPage({
  eyebrow,
  title,
  summary,
  children,
  showUpdated = true,
  updated = LEGAL_UPDATED,
}: {
  eyebrow: string;
  title: string;
  summary: string;
  children: ReactNode;
  /** Legal pages show their revision date; non-policy pages (e.g. /subscribed) opt out. */
  showUpdated?: boolean;
  /** Set when this page's wording changed later than the shared legal revision date. */
  updated?: string;
}) {
  return (
    <main data-th3-page="" className="policy-page">
      <header data-th3-bar="" className="policy-header">
        <Link className="policy-brand" href="/" aria-label="TRADE HUSTL3 home"><BrandLockup size="sm" /></Link>
        <nav aria-label="Policy navigation">
          <Link href="/book">The Book</Link>
          <Link href={BUILDER_START_HREF}>Resume Builder</Link>
          <Link href="/contact">Support</Link>
        </nav>
      </header>

      <section className="policy-hero">
        <p className="section-label">/ {eyebrow}</p>
        <h1>{title}</h1>
        <p>{summary}</p>
        {showUpdated ? <small>Last updated {updated}</small> : null}
      </section>

      <article className="policy-content">{children}</article>

      <SiteSignature />
      <footer data-th3-footer="" className="policy-footer">
        <div><strong>TRADE <i className="brand-hustl3">HUSTL3</i> LLC</strong><p>Atlanta, Georgia · BUILT BY <i className="brand-hustl3">HUSTL3</i>. BACKED BY TRADES.</p></div>
        <div className="policy-footer-links">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/resume-builder/refund-policy">Resume refunds</Link>
          <Link href="/book/refund-policy">eBook policy</Link>
          <Link href="/data-deletion">Data requests</Link>
          <Link href="/resume-builder/ai-disclosure">AI disclosure</Link>
          <Link href="/help">Help and FAQ</Link>
          <Link href="/contact">Support</Link>
        </div>
        <small>© 2026 TRADE <i className="brand-hustl3">HUSTL3</i> LLC. All grit reserved.</small>
      </footer>
    </main>
  );
}

export function PolicySection({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return <section id={id}><h2>{title}</h2>{children}</section>;
}
