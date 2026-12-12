import Link from "next/link";
import type { ReactNode } from "react";
import { CAREER_STAGES, PAID_PRODUCTS, careerStage, type CareerStageId, type PaidProductId } from "../start-here/journeys";
import styles from "./platform.module.css";

/** "ENTER · Stage 2 · Exploration": every page and step says which stage it serves. */
export function StageBadge({ stage, showTitle = true }: { stage: CareerStageId; showTitle?: boolean }) {
  const { word, number, title } = careerStage(stage);
  return (
    <span className={styles.stageBadge} data-word={word}>
      {word} · Stage {number}{showTitle ? ` · ${title}` : ""}
    </span>
  );
}

/** The six-stage career path, grouped under ENTER • EARN • ELEVATE. */
export function StageStrip() {
  return (
    <ol className={styles.stageStrip} aria-label="The six career stages">
      {CAREER_STAGES.map((stage) => (
        <li key={stage.id}>
          <StageBadge stage={stage.id} showTitle={false} />
          <strong>{stage.title}</strong>
          <span>{stage.question}</span>
        </li>
      ))}
    </ol>
  );
}

const isExternal = (href: string) => /^https?:/.test(href);

/**
 * A link that works for both internal pages and official external finders,
 * tagged for the site's analytics listener (CtaAnalytics).
 */
export function TrackedLink({
  href,
  location,
  item,
  event = "select_content",
  className,
  children,
}: {
  href: string;
  location: string;
  item: string;
  event?: "select_content" | "cta_click";
  className?: string;
  children: ReactNode;
}) {
  const data = { "data-analytics-event": event, "data-location": location, "data-destination": href, "data-item": item };
  if (isExternal(href)) {
    return (
      <a className={className} href={href} rel="noopener" {...data}>
        {children} <span aria-hidden="true">↗</span>
        <span className="sr-only"> (official site, opens outside TRADE HUSTL3)</span>
      </a>
    );
  }
  return (
    <Link className={className} href={href} {...data}>
      {children} <span aria-hidden="true">→</span>
    </Link>
  );
}

/** Paid products, offered once and after the free value. */
export function ProductOffers({ products, location }: { products: readonly PaidProductId[]; location: string }) {
  return (
    <div className={styles.offerGrid}>
      {products.map((id) => {
        const product = PAID_PRODUCTS[id];
        return (
          <article key={id} className={styles.offer}>
            <span className={styles.offerKicker}>{product.kicker}</span>
            <h3>{product.title}</h3>
            <p>{product.text}</p>
            <Link
              className={styles.offerCta}
              href={product.href}
              data-analytics-event="cta_click"
              data-location={location}
              data-destination={product.href}
              data-item={id}
              data-primary-cta="true"
            >
              {product.cta} <span aria-hidden="true">&nbsp;→</span>
            </Link>
          </article>
        );
      })}
    </div>
  );
}
