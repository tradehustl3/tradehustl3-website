import type { Metadata } from "next";
import Link from "next/link";
import { CtaAnalytics } from "../cta-analytics";
import { homeBodyFont, homeDisplayFont } from "../home-fonts";
import { JourneyView } from "../platform/journey-view";
import { ProductOffers, StageBadge, TrackedLink } from "../platform/platform-parts";
import platform from "../platform/platform.module.css";
import { ResourceFooter, ResourceHeader } from "../resources/resource-chrome";
import styles from "../resources/resources.module.css";
import { HUB_OG_IMAGE, SITE_NAME, SITE_URL } from "../site";
import { START_HERE_PATH, journeyBySlug, journeyPath, nextStageAfter, type JourneySlug } from "./journeys";

function pageTitle(label: string) {
  return `${label}: Your Skilled-Trades Path | TRADE HUSTL3`;
}

export function journeyMetadata(slug: JourneySlug): Metadata {
  const journey = journeyBySlug(slug);
  const title = pageTitle(journey.label);
  const description = `${journey.headline}. ${journey.audience} Free steps in order, from TRADE HUSTL3.`;
  const path = journeyPath(slug);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      siteName: SITE_NAME,
      locale: "en_US",
      type: "website",
      images: [{ url: HUB_OG_IMAGE, type: "image/jpeg", width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [HUB_OG_IMAGE] },
  };
}

/** One "Start Here" hub: the free steps in journey order, then the paid tool that fits. */
export function JourneyHub({ slug }: { slug: JourneySlug }) {
  const journey = journeyBySlug(slug);
  const next = nextStageAfter(journey);
  const location = `journey_${journey.slug.replace(/-/g, "_")}`;
  const pageUrl = `${SITE_URL}${journeyPath(slug)}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Start Here", item: `${SITE_URL}${START_HERE_PATH}` },
      { "@type": "ListItem", position: 3, name: journey.label, item: pageUrl },
    ],
  };

  return (
    <main className={`${styles.page} ${homeDisplayFont.variable} ${homeBodyFont.variable}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <CtaAnalytics />
      <JourneyView page="journey_hub" journey={journey.slug} />
      <ResourceHeader current="start-here" />

      <section className={styles.hero} aria-labelledby="page-title">
        <div className={styles.heroInner}>
          <nav className={styles.breadcrumb} aria-label="Breadcrumb">
            <Link href={START_HERE_PATH}>Start Here</Link> / {journey.label}
          </nav>
          <p className={styles.kicker}>START HERE · {journey.label.toUpperCase()}</p>
          <h1 id="page-title" className={styles.h1}>{journey.headline}</h1>
          <p className={styles.lead}>{journey.intro}</p>
          <p className={styles.lead}>{journey.audience}</p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="steps-title">
        <h2 id="steps-title" className={styles.h2}>Your steps, in order</h2>
        <p className={styles.body}>All free. Each one says which career stage it serves.</p>
        <ol className={platform.stepList}>
          {journey.steps.map((step) => (
            <li key={step.item + step.title} className={platform.stepItem}>
              <div className={platform.stepBody}>
                <StageBadge stage={step.stage} />
                <h3>{step.title}</h3>
                <p>{step.text}</p>
                <TrackedLink className={platform.stepLink} href={step.href} location={location} item={step.item}>
                  {step.title}
                </TrackedLink>
              </div>
            </li>
          ))}
        </ol>
        {journey.helperNote ? <p className={platform.note}>{journey.helperNote}</p> : null}
      </section>

      <section className={styles.section} aria-labelledby="tools-title">
        <h2 id="tools-title" className={styles.h2}>When you&apos;re ready</h2>
        <p className={styles.body}>The free steps come first. These are the TRADE <i className="brand-hustl3">HUSTL3</i> tools that fit this path.</p>
        <ProductOffers products={journey.products} location={`${location}_offer`} />
      </section>

      <section className={styles.section} aria-labelledby="next-title">
        <h2 id="next-title" className={styles.h2}>Where this path leads</h2>
        {next ? (
          <p className={styles.body}>
            <StageBadge stage={next.id} /> {next.question} When you get there, pick the next path on <Link href={START_HERE_PATH}>Start Here</Link>.
          </p>
        ) : (
          <p className={styles.body}>
            This is the top of the career path: leading, earning more, or running your own shop. Look back at <Link href={START_HERE_PATH}>Start Here</Link> anytime to help someone just getting in.
          </p>
        )}
      </section>

      <div className={platform.spacer} aria-hidden="true" />
      <ResourceFooter ctaLocation={`${location}_footer`} />
    </main>
  );
}
