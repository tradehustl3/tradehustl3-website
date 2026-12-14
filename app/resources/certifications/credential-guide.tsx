import type { Metadata } from "next";
import Link from "next/link";
import { BUILDER_START_HREF } from "../../resume-builder/trade-preselect";
import { notFound } from "next/navigation";
import { CtaAnalytics } from "../../cta-analytics";
import { homeBodyFont, homeDisplayFont } from "../../home-fonts";
import { TRADE_CAREER_FAMILIES } from "../../resume-examples/trade-career-catalog";
import { HUB_OG_IMAGE, SITE_NAME, SITE_URL } from "../../site";
import {
  CREDENTIAL_INDEX_PATH,
  CREDENTIAL_KIND_LABELS,
  CREDENTIAL_MYTHS,
  CREDENTIAL_REQUIREMENT_LABELS,
  CREDENTIAL_REVIEW,
  credentialBySlug,
  credentialGuidePath,
  credentialHref,
  hasCredentialGuidePage,
  relatedCredentials,
  type CredentialRecord,
} from "../credential-library";
import { ResourceFooter, ResourceHeader } from "../resource-chrome";
import styles from "../resources.module.css";
import guide from "./credential-guide.module.css";

/**
 * Standalone guide for one credential, built only from its library record.
 * Every fact on the page comes from that record (and its linked myth check),
 * so a correction in credential-library.ts updates the index and this page.
 */

const formatDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

const familyBySlug = new Map(TRADE_CAREER_FAMILIES.map((family) => [family.slug as string, family]));

/** Only slugs whose record qualifies for a page render one; anything else is a 404. */
function guideRecord(slug: string): CredentialRecord {
  const record = credentialBySlug(slug);
  if (!record || !hasCredentialGuidePage(record)) notFound();
  return record;
}

function guideTitle(record: CredentialRecord): string {
  return `${record.name}: Requirements & How to Earn It | TRADE HUSTL3`;
}

/** Search results show about 160 characters; longer summaries carry a hand-written metaDescription. */
function guideDescription(record: CredentialRecord): string {
  return record.metaDescription ?? record.summary;
}

export function credentialGuideMetadata(slug: string): Metadata {
  const record = guideRecord(slug);
  const path = credentialGuidePath(record.slug);
  const title = guideTitle(record);
  const description = guideDescription(record);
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
      type: "article",
      images: [{ url: HUB_OG_IMAGE, type: "image/jpeg", width: 1200, height: 630, alt: record.name }],
    },
    twitter: { card: "summary_large_image", title, description, images: [HUB_OG_IMAGE] },
  };
}

function structuredData(record: CredentialRecord) {
  const url = `${SITE_URL}${credentialGuidePath(record.slug)}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: guideTitle(record),
        description: guideDescription(record),
        isPartOf: { "@id": `${SITE_URL}/#website` },
        inLanguage: "en-US",
        breadcrumb: { "@id": `${url}#breadcrumb` },
        about: { "@id": `${url}#credential` },
        lastReviewed: record.lastVerified,
        reviewedBy: { "@type": "Person", name: CREDENTIAL_REVIEW.reviewer },
        citation: record.sources.map((source) => source.url),
      },
      {
        "@type": "EducationalOccupationalCredential",
        "@id": `${url}#credential`,
        name: record.name,
        credentialCategory: CREDENTIAL_KIND_LABELS[record.kind],
        description: record.summary,
        url: record.officialUrl,
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Resource Center", item: `${SITE_URL}/resources` },
          { "@type": "ListItem", position: 3, name: "Certifications & Licenses", item: `${SITE_URL}${CREDENTIAL_INDEX_PATH}` },
          { "@type": "ListItem", position: 4, name: record.name, item: url },
        ],
      },
    ],
  };
}

export function CredentialGuidePage({ slug }: { slug: string }) {
  const record = guideRecord(slug);
  const myths = CREDENTIAL_MYTHS.filter((myth) => myth.credentialSlug === record.slug);
  const related = relatedCredentials(record);
  const sections = [
    { id: "who-needs-it", label: "Who needs it" },
    ...(record.details?.length ? [{ id: "types", label: "Types and options" }] : []),
    { id: "how-to-earn", label: "How to earn it" },
    { id: "renewal", label: "Renewal" },
    ...(record.cost ? [{ id: "cost", label: "Published cost" }] : []),
    ...(myths.length ? [{ id: "myth-check", label: "Myth check" }] : []),
    { id: "on-your-resume", label: "On your resume" },
    { id: "trades", label: "Trades that use it" },
    { id: "sources", label: "Official sources" },
  ];

  return (
    <main data-th3-page="" className={`${styles.page} ${homeDisplayFont.variable} ${homeBodyFont.variable}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(record)) }} />
      <CtaAnalytics />
      <ResourceHeader current="certifications" />

      <section className={styles.hero} aria-labelledby="page-title">
        <div className={styles.heroInner}>
          <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
            <Link href="/resources">Resource Center</Link> <span aria-hidden="true">/</span>{" "}
            <Link href={CREDENTIAL_INDEX_PATH}>Certifications &amp; Licenses</Link> <span aria-hidden="true">/</span> {record.name}
          </nav>
          <p className={styles.kicker}>CREDENTIAL GUIDE</p>
          <h1 id="page-title" className={`${styles.h1} ${guide.title}`}>{record.name}</h1>
          <span className={styles.badgeRow}>
            <span className={`${styles.badge} ${styles[`badge-${record.kind}`]}`}>{CREDENTIAL_KIND_LABELS[record.kind]}</span>
            <span className={`${styles.badge} ${styles.badgeReq}`}>{CREDENTIAL_REQUIREMENT_LABELS[record.requirement]}</span>
          </span>
          <p className={styles.lead}>{record.summary}</p>
          <p className={guide.heroMeta}>
            Issued by {record.issuer} · Last checked {formatDate(record.lastVerified)}
          </p>
        </div>
      </section>

      <div className={styles.layout}>
        <nav className={styles.toc} aria-label="On this page">
          <div>
            <h2>On this page</h2>
            <ul>
              {sections.map((section) => <li key={section.id}><a href={`#${section.id}`}>{section.label}</a></li>)}
            </ul>
          </div>
          {related.length ? (
            <div>
              <h2>Related credentials</h2>
              <ul>
                {related.map((other) => (
                  <li key={other.slug}>
                    <Link
                      href={credentialHref(other.slug)}
                      data-analytics-event="select_content"
                      data-location="credential_guide_related"
                      data-destination={credentialHref(other.slug)}
                      data-item={other.slug}
                    >
                      {other.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </nav>

        <article className={`${styles.guides} ${guide.sections}`} aria-labelledby="page-title">
          <section id="who-needs-it" className={styles.guide}>
            <h2>Who needs it</h2>
            <p>{record.whoNeedsIt}</p>
            <dl className={styles.facts}>
              <div><dt>Issued by</dt><dd>{record.issuer}</dd></div>
              <div><dt>Who requires it</dt><dd>{CREDENTIAL_REQUIREMENT_LABELS[record.requirement]}</dd></div>
            </dl>
          </section>

          {record.details?.length ? (
            <section id="types" className={styles.guide}>
              <h2>Types and options</h2>
              <dl className={styles.detailList}>
                {record.details.map((detail) => (
                  <div key={detail.label}><dt>{detail.label}</dt><dd>{detail.text}</dd></div>
                ))}
              </dl>
            </section>
          ) : null}

          <section id="how-to-earn" className={styles.guide}>
            <h2>How to earn it</h2>
            <ol className={styles.steps}>{record.howToEarn.map((step) => <li key={step}>{step}</li>)}</ol>
          </section>

          <section id="renewal" className={styles.guide}>
            <h2>Renewal</h2>
            <p>{record.renewal}</p>
          </section>

          {record.cost ? (
            <section id="cost" className={styles.guide}>
              <h2>Published cost</h2>
              <p>{record.cost.text}</p>
              <p className={guide.note}>
                Source: <a href={record.cost.source.url} rel="noopener">{record.cost.source.label}</a>. Fees can change; confirm with the issuer.
              </p>
            </section>
          ) : null}

          {myths.length ? (
            <section id="myth-check" className={styles.guide}>
              <h2>Myth check</h2>
              {myths.map((myth) => (
                <div key={myth.id} className={guide.myth}>
                  <p className={guide.mythClaim}>
                    <b className={myth.isTrue ? guide.mythTrue : guide.mythFalse}>{myth.isTrue ? "TRUE" : "FALSE"}</b> {myth.claim}
                  </p>
                  <p>{myth.fact}</p>
                </div>
              ))}
            </section>
          ) : null}

          <section id="on-your-resume" className={styles.guide}>
            <h2>On your resume</h2>
            <div className={styles.advice}>
              <span className={styles.adviceLabel}>TRADE <i className="brand-hustl3">HUSTL3</i> CAREER ADVICE</span>
              <div className={styles.adviceRow}><b className={styles.adviceGood}>WRITE</b><code>{record.resumeTip.write}</code></div>
              <div className={styles.adviceRow}><b className={styles.adviceBad}>AVOID</b><code>{record.resumeTip.avoid}</code></div>
              <p>{record.resumeTip.why}</p>
            </div>
            <Link
              className={styles.textLink}
              href={BUILDER_START_HREF}
              data-analytics-event="cta_click"
              data-location="credential_guide"
              data-destination={BUILDER_START_HREF}
              data-item="resume_builder"
            >
              Build a resume that lists it correctly →
            </Link>
          </section>

          <section id="trades" className={styles.guide}>
            <h2>Trades that use it</h2>
            <div className={styles.tradeLinks}>
              {record.tradeSlugs.map((tradeSlug) => {
                const family = familyBySlug.get(tradeSlug);
                const href = family?.guideHref ?? `/resume-examples#${tradeSlug}`;
                return (
                  <Link key={tradeSlug} href={href} data-analytics-event="select_content" data-location="credential_guide_trades" data-destination={href} data-item={tradeSlug}>
                    {family?.name ?? tradeSlug}
                  </Link>
                );
              })}
            </div>
          </section>

          <section id="sources" className={styles.guide}>
            <h2>Official sources</h2>
            <ul className={styles.sources}>
              {record.sources.map((source) => <li key={source.url}><a href={source.url} rel="noopener">{source.label}</a></li>)}
            </ul>
            <p className={styles.verified}>
              Last checked {formatDate(record.lastVerified)} against the sources above · Reviewed by {CREDENTIAL_REVIEW.reviewer}.
              Requirements can change — confirm with the issuer before you test or apply.
            </p>
          </section>

          <Link className={styles.textLink} href={CREDENTIAL_INDEX_PATH}>← All certifications, licenses &amp; training cards</Link>
        </article>
      </div>

      <ResourceFooter />
    </main>
  );
}
