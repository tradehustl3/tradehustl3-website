import Link from "next/link";
import { homeBodyFont, homeDisplayFont } from "../../home-fonts";
import { pathwayPath, PATHWAYS } from "../../pathways/pathway-data";
import { ResourceFooter, ResourceHeader } from "../../resources/resource-chrome";
import styles from "../../resources/resources.module.css";
import { TRADE_CAREER_FAMILIES } from "../../resume-examples/trade-career-catalog";
import { guidePageMetadata, guideStructuredData } from "../page-metadata";
import plan from "../plan.module.css";
import { LANE_FINDER_PATH, START_HERE_PATH } from "../start-here-data";
import { LaneFinder } from "./lane-finder";

const TITLE = "Trade Lane Finder: 10 Questions to Find Trades That Fit You | TRADE HUSTL3";
const DESCRIPTION = "Answer 10 quick questions, with no account or email, and see 2 or 3 skilled-trade families that fit you, with the reasons drawn from your own answers.";

export const metadata = guidePageMetadata({ path: LANE_FINDER_PATH, title: TITLE, description: DESCRIPTION });

const families = Object.fromEntries(TRADE_CAREER_FAMILIES.map((family) => {
  const pathway = PATHWAYS.find((entry) => entry.family.slug === family.slug);
  return [family.slug, {
    slug: family.slug, name: family.name, description: family.description,
    guideHref: family.guideHref, pathwayHref: pathway ? pathwayPath(pathway.slug) : undefined,
  }];
}));

export default function LaneFinderPage() {
  return (
    <main data-th3-page="" className={`${styles.page} ${homeDisplayFont.variable} ${homeBodyFont.variable}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(guideStructuredData({
            path: LANE_FINDER_PATH,
            title: TITLE,
            description: DESCRIPTION,
            crumbs: [{ name: "Start Here", path: START_HERE_PATH }, { name: "Lane finder", path: LANE_FINDER_PATH }],
          })),
        }}
      />
      <ResourceHeader current="start-here" />

      <section className={styles.hero} aria-labelledby="page-title">
        <div className={styles.heroInner}>
          <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
            <Link href={START_HERE_PATH}>Start Here</Link> <span aria-hidden="true">/</span> Lane finder
          </nav>
          <p className={styles.kicker}>LANE FINDER · 10 QUESTIONS</p>
          <h1 id="page-title" className={styles.h1}>Which trades <span>fit you?</span></h1>
          <p className={styles.lead}>Answer 10 questions about how you like to work. You&apos;ll get 2 or 3 trade families to look at, and the answers that pointed there. No account, no email.</p>
        </div>
      </section>

      <div className={plan.wrap}>
        <LaneFinder families={families} />
      </div>

      <ResourceFooter ctaLocation="lane_finder_footer" />
    </main>
  );
}
