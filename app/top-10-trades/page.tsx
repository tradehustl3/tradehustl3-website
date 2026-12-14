import { SiteSignature } from "../site-signature";
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { CtaAnalytics } from '../cta-analytics';
import { ResourceForm } from '../resource-form';
import { SITE_NAME, SITE_URL } from '../site';
import styles from './page.module.css';
import { BrandLockup } from '../brand-lockup';
import { FindYourLaneArticle } from '../editorial-launch';

// Searchers reach this page on "10 trades" and "best trades to get into 2027"
// (Search Console, Nov 15 - Dec 12 2026, average position 8-10), so the title
// leads with that wording. It still describes only what the page gives: a free
// six-page preview with two trade profiles, not the full list of ten. Every
// sitemap page keeps the brand in its title and a description of 160 or fewer
// characters (tests/oct22-audit-rendered.test.mjs).
const PAGE_TITLE = 'Top 10 Trades to Get Into for 2026–2027 | TRADE HUSTL3';
const PAGE_DESCRIPTION =
  'Choosing a trade to get into? Get the free six-page preview of the TRADE HUSTL3 Top 10 Trades 2026–2027 guide, with power-line and HVAC profiles.';

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: '/top-10-trades' },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: '/top-10-trades',
    siteName: SITE_NAME,
    type: 'website',
    images: [
      {
        url: '/optimized/og-trades-guide-v2.jpg',
        type: 'image/jpeg',
        width: 1122,
        height: 1402,
        alt: 'TRADE HUSTL3 Top 10 Trades for 2026–2027 free guide',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: ['/optimized/og-trades-guide-v2.jpg'],
  },
};

const guidePoints = [
  ['Two trade profiles', 'A focused starting point for comparing skilled-trades careers with real entry paths and room to grow.'],
  ['2026–2027 context', 'Current career framing designed to help you think beyond job titles and toward opportunity, training, and earning power.'],
  ['Practical next moves', 'Use the guide to narrow your direction, then take the next step toward a stronger application.'],
];

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  '@id': `${SITE_URL}/top-10-trades#webpage`,
  url: `${SITE_URL}/top-10-trades`,
  name: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  isPartOf: { '@id': `${SITE_URL}/#website` },
  about: {
    '@type': 'CreativeWork',
    name: 'TRADE HUSTL3: 10 High-Opportunity Trades — 2026–2027 Edition',
    description: 'A free six-page skilled-trades guide preview with two trade profiles.',
  },
};

export default function TopTenTradesPage() {
  return (
    <main data-th3-page="" className={styles.page}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <CtaAnalytics />

      <header data-th3-bar="" className={styles.header}>
        <Link className={styles.brand} href="/" aria-label="TRADE HUSTL3 home">
          <BrandLockup />
        </Link>
        <nav className={styles.nav} aria-label="Top 10 Trades page navigation">
          <Link href="/">Home</Link>
          <Link href="/book">The book</Link>
          <Link
            className={styles.navCta}
            href="/book"
            data-cta="buy-the-book"
            data-cta-location="top-10-header"
          >
            Explore the book
          </Link>
        </nav>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>FREE • 6 PAGES • EMAIL DELIVERY</p>
          <h1>
            FIND YOUR NEXT
            <span> TRADE PATH.</span>
          </h1>
          <p className={styles.lede}>
            Get the free <strong>TRADE <i className="brand-hustl3">HUSTL3</i>: 10 High-Opportunity Trades — 2026–2027 Edition</strong> as a free six-page preview with two trade profiles, power-line work and HVAC, plus national pay context and practical next steps.
          </p>

          <div className={styles.formCard} id="get-guide">
            <p className={styles.formKicker}>Open the PDF after signup</p>
            <h2>Get the free PDF.</h2>
            <ResourceForm
              resourceName="Top 10 Trades 2026–2027 guide"
              buttonLabel="Get the free guide preview"
              ctaId="top-10-trades"
              ctaLocation="top-10-campaign-page"
              metaLeadContentName="top_10_trades"
            />
            <p className={styles.consent}>
              No purchase required. Open the PDF after submitting. We’ll also email the link. Confirm separately by email to join career and product updates. Unsubscribe anytime.
            </p>
          </div>
        </div>

        <div className={styles.visual}>
          <div className={styles.visualGlow} aria-hidden="true" />
          <Image
            className={styles.guideImage}
            src="/optimized/top-trades-guide-v1.webp"
            alt="TRADE HUSTL3 Top 10 Trades for 2026–2027 guide artwork"
            width={1200}
            height={1200}
            priority
          />
          <div className={styles.proofStrip} aria-label="Guide delivery details">
            <span><strong>FREE</strong><small>No purchase</small></span>
            <span><strong>6</strong><small>Pages</small></span>
            <span><strong>2</strong><small>Trade profiles</small></span>
          </div>
        </div>
      </section>

      <section className={styles.inside} aria-labelledby="inside-title">
        <div className={styles.sectionHeading}>
          <p>WHAT YOU GET</p>
          <h2 id="inside-title">A QUICKER WAY TO NARROW THE FIELD.</h2>
        </div>
        <div className={styles.pointGrid}>
          {guidePoints.map(([title, copy], index) => (
            <article key={title}>
              <span>0{index + 1}</span>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>

      <FindYourLaneArticle />

      <SiteSignature />
      <footer data-th3-footer="" className={styles.footer}>
        <Link className={styles.footerBrand} href="/">TRADE <i className="brand-hustl3">HUSTL3</i> LLC</Link>
        <p>BUILT BY <i className="brand-hustl3">HUSTL3</i>. BACKED BY TRADES.</p>
        <nav aria-label="Footer links">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/contact">Support</Link>
        </nav>
      </footer>
    </main>
  );
}
