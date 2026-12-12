import type { Metadata } from "next";
import Link from "next/link";
import { CtaAnalytics } from "../cta-analytics";
import { homeBodyFont, homeDisplayFont } from "../home-fonts";
import { JourneyView } from "../platform/journey-view";
import { ProductOffers, StageBadge, TrackedLink } from "../platform/platform-parts";
import platform from "../platform/platform.module.css";
import { ResourceFooter, ResourceHeader } from "../resources/resource-chrome";
import { formatCount, formatPay } from "../resources/labor-market";
import styles from "../resources/resources.module.css";
import { HUB_OG_IMAGE, SITE_NAME, SITE_URL } from "../site";
import { START_HERE_PATH } from "../start-here/journeys";
import { PATHWAY_CHECKED_ON, pathwayBySlug, type PathwayLink, type PathwaySlug } from "./pathway-data";

function titleFor(name: string) {
  return `${name} Career Pathway: How to Start and Move Up | TRADE HUSTL3`;
}

export function pathwayMetadata(slug: PathwaySlug): Metadata {
  const pathway = pathwayBySlug(slug);
  const title = titleFor(pathway.title);
  const description = `How to get into ${pathway.title.toLowerCase()} work: training routes, first credentials, job readiness, and where it leads, with every requirement linked to its official source.`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: pathway.path },
    openGraph: {
      title,
      description,
      url: pathway.path,
      siteName: SITE_NAME,
      locale: "en_US",
      type: "article",
      images: [{ url: HUB_OG_IMAGE, type: "image/jpeg", width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [HUB_OG_IMAGE] },
  };
}

const formatDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

function Links({ links, location }: { links: readonly PathwayLink[]; location: string }) {
  return (
    <ul className={platform.linkList}>
      {links.map((link) => (
        <li key={link.href}>
          <TrackedLink href={link.href} location={location} item={link.item}>{link.label}</TrackedLink>
          {link.note ? <small>{link.note}</small> : null}
        </li>
      ))}
    </ul>
  );
}

function Source({ label, url }: { label: string; url: string }) {
  return (
    <p className={styles.sourceNote}>
      Source: <a href={url} rel="noopener">{label}</a>
    </p>
  );
}

/** One trade family's career path, stage by stage, every fact with its source. */
export function PathwayMap({ slug }: { slug: PathwaySlug }) {
  const pathway = pathwayBySlug(slug);
  const location = `pathway_${slug.replace(/-/g, "_")}`;
  const pageUrl = `${SITE_URL}${pathway.path}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${pageUrl}#article`,
        headline: titleFor(pathway.title),
        url: pageUrl,
        dateModified: PATHWAY_CHECKED_ON,
        author: { "@id": `${SITE_URL}/#organization` },
        publisher: { "@id": `${SITE_URL}/#organization` },
        inLanguage: "en-US",
        citation: [pathway.pay.source.url, ...pathway.credentials.map((credential) => `${SITE_URL}${credential.href}`)],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Start Here", item: `${SITE_URL}${START_HERE_PATH}` },
          { "@type": "ListItem", position: 3, name: `${pathway.title} pathway`, item: pageUrl },
        ],
      },
    ],
  };

  return (
    <main className={`${styles.page} ${homeDisplayFont.variable} ${homeBodyFont.variable}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <CtaAnalytics />
      <JourneyView page="pathway_map" journey={pathway.slug} />
      <ResourceHeader current="pathways" />

      <section className={styles.hero} aria-labelledby="page-title">
        <div className={styles.heroInner}>
          <nav className={styles.breadcrumb} aria-label="Breadcrumb">
            <Link href={START_HERE_PATH}>Start Here</Link> / <Link href={`${START_HERE_PATH}#pathways`}>Pathway maps</Link> / {pathway.title}
          </nav>
          <p className={styles.kicker}>PATHWAY MAP · FROM CURIOUS TO LEADING A CREW</p>
          <h1 id="page-title" className={styles.h1}>{pathway.title} <span>pathway</span></h1>
          <p className={styles.lead}>{pathway.work}</p>
          <p className={styles.breadcrumb}>Facts checked against official sources on {formatDate(PATHWAY_CHECKED_ON)}. Rules differ by state; each step links to where you can check yours.</p>
        </div>
      </section>

      <section className={styles.section} aria-label="Pathway stages">
        <ol className={platform.timeline}>
          <li id="stage-awareness" className={platform.timelineStage}>
            <StageBadge stage="awareness" />
            <h2 id="h-awareness">What the work is</h2>
            <p>{pathway.familyDescription}</p>
            <dl className={platform.figures}>
              <div><dt>median pay per year, {pathway.pay.period}</dt><dd>{formatPay(pathway.pay.annual)}</dd></div>
              <div><dt>median pay per hour, {pathway.pay.period}</dt><dd>${pathway.pay.hourly.toFixed(2)}</dd></div>
              {pathway.outlook ? (
                <div><dt>openings a year, projected {pathway.outlook.period}</dt><dd>{formatCount(pathway.outlook.annualOpenings)}</dd></div>
              ) : null}
            </dl>
            <p>These are national medians: half of workers earned more and half earned less. Pay varies by location and experience.</p>
            <Source label={pathway.pay.source.label} url={pathway.pay.source.url} />
            {pathway.outlook ? <Source label={`BLS projections for ${pathway.outlook.label}`} url={pathway.outlook.sourceUrl} /> : null}
          </li>

          <li id="stage-exploration" className={platform.timelineStage}>
            <StageBadge stage="exploration" />
            <h2 id="h-exploration">Is this your lane?</h2>
            <p>Job titles you&apos;ll see in this trade family:</p>
            <ul className={platform.roleList}>
              {pathway.roles.map((role) => <li key={role}>{role}</li>)}
            </ul>
            <p>
              In the book: {pathway.bookChapters.map((chapter, index) => (
                <span key={chapter.number}>{index > 0 ? "; " : ""}Chapter {chapter.number}, &ldquo;{chapter.title}&rdquo;</span>
              ))}.
            </p>
            <Links links={[pathway.links.laneFinder]} location={location} />
          </li>

          <li id="stage-training" className={platform.timelineStage}>
            <StageBadge stage="training" />
            <h2 id="h-training">Get trained and qualified</h2>
            <h3>Ways in</h3>
            <div className={platform.routeGrid}>
              {pathway.entryRoutes.map((route) => (
                <div key={route.title} className={platform.route}>
                  <h3>{route.title}</h3>
                  <p>{route.text}</p>
                  {route.link ? <Links links={[route.link]} location={location} /> : null}
                </div>
              ))}
            </div>
            <Source label={pathway.source.label} url={pathway.source.url} />

            <h3>Licenses and certifications</h3>
            <ul className={platform.factList}>
              {pathway.licenseFacts.map((fact) => <li key={fact.text}>{fact.text}</li>)}
            </ul>
            {pathway.licenseFacts[0] ? <Source label={pathway.licenseFacts[0].source.label} url={pathway.licenseFacts[0].source.url} /> : null}
            <ul className={styles.credGrid}>
              {pathway.credentials.map((credential) => (
                <li key={credential.slug} className={styles.credCard}>
                  <strong>{credential.name}</strong>
                  <span className={platform.adviceLabel}>{credential.kindLabel} · {credential.requirementLabel}</span>
                  <p>{credential.summary}</p>
                  <TrackedLink href={credential.href} location={`${location}_credential`} item={credential.slug} className={platform.stepLink}>
                    Read the sourced guide
                  </TrackedLink>
                </li>
              ))}
            </ul>
            <p className={platform.note}><strong>State rules differ.</strong> Check what your state and city require before you plan your training.</p>
            <Links links={[pathway.stateRules, pathway.links.trade]} location={location} />
          </li>

          <li id="stage-job-readiness" className={platform.timelineStage}>
            <StageBadge stage="job-readiness" />
            <h2 id="h-job-readiness">Get job-ready</h2>
            <p>Show up with the right tools, and a resume that says what you can actually do. Ask your school or employer what they supply before you buy.</p>
            <Links links={[pathway.links.tools, pathway.links.resumeExamples, pathway.links.resumeBuilder]} location={location} />
          </li>

          <li id="stage-employment" className={platform.timelineStage}>
            <StageBadge stage="employment" />
            <h2 id="h-employment">Get in the door</h2>
            <p>A Registered Apprenticeship is a paid job with training built in. Search openings near you on the Department of Labor&apos;s official finder.</p>
            <Links links={[pathway.links.apprenticeships]} location={location} />
          </li>

          <li id="stage-advancement" className={platform.timelineStage}>
            <StageBadge stage="advancement" />
            <h2 id="h-advancement">Move up</h2>
            {pathway.advancement.facts.length > 0 ? (
              <>
                <ul className={platform.factList}>
                  {pathway.advancement.facts.map((fact) => <li key={fact.text}>{fact.text}</li>)}
                </ul>
                <Source label={pathway.advancement.facts[0].source.label} url={pathway.advancement.facts[0].source.url} />
              </>
            ) : null}
            <span className={platform.adviceLabel}>TRADE HUSTL3 advice, not an official requirement</span>
            <ul className={platform.factList}>
              {pathway.advancement.advice.map((advice) => <li key={advice}>{advice}</li>)}
            </ul>
            <Links links={pathway.advancement.links} location={location} />
          </li>
        </ol>
      </section>

      <section className={styles.section} aria-labelledby="tools-title">
        <h2 id="tools-title" className={styles.h2}>When you&apos;re ready</h2>
        <ProductOffers products={["book", "resume_builder"]} location={`${location}_offer`} />
      </section>

      <div className={platform.spacer} aria-hidden="true" />
      <ResourceFooter ctaLocation={`${location}_footer`} />
    </main>
  );
}
