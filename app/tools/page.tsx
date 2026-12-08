import type { Metadata } from "next";
import Link from "next/link";
import { CtaAnalytics } from "../cta-analytics";
import { homeBodyFont, homeDisplayFont } from "../home-fonts";
import { ResourceFooter } from "../resources/resource-chrome";
import { ShopHeader } from "../shop/shop-header";
import shopStyles from "../shop/shop.module.css";
import { HUB_OG_IMAGE, SITE_NAME, SITE_URL } from "../site";
import { ToolHeroArt, ToolRail, ToolSilhouette } from "../tool-silhouettes";
import { TOOL_GUIDES } from "./catalog";
import styles from "./tools.module.css";

const TITLE = "Tools for the Skilled Trades | TRADE HUSTL3";
const DESCRIPTION = "Plan your first tool kit with practical checklists for HVAC, electrical, plumbing, welding, construction, facilities maintenance, and safety gear.";

export const metadata: Metadata = {
  title: { absolute: TITLE }, description: DESCRIPTION, alternates: { canonical: "/tools" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/tools", siteName: SITE_NAME, type: "website",
    images: [{ url: HUB_OG_IMAGE, type: "image/jpeg", width: 1200, height: 630, alt: "TRADE HUSTL3 skilled-trades tool guides" }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [HUB_OG_IMAGE] },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "CollectionPage", "@id": SITE_URL + "/tools#webpage", url: SITE_URL + "/tools", name: TITLE,
      description: DESCRIPTION, isPartOf: { "@id": SITE_URL + "/#website" } },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Tools", item: SITE_URL + "/tools" },
    ] },
  ],
};

export default function ToolsPage() {
  return (
    <main className={[shopStyles.page, styles.page, homeBodyFont.variable, homeDisplayFont.variable].join(" ")}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <CtaAnalytics />
      <a href="#tool-guides" className={shopStyles.skipLink}>Skip to the tool guides</a>
      <ShopHeader current="tools" />
      <section className={styles.hero} aria-labelledby="tools-title">
        <div className={styles.heroInner}>
          <div className={styles.heroCopy}>
            <p className={shopStyles.eyebrow}>TRADE <i className="brand-hustl3">HUSTL3</i> · TOOLS FOR THE WORK</p>
            <h1 id="tools-title">Build your kit.<span>Know what you need.</span></h1>
            <p>Starting a trade takes more than buying a big tool set. Learn what belongs in your bag, what fits your trade, and what can wait.</p>
            <div className={shopStyles.heroActions}>
              <a href="#tool-guides" className={shopStyles.primaryButton}>Find tools for my trade</a>
              <a href="#starter-kit" className={shopStyles.secondaryButton}>Plan my starter kit</a>
            </div>
          </div>
          <div className={styles.heroArt}><ToolHeroArt /></div>
        </div>
      </section>
      <ToolRail />

      <aside className={styles.disclosure} aria-label="Tool links and affiliate disclosure">
        <strong>A guide to your next purchase.</strong>
        <p>These checklists are free to use. Tool shopping links are coming as retailer partnerships become available. When we use affiliate links, we may earn a commission if you buy through them. <Link href="/affiliate-disclosure">Read our Affiliate Disclosure</Link>.</p>
      </aside>

      <section className={styles.starter} id="starter-kit" aria-labelledby="starter-title">
        <div className={styles.sectionHeading}>
          <p className={shopStyles.eyebrow}>BUY WITH A PLAN</p>
          <h2 id="starter-title">Build in three stages.</h2>
          <p>Use these as planning stages, then check your school or employer’s tool list before you spend.</p>
        </div>
        <div className={styles.stages}>
          <article><ToolSilhouette name="tape" size={48} /><h3>Everyday basics</h3><p>A tape measure, 11-in-1 screwdriver, tool bag, headlamp, and a notebook are a useful place to start for many service roles.</p><p>Look for readable markings, replaceable bits, useful bag compartments, and practical light runtime.</p></article>
          <article><ToolSilhouette name="multimeter" size={48} /><h3>Your trade</h3><p>Add the hand tools and instruments that match your actual work: plumbing cutters, electrical pliers, welding clamps, or HVAC service tools.</p><p>A multimeter is a separate instrument from an 11-in-1 screwdriver. Confirm its required functions, ratings, and training before buying.</p></article>
          <article><ToolSilhouette name="gauge" size={48} /><h3>Specialty equipment</h3><p>Buy larger or specialized equipment when your assigned tasks and training call for it.</p><p>Check what the shop supplies, how often you will use it, compatibility, replacement parts, and warranty support.</p></article>
        </div>
      </section>

      <section className={styles.guides} id="tool-guides" aria-labelledby="guides-title">
        <div className={styles.sectionHeading}><p className={shopStyles.eyebrow}>CHOOSE YOUR TRADE</p><h2 id="guides-title">What goes in your bag?</h2><p>Start with a checklist. Match each purchase to the work in front of you.</p></div>
        <nav className={styles.tradeNav} aria-label="Tool guides by trade">
          {TOOL_GUIDES.map((guide) => <a href={"#" + guide.id} key={guide.id}>{guide.title}</a>)}
        </nav>
        <div className={styles.guideGrid}>
          {TOOL_GUIDES.map((guide) => (
            <article className={styles.guide} id={guide.id} key={guide.id} data-tool-guide={guide.id} aria-labelledby={guide.id + "-title"}>
              <div className={styles.guideHeading}><ToolSilhouette name={guide.icon} size={44} /><h3 id={guide.id + "-title"}>{guide.title}</h3></div>
              <p>{guide.description}</p>
              <h4>Start your checklist</h4>
              <ul>{guide.essentials.map((item) => <li key={item.name}><strong>{item.name}</strong><span>{item.purpose}</span></li>)}</ul>
              <div className={styles.buyingTip}><h4>Before you buy</h4><p>{guide.buyingTip}</p></div>
              <h4>Add when the work calls for it</h4><p>{guide.addLater}</p>
            </article>
          ))}
        </div>
        <aside className={styles.safetyNote}><h3>Let the task set the requirements.</h3><p>Follow your school’s or employer’s procedures, tool instructions, and required training. Protective equipment and test instruments must suit the task. See <a href="https://www.osha.gov/hand-power-tools" target="_blank" rel="noopener noreferrer">OSHA’s hand and power tool guidance</a> for an introduction to tool hazards and safety resources.</p></aside>
      </section>

      <section className={styles.nextMove} aria-labelledby="next-title">
        <div><p className={shopStyles.eyebrow}>THE TOOLS ARE ONE PART OF THE PLAN</p><h2 id="next-title">Build your next move.</h2><p>Explore the book and Teacher’s Guide, then put your real skills and experience on a trade resume.</p></div>
        <div className={styles.nextActions}><Link href="/book" className={shopStyles.primaryButton}>Explore the book &amp; Teacher’s Guide</Link><Link href="/resume-builder/start" className={shopStyles.secondaryButton}>Start my free resume preview</Link><Link href="/resources">Explore free career resources</Link></div>
      </section>
      <ResourceFooter ctaLocation="tools_footer" />
    </main>
  );
}
