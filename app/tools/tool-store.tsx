import { SiteSignature } from "../site-signature";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CtaAnalytics } from "../cta-analytics";
import { homeBodyFont, homeDisplayFont } from "../home-fonts";
import { HUB_OG_IMAGE, SITE_NAME, SITE_URL } from "../site";
import { ToolSilhouette, type ToolName } from "../tool-silhouettes";
import {
  AMAZON_DISCLOSURE, TOOL_STORE_TRADES, TOOL_TIERS, TOOL_GRADE_LABELS, clearedProductPhoto, verifiedAffiliateUrl, approvedPicks, publishablePicks,
  isTradeLive, picksFor, reviewPicksFor, toolCatalogReviewEnabled, toolStorePath, toolStoreTrade,
  type ToolPick, type ToolPlacement, type ToolStoreTradeSlug, type ToolTier,
} from "./tool-catalog";
import styles from "./tool-store.module.css";
import { SAFETY_CHECKLIST, studentPilotGuide } from "./student-pilot-guides";
import { kitAllocationTotal, studentKitForReview } from "./student-school-ready-kits";
import { catalogDisplayPhoto } from "./catalog-display-photo";

const HUB_TITLE = "Trade School Tools & Apprentice Tool Guide | TRADE HUSTL3";
const HUB_DESCRIPTION = "Plan a skilled-trades tool kit by trade and career stage, with safety-first student checklists, school-list examples and optional professional upgrades.";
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
    title: { absolute: studentPilotGuide(slug)?.title ?? trade.pageTitle }, description: studentPilotGuide(slug)?.answer ?? trade.description,
    alternates: { canonical: toolStorePath(slug) }, robots: storeRobots(isTradeLive(slug) && !toolCatalogReviewEnabled()),
    openGraph: { title: studentPilotGuide(slug)?.title ?? trade.pageTitle, description: studentPilotGuide(slug)?.answer ?? trade.description, url: toolStorePath(slug), siteName: SITE_NAME, type: "website", images: shareImages },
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
function PickCard({ pick, placement, location, review = false, trade, tier }: { pick: ToolPick; placement: ToolPlacement; location: string; review?: boolean; trade?: ToolStoreTradeSlug; tier?: ToolTier }) {
  const href = review ? undefined : verifiedAffiliateUrl(pick, placement);
  const photo = catalogDisplayPhoto(pick, review);
  const grade = pick.editorialReview?.grade ?? (review ? pick.proposedGrade : undefined);
  const stages = tier ? [tier] : [...new Set(pick.placements.map((entry) => entry.tier))];
  const tradeNames = trade ? [toolStoreTrade(trade).name] : [...new Set(pick.placements.map((entry) => toolStoreTrade(entry.trade).name))];
  const tradeLabel = tradeNames.length > 2 ? `${tradeNames.slice(0, 2).join(" / ")} +${tradeNames.length - 2}` : tradeNames.join(" / ");
  const analytics = { "data-analytics-event": "cta_click", "data-location": location, "data-item": pick.id, "data-destination": "amazon" };
  return (
    <article data-th3-card="" className={styles.catalogPick} data-product-id={pick.id}>
      <div className={styles.catalogProductPhoto}>
        {photo ? <Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} sizes="(max-width: 760px) 44vw, (max-width: 1120px) 30vw, 280px" /> : <span className={styles.photoPending}>Exact product photo pending</span>}
        {review && photo?.status === "candidate" && <span className={styles.photoReviewLabel}>Photo for owner review</span>}
      </div>
      <div className={styles.catalogProductCopy}>
        {(pick.brand || pick.model) && <p className={styles.catalogModel}>{[pick.brand, pick.model].filter(Boolean).join(" / ")}</p>}
        <h3>{pick.name}</h3>
        <p className={styles.catalogTrade} title={tradeNames.join(" / ")}>{tradeLabel}</p>
        <p className={styles.catalogGrade} aria-label={`${grade ? TOOL_GRADE_LABELS[grade] : "Grade pending"}; ${stages.join(", ")}${review ? "; proposed" : ""}`}><span>{grade ?? "Grade pending"}</span>{grade && " • "}{stages.map((stage) => stage.toUpperCase()).join(" / ")}</p>
        {review && <p className={styles.catalogStatus}>{pick.editorialReview ? "Reviewed" : "Proposed grade"} · {clearedProductPhoto(pick) ? "Photo permission recorded" : "Photo permission pending"}</p>}
        <details className={styles.catalogDetails}>
          <summary>Tool details</summary>
          <p>{pick.whoFor}</p><p>{pick.why}</p>
          {pick.features && <ul className={styles.productFeatures} aria-label="Product features">{pick.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>}
          {review && pick.gradeRationale && <p>{pick.gradeRationale}</p>}
        </details>
        {href ? <><a data-th3-action="" className={styles.catalogBuy} href={href} target="_blank" rel="sponsored nofollow noopener noreferrer" {...analytics}>Check price on Amazon</a>
        <p className={styles.productRetailer}>Paid link · Opens in a new tab</p></> : <span className={styles.catalogLinkPending}>Retailer link pending</span>}
      </div>
    </article>
  );
}
function CatalogPicks({ review = false }: { review?: boolean }) {
  const picks = review ? approvedPicks() : publishablePicks();
  const hasLinks = !review && picks.some((pick) => verifiedAffiliateUrl(pick, "tools_hub"));
  if (picks.length === 0) return null;
  return (
    <section className={styles.catalogSection} id="tool-picks" aria-labelledby="picks-title">
      <div className={styles.catalogSectionHeading}><h2 id="picks-title">Tools &amp; equipment</h2><span>{picks.length} products</span></div>
      {hasLinks && <p className={styles.affiliateNote}>{AMAZON_DISCLOSURE} <a href="#affiliate-disclosure">About our links</a></p>}
      <div className={styles.catalogGrid}>{picks.map((pick) => <PickCard key={pick.id} pick={pick} placement="tools_hub" location="tools_hub_picks" review={review} />)}</div>
      <div className={styles.bookBridge}>
        <Image src="/optimized/book-cover-v4.webp" alt="TRADE HUSTL3 book cover" width={44} height={66} />
        <div><strong>Build the skills behind the tools.</strong><p>Take the next step with the TRADE HUSTL3 book. No tool purchase needed.</p></div>
        <Link href="/book" data-analytics-event="cta_click" data-location="tools_featured_book" data-item="the_book">Explore the book <span aria-hidden="true">→</span></Link>
      </div>
    </section>
  );
}
function CatalogTradeNav({ selected }: { selected?: ToolStoreTradeSlug }) {
  return <nav className={styles.catalogTradeNav} aria-label="Browse tools by trade">
    <Link href={toolStorePath()} aria-current={!selected ? "page" : undefined}>All tools</Link>
    {TOOL_STORE_TRADES.map((trade) => <Link key={trade.slug} href={toolStorePath(trade.slug)} aria-current={selected === trade.slug ? "page" : undefined}>{trade.name}</Link>)}
    <a href="#safety">Safety First</a>
  </nav>;
}
function CatalogSafetyNotice() {
  return <aside className={styles.catalogSafetyNotice}><strong>Safety First</strong><p>Follow your school&apos;s or employer&apos;s tool list and use required protection.</p><a href="#safety">Safety guide</a></aside>;
}
function TierSection({ trade, tier, review = false }: { trade: ToolStoreTradeSlug; tier: (typeof TOOL_TIERS)[number]; review?: boolean }) {
  const picks = review ? reviewPicksFor(trade, tier.id) : picksFor(trade, tier.id, publishablePicks());
  return (
    <section className={styles.catalogSection} id={`stage-${tier.id}`} data-tier={tier.id} aria-labelledby={`tier-${tier.id}`}>
      <div className={styles.catalogStageHeading}><div><p>{tier.label}</p><h2 id={`tier-${tier.id}`}>{tier.question}</h2></div><span>{picks.length} {picks.length === 1 ? "product" : "products"}</span></div>
      {picks.length === 0 && <p className={styles.emptyStage}>Products for this stage are still being selected.</p>}
      <div className={styles.catalogGrid}>{picks.map((pick) => <PickCard key={pick.id} pick={pick} placement="tools_trade_page" location={`tools_${trade}_${tier.id}`} review={review} trade={trade} tier={tier.id} />)}</div>
      <SchoolReadyKitPreview trade={trade} tier={tier.id} review={review} />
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
function SafetyFirst() {
  return (
    <section className={styles.tier} aria-labelledby="safety-first" id="safety">
      <div className={styles.tierHeading}><h2 id="safety-first">Safety First</h2><p>Required protection comes before any tool purchase or lab work. Confirm fit, markings and school rules; use equipment only with appropriate training and supervision.</p></div>
      <ul className={styles.pilotSafety}>{SAFETY_CHECKLIST.map((item) => <li key={item.name}><strong>{item.name}</strong><p>{item.purpose}</p></li>)}</ul>
    </section>
  );
}
function StudentChecklist({ trade }: { trade: ToolStoreTradeSlug }) {
  const pilot = studentPilotGuide(trade);
  if (!pilot) return <StarterChecklist trade={trade} />;
  return (
    <section id="starter-kit" className={styles.tier} aria-labelledby="student-checklist-title">
      <div className={styles.tierHeading}><h2 id="student-checklist-title">Build your school-ready checklist</h2><p>Ask your financial aid office what expenses are eligible. Buy only missing items and keep funds for other education and living costs.</p></div>
      <div className={styles.pilotSections}>
        {pilot.sections.map((section, sectionIndex) => <fieldset key={section.title} className={styles.checklist}>
          <legend>{section.title}</legend>
          {section.items.map((item, itemIndex) => { const id = `student-${sectionIndex}-${itemIndex}`; return <div key={item.name} className={styles.checkItem}><input id={id} type="checkbox" name="student-items" value={item.name} /><label htmlFor={id}>{item.name}<span>{item.purpose}</span></label></div>; })}
        </fieldset>)}
      </div>
      <p className={styles.checklistHint}>Check off items you already own or your school provides after confirming acceptance. Selections reset on reload; use your browser’s print option for a copy.</p>
      <div className={styles.pilotSources}><h3>School tool-list examples</h3><p>Guidance reviewed December 17, 2026. These are examples, not school endorsements or universal requirements. Confirm your own current list.</p><ul>{pilot.sources.map((source) => <li key={source.url}><a href={source.url}>{source.name}</a></li>)}</ul></div>
    </section>
  );
}
function SchoolReadyKitPreview({ trade, tier, review }: { trade: ToolStoreTradeSlug; tier: (typeof TOOL_TIERS)[number]["id"]; review: boolean }) {
  const kit = studentKitForReview(trade, tier, review);
  if (!kit) return null;
  const allocated = kitAllocationTotal(kit);
  return (
    <details id="school-ready-kit-preview" className={styles.schoolReadyPreview}>
      <summary>{kit.title} · planning checklist</summary>
      <div className={styles.tierHeading}>
        <p>Trade school student · ${kit.budgetUSD} planning budget. Allocate ${allocated} to the tools below and reserve ${kit.budgetUSD - allocated} for tax, shipping or other needs. These are spending targets, not retailer prices or an offer.</p>
      </div>
      <fieldset className={styles.checklist}>
        <legend>Proposed items — check tools you already own or your school provides</legend>
        {kit.items.map((item) => <div className={styles.checkItem} key={item.id}>
          <input id={`kit-review-${item.id}`} type="checkbox" name="kit-review-tools" value={item.id} />
          <label htmlFor={`kit-review-${item.id}`}>{item.brand} {item.model} · {item.name}<span>Proposed {TOOL_GRADE_LABELS[item.proposedGrade]} · ${item.allocation} allocation</span><span>{item.purpose}</span></label>
        </div>)}
      </fieldset>
      <p className={styles.checklistHint}>Selections reset on reload. No checkout, verified affiliate links or authorized photographs in this proposal.</p>
      <ul className={styles.pilotSources}>{kit.followUp.map((line) => <li key={line}>{line}</li>)}</ul>
      <p>Follow the instructor’s current tool list and verify the actual checkout total before buying. Additional required equipment may exceed the planning budget.</p>
    </details>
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
  const hasLinks = !review && publishablePicks().some((pick) => verifiedAffiliateUrl(pick, "tools_hub"));
  const structuredData = {
    "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${SITE_URL}${toolStorePath()}#webpage`,
    url: `${SITE_URL}${toolStorePath()}`, name: HUB_TITLE, description: HUB_DESCRIPTION, isPartOf: { "@id": `${SITE_URL}/#website` },
  };
  return (
    <main data-th3-page="" className={pageClassName}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} /><CtaAnalytics />
      <a href="#trades" className={styles.skipLink}>Skip to trade categories</a><StoreHeader />
      {review && <p className={styles.catalogReview}>Catalog preview · 27 historical selections · Grade and affiliate verification pending</p>}
      <section className={styles.catalogHero} aria-labelledby="tools-title">
        <div className={styles.catalogHeroCopy}>
          <p>TRADE <i className="brand-hustl3">HUSTL3</i></p>
          <h1 id="tools-title">Tools &amp; equipment</h1>
          <p>Built by Hustle, Backed by Trades</p>
          <div className={styles.catalogHeroActions}><a data-th3-action="" className={styles.primaryButton} href={live || review ? "#tool-picks" : "#trades"} data-cta="find_tools" data-cta-location="tools_hero" data-primary-cta="true">Browse tools</a><a className={styles.lightButton} href="#trades">Choose your trade</a></div>
        </div>
        <div className={styles.catalogStagePills}><span>ENTER</span><span>EARN</span><span>ELEVATE</span></div>
      </section>
      <CatalogTradeNav /><CatalogSafetyNotice /><CatalogPicks review={review} />
      <section className={styles.trades} id="trades" aria-labelledby="trades-title">
        <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>14 TRADES. THREE STAGES.</p><h2 id="trades-title">Gear up for your lane.</h2></div><p>Choose your trade. <br />Start with Enter, then build toward Earn and Elevate.</p></div>
        <div className={styles.tradeGrid}>{TOOL_STORE_TRADES.map((trade) => (
          <Link key={trade.slug} data-th3-card="" className={styles.tradeCard} href={toolStorePath(trade.slug)} data-analytics-event="cta_click" data-location="tools_hub_trades" data-item={`tools_${trade.slug}`}>
            <ToolSilhouette name={trade.icon} size={150} className={styles.tradeArt} />
            <span className={styles.tradeKicker}>{trade.focus}</span>
            <h3>{trade.name}</h3>
            <ul className={styles.tradeStages}>{TOOL_TIERS.map((tier) => {
              const picks = review ? reviewPicksFor(trade.slug, tier.id) : picksFor(trade.slug, tier.id, publishablePicks());
              return <li key={tier.id}><b>{tier.label}</b><span>{picks[0]?.name ?? tier.question}</span></li>;
            })}</ul>
            <span className={styles.tradeLink}>{review || isTradeLive(trade.slug) ? "Explore all three stages" : "Explore the starter guide"} <span aria-hidden="true">→</span></span>
          </Link>
        ))}</div>
      </section>
      <SafetyFirst />
      <Stages /><StarterChecklist /><NextMove />
      <section className={styles.faq} aria-labelledby="faq-title">
        <div><p className={styles.eyebrow}>BEFORE YOU BUY</p><h2 id="faq-title">Good tools. <br />Informed choices.</h2></div>
        <div>
          <details><summary>What tools does a new HVAC helper need?</summary><p>Ask for the employer’s tool list before buying. Start with basic hand tools, a tape measure, and a work light if they’re not provided. Wait on specialty meters and gauges until you know what the job requires and how to use them.</p></details>
          <details><summary>Do I need a full tool set to get started?</summary><p>Start with your school or employer’s requirements and what they provide. Buy the essentials for your assigned work, then add tools as you learn and your responsibilities grow.</p></details>
          <details><summary>How do I buy a tool?</summary><p>{hasLinks ? "Use the Check price on Amazon button on eligible products. The retailer handles current pricing, checkout, shipping and returns." : "Specific product recommendations and shopping links are being finalized."} The book and Resume Builder are available now.</p></details>
          <details><summary>How are tool recommendations chosen?</summary><p>The guides combine Zachary Ellis’s HVAC and facilities maintenance background with product specifications and task-based research for other trades. Specific product picks are reviewed before publication. Choose tools suited to your tasks, required training, and workplace procedures.</p></details>
        </div>
      </section>
      <Disclosure live={hasLinks} /><StoreFooter />
    </main>
  );
}

export function ToolStoreTradePage({ slug }: { slug: ToolStoreTradeSlug }) {
  const trade = toolStoreTrade(slug);
  const review = toolCatalogReviewEnabled();
  const live = isTradeLive(slug);
  const showPicks = live || review;
  const pilot = studentPilotGuide(slug);
  const hasLinks = !review && live && publishablePicks().some((pick) => pick.placements.some((p) => p.trade === slug) && verifiedAffiliateUrl(pick, "tools_trade_page"));
  const structuredData = {
    "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${SITE_URL}${toolStorePath(slug)}#webpage`,
    url: `${SITE_URL}${toolStorePath(slug)}`, name: pilot?.title ?? trade.pageTitle, description: pilot?.answer ?? trade.description, isPartOf: { "@id": `${SITE_URL}/#website` },
  };
  return (
    <main data-th3-page="" className={pageClassName}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} /><CtaAnalytics />
      <a href={showPicks ? "#stage-enter" : "#starter-kit"} className={styles.skipLink}>Skip to {showPicks ? "the products" : "the starter checklist"}</a><StoreHeader />
      {review && <p className={styles.catalogReview}>Catalog preview · Proposed grades and placements · No purchase links</p>}
      <section className={styles.catalogHero} aria-labelledby="trade-title">
        <div className={styles.catalogHeroCopy}><p><Link href={toolStorePath()}>Tools &amp; Equipment</Link> / {trade.name}</p>
          <h1 id="trade-title">{trade.name} Tools</h1><p>{pilot?.answer ?? trade.intro}</p>
          <div className={styles.catalogHeroActions}><a data-th3-action="" className={styles.primaryButton} href={showPicks ? "#stage-enter" : "#starter-kit"} data-cta="starter_checklist" data-cta-location={`tools_${slug}_hero`}>{showPicks ? "Browse tools" : "Build my starter checklist"}</a><a className={styles.lightButton} href="#starter-kit">School checklist</a></div>
          {!showPicks && <p className={styles.reviewNote}>Free planning guide · Specific product picks are being reviewed</p>}
        </div><div className={styles.catalogStagePills}><span>ENTER</span><span>EARN</span><span>ELEVATE</span></div>
      </section>
      <CatalogTradeNav selected={slug} /><CatalogSafetyNotice />
      {showPicks && <nav className={styles.stageNav} aria-label="Choose your career stage">{TOOL_TIERS.map((tier) => <a key={tier.id} href={`#stage-${tier.id}`}>{tier.label}<span>{tier.question}</span></a>)}</nav>}
      {showPicks ? <>{hasLinks && <p className={styles.tradeDisclosure}>{AMAZON_DISCLOSURE} <a href="#affiliate-disclosure">About our links</a></p>}{TOOL_TIERS.map((tier) => <TierSection key={tier.id} trade={slug} tier={tier} review={review} />)}</> : <Stages />}
      <SafetyFirst /><StudentChecklist trade={slug} />
      <NextMove /><Disclosure live={hasLinks} /><StoreFooter />
    </main>
  );
}
