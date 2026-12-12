import Link from "next/link";
import { CtaAnalytics } from "../cta-analytics";
import { homeBodyFont, homeDisplayFont } from "../home-fonts";
import { PATHWAYS } from "../pathways/pathway-data";
import { ResourceFooter, ResourceHeader } from "../resources/resource-chrome";
import styles from "../resources/resources.module.css";
import { guidePageMetadata, guideStructuredData } from "./page-metadata";
import plan from "./plan.module.css";
import { StageLegend } from "./start-path-page";
import { LANE_FINDER_PATH, START_HERE_PATH, START_PATHS, startPathHref } from "./start-here-data";

const TITLE = "Start Here: Free Skilled-Trades Plans by Where You Are | TRADE HUSTL3";
const DESCRIPTION = "Pick where you are, from in school to ready to lead, and get a free step-by-step plan. Or take the 10-question lane finder to see which trades fit you.";

export const metadata = guidePageMetadata({ path: START_HERE_PATH, title: TITLE, description: DESCRIPTION });

export default function StartHerePage() {
  return (
    <main data-th3-page="" className={`${styles.page} ${homeDisplayFont.variable} ${homeBodyFont.variable}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(guideStructuredData({ path: START_HERE_PATH, title: TITLE, description: DESCRIPTION, crumbs: [{ name: "Start Here", path: START_HERE_PATH }] })) }}
      />
      <CtaAnalytics />
      <ResourceHeader current="start-here" />

      <section className={styles.hero} aria-labelledby="page-title">
        <div className={styles.heroInner}>
          <p className={styles.kicker}>START HERE</p>
          <h1 id="page-title" className={styles.h1}>Where are you <span>right now?</span></h1>
          <p className={styles.lead}>Pick the one that sounds like you. Each plan lists free steps in order and tells you which stage each step is for.</p>
        </div>
      </section>

      <div className={`${plan.wrap} ${plan.wrapWide}`}>
        <ul className={plan.pathGrid}>
          {START_PATHS.map((path) => (
            <li key={path.slug}>
              <Link className={plan.pathCard} href={startPathHref(path.slug)} data-analytics-event="select_content" data-location="start_here_index" data-destination={startPathHref(path.slug)} data-item={path.hubId}>
                <strong>{path.label}</strong>
                <span>{path.headline}</span>
                <em>See my plan →</em>
              </Link>
            </li>
          ))}
        </ul>

        <StageLegend stages={["enter", "earn", "elevate"]} />

        <section className={styles.bridgeInner} aria-labelledby="finder-title">
          <div>
            <p className={styles.kicker}>NOT SURE WHICH TRADE?</p>
            <h2 id="finder-title" className={styles.h2}>Take the lane finder</h2>
            <p className={styles.body}>Ten questions. No account, no email. You get 2 or 3 trade families to look at, with the answers that pointed there.</p>
          </div>
          <Link data-th3-action="" className={styles.primaryCta} href={LANE_FINDER_PATH} data-analytics-event="cta_click" data-location="start_here_index" data-destination={LANE_FINDER_PATH} data-item="lane_finder">
            Start the lane finder <span aria-hidden="true">→</span>
          </Link>
        </section>

        <h2 className={styles.h2}>Walk a whole career path</h2>
        <ul className={plan.pathGrid}>
          {PATHWAYS.map((pathway) => (
            <li key={pathway.slug}>
              <Link className={plan.pathCard} href={pathway.path} data-analytics-event="select_content" data-location="start_here_index" data-destination={pathway.path} data-item={`pathway_${pathway.slug}`}>
                <strong>{pathway.name}</strong>
                <span>Six stages, from Explore to Own, with U.S. Bureau of Labor Statistics pay.</span>
                <em>See the path →</em>
              </Link>
            </li>
          ))}
        </ul>

        <p className={styles.body}>
          Teacher, counselor, or program lead? <Link className={styles.textLink} href="/educators">See the page for educators →</Link>
        </p>
      </div>

      <ResourceFooter ctaLocation="start_here_footer" />
    </main>
  );
}
