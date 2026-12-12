import { SiteSignature } from "../../site-signature";
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { CtaAnalytics } from '../../cta-analytics';
import { ResourceForm } from '../../resource-form';
import { SITE_NAME, SITE_URL } from '../../site';
import styles from './page.module.css';
import { BrandLockup } from '../../brand-lockup';
import { BOOK_SAMPLE_READER_PATH } from '../sample-links';

const PAGE_TITLE = 'Free 7-Page TRADE HUSTL3 Book Sample';
const PAGE_DESCRIPTION =
  'Get the free 7-page sample of TRADE HUSTL3: Built by Hustle, Backed by Trades. Enter your email to open the sample in your browser.';

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: '/book/sample' },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: '/book/sample',
    siteName: SITE_NAME,
    type: 'book',
    images: [{
      url: '/optimized/og-book-v3.jpg',
      type: 'image/jpeg',
      width: 800,
      height: 1280,
      alt: 'TRADE HUSTL3: Built by Hustle, Backed by Trades book cover',
    }],
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: ['/optimized/og-book-v3.jpg'],
  },
};

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  '@id': `${SITE_URL}/book/sample#webpage`,
  url: `${SITE_URL}/book/sample`,
  name: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  isPartOf: { '@id': `${SITE_URL}/#website` },
  about: { '@id': `${SITE_URL}/book#book` },
};

export default function BookSamplePage() {
  return (
    <main data-th3-page="" className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <script
        dangerouslySetInnerHTML={{
          __html: `if (window.location.hash === '#read') window.location.replace('${BOOK_SAMPLE_READER_PATH}');`,
        }}
      />
      <CtaAnalytics />

      <header data-th3-bar="" className={styles.header}>
        <Link className={styles.brand} href="/" aria-label="TRADE HUSTL3 home">
          <BrandLockup />
        </Link>
        <nav aria-label="Book sample navigation">
          <Link href="/book">The full book</Link>
          <Link href="/top-10-trades">Top 10 Trades</Link>
          <a data-th3-action="" className={styles.navCta} href="#get-sample">Get 7 pages free</a>
        </nav>
      </header>

      <section className={styles.hero}>
        <div className={styles.coverWrap}>
          <div className={styles.coverGlow} aria-hidden="true" />
          <Image
            className={styles.cover}
            src="/optimized/book-cover-v4.webp"
            alt="TRADE HUSTL3: Built by Hustle, Backed by Trades book cover"
            width={1000}
            height={1600}
            priority
          />
        </div>

        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>FREE 7-PAGE BOOK SAMPLE</p>
          <h1>READ BEFORE<br /><span>YOU BUY.</span></h1>
          <p className={styles.lede}>
            Get the opening seven pages of TRADE <i className="brand-hustl3">HUSTL3</i>, including the cover, opening pages, table of contents, and the beginning of Chapter 1. No purchase required.
          </p>

          <div className={styles.formCard} id="get-sample">
            <p className={styles.formKicker}>Read online</p>
            <h2>Get the 7 pages free.</h2>
            <ResourceForm
              resourceName="free 7-page TRADE HUSTL3 book sample"
              buttonLabel="Email me the 7-page sample"
              ctaId="book-sample"
              ctaLocation="book-sample-campaign"
              metaLeadContentName="book_sample"
              signupInterest="Book 7-Page Sample"
            />
            <p className={styles.consent}>
              No purchase required. By requesting the sample, you agree to receive TRADE <i className="brand-hustl3">HUSTL3</i> book and career updates. Unsubscribe anytime.
            </p>
          </div>
        </div>
      </section>

      <section className={styles.finish}>
        <div>
          <p className={styles.eyebrow}>WHAT HAPPENS NEXT</p>
          <h2>START READING RIGHT AWAY.</h2>
          <p>
            After you submit your email, open the sample right here. We&rsquo;ll also email you the same link. Confirm separately by email to join book and career updates.
          </p>
        </div>
        <Link data-th3-action="" className={styles.primaryButton} href="/book" data-cta="the-book" data-cta-location="book-sample-landing">
          Explore the full book <span aria-hidden="true">→</span>
        </Link>
      </section>

      <SiteSignature />
      <footer data-th3-footer="" className={styles.footer}>
        <Link href="/">TRADE <i className="brand-hustl3">HUSTL3</i> LLC</Link>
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
