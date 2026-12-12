import Link from "next/link";
import { CtaAnalytics } from "../../cta-analytics";
import { homeBodyFont, homeDisplayFont } from "../../home-fonts";
import { pathwayPath, PATHWAYS } from "../../pathways/pathway-data";
import { ResourceFooter, ResourceHeader } from "../../resources/resource-chrome";
import styles from "../../resources/resources.module.css";
import { TRADE_CAREER_FAMILIES } from "../../resume-examples/trade-career-catalog";
import { SITE_URL } from "../../site";
import { guidePageMetadata, guideStructuredData } from "../page-metadata";
import plan from "../plan.module.css";
import { LANE_FINDER_PATH, START_HERE_PATH, startPathHref } from "../start-here-data";
import {
  encodeLaneAnswers,
  hasAnyAnswer,
  LANE_QUESTIONS,
  parseLaneAnswers,
  suggestLanes,
  unansweredQuestions,
} from "./lane-finder-data";
import { LaneFinderEnhancer } from "./lane-finder-enhancer";

const TITLE = "Trade Lane Finder: 10 Questions to Find Trades That Fit You | TRADE HUSTL3";
const DESCRIPTION = "Answer 10 quick questions, with no account or email, and see 2 or 3 skilled-trade families that fit you, with the reasons drawn from your own answers.";

export const metadata = guidePageMetadata({ path: LANE_FINDER_PATH, title: TITLE, description: DESCRIPTION });

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const familyBySlug = new Map(TRADE_CAREER_FAMILIES.map((family) => [family.slug as string, family]));
const pathwayByFamily = new Map(PATHWAYS.map((pathway) => [pathway.family.slug as string, pathway]));

export default async function LaneFinderPage({ searchParams }: { searchParams: SearchParams }) {
  const answers = parseLaneAnswers(await searchParams);
  const started = hasAnyAnswer(answers);
  const missing = started ? unansweredQuestions(answers) : [];
  const complete = started && missing.length === 0;
  const suggestions = complete ? suggestLanes(answers) : [];
  const code = encodeLaneAnswers(answers);
  const shareUrl = `${SITE_URL}${LANE_FINDER_PATH}?a=${code}#results`;
  const missingIds = new Set(missing.map((question) => question.id));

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
      <CtaAnalytics />
      <LaneFinderEnhancer started={started} complete={complete} code={code} families={suggestions.map((suggestion) => suggestion.family)} />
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
        {complete ? (
          <section id="results" className={plan.finder} aria-labelledby="results-title" tabIndex={-1}>
            <h2 id="results-title" className={styles.h2}>Trade families to look at</h2>
            <p className={styles.body}>These are suggestions from your answers, not a test or a promise. Use them as a starting point, then read about each one.</p>
            <ol className={plan.results}>
              {suggestions.map((suggestion, index) => {
                const family = familyBySlug.get(suggestion.family);
                if (!family) return null;
                const pathway = pathwayByFamily.get(family.slug);
                const links = [
                  { label: "Job titles in this family", href: `/resume-examples#${family.slug}` },
                  { label: "Credentials for this trade", href: `/resources/certifications#trade-${family.slug}` },
                  ...(pathway ? [{ label: "Walk the full career path", href: pathwayPath(pathway.slug) }] : []),
                  ...(family.guideHref ? [{ label: "Trade resume guide", href: family.guideHref }] : []),
                ];
                return (
                  <li key={family.slug} className={plan.result}>
                    <span className={plan.offerLabel}>SUGGESTION {index + 1}</span>
                    <h3>{family.name}</h3>
                    <p>{family.description}</p>
                    <p><strong>Why it came up:</strong></p>
                    <ul className={plan.reasons}>
                      {suggestion.reasons.map((reason) => (
                        <li key={reason.question}>You answered &ldquo;{reason.answer}&rdquo; to &ldquo;{reason.question}&rdquo;</li>
                      ))}
                    </ul>
                    <div className={plan.resultLinks}>
                      {links.map((link) => (
                        <Link key={link.href} href={link.href} data-analytics-event="select_content" data-location="lane_finder_results" data-destination={link.href} data-item={family.slug}>
                          {link.label} →
                        </Link>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ol>

            <div className={plan.share}>
              <p><strong>Send these results to a parent or counselor.</strong> The link holds your answers, so it opens this same page. It has no name or contact details.</p>
              <div className={plan.shareRow}>
                <label className={plan.srOnly} htmlFor="lane-share-url">Results link</label>
                <input id="lane-share-url" className={plan.shareUrl} type="url" readOnly value={shareUrl} />
                <button type="button" className={plan.shareButton} data-lane-share hidden>Copy link</button>
              </div>
              <p data-lane-share-status aria-live="polite" />
            </div>

            <p className={styles.body}>
              Next: <Link className={styles.textLink} href={startPathHref("in-school")}>a free plan for students</Link> or{" "}
              <Link className={styles.textLink} href={startPathHref("changing-careers")}>a free plan for career changers</Link>.
            </p>
            <h2 className={styles.h2}>Change your answers</h2>
          </section>
        ) : null}

        <form id="lane-finder-form" className={plan.finder} method="get" action={LANE_FINDER_PATH} aria-label="Lane finder questions">
          {complete ? null : <h2 className={styles.h2}>Your 10 questions</h2>}
          <p className={plan.privacyNote}>
            If you leave and come back on this device, your answers are still here: they&apos;re kept in this browser for 30 days, never on our servers.
            When you press the button, your answers go into the page address so the results can be shared.
          </p>
          <p className={plan.notice} data-lane-restored hidden>
            We picked up where you left off. <button type="button" className={styles.textLink} data-lane-reset>Start over</button>
          </p>
          {missing.length ? (
            <p className={`${plan.notice} ${plan.noticeError}`} role="alert">
              Answer {missing.length === 1 ? "one more question" : `${missing.length} more questions`} to see your results: {missing.map((question) => `question ${LANE_QUESTIONS.indexOf(question) + 1}`).join(", ")}.
            </p>
          ) : null}

          {LANE_QUESTIONS.map((question, index) => (
            <fieldset key={question.id} className={plan.question} data-missing={missingIds.has(question.id) || undefined}>
              <legend>
                <span className={plan.questionNumber}>QUESTION {index + 1} OF {LANE_QUESTIONS.length}</span>
                {question.prompt}
              </legend>
              {question.options.map((option) => (
                <label key={option.id} className={plan.choice}>
                  <input type="radio" name={question.id} value={option.id} required defaultChecked={answers[index] === option.id} />
                  <span>{option.label}</span>
                </label>
              ))}
            </fieldset>
          ))}

          <div className={plan.finderActions}>
            <button type="submit" className={`${styles.primaryCta} ${plan.submit}`}>{complete ? "Update my results" : "See my trade lanes"} <span aria-hidden="true">→</span></button>
            <Link className={styles.textLink} href={START_HERE_PATH}>Back to Start Here</Link>
          </div>
          <p className={plan.privacyNote}>
            How it works: each answer adds points to the trade families it fits, and the families with the most points are shown. The points are TRADE HUSTL3 career advice.
            How people usually get started in a trade follows the U.S. Bureau of Labor Statistics descriptions on our trade pages.
          </p>
        </form>
      </div>

      <ResourceFooter ctaLocation="lane_finder_footer" />
    </main>
  );
}
