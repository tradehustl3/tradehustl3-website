import { SiteSignature } from "../site-signature";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BUILDER_START_HREF } from "../resume-builder/trade-preselect";
import { CtaAnalytics } from "../cta-analytics";
import { SITE_NAME, SITE_URL } from "../site";
import { CATALOG_METRICS } from "./catalog-metrics";
import { CatalogBrowser } from "./catalog-browser";
import { TRADE_CAREER_FAMILIES } from "./trade-career-catalog";
import "../th3-scheme.css";
import styles from "./resume-examples.module.css";
import { BrandLockup } from "../brand-lockup";

const PAGE_PATH = "/resume-examples";
const PAGE_URL = `${SITE_URL}${PAGE_PATH}`;
const PAGE_TITLE = `${CATALOG_METRICS.mappedRoles} Skilled-Trade Job Titles & Resume Tracks | TRADE HUSTL3`;
const PAGE_DESCRIPTION =
  `Browse ${CATALOG_METRICS.mappedRoles} job titles across ${CATALOG_METRICS.careerFamilies} skilled-trade career families, then start a guided TRADE HUSTL3 resume preview for your field.`;

export const metadata: Metadata = {
  title: { absolute: PAGE_TITLE },
  description: PAGE_DESCRIPTION,
  alternates: { canonical: PAGE_PATH },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: PAGE_PATH,
    siteName: SITE_NAME,
    locale: "en_US",
    type: "website",
    images: [{ url: "/optimized/og-resume-v3.jpg", type: "image/jpeg", width: 1200, height: 630, alt: PAGE_TITLE }],
  },
  twitter: {
    card: "summary_large_image",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: ["/optimized/og-resume-v3.jpg"],
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CollectionPage",
      "@id": `${PAGE_URL}#webpage`,
      url: PAGE_URL,
      name: PAGE_TITLE,
      description: PAGE_DESCRIPTION,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en-US",
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${PAGE_URL}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Skilled Trades Resume Catalog", item: PAGE_URL },
      ],
    },
    {
      "@type": "ItemList",
      "@id": `${PAGE_URL}#career-families`,
      name: "TRADE HUSTL3 skilled-trade career families",
      numberOfItems: TRADE_CAREER_FAMILIES.length,
      itemListElement: TRADE_CAREER_FAMILIES.map((family, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: family.name,
        url: `${PAGE_URL}#${family.slug}`,
      })),
    },
  ],
};

export default function ResumeExamplesCatalogPage() {
  return (
    <main data-th3-page="" className={`th3 ${styles.page}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <CtaAnalytics />

      <header data-th3-bar="" className={styles.header}>
        <Link className={styles.brand} href="/" aria-label="TRADE HUSTL3 home">
          <BrandLockup />
        </Link>
        <nav aria-label="Catalog navigation">
          <a href="#career-catalog">Browse careers</a>
          <Link href="/resume-examples/skilled-trades">Detailed examples</Link>
          <Link
            className={`button primary ${styles.headerCta}`} data-th3-action=""
            href={BUILDER_START_HREF}
            data-analytics-event="cta_click"
            data-location="resume_catalog_header"
            data-destination={BUILDER_START_HREF}
            data-item="resume_catalog"
          >
            Build free preview
          </Link>
        </nav>
      </header>

      <section className={`banner ${styles.hero}`} aria-labelledby="page-title">
        <div className={`container ${styles.heroCopy}`}>
          <p className={styles.kicker}>THE SKILLED-TRADES RESUME CATALOG</p>
          <h1 className="headline" id="page-title">Resume examples for <em>your trade</em></h1>
          <p className={styles.heroLead}>
            See how to present your skills, certifications, and hands-on experience.
            Find your trade below, explore a writing guide, or build your own free resume preview.
          </p>
          <div className={styles.heroActions}>
            <Link
              className={`button primary ${styles.primaryCta}`} data-th3-action=""
              href={BUILDER_START_HREF}
              data-analytics-event="cta_click"
              data-location="resume_catalog_hero"
              data-destination={BUILDER_START_HREF}
              data-item="resume_catalog"
            >
              Build my free preview
            </Link>
            <a className={styles.secondaryCta} href="#career-catalog">Find my job title</a>
            <Link
              className={styles.secondaryCta}
              href="/resume-examples/skilled-trades"
              data-analytics-event="cta_click"
              data-location="resume_catalog_hero"
              data-destination="/resume-examples/skilled-trades"
              data-item="skilled_trades_resume_examples"
            >
              See resume examples
            </Link>
          </div>
          <p className={styles.priceNote}>$0 to build and preview · $9.99 one-time to unlock · No subscription</p>
        </div>
        <aside className={`resume ${styles.sample}`} aria-label="Illustrative resume excerpt">
          <p className={styles.sampleLabel}>ILLUSTRATIVE EXAMPLE · USE YOUR OWN EXPERIENCE</p>
          <h2>Your name</h2>
          <p className={styles.sampleRole}>Facilities Maintenance Technician</p>
          <h3>Professional summary</h3>
          <p>Maintenance technician with experience in preventive maintenance, work orders, and building repairs.</p>
          <h3>Core skills</h3>
          <p>Preventive maintenance · Troubleshooting · CMMS · Building repairs</p>
          <h3>Experience</h3>
          <ul>
            <li>Completed preventive maintenance and documented repairs in the work-order system.</li>
            <li>Coordinated with vendors to resolve building service requests.</li>
          </ul>
          <Link href="/resume-examples/skilled-trades">Explore complete resume examples</Link>
        </aside>
      </section>

      <CatalogBrowser />

      <section className={styles.closingCta} aria-labelledby="closing-title">
        <p className={styles.kicker}>YOUR EXPERIENCE IS THE SOURCE</p>
        <h2 id="closing-title">Choose the lane. Show the work. Preview before you pay.</h2>
        <p><i className="brand-hustl3">HUSTL3</i> BOT organizes the tools, systems, licenses, scope, and results you actually provide. It does not give you a borrowed story or made-up numbers.</p>
        <Link
          className={`button primary ${styles.primaryCta}`} data-th3-action=""
          href={BUILDER_START_HREF}
          data-analytics-event="cta_click"
          data-location="resume_catalog_closing"
          data-destination={BUILDER_START_HREF}
          data-item="resume_catalog"
        >
          Start my resume
        </Link>
      </section>

      <SiteSignature />
      <footer data-th3-footer="" className={styles.footer}>
        <div><Image src="/optimized/trade-hustl3-logo.webp" alt="TRADE HUSTL3" width={48} height={48} /><strong>TRADE <i className="brand-hustl3">HUSTL3</i> LLC</strong></div>
        <p>BUILT BY <i className="brand-hustl3">HUSTL3</i>. BACKED BY TRADES.<br />Atlanta, Georgia · <a href="mailto:support@tradehustl3.com">support@tradehustl3.com</a></p>
        <nav aria-label="Footer links">
          <Link href="/">Home</Link>
          <Link href={BUILDER_START_HREF}>Resume Builder</Link>
          <Link href="/top-10-trades">Top 10 Trades</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </nav>
      </footer>
    </main>
  );
}
