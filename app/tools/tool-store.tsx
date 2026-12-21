import { CatalogBrowser } from "./catalog-browser";
import { SiteSignature } from "../site-signature";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CtaAnalytics } from "../cta-analytics";
import { homeBodyFont, homeDisplayFont } from "../home-fonts";
import { HUB_OG_IMAGE, SITE_NAME, SITE_URL } from "../site";
import { ToolSilhouette, type ToolName } from "../tool-silhouettes";
import {
  AMAZON_DISCLOSURE, TOOL_STORE_TRADES, TOOL_TIERS, amazonProductUrl, approvedPicks, publishablePicks,
  isTradeLive, picksFor, reviewPicksFor, toolCatalogReviewEnabled, toolStorePath, toolStoreTrade,
  type ToolPick, type ToolPlacement, type ToolStoreTradeSlug,
} from "./tool-catalog";
import styles from "./tool-store.module.css";

const HUB_TITLE = "Tool Picks for the Skilled Trades | TRADE HUSTL3";
const HUB_DESCRIPTION = "Explore tools for 14 skilled-trade categories, organized by Enter, Earn, and Elevate, with practical product details and direct retailer links.";
const shareImages = [{ url: HUB_OG_IMAGE, type: "image/jpeg", width: 1200, height: 630, alt: SITE_NAME }];
const pageClassName = [styles.page, homeBodyFont.variable, homeDisplayFont.variable].join(" ");

/** Product recommendations stay out of search until the owner approves a complete list. */
function storeRobots(live: boolean): Metadata["robots"] {
  return live ? undefined : { index: false, follow: true };
}
export function toolStoreHubMetadata(): Metadata {
  return {
    title: { absolute: HUB_TITLE }, description: HUB_DESCRIPTION,
    alternates: { canonical: toolStorePath() }, robots: storeRobots(!toolCatalogReviewEnabled()),
    openGraph: { title: HUB_TITLE, description: HUB_DESCRIPTION, url: toolStorePath(), siteName: SITE_NAME, type: "website", images: shareImages },
    twitter: { card: "summary_large_image", images: [HUB_OG_IMAGE] },
  };
}
export function toolStoreTradeMetadata(slug: ToolStoreTradeSlug): Metadata {
  const trade = toolStoreTrade(slug);
  return {
    title: { absolute: trade.pageTitle }, description: trade.description,
    alternates: { canonical: toolStorePath(slug) }, robots: storeRobots(isTradeLive(slug) && !toolCatalogReviewEnabled()),
    openGraph: { title: trade.pageTitle, description: trade.description, url: toolStorePath(slug), siteName: SITE_NAME, type: "website", images: shareImages },
    twitter: { card: "summary_large_image", images: [HUB_OG_IMAGE] },
  };
}

function StoreHeader() {
  return (
    <header data-th3-bar="" className={styles.header}><div className={styles.headerInner}>
      <Link className={styles.brand} href="/" aria-label="TRADE HUSTL3 home">
        <Image src="/optimized/th3-logo-header.webp" alt="" width={124} height={80} priority />
        <span>Tools for<br />the trades</span>
      </Link>
      <nav className={styles.nav} aria-label="Tool store navigation">
        <Link href={toolStorePath()}>Tool picks</Link>
        <Link href="/book" data-cta="the-book" data-cta-location="tools_header">The book</Link>
        <Link data-th3-action="" className={styles.navCta} href="/resume-builder/start" data-cta="resume_builder" data-cta-location="tools_header">Free resume preview</Link>
      </nav>
    </div></header>
  );
}
function Disclosure({ live }: { live: boolean }) {
  return (
    <aside className={styles.disclosure} id="affiliate-disclosure" aria-label="About our tool recommendations">
      <strong>Clear recommendations. Clear relationships.</strong>
      <p>{live ? AMAZON_DISCLOSURE + " Retailers handle payment, shipping, and returns. " : "Specific product picks are being reviewed. These free checklists help you plan your kit today. "}When affiliate links are available, we may earn a commission from qualifying purchases at no extra cost to you.</p>
    </aside>
  );
}
function StoreFooter() {
  return (
    <>
    <SiteSignature />
    <footer data-th3-footer="" className={styles.footer}>
      <div className={styles.footerInner}>
        <div><Link className={styles.footerBrand} href="/">TRADE <i className="brand-hustl3">HUSTL3</i></Link><p>Built by Hustle, Backed by Trades</p><span>ENTER • EARN • ELEVATE</span></div>
        <nav aria-label="Footer links">
          <Link href="/book">Book &amp; Teacher’s Guide</Link><Link href="/resources">Free career resources</Link>
          <Link href="/tools#affiliate-disclosure">Affiliate disclosure</Link><Link href="/contact">Support</Link>
          <Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link>
        </nav>
      </div>
      <p className={styles.legal}>TRADE <i className="brand-hustl3">HUSTL3</i> LLC · Built for the people who build, maintain, repair, and move America</p>
    </footer>
    </>
  );
}
function PickCard({ pick, placement, location, review = false }: { pick: ToolPick; placement: ToolPlacement; location: string; review?: boolean }) {
  const href = amazonProductUrl(pick.asin, placement);
  const analytics = { "data-analytics-event": "cta_click", "data-location": location, "data-item": pick.id, "data-destination": "amazon" };
  return (
    <article data-th3-card="" className={[styles.pick, !pick.image && styles.textPick].filter(Boolean).join(" ")} data-product-id={pick.id}>
      {pick.image && <a className={styles.productPhoto} href={href} target="_blank" rel="sponsored nofollow noopener noreferrer" aria-label={`View ${pick.name} on Amazon`} {...analytics}>
        <Image src={pick.image.src} alt={pick.image.alt} width={pick.image.width} height={pick.image.height} sizes="(max-width: 760px) 90vw, 540px" />
      </a>}
      <div className={styles.productCopy}>
        {review && <p className={styles.pickStatus}>{pick.approvedOn ? "Your selected pick" : "Proposed pick"}</p>}
        {(pick.brand || pick.model) && <p className={styles.productModel}>{[pick.brand, pick.model].filter(Boolean).join(" / ")}</p>}
        <h3><a href={href} target="_blank" rel="sponsored nofollow noopener noreferrer" {...analytics}>{pick.name}</a></h3>
        <p className={styles.whoFor}>{pick.whoFor}</p>
        {pick.features && <ul className={styles.productFeatures} aria-label="Product features">{pick.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>}
        <p className={styles.why}>{pick.why}</p>
        <a data-th3-action="" className={styles.primaryButton} href={href} target="_blank" rel="sponsored nofollow noopener noreferrer" {...analytics}>Check price on Amazon</a>
        <p className={styles.productRetailer}>Paid link · Opens in a new tab</p>
      </div>
    </article>
  );
}
function FeaturedTools({ review = false }: { review?: boolean }) {
  const picks = review ? approvedPicks() : publishablePicks();
  return (
    <section className={styles.featured} id="tool-picks" aria-labelledby="picks-title">
      <div className={styles.sectionHeading}>
        <div><p className={styles.eyebrow}>SELECTED FOR THE WORK</p><h2 id="picks-title">Find tools that fit your next step.</h2></div>
        <p>See the tool. Know its purpose. <br />Check the current price at the retailer.</p>
      </div>
      <p className={styles.affiliateNote}>{AMAZON_DISCLOSURE} <a href="#affiliate-disclosure">About our links</a></p>
      <CatalogBrowser products={picks.map((pick) => ({
        id: pick.id, name: pick.name, brand: pick.brand, model: pick.model,
        purpose: pick.why, whoFor: pick.whoFor, features: pick.features ?? [],
        href: amazonProductUrl(pick.asin, "tools_hub"), placements: pick.placements,
        grade: pick.toolGrade?.approvedOn ? pick.toolGrade.value : undefined,
        image: pick.image?.publicationApprovedOn && pick.image.permissionSource ? pick.image : undefined,
      }))} trades={TOOL_STORE_TRADES.map(({ slug, name }) => ({ slug, name }))} stages={TOOL_TIERS} />
      <div className={styles.bookBridge}>
        <Image src="/optimized/book-cover-v4.webp" alt="TRADE HUSTL3 book cover" width={44} height={66} />
        <div><strong>Build the skills behind the tools.</strong><p>Take the next step with the TRADE HUSTL3 book. No tool purchase needed.</p></div>
        <Link href="/book" data-analytics-event="cta_click" data-location="tools_featured_book" data-item="the_book">Explore the book <span aria-hidden="true">→</span></Link>
      </div>
    </section>
  );
}
function TierSection({ trade, tier, review = false }: { trade: ToolStoreTradeSlug; tier: (typeof TOOL_TIERS)[number]; review?: boolean }) {
  const picks = review ? reviewPicksFor(trade, tier.id) : picksFor(trade, tier.id, publishablePicks());
  return (
    <section className={styles.tier} id={`stage-${tier.id}`} data-tier={tier.id} aria-labelledby={`tier-${tier.id}`}>
      <div className={styles.tierHeading}><p className={styles.eyebrow}>{tier.label}</p><h2 id={`tier-${tier.id}`}>{tier.question}</h2><p>{tier.summary}</p></div>
      <div className={styles.pickGrid}>{picks.map((pick) => <PickCard key={pick.id} pick={pick} placement="tools_trade_page" location={`tools_${trade}_${tier.id}`} review={review} />)}</div>
    </section>
  );
}

const STARTER_ITEMS = [
  { name: "Tape measure", purpose: "Check dimensions before you cut, fit, or install." },
  { name: "Multi-bit screwdriver", purpose: "Keep common fastener sizes close at hand." },
  { name: "Tool bag", purpose: "Keep the tools you use organized and easy to carry." },
  { name: "Headlamp", purpose: "Light the work while keeping both hands free." },
  { name: "Notebook & pencil", purpose: "Write down measurements, part numbers, and job notes." },
] as const;

function StarterChecklist({ trade }: { trade?: ToolStoreTradeSlug }) {
  const items = trade ? toolStoreTrade(trade).checklist : STARTER_ITEMS;
  return (
    <section className={styles.starter} id="starter-kit" aria-labelledby="starter-title">
      <div className={styles.sectionCopy}>
        <p className={styles.eyebrow}>YOUR FIRST TOOL BAG</p><h2 id="starter-title">Start with <br />the essentials.</h2>
        <p>A practical starting point for many service roles. Check off what you already have, then compare the gaps with your school or employer’s list.</p>
        <p className={styles.note}>Your role sets the requirements. Confirm which tools and protective equipment your employer provides before you spend.</p>
      </div>
      <fieldset className={styles.checklist}>
        <legend>Check what’s already in your kit</legend>
        {items.map((item, index) => <div className={styles.checkItem} key={item.name}><input id={`starter-tool-${index}`} type="checkbox" name="starter-tools" value={item.name} /><label htmlFor={`starter-tool-${index}`}>{item.name}<span>{item.purpose}</span></label></div>)}
        <p className={styles.checklistHint}>Use this checklist while you browse. Your selections reset when the page reloads.</p>
      </fieldset>
    </section>
  );
}
function NextMove() {
  return (
    <section className={styles.nextMove} aria-labelledby="next-title">
      <div className={styles.bookArt}>
        <Image src="/optimized/book-cover-v4.webp" alt="TRADE HUSTL3 book by Zachary Ellis" width={300} height={450} />
        <Image src="/optimized/teachers-guide-cover-v1.webp" alt="TRADE HUSTL3 Teacher’s Guide" width={300} height={388} />
      </div>
      <div className={styles.nextCopy}>
        <p className={styles.eyebrow}>THE TOOLS. THE KNOWLEDGE. THE NEXT MOVE.</p><h2 id="next-title">Put a plan <br />behind the hustle.</h2>
        <p>Explore the TRADE <i className="brand-hustl3">HUSTL3</i> book and Teacher’s Guide. Then turn your real skills and experience into a resume built for the trades.</p>
        <Link data-th3-action="" className={styles.primaryButton} href="/book" data-analytics-event="cta_click" data-location="tools_next_move" data-item="the_book" data-primary-cta="true">Explore the book &amp; Teacher’s Guide</Link>
        <Link className={styles.lightButton} href="/resume-builder/start" data-analytics-event="cta_click" data-location="tools_next_move" data-item="resume_builder">Start my free resume preview</Link>
        <p className={styles.previewNote}>See your resume preview free · $9.99 one-time to unlock</p>
      </div>
    </section>
  );
}
function Stages() {
  const icons: readonly ToolName[] = ["tape", "multimeter", "gauge"];
  return (
    <section className={styles.how} id="career-stages" aria-labelledby="how-title">
      <div className={styles.sectionCopy}><p className={styles.eyebrow}>ENTER • EARN • ELEVATE</p><h2 id="how-title">Grow your kit <br />with your skills.</h2><p>You don’t need every tool on day one. Buy for the work you do now, then build as your responsibilities grow.</p></div>
      <ol className={styles.tierList}>{TOOL_TIERS.map((tier, index) => <li key={tier.id}><span className={styles.stageArt}><ToolSilhouette name={icons[index]} size={36} /></span><div><b>{tier.label}</b><h3>{tier.question}</h3><p>{tier.summary}</p></div></li>)}</ol>
    </section>
  );
}

export function ToolStoreHub() {
  const review = toolCatalogReviewEnabled();
  const live = publishablePicks().length > 0;
  const structuredData = {
    "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${SITE_URL}${toolStorePath()}#webpage`,
    url: `${SITE_URL}${toolStorePath()}`, name: HUB_TITLE, description: HUB_DESCRIPTION, isPartOf: { "@id": `${SITE_URL}/#website` },
  };
  return (
    <main data-th3-page="" className={pageClassName}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} /><CtaAnalytics />
      <a href="#trades" className={styles.skipLink}>Skip to trade categories</a><StoreHeader />
      {review && <p className={styles.catalogReview}>Catalog preview · 27 products approved · 14 trades · Product photos in progress</p>}
      <section className={styles.hero} aria-labelledby="tools-title">
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>TRADE <i className="brand-hustl3">HUSTL3</i> / TOOL GUIDE</p>
          <h1 id="tools-title">Build your kit.<span>Build your future.</span></h1>
          <p className={styles.lede}>Tools with a purpose for trade-school students. Compare your trade, career stage and tool grade, then choose what belongs in your kit.</p>
          <div className={styles.heroActions}>
            <a data-th3-action="" className={styles.primaryButton} href="#trades" data-cta="find_tools" data-cta-location="tools_hero" data-primary-cta="true">Find tools for my trade</a>
            <a className={styles.secondaryButton} href={live || review ? "#tool-picks" : "#starter-kit"} data-cta="trade_guides" data-cta-location="tools_hero">{live || review ? "Explore the starter essentials" : "Start my tool checklist"}</a>
          </div>
          <p className={styles.experience}><strong>Built from field experience</strong><span>By Zachary Ellis · 10+ years in HVAC &amp; facilities maintenance</span></p>
        </div>
        <figure className={styles.heroVisual}>
          <Image src="/optimized/tools-field-guide.webp" alt="Red hard hat, tool belt, tape measure, and hand tools" width={1200} height={800} priority sizes="(max-width: 760px) 100vw, 50vw" />
          <figcaption><span>BRING THE HUSTLE</span><strong>Build the skills.<br />Carry the right tools.</strong></figcaption>
        </figure>
      </section>
      <nav className={styles.quickNav} aria-label="Explore the tool guide">
        {live ? <a href="#tool-picks">Explore the picks<span>Real products. Direct links.</span></a> : <a href="#career-stages">Know your stage<span>Enter · Earn · Elevate</span></a>}
        <a href="#trades">Find your trade<span>Tools that fit your work</span></a>
        <a href="#next-title">Plan your next move<span>The book &amp; Teacher’s Guide</span></a>
      </nav>
      <FeaturedTools review={review} />
      <section className={styles.trades} id="trades" aria-labelledby="trades-title">
        <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>14 TRADES. THREE STAGES.</p><h2 id="trades-title">Gear up for your lane.</h2></div><p>Choose your trade. <br />Start with Enter, then build toward Earn and Elevate.</p></div>
        <div className={styles.tradeGrid}>{TOOL_STORE_TRADES.map((trade) => (
          <Link key={trade.slug} data-th3-card="" className={styles.tradeCard} href={toolStorePath(trade.slug)} data-analytics-event="cta_click" data-location="tools_hub_trades" data-item={`tools_${trade.slug}`}>
            <ToolSilhouette name={trade.icon} size={150} className={styles.tradeArt} />
            <span className={styles.tradeKicker}>{trade.focus}</span>
            <h3>{trade.name}</h3>
            <ul className={styles.tradeStages}>{TOOL_TIERS.map((tier) => {
              const picks = review ? reviewPicksFor(trade.slug, tier.id) : picksFor(trade.slug, tier.id);
              return <li key={tier.id}><b>{tier.label}</b><span>{picks[0]?.name ?? tier.question}</span></li>;
            })}</ul>
            <span className={styles.tradeLink}>{review || isTradeLive(trade.slug) ? "Explore all three stages" : "Explore the starter guide"} <span aria-hidden="true">→</span></span>
          </Link>
        ))}</div>
      </section>
      <Stages /><StarterChecklist /><NextMove />
      <section className={styles.faq} aria-labelledby="faq-title">
        <div><p className={styles.eyebrow}>BEFORE YOU BUY</p><h2 id="faq-title">Good tools. <br />Informed choices.</h2></div>
        <div>
          <details><summary>What tools does a new HVAC helper need?</summary><p>Ask for the employer’s tool list before buying. Start with basic hand tools, a tape measure, and a work light if they’re not provided. Wait on specialty meters and gauges until you know what the job requires and how to use them.</p></details>
          <details><summary>Do I need a full tool set to get started?</summary><p>Start with your school or employer’s requirements and what they provide. Buy the essentials for your assigned work, then add tools as you learn and your responsibilities grow.</p></details>
          <details><summary>How do I buy a tool?</summary><p>{live ? "Tap a product photo or its Check price on Amazon button to open that product’s listing. The retailer handles current pricing, checkout, shipping, and returns." : "Specific product recommendations and shopping links are being finalized."} The book and Resume Builder are available now.</p></details>
          <details><summary>How are tool recommendations chosen?</summary><p>The guides combine Zachary Ellis’s HVAC and facilities maintenance background with product specifications and task-based research for other trades. Specific product picks are reviewed before publication. Choose tools suited to your tasks, required training, and workplace procedures.</p></details>
        </div>
      </section>
      <Disclosure live={live} /><StoreFooter />
    </main>
  );
}

export function ToolStoreTradePage({ slug }: { slug: ToolStoreTradeSlug }) {
  const trade = toolStoreTrade(slug);
  const review = toolCatalogReviewEnabled();
  const live = isTradeLive(slug);
  const showPicks = live || review;
  const structuredData = {
    "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${SITE_URL}${toolStorePath(slug)}#webpage`,
    url: `${SITE_URL}${toolStorePath(slug)}`, name: trade.pageTitle, description: trade.description, isPartOf: { "@id": `${SITE_URL}/#website` },
  };
  return (
    <main data-th3-page="" className={pageClassName}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} /><CtaAnalytics />
      <a href={showPicks ? "#stage-enter" : "#starter-kit"} className={styles.skipLink}>Skip to {showPicks ? "the products" : "the starter checklist"}</a><StoreHeader />
      {review && <p className={styles.catalogReview}>Catalog preview · Products approved · Product photos in progress</p>}
      <section className={styles.tradeHero} aria-labelledby="trade-title">
        <p className={styles.eyebrow}><Link href={toolStorePath()}>Tool guides</Link><span aria-hidden="true"> / </span>{trade.name}</p>
        <h1 id="trade-title">{trade.kitTitle}<span>Built for the work.</span></h1>
        <p className={styles.lede}>{trade.intro}</p>
        <a data-th3-action="" className={styles.primaryButton} href={showPicks ? "#stage-enter" : "#starter-kit"} data-cta="starter_checklist" data-cta-location={`tools_${slug}_hero`}>{showPicks ? "Explore my tool picks" : "Build my starter checklist"}</a>
        {!showPicks && <p className={styles.reviewNote}>Free planning guide · Specific product picks are being reviewed</p>}
      </section>
      {showPicks && <nav className={styles.stageNav} aria-label="Choose your career stage">{TOOL_TIERS.map((tier) => <a key={tier.id} href={`#stage-${tier.id}`}>{tier.label}<span>{tier.question}</span></a>)}</nav>}
      {showPicks ? <><p className={styles.tradeDisclosure}>{AMAZON_DISCLOSURE} <a href="#affiliate-disclosure">About our links</a></p>{TOOL_TIERS.map((tier) => <TierSection key={tier.id} trade={slug} tier={tier} review={review} />)}</> : <Stages />}
      <StarterChecklist trade={slug} />
      <NextMove /><Disclosure live={showPicks} /><StoreFooter />
    </main>
  );
}

