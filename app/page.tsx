import {Experience,BrandFooter} from './home-experience';
import {homeGuide} from './home-guide';
import { manrope } from './home-fonts';
import './home-experience.css';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CtaAnalytics } from './cta-analytics';
import { RevealHashTarget } from './reveal-hash-target';
import { homeBodyFont, homeDisplayFont } from './home-fonts';
import { SiteHeader } from './site-header';
import { HomeStorefront } from './home-storefront';
import { TurnSkillsIntoOpportunity } from './home-opportunity';
import { HubOutlook } from './home-hub';
import { FindYourLane } from './home-find-your-lane';
import { FirstSteps } from './home-first-steps';
import { HomeNewsletter } from './home-newsletter';
import footerPolish from './home-footer-polish.module.css';
import hubStyles from './home-storefront.module.css';
import { FreeGuides } from './home-free-guides';
import { isToolStoreLive, toolStorePath } from './tools/tool-catalog';
import { KnowYourTrade } from './home-know-your-trade';
import { knowYourTradeMyths, knowYourTradeTrades } from './home-know-your-trade-data';
import { resolveTradeParam, tradePageHref } from './resume-builder/trade-preselect';
import { ResumeBuilderStartAnalytics, ResumeStartClickAnalytics } from './resume-builder/funnel-analytics';
import './resume-builder/rb-foundation.css';
import styles from './home-traffic-director.module.css';
import fi from './home-first-impression.module.css';
import { HOME_DESCRIPTION, HOME_TITLE, HUB_OG_IMAGE, SITE_NAME, SITE_URL, SITE_DESCRIPTION } from './site';


export const metadata: Metadata = {
  title: { absolute: HOME_TITLE },
  description: HOME_DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    url: '/',
    siteName: SITE_NAME,
    locale: 'en_US',
    type: 'website',
    images: [{ url: HUB_OG_IMAGE, type: "image/jpeg", width: 1200, height: 630, alt: 'TRADE HUSTL3 — skilled-trades career and resource hub' }],
  },
  twitter: { card: 'summary_large_image', title: HOME_TITLE, description: HOME_DESCRIPTION, images: [HUB_OG_IMAGE] },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;


/**
 * The hub follows the design scaffold's eight sections (header, first screen,
 * resume, shortcuts, build your kit, books, resources, footer). Section 07,
 * Resources, is the links inside <Experience> followed by these expandable
 * guides and signup forms. Ids inside them stay stable because other pages and
 * redirects link to them: /#resume-start (/resume, /resume-builder, articles,
 * structured data), /#trade-guides (trade landing pages), /#join-the-movement
 * (help bot and /join) and #book-preview (header "Free book sample").
 * RevealHashTarget opens the closed <details> around any of them when a link
 * or the address names it.
 */
function HubResourcesMore() {
  return (
    <div className="home-resources-more" role="group" aria-label="Free guides and signups">
      <details className="home-extra">
        <summary>Free 7-page book sample</summary>
        <HomeStorefront />
      </details>
      <details className="home-extra">
        <summary>How the Resume Builder works: preview, price and protection</summary>
        <TurnSkillsIntoOpportunity />
      </details>
      <details className="home-extra">
        <summary>Explore eight skilled trades</summary>
        <FindYourLane />
        <HubOutlook />
      </details>
      <details id="trade-training" className="home-extra">
        <summary>Find training, apprenticeships &amp; credentials</summary>
        <FirstSteps />
        <KnowYourTrade trades={knowYourTradeTrades()} myths={knowYourTradeMyths()} />
      </details>
      <details className="home-extra">
        <summary>Free guide: Top 10 Trades 2026–2027</summary>
        <FreeGuides />
      </details>
      <details className="home-extra">
        <summary>Join the HUSTL3 email list</summary>
        <HomeNewsletter />
      </details>
    </div>
  );
}

function HubHome() {
  return (
    <>
      <Experience guide={homeGuide()}/>
      <HubResourcesMore />
    </>
  );
}

/** The trade's own page for a `?trade=` visit, with campaign parameters kept. */
function tradeRedirect(params: Record<string, string | string[] | undefined>): string | null {
  const track = resolveTradeParam(typeof params.trade === 'string' ? params.trade : null);
  if (!track) return null;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (key === 'trade' || value === undefined) continue;
    for (const item of Array.isArray(value) ? value : [value]) query.append(key, item);
  }
  const suffix = query.toString();
  return suffix ? `${tradePageHref(track)}?${suffix}` : tradePageHref(track);
}

const homeSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#resume-builder`,
      name: "TRADE HUSTL3 Resume Builder",
      url: `${SITE_URL}/#resume-start`,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description: SITE_DESCRIPTION,
      offers: {
        "@type": "Offer",
        price: "9.99",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
      },
      provider: { "@id": `${SITE_URL}/#organization` },
    },

    {
      "@type": "WebPage",
      "@id": `${SITE_URL}/#webpage`,
      url: SITE_URL,
      name: HOME_TITLE,
      description: HOME_DESCRIPTION,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en-US",
    },

  ],
};

export default async function Home({ searchParams }: { searchParams: SearchParams }) {
  // Older links, ads and emails use /?trade=<slug>. Each trade now has a page of
  // its own, so send them there instead of to a page that lists every trade.
  const tradePage = tradeRedirect(await searchParams);
  if (tradePage) redirect(tradePage);

  return (
    <main className={`${manrope.variable} ${styles.page} ${hubStyles.hubPage}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(homeSchema).replace(/</g, "\\u003c") }} />
      <CtaAnalytics stickyLayout="hub" />
      <RevealHashTarget />
      {/* Hub visits count as a builder start only once the start section is on screen. */}
      <ResumeBuilderStartAnalytics trigger="visible" />
      <ResumeStartClickAnalytics />
      <div id="top" className={`${fi.top} ${homeDisplayFont.variable} ${homeBodyFont.variable}`}>
        <SiteHeader onHome />

        <HubHome />
      </div>

      <footer data-th3-footer="" className={`${styles.footer} ${footerPolish.footerPolish}`} data-site-footer>
        <BrandFooter/>
        <p>BUILT BY <i className="brand-hustl3">HUSTL3</i>. BACKED BY TRADES.<br />TRADE <i className="brand-hustl3">HUSTL3</i> LLC · Atlanta, Georgia · <a href="mailto:support@tradehustl3.com">support@tradehustl3.com</a></p>
        <nav aria-label="Footer links">
          <Link href="/resume-builder/start">Resume Builder</Link>
          <Link href="/resources">Resource Center</Link>
          <Link href="/start-here">Start Here</Link>
          <a href="/start-here/lane-finder">Lane Finder</a>
          <Link href="/pathways/hvac">HVAC Career Path</Link>
          <Link href="/pathways/facilities-maintenance">Maintenance Career Path</Link>
          <Link href="/pathways/electrical">Electrical Career Path</Link>
          <Link href="/pathways/plumbing">Plumbing Career Path</Link>
          <Link href="/pathways/welding">Welding Career Path</Link>
          <Link href="/pathways/construction">Construction Career Path</Link>
          <Link href="/resume-examples">Trade Career Catalog</Link>
          {/* Server-rendered links to pages that the client-side stage picker
              only shows after a click, so crawlers can always reach them. */}
          <Link href="/resume-examples/skilled-trades">Trade Resume Examples</Link>
          <Link href="/resume-examples/maintenance-resume-tips">Maintenance Resume Tips</Link>
          <Link href="/top-10-trades">Top 10 Trades</Link>
          <Link href="/book">The Book</Link>
          <Link href="/educators">For Educators</Link>
          {isToolStoreLive() ? <Link href={toolStorePath()}>Tool Lists</Link> : null}
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/contact">Support</Link>
        </nav>
      </footer>

      {/* Phone-only sticky Resume Builder button. On the hub it starts hidden and
          CtaAnalytics shows it only after the homepage actions, and never while a book
          or other offer section is on screen. */}
      <Link
        href="/resume-builder/start"
        className={`${styles.mobileStickyCta} ${styles.hubStickyCta}`}
        data-analytics-event="cta_click"
        data-location="mobile_sticky"
        data-item="resume_builder"
        aria-hidden="true"
        tabIndex={-1}
      >Free Resume Preview <span aria-hidden="true">→</span></Link>
    </main>
  );
}
