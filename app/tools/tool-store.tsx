import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CtaAnalytics } from "../cta-analytics";
import { homeBodyFont, homeDisplayFont } from "../home-fonts";
import { HUB_OG_IMAGE, SITE_NAME, SITE_URL } from "../site";
import { ToolSilhouette, type ToolName } from "../tool-silhouettes";
import {
  AMAZON_DISCLOSURE, TOOL_STORE_TRADES, TOOL_TIERS, amazonProductUrl,
  isToolStoreLive, isTradeLive, picksFor, toolStorePath, toolStoreTrade,
  type ToolPick, type ToolPlacement, type ToolStoreTradeSlug,
} from "./tool-catalog";
import styles from "./tool-store.module.css";

const HUB_TITLE = "Skilled-Trades Tool Lists by Career Stage | TRADE HUSTL3";
const HUB_DESCRIPTION = "Build your tool kit with TRADE HUSTL3. Free starter checklists for HVAC and facilities maintenance, organized around Enter, Earn, Elevate.";
const shareImages = [{ url: HUB_OG_IMAGE, type: "image/jpeg", width: 1200, height: 630, alt: SITE_NAME }];
const pageClassName = [styles.page, homeBodyFont.variable, homeDisplayFont.variable].join(" ");

/** Product recommendations stay out of search until the owner approves a complete list. */
function storeRobots(live: boolean): Metadata["robots"] {
  return live ? undefined : { index: false, follow: true };
}
export function toolStoreHubMetadata(): Metadata {
  return {
    title: { absolute: HUB_TITLE }, description: HUB_DESCRIPTION,
    alternates: { canonical: toolStorePath() },
    openGraph: { title: HUB_TITLE, description: HUB_DESCRIPTION, url: toolStorePath(), siteName: SITE_NAME, type: "website", images: shareImages },
    twitter: { card: "summary_large_image", images: [HUB_OG_IMAGE] },
  };
}
export function toolStoreTradeMetadata(slug: ToolStoreTradeSlug): Metadata {
  const trade = toolStoreTrade(slug);
  return {
    title: { absolute: trade.pageTitle }, description: trade.description,
    alternates: { canonical: toolStorePath(slug) }, robots: storeRobots(isTradeLive(slug)),
    openGraph: { title: trade.pageTitle, description: trade.description, url: toolStorePath(slug), siteName: SITE_NAME, type: "website", images: shareImages },
    twitter: { card: "summary_large_image", images: [HUB_OG_IMAGE] },
  };
}

function StoreHeader() {
  return (
    <header className={styles.header}><div className={styles.headerInner}>
      <Link className={styles.brand} href="/" aria-label="TRADE HUSTL3 home">
        <Image src="/optimized/th3-logo-header.webp" alt="" width={124} height={80} priority />
        <span>Tools for<br />the trades</span>
      </Link>
      <nav className={styles.nav} aria-label="Tool store navigation">
        <Link href={toolStorePath()}>Tool guides</Link>
        <Link href="/book" data-cta="the-book" data-cta-location="tools_header">The book</Link>
        <Link className={styles.navCta} href="/resume-builder/start" data-cta="resume_builder" data-cta-location="tools_header">Free resume preview</Link>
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
    <footer className={styles.footer}>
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
  );
}
function PickCard({ pick, placement, location }: { pick: ToolPick; placement: ToolPlacement; location: string }) {
  return (
    <article className={styles.pick}>
      <ToolSilhouette name={pick.silhouette} size={56} className={styles.pickArt} />
      <h4>{pick.name}</h4><p className={styles.whoFor}>{pick.whoFor}</p>
      <p className={styles.why}><strong>Why Mr. <i className="brand-hustl3">HUSTL3</i> picks it:</strong> {pick.why}</p>
      <a className={styles.primaryButton} href={amazonProductUrl(pick.asin, placement)} target="_blank" rel="sponsored nofollow noopener noreferrer"
        data-analytics-event="cta_click" data-location={location} data-item={pick.id} data-destination="amazon">Check price on Amazon</a>
    </article>
  );
}
function TierSection({ trade, tier }: { trade: ToolStoreTradeSlug; tier: (typeof TOOL_TIERS)[number] }) {
  return (
    <section className={styles.tier} data-tier={tier.id} aria-labelledby={`tier-${tier.id}`}>
      <div className={styles.tierHeading}><p className={styles.eyebrow}>{tier.label}</p><h2 id={`tier-${tier.id}`}>{tier.question}</h2><p>{tier.summary}</p></div>
      <div className={styles.pickGrid}>{picksFor(trade, tier.id).map((pick) => <PickCard key={pick.id} pick={pick} placement="tools_trade_page" location={`tools_${trade}_${tier.id}`} />)}</div>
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
  return (
    <section className={styles.starter} id="starter-kit" aria-labelledby="starter-title">
      <div className={styles.sectionCopy}>
        <p className={styles.eyebrow}>YOUR FIRST TOOL BAG</p><h2 id="starter-title">Start with <br />the essentials.</h2>
        <p>A practical starting point for many service roles. Check off what you already have, then compare the gaps with your school or employer’s list.</p>
        <p className={styles.note}>Your role sets the requirements. Confirm which tools and protective equipment your employer provides before you spend.</p>
        {trade && <div className={styles.tradeTip}><strong>{trade === "hvac" ? "For your HVAC kit" : "For your maintenance kit"}</strong><p>{trade === "hvac" ? "Ask which electrical test instruments, service tools, and refrigerant equipment your role requires. Match each purchase to your training and assigned work." : "Ask which plumbing, electrical, patching, and repair tasks you will handle. Build around those tasks and the tools your property already supplies."}</p></div>}
      </div>
      <fieldset className={styles.checklist}>
        <legend>Check what’s already in your kit</legend>
        {STARTER_ITEMS.map((item, index) => <div className={styles.checkItem} key={item.name}><input id={`starter-tool-${index}`} type="checkbox" name="starter-tools" value={item.name} /><label htmlFor={`starter-tool-${index}`}>{item.name}<span>{item.purpose}</span></label></div>)}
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
        <Link className={styles.primaryButton} href="/book" data-analytics-event="cta_click" data-location="tools_next_move" data-item="the_book" data-primary-cta="true">Explore the book &amp; Teacher’s Guide</Link>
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
  const live = isToolStoreLive();
  const structuredData = {
    "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${SITE_URL}${toolStorePath()}#webpage`,
    url: `${SITE_URL}${toolStorePath()}`, name: HUB_TITLE, description: HUB_DESCRIPTION, isPartOf: { "@id": `${SITE_URL}/#website` },
  };
  return (
    <main className={pageClassName}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} /><CtaAnalytics />
      <a href="#trades" className={styles.skipLink}>Skip to tool guides</a><StoreHeader />
      <section className={styles.hero} aria-labelledby="tools-title">
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>TRADE <i className="brand-hustl3">HUSTL3</i> / TOOL GUIDE</p>
          <h1 id="tools-title">Build your kit.<span>Build your future.</span></h1>
          <p className={styles.lede}>The right tools for the work ahead. Know what belongs in your bag, what fits your trade, and what can wait.</p>
          <div className={styles.heroActions}>
            <a className={styles.primaryButton} href="#trades" data-cta="find_tools" data-cta-location="tools_hero" data-primary-cta="true">Find tools for my trade</a>
            <a className={styles.secondaryButton} href="#starter-kit" data-cta="starter_checklist" data-cta-location="tools_hero">Start my tool checklist</a>
          </div>
          <p className={styles.experience}><strong>Built from field experience</strong><span>By Zachary Ellis · 10+ years in HVAC &amp; facilities maintenance</span></p>
        </div>
        <figure className={styles.heroVisual}>
          <Image src="/optimized/tools-field-guide.webp" alt="Red hard hat, tool belt, tape measure, and hand tools" width={1200} height={800} priority sizes="(max-width: 760px) 100vw, 50vw" />
          <figcaption><span>BRING THE HUSTLE</span><strong>Build the skills.<br />Carry the right tools.</strong></figcaption>
        </figure>
      </section>
      <nav className={styles.quickNav} aria-label="Explore the tool guide">
        <a href="#trades">Find your trade<span>Tools that fit your work</span></a>
        <a href="#career-stages">Know your stage<span>Enter · Earn · Elevate</span></a>
        <a href="#starter-kit">Build your checklist<span>Start with what you need</span></a>
      </nav>
      <section className={styles.trades} id="trades" aria-labelledby="trades-title">
        <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>YOUR TRADE. YOUR TOOL BAG.</p><h2 id="trades-title">Gear up for your lane.</h2></div><p>Start with a free planning guide. <br />Build around the work in front of you.</p></div>
        <div className={styles.tradeGrid}>{TOOL_STORE_TRADES.map((trade) => (
          <Link key={trade.slug} className={styles.tradeCard} href={toolStorePath(trade.slug)} data-analytics-event="cta_click" data-location="tools_hub_trades" data-item={`tools_${trade.slug}`}>
            <ToolSilhouette name={trade.slug === "hvac" ? "gauge" : "pipewrench"} size={176} className={styles.tradeArt} />
            <span className={styles.tradeKicker}>{trade.slug === "hvac" ? "DIAGNOSE • SERVICE • REPAIR" : "MAINTAIN • REPAIR • KEEP IT RUNNING"}</span>
            <h3>{trade.name}</h3><p>{trade.slug === "hvac" ? "From your first service bag to the instruments your next role calls for." : "A practical kit for the work orders, repairs, and everyday fixes."}</p>
            <span className={styles.tradeLink}>{isTradeLive(trade.slug) ? "Explore the tool picks" : "Explore the starter guide"}</span>
          </Link>
        ))}</div>
      </section>
      <Stages /><StarterChecklist /><NextMove />
      <section className={styles.faq} aria-labelledby="faq-title">
        <div><p className={styles.eyebrow}>BEFORE YOU BUY</p><h2 id="faq-title">Good tools. <br />Informed choices.</h2></div>
        <div>
          <details><summary>What tools does a new HVAC helper need?</summary><p>Ask for the employer’s tool list before buying. Start with basic hand tools, a tape measure, and a work light if they’re not provided. Wait on specialty meters and gauges until you know what the job requires and how to use them.</p></details>
          <details><summary>Do I need a full tool set to get started?</summary><p>Start with your school or employer’s requirements and what they provide. Buy the essentials for your assigned work, then add tools as you learn and your responsibilities grow.</p></details>
          <details><summary>Can I buy tools directly from TRADE HUSTL3?</summary><p>These are planning guides. {live ? "Approved product links take you to the retailer, which handles checkout, shipping, and returns." : "Specific product recommendations and shopping links are being finalized."} The book and Resume Builder are available now.</p></details>
          <details><summary>How are tool recommendations chosen?</summary><p>The guides draw on Zachary Ellis’s HVAC and facilities maintenance experience. Specific product picks are reviewed before publication. Choose tools suited to your tasks, required training, and workplace procedures.</p></details>
        </div>
      </section>
      <Disclosure live={live} /><StoreFooter />
    </main>
  );
}

export function ToolStoreTradePage({ slug }: { slug: ToolStoreTradeSlug }) {
  const trade = toolStoreTrade(slug);
  const live = isTradeLive(slug);
  const structuredData = {
    "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${SITE_URL}${toolStorePath(slug)}#webpage`,
    url: `${SITE_URL}${toolStorePath(slug)}`, name: trade.pageTitle, description: trade.description, isPartOf: { "@id": `${SITE_URL}/#website` },
  };
  return (
    <main className={pageClassName}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} /><CtaAnalytics />
      <a href="#starter-kit" className={styles.skipLink}>Skip to the starter checklist</a><StoreHeader />
      <section className={styles.tradeHero} aria-labelledby="trade-title">
        <p className={styles.eyebrow}><Link href={toolStorePath()}>Tool guides</Link><span aria-hidden="true"> / </span>{trade.name}</p>
        <h1 id="trade-title">{trade.slug === "hvac" ? "Your HVAC kit." : "Your maintenance kit."}<span>Built for the work.</span></h1>
        <p className={styles.lede}>{trade.intro}</p>
        <a className={styles.primaryButton} href="#starter-kit" data-cta="starter_checklist" data-cta-location={`tools_${slug}_hero`}>Build my starter checklist</a>
        {!live && <p className={styles.reviewNote}>Free planning guide · Specific product picks are being reviewed</p>}
      </section>
      <StarterChecklist trade={slug} />
      {live ? <>{TOOL_TIERS.map((tier) => <TierSection key={tier.id} trade={slug} tier={tier} />)}</> : <Stages />}
      <NextMove /><Disclosure live={live} /><StoreFooter />
    </main>
  );
}
