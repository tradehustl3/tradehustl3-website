import type { Metadata } from "next";
import Link from "next/link";
import { CtaAnalytics } from "../../cta-analytics";
import { homeBodyFont, homeDisplayFont } from "../../home-fonts";
import { pathwayForFamily } from "../../pathways/pathway-data";
import { JourneyView } from "../../platform/journey-view";
import { ProductOffers, StageBadge, TrackedLink } from "../../platform/platform-parts";
import platform from "../../platform/platform.module.css";
import { ResourceFooter, ResourceHeader } from "../../resources/resource-chrome";
import styles from "../../resources/resources.module.css";
import { HUB_OG_IMAGE, SITE_NAME, SITE_URL } from "../../site";
import { LANE_FINDER_PATH, START_HERE_PATH } from "../journeys";
import {
  LANE_FINDER_QUESTIONS,
  MIN_ANSWERED,
  SKIPPED,
  answeredCount,
  encodeLaneAnswers,
  laneFinderResults,
  parseLaneAnswers,
  type LaneAnswers,
} from "../lane-finder-data";
import { LaneFinderComplete, LaneFinderQuiz, type QuizQuestion } from "./lane-finder-quiz";

const PAGE_TITLE = "Lane Finder: Which Skilled Trade Fits You? | TRADE HUSTL3";
const PAGE_DESCRIPTION = `A free ${LANE_FINDER_QUESTIONS.length}-question quiz about how you like to work. Get two or three trade families to look at first, with the reasons. No account or email.`;

export const metadata: Metadata = {
  title: { absolute: PAGE_TITLE },
  description: PAGE_DESCRIPTION,
  alternates: { canonical: LANE_FINDER_PATH },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: LANE_FINDER_PATH,
    siteName: SITE_NAME,
    locale: "en_US",
    type: "website",
    images: [{ url: HUB_OG_IMAGE, type: "image/jpeg", width: 1200, height: 630, alt: PAGE_TITLE }],
  },
  twitter: { card: "summary_large_image", title: PAGE_TITLE, description: PAGE_DESCRIPTION, images: [HUB_OG_IMAGE] },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Reads ?a= (enhanced quiz, shared links) or q0…q9 (the no-JavaScript form). */
function answersFromParams(params: Record<string, string | string[] | undefined>): LaneAnswers | null {
  const encoded = parseLaneAnswers(first(params.a));
  if (encoded) return encoded;
  const hasFormFields = LANE_FINDER_QUESTIONS.some((_, index) => first(params[`q${index}`]) !== undefined);
  if (!hasFormFields) return null;
  return parseLaneAnswers(
    LANE_FINDER_QUESTIONS.map((_, index) => {
      const value = first(params[`q${index}`]);
      return value && /^\d$/.test(value) ? value : SKIPPED;
    }).join(""),
  );
}

const QUIZ_QUESTIONS: readonly QuizQuestion[] = LANE_FINDER_QUESTIONS.map((question) => ({
  id: question.id,
  prompt: question.prompt,
  options: question.options.map((option) => option.label),
}));

export default async function LaneFinderPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const answers = answersFromParams(params);
  const results = answers ? laneFinderResults(answers) : [];
  const showResults = results.length > 0;
  const tooFew = answers !== null && !showResults;
  const resultsUrl = answers ? `${SITE_URL}${LANE_FINDER_PATH}?a=${encodeLaneAnswers(answers)}` : "";

  return (
    <main className={`${styles.page} ${homeDisplayFont.variable} ${homeBodyFont.variable}`}>
      <CtaAnalytics />
      <JourneyView page="lane_finder" journey="lane_finder" stage="exploration" />
      <ResourceHeader current="start-here" />

      <section className={styles.hero} aria-labelledby="page-title">
        <div className={styles.heroInner}>
          <nav className={styles.breadcrumb} aria-label="Breadcrumb">
            <Link href={START_HERE_PATH}>Start Here</Link> / Lane finder
          </nav>
          <StageBadge stage="exploration" />
          <h1 id="page-title" className={styles.h1}>{showResults ? <>Your lanes <span>to look at first</span></> : <>Find your lane. <span>{LANE_FINDER_QUESTIONS.length} questions.</span></>}</h1>
          <p className={styles.lead}>
            {showResults
              ? "These are suggestions based on how you said you like to work. They are a place to start looking, not a test of what you can do."
              : "Answer for how you like to work, not what you think a trade wants to hear. You can skip any question. Nothing is saved on our side and no account is needed."}
          </p>
        </div>
      </section>

      {showResults && answers ? (
        <>
          <LaneFinderComplete families={results.map((result) => result.slug).join(",")} count={results.length} clearDone={first(params.done) === "1"} />
          <section className={styles.section} aria-labelledby="results-title">
            <h2 id="results-title" className={styles.h2}>{results.length} trade families for you</h2>
            <p className={styles.body}>
              Based on your {answeredCount(answers)} answers. The reasons repeat what you told us; they are TRADE <i className="brand-hustl3">HUSTL3</i>&apos;s way of sorting the trades, not an official rating.
            </p>
            <ol className={platform.resultList}>
              {results.map((result) => {
                const pathway = pathwayForFamily(result.slug);
                const familyHref = `/resources/certifications#trade-${result.slug}`;
                return (
                  <li key={result.slug} className={platform.result}>
                    <h3>{result.name}</h3>
                    <p>{result.description}</p>
                    <p><strong>Why it came up:</strong> {result.reasons.join("; ")}.</p>
                    <ul className={platform.linkList}>
                      <li>
                        <TrackedLink href={familyHref} location="lane_finder_result" item={result.slug}>
                          See this trade family&apos;s job titles and credentials
                        </TrackedLink>
                      </li>
                      {pathway ? (
                        <li>
                          <TrackedLink href={pathway.path} location="lane_finder_result" item={`pathway_${pathway.slug}`}>
                            Open the {pathway.title} pathway map
                          </TrackedLink>
                        </li>
                      ) : null}
                    </ul>
                  </li>
                );
              })}
            </ol>
            <div className={platform.shareBox}>
              <strong>Save or share your results</strong>
              <span>This link brings these results back. Send it to a parent, counselor, or teacher, or bookmark it.</span>
              <code>{resultsUrl}</code>
            </div>
            <p className={styles.body}>
              <Link className={styles.textLink} href={LANE_FINDER_PATH} data-analytics-event="cta_click" data-location="lane_finder_result" data-destination={LANE_FINDER_PATH} data-item="restart">
                Take it again
              </Link>
              {" · "}
              <Link className={styles.textLink} href={START_HERE_PATH} data-analytics-event="cta_click" data-location="lane_finder_result" data-destination={START_HERE_PATH} data-item="start_here">
                Pick your path on Start Here
              </Link>
            </p>
          </section>
          <section className={styles.section} aria-labelledby="book-title">
            <h2 id="book-title" className={styles.h2}>Go deeper on choosing a trade</h2>
            <p className={styles.body}>The book has a directory of 200 trades and a full chapter on choosing the right trade for you. Start with the free sample.</p>
            <ProductOffers products={["book"]} location="lane_finder_offer" />
          </section>
        </>
      ) : (
        <section className={styles.section} aria-labelledby="quiz-title">
          <h2 id="quiz-title" className="sr-only">Lane finder questions</h2>
          {tooFew ? (
            <p className={platform.note} role="status">
              Answer at least {MIN_ANSWERED} questions to see your lanes. You can skip the rest.
            </p>
          ) : null}
          <LaneFinderQuiz questions={QUIZ_QUESTIONS} action={LANE_FINDER_PATH} minAnswered={MIN_ANSWERED} />
          <p className={styles.sourceNote}>
            Want to browse instead? See <Link href="/resume-examples">every trade family</Link>.
          </p>
        </section>
      )}

      <div className={platform.spacer} aria-hidden="true" />
      <ResourceFooter ctaLocation="lane_finder_footer" />
    </main>
  );
}
