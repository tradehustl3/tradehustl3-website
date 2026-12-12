import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CtaAnalytics } from "../cta-analytics";
import { homeBodyFont, homeDisplayFont } from "../home-fonts";
import { ResourceFooter, ResourceHeader } from "../resources/resource-chrome";
import styles from "../resources/resources.module.css";
import { guidePageMetadata, guideStructuredData } from "./page-metadata";
import plan from "./plan.module.css";
import {
  CAREER_STAGE_LABELS,
  CAREER_STAGE_MEANINGS,
  START_HERE_PATH,
  START_PATHS,
  startPathBySlug,
  startPathHref,
  type CareerStage,
  type StartPath,
} from "./start-here-data";

function startPath(slug: string): StartPath {
  const path = startPathBySlug(slug);
  if (!path) notFound();
  return path;
}

const pageTitle = (path: StartPath) => `${path.label}: Your Free Step-by-Step Plan | TRADE HUSTL3`;

export function startPathMetadata(slug: string): Metadata {
  const path = startPath(slug);
  return guidePageMetadata({ path: startPathHref(path.slug), title: pageTitle(path), description: path.metaDescription });
}

export function StageTag({ stage }: { stage: CareerStage }) {
  return <span className={`${plan.stageTag} ${plan[`stage-${stage}`]}`}>{CAREER_STAGE_LABELS[stage]}</span>;
}

export function StageLegend({ stages }: { stages: readonly CareerStage[] }) {
  return (
    <ul className={plan.legend} aria-label="What the stage tags mean">
      {stages.map((stage) => (
        <li key={stage}><StageTag stage={stage} /> <span>{CAREER_STAGE_MEANINGS[stage]}</span></li>
      ))}
    </ul>
  );
}

export function StartPathPage({ slug }: { slug: string }) {
  const path = startPath(slug);
  const href = startPathHref(path.slug);
  const stagesUsed = (["enter", "earn", "elevate"] as const).filter((stage) => path.steps.some((step) => step.stage === stage));
  const others = START_PATHS.filter((other) => other.slug !== path.slug);
  const location = `start_here_${path.hubId}`;

  return (
    <main data-th3-page="" className={`${styles.page} ${homeDisplayFont.variable} ${homeBodyFont.variable}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(guideStructuredData({
            path: href,
            title: pageTitle(path),
            description: path.metaDescription,
            crumbs: [{ name: "Start Here", path: START_HERE_PATH }, { name: path.label, path: href }],
            extra: [{
              "@type": "HowTo",
              "@id": `${href}#plan`,
              name: path.headline,
              step: path.steps.map((step, index) => ({ "@type": "HowToStep", position: index + 1, name: step.title, text: step.body, url: step.href })),
            }],
          })),
        }}
      />
      <CtaAnalytics />
      <ResourceHeader current="start-here" />

      <section className={styles.hero} aria-labelledby="page-title">
        <div className={styles.heroInner}>
          <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
            <Link href={START_HERE_PATH}>Start Here</Link> <span aria-hidden="true">/</span> {path.label}
          </nav>
          <p className={styles.kicker}>START HERE · {path.label.toUpperCase()}</p>
          <h1 id="page-title" className={styles.h1}>{path.headline}</h1>
          <p className={styles.lead}>{path.intro}</p>
        </div>
      </section>

      <div className={plan.wrap}>
        <h2 className={styles.h2}>Your free steps, in order</h2>
        <StageLegend stages={stagesUsed} />
        <ol className={plan.steps}>
          {path.steps.map((step) => (
            <li key={step.title} className={plan.step}>
              <div className={plan.stepBody}>
                <div className={plan.stepHead}>
                  <h3 className={plan.stepTitle}>
                    <Link href={step.href} data-analytics-event="select_content" data-location={location} data-destination={step.href} data-item={step.title}>
                      {step.title}
                    </Link>
                  </h3>
                  <StageTag stage={step.stage} />
                </div>
                <p className={plan.stepText}>{step.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <aside className={plan.offer} aria-labelledby="offer-title">
          <div>
            <span className={plan.offerLabel}>WHEN YOU&apos;RE READY · PAID</span>
            <h2 id="offer-title">{path.offer.title}</h2>
            <p>{path.offer.body}</p>
          </div>
          <Link
            className={styles.primaryCta}
            href={path.offer.href}
            data-analytics-event="cta_click"
            data-location={`${location}_offer`}
            data-destination={path.offer.href}
            data-item={path.offer.product}
          >
            {path.offer.cta} <span aria-hidden="true">→</span>
          </Link>
        </aside>

        <h2 className={styles.h2}>Not quite you?</h2>
        <ul className={plan.pathGrid}>
          {others.map((other) => (
            <li key={other.slug}>
              <Link className={plan.pathCard} href={startPathHref(other.slug)} data-analytics-event="select_content" data-location={`${location}_switch`} data-destination={startPathHref(other.slug)} data-item={other.hubId}>
                <strong>{other.label}</strong>
                <span>{other.headline}</span>
                <em>See this plan →</em>
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <ResourceFooter ctaLocation="start_here_footer" />
    </main>
  );
}
