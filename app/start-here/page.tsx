import type { Metadata } from "next";
import Link from "next/link";
import { CtaAnalytics } from "../cta-analytics";
import { homeBodyFont, homeDisplayFont } from "../home-fonts";
import { PATHWAYS } from "../pathways/pathway-data";
import { JourneyView } from "../platform/journey-view";
import { StageStrip } from "../platform/platform-parts";
import platform from "../platform/platform.module.css";
import { ResourceFooter, ResourceHeader } from "../resources/resource-chrome";
import styles from "../resources/resources.module.css";
import { HUB_OG_IMAGE, SITE_NAME, SITE_URL } from "../site";
import { EDUCATOR_PATH, JOURNEYS, LANE_FINDER_PATH, START_HERE_PATH, journeyPath } from "./journeys";
import { LANE_FINDER_QUESTIONS } from "./lane-finder-data";

const PAGE_TITLE = "Start Here: Your Skilled-Trades Career Path | TRADE HUSTL3";
const PAGE_DESCRIPTION =
  "Pick where you are, from in school to ready to lead, and get the free steps in order: explore the trades, get qualified, get job-ready, and move up.";

export const metadata: Metadata = {
  title: { absolute: PAGE_TITLE },
  description: PAGE_DESCRIPTION,
  alternates: { canonical: START_HERE_PATH },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: START_HERE_PATH,
    siteName: SITE_NAME,
    locale: "en_US",
    type: "website",
    images: [{ url: HUB_OG_IMAGE, type: "image/jpeg", width: 1200, height: 630, alt: PAGE_TITLE }],
  },
  twitter: { card: "summary_large_image", title: PAGE_TITLE, description: PAGE_DESCRIPTION, images: [HUB_OG_IMAGE] },
};

const PAGE_URL = `${SITE_URL}${START_HERE_PATH}`;
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CollectionPage",
      "@id": `${PAGE_URL}#webpage`,
      url: PAGE_URL,
      name: PAGE_TITLE,
      description: PAGE_DESCRIPTION,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en-US",
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Start Here", item: PAGE_URL },
      ],
    },
  ],
};

export default function StartHerePage() {
  return (
    <main className={`${styles.page} ${homeDisplayFont.variable} ${homeBodyFont.variable}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <CtaAnalytics />
      <JourneyView page="start_here" journey="index" />
      <ResourceHeader current="start-here" />

      <section className={styles.hero} aria-labelledby="page-title">
        <div className={styles.heroInner}>
          <p className={styles.kicker}>START HERE · FREE TO USE</p>
          <h1 id="page-title" className={styles.h1}>From &ldquo;what are the trades?&rdquo; <span>to running the crew.</span></h1>
          <p className={styles.lead}>
            Pick where you are right now. Each path lays out the free steps in order, what each step is for, and where it leads next. Nothing here needs an account.
          </p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="paths-title">
        <div className={styles.sectionHead}>
          <div>
            <p className={`${styles.kicker} ${styles.kickerRed}`}>PICK YOUR PATH</p>
            <h2 id="paths-title" className={styles.h2}>Where are you in your trade journey?</h2>
          </div>
        </div>
        <ul className={platform.cardGrid}>
          {JOURNEYS.map((journey) => (
            <li key={journey.slug}>
              <Link
                className={platform.card}
                href={journeyPath(journey.slug)}
                data-analytics-event="select_content"
                data-location="start_here_paths"
                data-destination={journeyPath(journey.slug)}
                data-item={journey.slug}
              >
                <h3>{journey.label}</h3>
                <p>{journey.audience}</p>
                <span className={platform.cardCta}>See your path <span aria-hidden="true">→</span></span>
              </Link>
            </li>
          ))}
          <li>
            <Link
              className={`${platform.card} ${platform.cardDark}`}
              href={EDUCATOR_PATH}
              data-analytics-event="select_content"
              data-location="start_here_paths"
              data-destination={EDUCATOR_PATH}
              data-item="educators"
            >
              <h3>Teachers &amp; programs</h3>
              <p>Trade schools, high schools, Job Corps centers, and workforce programs: map the book to your class.</p>
              <span className={platform.cardCta}>See the educator page <span aria-hidden="true">→</span></span>
            </Link>
          </li>
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="lane-title">
        <div className={platform.offer}>
          <span className={platform.offerKicker}>NOT SURE WHICH TRADE?</span>
          <h2 id="lane-title" className={styles.h2}>Take the lane finder</h2>
          <p>{LANE_FINDER_QUESTIONS.length} quick questions about how you like to work. You get two or three trade families to look at first, with the reasons. No account, no email.</p>
          <Link
            className={platform.offerCta}
            href={LANE_FINDER_PATH}
            data-analytics-event="cta_click"
            data-location="start_here_lane_finder"
            data-destination={LANE_FINDER_PATH}
            data-item="lane_finder"
          >
            Start the lane finder <span aria-hidden="true">&nbsp;→</span>
          </Link>
        </div>
      </section>

      <section className={styles.section} id="pathways" aria-labelledby="pathways-title">
        <div className={styles.sectionHead}>
          <div>
            <p className={`${styles.kicker} ${styles.kickerRed}`}>PATHWAY MAPS</p>
            <h2 id="pathways-title" className={styles.h2}>Step by step, with the sources</h2>
            <p className={styles.body}>Each map goes from curious to leading a crew. Every requirement links to the agency or organization behind it. More trades are on the way.</p>
          </div>
        </div>
        <ul className={platform.cardGrid}>
          {PATHWAYS.map((pathway) => (
            <li key={pathway.slug}>
              <Link
                className={platform.card}
                href={pathway.path}
                data-analytics-event="select_content"
                data-location="start_here_pathways"
                data-destination={pathway.path}
                data-item={pathway.slug}
              >
                <h3>{pathway.title}</h3>
                <p>{pathway.familyDescription}</p>
                <span className={platform.cardCta}>Open the pathway map <span aria-hidden="true">→</span></span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="stages-title">
        <p className={`${styles.kicker} ${styles.kickerRed}`}>ENTER • EARN • ELEVATE</p>
        <h2 id="stages-title" className={styles.h2}>One career path, six stages</h2>
        <p className={styles.body}>Every page on TRADE <i className="brand-hustl3">HUSTL3</i> serves one of these stages and points you to the next one.</p>
        <StageStrip />
      </section>

      <div className={platform.spacer} aria-hidden="true" />
      <ResourceFooter ctaLocation="start_here_footer" />
    </main>
  );
}
