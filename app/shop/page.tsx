import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BrandLockup } from "../brand-lockup";
import { CtaAnalytics } from "../cta-analytics";
import { homeBodyFont, homeDisplayFont } from "../home-fonts";
import { ResourceFooter } from "../resources/resource-chrome";
import { HUB_OG_IMAGE, SITE_NAME, SITE_URL } from "../site";
import { ToolRail } from "../tool-silhouettes";
import { shopCategory } from "./catalog";
import { ShopCatalog } from "./shop-catalog";
import styles from "./shop.module.css";

const TITLE = "Shop Books, Trade Tools & Career Resources | TRADE HUSTL3";
const DESCRIPTION = "Shop TRADE HUSTL3 books and teaching resources, preview your trade resume free, and browse physical tool collections by trade.";

export const metadata: Metadata = {
  title: { absolute: TITLE }, description: DESCRIPTION,
  alternates: { canonical: "/shop" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/shop", siteName: SITE_NAME, type: "website",
    images: [{ url: HUB_OG_IMAGE, type: "image/jpeg", width: 1200, height: 630, alt: "TRADE HUSTL3 books, trade tools, and career resources" }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [HUB_OG_IMAGE] },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "CollectionPage", "@id": SITE_URL + "/shop#webpage", url: SITE_URL + "/shop", name: TITLE,
      description: DESCRIPTION, isPartOf: { "@id": SITE_URL + "/#website" }, about: { "@id": SITE_URL + "/#organization" } },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Shop", item: SITE_URL + "/shop" },
    ] },
  ],
};

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const category = shopCategory((await searchParams).category);
  return (
    <main className={[styles.page, homeBodyFont.variable, homeDisplayFont.variable].join(" ")}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <CtaAnalytics />
      <a href="#catalog" className={styles.skipLink}>Skip to the store</a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/" aria-label="TRADE HUSTL3 home"><BrandLockup size="sm" appearance="transparent" /></Link>
          <nav aria-label="Store navigation">
            <Link href="/book">The Book</Link><Link href="/shop" aria-current="page">Shop</Link>
            <Link href="/resume-builder/start">Resume Builder</Link><Link href="/resources">Resources</Link>
          </nav>
        </div>
      </header>

      <section className={styles.hero} aria-labelledby="shop-title">
        <div className={styles.heroInner}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>THE TRADE <i className="brand-hustl3">HUSTL3</i> STORE</p>
            <h1 id="shop-title">Build your skill.<span>Gear up for the work.</span></h1>
            <p className={styles.lead}>Books to find your direction. Tools for your trade. Career resources for your next move.</p>
            <div className={styles.heroActions}>
              <a href="#catalog" className={styles.primaryButton}>Shop the collection</a>
              <Link href="/shop?category=tools#catalog" className={styles.secondaryButton}>Explore trade tools</Link>
            </div>
            <p className={styles.heroFootnote}>Built from real HVAC and facilities maintenance experience.</p>
          </div>
          <div className={styles.heroBooks} role="group" aria-label="Books for readers and educators">
            <Link href="/book" className={styles.heroBook} data-cta="shop-book-hero" data-cta-location="shop_hero">
              <Image src="/optimized/book-cover-v4.webp" width={1000} height={1600} sizes="(max-width: 720px) 39vw, 220px" alt="TRADE HUSTL3 by Zachary Ellis" priority />
              <span>FOR YOUR NEXT CHAPTER</span>
            </Link>
            <Link href="/shop?category=books#catalog" className={styles.heroBook}>
              <Image src="/optimized/teachers-guide-cover-v1.webp" width={850} height={1100} sizes="(max-width: 720px) 42vw, 240px" alt="TRADE HUSTL3 Teacher’s Guide" priority />
              <span>FOR THE NEXT GENERATION</span>
            </Link>
          </div>
        </div>
      </section>
      <ToolRail />
      <ShopCatalog key={category} initialCategory={category} />

      <section className={styles.programs} aria-labelledby="program-title">
        <div><p className={styles.eyebrow}>BUILD SOMETHING THAT LASTS</p><h2 id="program-title">One reader.<br />A whole classroom.</h2>
          <p>Bringing trade career resources to a school, workforce program, or apprenticeship group? Tell us about your program and the copies you need.</p>
          <Link href="/book#schools" className={styles.primaryButton} data-cta="shop-program-inquiry" data-cta-location="shop_programs">Ask about program copies</Link>
        </div>
        <aside className={styles.freeResources}><h3>Start with something free.</h3><p>Explore the book sample, compare career paths, or review credentials before your next move.</p>
          <Link href="/book/sample">Read the free book sample</Link><Link href="/resources">Explore the Resource Center</Link><Link href="/resume-builder/start">Build a free resume preview</Link>
        </aside>
      </section>
      <ResourceFooter ctaLocation="shop_footer" />
    </main>
  );
}
