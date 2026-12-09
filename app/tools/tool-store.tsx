import type { Metadata } from "next";
import Link from "next/link";
import { BrandLockup } from "../brand-lockup";
import { CtaAnalytics } from "../cta-analytics";
import { SITE_NAME, SITE_URL } from "../site";
import { ToolRail, ToolSilhouette } from "../tool-silhouettes";
import {
  AMAZON_DISCLOSURE,
  TOOL_STORE_TRADES,
  TOOL_TIERS,
  amazonProductUrl,
  isToolStoreLive,
  isTradeLive,
  picksFor,
  toolStorePath,
  toolStoreTrade,
  type ToolPick,
  type ToolPlacement,
  type ToolStoreTradeSlug,
} from "./tool-catalog";
import styles from "./tool-store.module.css";

const HUB_TITLE = "Skilled-Trades Tool Lists by Career Stage | TRADE HUSTL3";
const HUB_DESCRIPTION =
  "Trade tool lists picked by a working HVAC and facilities maintenance tech: the day-one starter kit, tools that grow your skills, and pro gear.";

/** Not indexed until a list is live, so search engines never store an empty store. */
function storeRobots(live: boolean): Metadata["robots"] {
  return live ? undefined : { index: false, follow: true };
}

export function toolStoreHubMetadata(): Metadata {
  return {
    title: { absolute: HUB_TITLE },
    description: HUB_DESCRIPTION,
    alternates: { canonical: toolStorePath() },
    robots: storeRobots(isToolStoreLive()),
    openGraph: { title: HUB_TITLE, description: HUB_DESCRIPTION, url: toolStorePath(), siteName: SITE_NAME, type: "website" },
  };
}

export function toolStoreTradeMetadata(slug: ToolStoreTradeSlug): Metadata {
  const trade = toolStoreTrade(slug);
  return {
    title: { absolute: trade.pageTitle },
    description: trade.description,
    alternates: { canonical: toolStorePath(slug) },
    robots: storeRobots(isTradeLive(slug)),
    openGraph: { title: trade.pageTitle, description: trade.description, url: toolStorePath(slug), siteName: SITE_NAME, type: "website" },
  };
}

function StoreHeader() {
  return (
    <header className={styles.header}>
      <Link className={styles.brand} href="/" aria-label="TRADE HUSTL3 home">
        <BrandLockup />
      </Link>
      <nav className={styles.nav} aria-label="Tool store navigation">
        <Link href="/">Home</Link>
        <Link href={toolStorePath()}>Tool lists</Link>
        <Link className={styles.navCta} href="/book" data-cta="the-book" data-cta-location="tools_header">The book</Link>
      </nav>
    </header>
  );
}

function Disclosure() {
  return (
    <p className={styles.disclosure}>
      {AMAZON_DISCLOSURE} Buying through these links costs you nothing extra and helps keep TRADE <i className="brand-hustl3">HUSTL3</i>’s free guides free. We never show prices here because they change; Amazon shows the current price.
    </p>
  );
}

function StoreFooter() {
  return (
    <footer className={styles.footer}>
      <Link className={styles.footerBrand} href="/">TRADE <i className="brand-hustl3">HUSTL3</i> LLC</Link>
      <p>BUILT BY <i className="brand-hustl3">HUSTL3</i>. BACKED BY TRADES.</p>
      <nav aria-label="Footer links">
        <Link href="/resources">Resource Center</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/contact">Support</Link>
      </nav>
    </footer>
  );
}

function PickCard({ pick, placement, location }: { pick: ToolPick; placement: ToolPlacement; location: string }) {
  return (
    <article className={styles.pick}>
      <ToolSilhouette name={pick.silhouette} size={56} className={styles.pickArt} />
      <h4>{pick.name}</h4>
      <p className={styles.whoFor}>{pick.whoFor}</p>
      <p className={styles.why}><strong>Why Mr. <i className="brand-hustl3">HUSTL3</i> picks it:</strong> {pick.why}</p>
      <a
        className={styles.buy}
        href={amazonProductUrl(pick.asin, placement)}
        target="_blank"
        rel="sponsored nofollow noopener noreferrer"
        data-analytics-event="cta_click"
        data-location={location}
        data-item={pick.id}
        data-destination="amazon"
      >
        Check price on Amazon <span aria-hidden="true">↗</span>
      </a>
    </article>
  );
}

function TierSection({ trade, tier }: { trade: ToolStoreTradeSlug; tier: (typeof TOOL_TIERS)[number] }) {
  const picks = picksFor(trade, tier.id);
  return (
    <section className={styles.tier} data-tier={tier.id} aria-labelledby={`tier-${tier.id}`}>
      <div className={styles.tierHeading}>
        <p className={styles.tierLabel}>{tier.label}</p>
        <h3 id={`tier-${tier.id}`}>{tier.question}</h3>
        <p>{tier.summary}</p>
      </div>
      <div className={styles.pickGrid}>
        {picks.map((pick) => (
          <PickCard key={pick.id} pick={pick} placement="tools_trade_page" location={`tools_${trade}_${tier.id}`} />
        ))}
      </div>
    </section>
  );
}

function ListInProgress() {
  return (
    <div className={styles.inProgress} role="status">
      <h2>This list is being finalized.</h2>
      <p>Every tool here is hand-picked and checked by a working tech before it goes up. While you wait, start with what gets you hired.</p>
      <div className={styles.inProgressLinks}>
        <Link href="/resume-builder/start" data-analytics-event="cta_click" data-location="tools_in_progress" data-item="resume_builder">Build a free resume preview</Link>
        <Link href="/resources" data-analytics-event="cta_click" data-location="tools_in_progress" data-item="resource_center">Explore the Resource Center</Link>
      </div>
    </div>
  );
}

export function ToolStoreHub() {
  const live = isToolStoreLive();
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${SITE_URL}${toolStorePath()}#webpage`,
    url: `${SITE_URL}${toolStorePath()}`,
    name: HUB_TITLE,
    description: HUB_DESCRIPTION,
    isPartOf: { "@id": `${SITE_URL}/#website` },
  };
  return (
    <main className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <CtaAnalytics />
      <StoreHeader />
      <section className={styles.hero}>
        <p className={styles.eyebrow}>ENTER • EARN • ELEVATE</p>
        <h1>Tools that earn <span>their spot in the bag.</span></h1>
        <p className={styles.lede}>Tool lists picked by a working HVAC and facilities maintenance tech with 10+ years in the field. Pick your trade, then buy for the stage you’re in. No fluff, no 50-item lists.</p>
      </section>
      <ToolRail />
      <section className={styles.trades} aria-labelledby="trades-title">
        <h2 id="trades-title">Pick your trade</h2>
        <div className={styles.tradeGrid}>
          {TOOL_STORE_TRADES.map((trade) => {
            const tradeLive = isTradeLive(trade.slug);
            return (
              <Link
                key={trade.slug}
                className={styles.tradeCard}
                href={toolStorePath(trade.slug)}
                data-analytics-event="cta_click"
                data-location="tools_hub_trades"
                data-item={`tools_${trade.slug}`}
              >
                <strong>{trade.name}</strong>
                <span>{tradeLive ? "See the list" : "List coming soon"} <span aria-hidden="true">→</span></span>
              </Link>
            );
          })}
        </div>
      </section>
      <section className={styles.how} aria-labelledby="how-title">
        <h2 id="how-title">Buy for the stage you’re in</h2>
        <ol className={styles.tierList}>
          {TOOL_TIERS.map((tier) => (
            <li key={tier.id}>
              <b>{tier.label}</b>
              <span>{tier.question}</span>
              <small>{tier.summary}</small>
            </li>
          ))}
        </ol>
      </section>
      {live ? <Disclosure /> : <ListInProgress />}
      <StoreFooter />
    </main>
  );
}

export function ToolStoreTradePage({ slug }: { slug: ToolStoreTradeSlug }) {
  const trade = toolStoreTrade(slug);
  const live = isTradeLive(slug);
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${SITE_URL}${toolStorePath(slug)}#webpage`,
    url: `${SITE_URL}${toolStorePath(slug)}`,
    name: trade.pageTitle,
    description: trade.description,
    isPartOf: { "@id": `${SITE_URL}/#website` },
  };
  return (
    <main className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <CtaAnalytics />
      <StoreHeader />
      <section className={styles.hero}>
        <p className={styles.eyebrow}><Link href={toolStorePath()}>Tool lists</Link> / {trade.name}</p>
        <h1>{trade.headline}</h1>
        <p className={styles.lede}>{trade.intro}</p>
      </section>
      {live ? (
        <>
          <Disclosure />
          {TOOL_TIERS.map((tier) => <TierSection key={tier.id} trade={slug} tier={tier} />)}
        </>
      ) : (
        <ListInProgress />
      )}
      <StoreFooter />
    </main>
  );
}

