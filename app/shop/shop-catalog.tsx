"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { brandText } from "../brand-text";
import { ToolSilhouette } from "../tool-silhouettes";
import { filterShopItems, SHOP_CATEGORIES, shopLinkRel, type ShopCategory } from "./catalog";
import styles from "./shop.module.css";

export function ShopCatalog({ initialCategory = "all" }: { initialCategory?: ShopCategory }) {
  const [category, setCategory] = useState<ShopCategory>(initialCategory);
  const [query, setQuery] = useState("");
  const items = filterShopItems(category, query);

  function reset() {
    setCategory("all");
    setQuery("");
  }

  return (
    <section className={styles.catalog} id="catalog" aria-labelledby="catalog-title">
      <div className={styles.catalogHeading}>
        <div><p className={styles.eyebrow}>YOUR NEXT MOVE STARTS HERE</p><h2 id="catalog-title">Find what you need.</h2></div>
        <form className={styles.search} role="search" onSubmit={(event) => event.preventDefault()}>
          <label htmlFor="shop-search">Search the store</label>
          <div className={styles.searchField}>
            <input id="shop-search" type="search" value={query} maxLength={120} onChange={(event) => setQuery(event.target.value)}
              placeholder="Try HVAC, books, or a resume" autoComplete="off" aria-controls="shop-results" />
            {query ? <button type="button" onClick={() => setQuery("")} aria-label="Clear store search">Clear</button> : null}
          </div>
        </form>
      </div>

      <div className={styles.filters} role="group" aria-label="Filter store by category">
        {SHOP_CATEGORIES.map((option) => (
          <button type="button" key={option.id} aria-pressed={category === option.id} aria-controls="shop-results"
            onClick={() => setCategory(option.id)}>
            {option.label}<span>{filterShopItems(option.id).length}</span>
          </button>
        ))}
      </div>
      <div className={styles.resultsSummary}>
        <p role="status" aria-live="polite" aria-atomic="true">{items.length} {items.length === 1 ? "result" : "results"}{query ? " for “" + query + "”" : " to explore"}</p>
        {category !== "all" || query ? <button type="button" onClick={reset}>Reset filters</button> : null}
      </div>

      <ul className={styles.grid} id="shop-results" aria-label="Store results">
        {items.map((item) => {
          const external = item.href.startsWith("https://");
          return (
            <li key={item.id} className={styles.card} data-shop-item={item.id} data-category={item.category}>
              <div className={styles.cardVisual} data-kind={item.category}>
                <span className={styles.itemLabel}>{item.label}</span>
                {item.image ? <Image src={item.image.src} alt={item.image.alt} width={item.image.width} height={item.image.height}
                  className={styles.cover} sizes="(max-width: 600px) 46vw, 180px" />
                  : item.category === "career" ? <div className={styles.resumeVisual} aria-hidden="true"><b>YOUR NAME</b><span>YOUR TRADE · YOUR EXPERIENCE</span><i /><i /><strong>EXPERIENCE</strong><i /><i /><i /><strong>SKILLS &amp; TRAINING</strong><i /><i /></div>
                    : <ToolSilhouette name={item.icon || "wrench"} size={140} className={styles.toolIcon} />}
                <span className={styles.visualCaption}>{item.category === "tools" ? "BUILT FOR THE WORK" : item.category === "career" ? "SHOW WHAT YOU BRING" : "BUILT BY HUSTLE, BACKED BY TRADES"}</span>
              </div>
              <div className={styles.cardContent}>
                <p className={styles.seller}>{item.category === "tools" ? "TOOL PLANNING GUIDE" : "AVAILABLE THROUGH"} · {brandText(item.seller)}</p>
                <h3>{brandText(item.title)}</h3>
                <p className={styles.description}>{item.description}</p>
                <div className={styles.priceBlock}>
                  {item.price ? <strong>${item.price}<span>{item.category === "career" ? " to unlock" : " USD"}</span></strong> : null}
                  <p>{item.priceNote}</p>
                </div>
                <Link href={item.href} target={external ? "_blank" : undefined} rel={shopLinkRel(item)} className={styles.purchaseLink}
                  aria-label={item.action + ": " + item.title + (external ? " (opens in a new tab)" : "")}
                  data-cta={"shop-" + item.id} data-cta-location="shop_catalog">
                  {item.action}
                </Link>
                <p className={styles.delivery}>{item.delivery}</p>
                {item.affiliate ? <p className={styles.affiliateNote}>Affiliate link: we may earn a commission from qualifying purchases.</p> : null}
                {item.id === "direct-ebook" ? <Link href="/book/refund-policy" className={styles.policyLink}>PDF delivery and refund policy</Link> : null}
                {item.id === "resume-builder" ? <Link href="/resume-builder/refund-policy" className={styles.policyLink}>What your unlock includes</Link> : null}
                {item.id === "trade-hustl3-paperback" ? <Link href="/book#availability" className={styles.policyLink}>Explore hardcover and other digital formats</Link> : null}
              </div>
            </li>
          );
        })}
      </ul>
      {items.length === 0 ? <div className={styles.emptyState}><h3>No matches yet.</h3><p>Try a trade name, “book,” or “resume,” or browse the whole store.</p><button type="button" onClick={reset}>Show everything</button></div> : null}
      <aside className={styles.retailerNote} aria-label="About tool purchases">
        <ToolSilhouette name="wrench" size={34} />
        <div><h3>Plan your tools before you buy.</h3><p>Our free tool guides help you plan your kit by trade. Tool purchases are not available yet. When approved affiliate shopping links are added, we may earn a commission from qualifying purchases.</p>
          <p><Link href="/tools" className={styles.policyLink}>Explore the tool guides</Link>{" · "}<Link href="/affiliate-disclosure" className={styles.policyLink}>Read our Affiliate Disclosure</Link></p>
        </div>
      </aside>
    </section>
  );
}
