import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CtaAnalytics } from "../cta-analytics";
import { homeBodyFont, homeDisplayFont } from "../home-fonts";
import { formatCount, formatHourly, formatPay } from "../resources/labor-market";
import { ResourceFooter, ResourceHeader } from "../resources/resource-chrome";
import styles from "../resources/resources.module.css";
import { guidePageMetadata, guideStructuredData } from "../start-here/page-metadata";
import plan from "../start-here/plan.module.css";
import { START_HERE_PATH, startPathHref } from "../start-here/paths";
import { StageLegend, StageTag } from "../start-here/start-path-page";
import { PATHWAYS, pathwayBySlug, type Pathway, type PathwayPay } from "./pathway-data";

const formatDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

function pathway(slug: string): Pathway {
  const found = pathwayBySlug(slug);
  if (!found) notFound();
  return found;
}

function PaySource({ pay }: { pay: PathwayPay }) {
  const program = pay.source === "oews"
    ? <>Occupational Employment and Wage Statistics, {pay.payPeriod}, for &ldquo;{pay.title}&rdquo; (SOC {pay.soc}),{" "}<a href={pay.sourceUrl} rel="noopener">national estimates</a></>
    : <><a href={pay.sourceUrl} rel="noopener">Occupational Outlook Handbook</a>, for &ldquo;{pay.title}&rdquo; (SOC {pay.soc}): median pay and pay range for {pay.payPeriod}, jobs and projected growth</>;
  const separateGrowth = pay.growth && pay.growth.url !== pay.sourceUrl;
  const separateRange = pay.range.url !== pay.sourceUrl;
  return (
    <p className={styles.sourceNote}>
      Source: U.S. Bureau of Labor Statistics, {program}. Checked {formatDate(pay.checkedOn)}.
      {separateGrowth && pay.growth ? (
        <> Growth: <a href={pay.growth.url} rel="noopener">BLS Occupational Outlook Handbook</a>, checked {formatDate(pay.growth.checkedOn)}.</>
      ) : null}
      {separateRange ? (
        <> Pay range: <a href={pay.range.url} rel="noopener">BLS Occupational Outlook Handbook</a>, checked {formatDate(pay.range.checkedOn)}.</>
      ) : null}{" "}
      The median is the middle wage: half of workers earned more and half earned less. Pay differs by location, experience, and employer.
      {pay.scope ? <> {pay.scope}</> : null}
    </p>
  );
}

const pageTitle = (map: Pathway) => `${map.name} Career Path: 6 Stages, Credentials & Pay | TRADE HUSTL3`;

export function pathwayMetadata(slug: string): Metadata {
  const map = pathway(slug);
  return guidePageMetadata({ path: map.path, title: pageTitle(map), description: map.metaDescription });
}

export function PathwayPage({ slug }: { slug: string }) {
  const map = pathway(slug);
  const { pay } = map;
  const other = PATHWAYS.filter((candidate) => candidate.slug !== map.slug);
  const location = `pathway_${map.slug}`;

  return (
    <main data-th3-page="" className={`${styles.page} ${homeDisplayFont.variable} ${homeBodyFont.variable}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(guideStructuredData({
            path: map.path,
            title: pageTitle(map),
            description: map.metaDescription,
            crumbs: [{ name: "Start Here", path: START_HERE_PATH }, { name: `${map.name} career path`, path: map.path }],
            extra: [{
              "@type": "Occupation",
              "@id": `${map.path}#occupation`,
              name: pay.title,
              occupationalCategory: pay.soc,
              estimatedSalary: {
                "@type": "MonetaryAmountDistribution",
                name: "Median annual wage",
                currency: "USD",
                duration: "P1Y",
                median: pay.medianAnnual,
              },
              mainEntityOfPage: { "@id": `${map.path}#webpage` },
            }],
          })),
        }}
      />
      <CtaAnalytics />
      <ResourceHeader current="pathways" />

      <section className={styles.hero} aria-labelledby="page-title">
        <div className={styles.heroInner}>
          <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
            <Link href={START_HERE_PATH}>Start Here</Link> <span aria-hidden="true">/</span> {map.name} career path
          </nav>
          <p className={styles.kicker}>CAREER PATH · EXPLORE TO OWN</p>
          <h1 id="page-title" className={styles.h1}>{map.name} <span>career path</span></h1>
          <p className={styles.lead}>{map.intro}</p>
        </div>
      </section>

      <div className={plan.wrap}>
        <section className={plan.block} aria-labelledby="facts-title">
          <h2 id="facts-title" className={styles.h2}>By the numbers</h2>
          <dl className={plan.factStrip}>
            <div><dt>Median pay per year, {pay.payPeriod}</dt><dd>{formatPay(pay.medianAnnual)}</dd></div>
            <div><dt>Median pay per hour, {pay.payPeriod}</dt><dd>{formatHourly(pay.medianHourly)}</dd></div>
            <div><dt>National pay range per year, {pay.range.period}</dt><dd>{formatPay(pay.range.lowest10Annual)} to {formatPay(pay.range.highest10Annual)}</dd></div>
            <div><dt>{pay.count.label}</dt><dd>{formatCount(pay.count.value)}</dd></div>
            {pay.growth ? (
              <div><dt>Projected growth, {pay.growth.period}</dt><dd>{pay.growth.percent}%</dd></div>
            ) : null}
          </dl>
          <p className={styles.body}>
            Across the U.S., the lowest 10% of workers in this occupation earned less than {formatPay(pay.range.lowest10Annual)} a year, and the highest 10% earned more than {formatPay(pay.range.highest10Annual)}.
          </p>
          <PaySource pay={pay} />
        </section>

        <section className={plan.block} aria-labelledby="stages-title">
          <h2 id="stages-title" className={styles.h2}>The six stages</h2>
          <StageLegend stages={["enter", "earn", "elevate"]} />
          <ol className={plan.stageNav} aria-label="Jump to a stage">
            {map.stages.map((stage, index) => (
              <li key={stage.id}><a href={`#${stage.id}`}>{index + 1}. {stage.label}</a></li>
            ))}
          </ol>
        </section>

        {map.stages.map((stage, index) => (
          <section key={stage.id} id={stage.id} className={plan.stageCard} aria-labelledby={`${stage.id}-title`}>
            <div className={plan.stageMeta}>
              <span className={plan.offerLabel}>STAGE {index + 1} OF {map.stages.length}</span>
              <StageTag stage={stage.brandStage} />
            </div>
            <h2 id={`${stage.id}-title`}>{stage.label}</h2>
            <p className={plan.stageQuestion}>{stage.question}</p>

            {stage.fact && "text" in stage.fact ? (
              <div className={plan.block}>
                <h3>{stage.id === "explore" ? "What the work is" : "How people usually start"}</h3>
                <p>{stage.fact.text}</p>
                <p className={plan.source}>
                  Source: <a href={stage.fact.source.url} rel="noopener">{stage.fact.source.label}</a>, checked {formatDate(stage.fact.checkedOn)}.
                </p>
              </div>
            ) : null}

            {stage.fact && "roles" in stage.fact ? (
              <div className={plan.block}>
                <h3>Job titles you&apos;ll see</h3>
                <ul className={plan.roleList}>{stage.fact.roles.map((role) => <li key={role}>{role}</li>)}</ul>
              </div>
            ) : null}

            {stage.credentials.length ? (
              <div className={plan.block}>
                <h3>Credentials at this stage</h3>
                <ul className={plan.credList}>
                  {stage.credentials.map((credential) => (
                    <li key={credential.slug}>
                      <Link href={credential.href} data-analytics-event="select_content" data-location={location} data-destination={credential.href} data-item={credential.slug}>{credential.name}</Link>
                      <span>{credential.summary}</span>
                      <span>Who requires it: {credential.requirementLabel} · From the Credential Center, checked {formatDate(credential.lastVerified)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {stage.variesByState ? (
              <p className={plan.stateFlag}><b>VARIES BY STATE</b><span>Licenses and what work needs one are set by each state, and sometimes by cities or counties. Check the rules where you work.</span></p>
            ) : null}

            <div className={plan.adviceBox}>
              <span className={plan.adviceLabel}>TRADE <i className="brand-hustl3">HUSTL3</i> ADVICE</span>
              <p>{stage.advice}</p>
            </div>

            <div className={plan.stageLinks}>
              {stage.links.map((link) => (
                <Link key={link.href} href={link.href} data-analytics-event="select_content" data-location={location} data-destination={link.href} data-item={`${stage.id}:${link.label}`}>{link.label} →</Link>
              ))}
            </div>
          </section>
        ))}

        <aside className={plan.offer} aria-labelledby="next-title">
          <div>
            <span className={plan.offerLabel}>KEEP GOING · FREE</span>
            <h2 id="next-title">Get a step-by-step plan</h2>
            <p>Pick where you are now, from in school to ready to lead, and follow the free steps in order.</p>
          </div>
          <Link data-th3-action="" className={styles.primaryCta} href={START_HERE_PATH} data-analytics-event="cta_click" data-location={`${location}_next`} data-destination={START_HERE_PATH} data-item="start_here">
            Choose my plan <span aria-hidden="true">→</span>
          </Link>
        </aside>

        <p className={styles.body}>
          Also see: {other.map((candidate) => (
            <Link key={candidate.slug} className={styles.textLink} href={candidate.path}>{candidate.name} career path</Link>
          ))}{" "}
          · <Link className={styles.textLink} href={startPathHref("ready-to-lead")}>Plan for moving up</Link>
        </p>
      </div>

      <ResourceFooter ctaLocation={`${location}_footer`} />
    </main>
  );
}
