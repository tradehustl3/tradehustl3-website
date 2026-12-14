import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { CtaAnalytics } from "../../cta-analytics";
import { CredentialPlanningArticle } from "../../editorial-launch";
import { homeBodyFont, homeDisplayFont } from "../../home-fonts";
import { TRADE_CAREER_FAMILIES } from "../../resume-examples/trade-career-catalog";
import { HUB_OG_IMAGE, RESUME_BUILDER_PRICE, SITE_NAME, SITE_URL } from "../../site";
import {
  CREDENTIAL_KIND_DESCRIPTIONS,
  CREDENTIAL_KIND_LABELS,
  CREDENTIAL_LIBRARY,
  CREDENTIAL_REQUIREMENT_LABELS,
  CREDENTIAL_REVIEW,
  credentialGuidePath,
  credentialHref,
  credentialsForTrade,
  hasCredentialGuidePage,
  type CredentialKind,
} from "../credential-library";
import { ResourceFooter, ResourceHeader } from "../resource-chrome";
import styles from "../resources.module.css";
import art from "./credential-art.module.css";
import "../../th3-scheme.css";

const PAGE_PATH = "/resources/certifications";
const PAGE_URL = `${SITE_URL}${PAGE_PATH}`;
// "tradesperson certificate" is this page's main search query (Search Console,
// Nov 15 - Dec 12 2026), so the title uses that wording.
const PAGE_TITLE = "Tradesperson Certificates & Licenses: EPA 608, OSHA, CDL | TRADE HUSTL3";
const PAGE_DESCRIPTION = `Tradesperson certificates and licenses explained: EPA 608, OSHA 10/30, CDL, NATE, AWS, and more. ${CREDENTIAL_LIBRARY.length} credentials, who requires each, how to earn it, and the official source.`;

export const metadata: Metadata = {
  title: { absolute: PAGE_TITLE },
  description: PAGE_DESCRIPTION,
  alternates: { canonical: PAGE_PATH },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: PAGE_PATH,
    siteName: SITE_NAME,
    locale: "en_US",
    type: "website",
    images: [{ url: HUB_OG_IMAGE, type: "image/jpeg", width: 1200, height: 630, alt: PAGE_TITLE }],
  },
  twitter: { card: "summary_large_image", title: PAGE_TITLE, description: PAGE_DESCRIPTION, images: [HUB_OG_IMAGE] },
};

const CERTIFICATION_GROUPS = [
  {
    title: "HVAC & Automotive A/C",
    slugs: ["epa-608", "epa-609", "nate", "ase"],
    card: { src: "/credentials/epa-608.webp", label: "EPA Section 608 Universal card example", height: 667 },
  },
  {
    title: "Welding",
    slugs: ["aws-certified-welder", "aws-cwi"],
    card: { src: "/credentials/aws-membership.webp", label: "American Welding Society membership card example", height: 636 },
  },
];
const GROUPED_CERTIFICATION_SLUGS = new Set(CERTIFICATION_GROUPS.flatMap((group) => group.slugs));

const DIRECTORY_CARDS: Readonly<Partial<Record<string, { src: string; label: string; height: number }>>> = {
  cpo: { src: "/credentials/cpo.webp", label: "Certified Pool & Spa Operator card example", height: 667 },
  cdl: { src: "/credentials/cdl.webp", label: "Class A commercial driver’s license example", height: 667 },
  "state-trade-license": { src: "/credentials/georgia-plumbing.webp", label: "Georgia journeyman plumber license example", height: 667 },
  twic: { src: "/credentials/twic.webp", label: "TWIC card example", height: 667 },
};

function CredentialExample({ src, label, height }: { src: string; label: string; height: number }) {
  return (
    <figure className={art.clusterCard}>
      <Image src={src} alt="" width={1000} height={height} unoptimized />
      <figcaption>{label}</figcaption>
    </figure>
  );
}

const KIND_ORDER: readonly CredentialKind[] = ["certification", "license", "training-card", "qualification"];
/** Scaffold card accents for the browse grid (app/th3-scheme.css). */
const KIND_ACCENT: Record<CredentialKind, "certify" | "hire" | "tools" | "learn"> = {
  certification: "certify",
  license: "hire",
  "training-card": "tools",
  qualification: "learn",
};
const RESUME_START = "/resume-builder/start";
const REVIEWER_PAGE = "/book#author";
/** "HVAC and facilities maintenance professional", from CREDENTIAL_REVIEW.role. */
const REVIEWER_BACKGROUND = CREDENTIAL_REVIEW.role.split(" · ").at(-1);
const sourceHost = (url: string) => new URL(url).hostname.replace(/^www\./, "");
const familyName = new Map(TRADE_CAREER_FAMILIES.map((family) => [family.slug, family.name]));

const formatDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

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
      inLanguage: "en-US",
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${PAGE_URL}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Resource Center", item: `${SITE_URL}/resources` },
        { "@type": "ListItem", position: 3, name: "Certifications & Licenses", item: PAGE_URL },
      ],
    },
    {
      "@type": "ItemList",
      "@id": `${PAGE_URL}#credentials`,
      numberOfItems: CREDENTIAL_LIBRARY.length,
      itemListElement: CREDENTIAL_LIBRARY.map((record, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: record.name,
        url: `${SITE_URL}${credentialHref(record.slug)}`,
      })),
    },
  ],
};

export default function CertificationsPage() {
  const sorted = [...CREDENTIAL_LIBRARY].sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
  const renderCredential = (record: (typeof sorted)[number]) => (
    <details className={art.directoryCard} key={record.slug} data-th3-card="">
      <summary className={art.directorySummary}>
        {record.name}
        <span className={art.directoryTrade}>
          {record.slug === "epa-608" ? "Heating & Air (HVAC)" : record.slug === "epa-609" ? "Automotive A/C" : (familyName.get(record.tradeSlugs[0]) ?? record.tradeSlugs[0])}
        </span>
      </summary>
      <article className={styles.guide} id={record.slug} aria-label={record.name}>
        <span className={styles.badgeRow}>
          <span className={`${styles.badge} ${styles[`badge-${record.kind}`]}`}>{CREDENTIAL_KIND_LABELS[record.kind]}</span>
          <span className={`${styles.badge} ${styles.badgeReq}`}>{CREDENTIAL_REQUIREMENT_LABELS[record.requirement]}</span>
        </span>
        <p className={styles.guideSummary}>{record.summary}</p>

        <dl className={styles.facts}>
          <div><dt>Issued by</dt><dd>{record.issuer}</dd></div>
          <div><dt>Who needs it</dt><dd>{record.whoNeedsIt}</dd></div>
          <div><dt>Renewal</dt><dd>{record.renewal}</dd></div>
          <div>
            <dt>Cost (where published)</dt>
            <dd>
              {record.cost ? (
                <>
                  {record.cost.text}{" "}
                  <a className={art.inlineSource} href={record.cost.source.url} rel="noopener">Source: {sourceHost(record.cost.source.url)}</a>
                </>
              ) : (
                "Not listed here. Check the issuer or your training provider for current fees."
              )}
            </dd>
          </div>
        </dl>

        {record.details?.length ? (
          <dl className={styles.detailList}>
            {record.details.map((detail) => (
              <div key={detail.label}><dt>{detail.label}</dt><dd>{detail.text}</dd></div>
            ))}
          </dl>
        ) : null}

        <div>
          <h3>How to earn it</h3>
          <ol className={styles.steps}>{record.howToEarn.map((step) => <li key={step}>{step}</li>)}</ol>
        </div>

        <div className={styles.advice}>
          <span className={styles.adviceLabel}>ON YOUR RESUME · TRADE <i className="brand-hustl3">HUSTL3</i> CAREER ADVICE</span>
          <div className={styles.adviceRow}><b className={styles.adviceGood}>WRITE</b><code>{record.resumeTip.write}</code></div>
          <div className={styles.adviceRow}><b className={styles.adviceBad}>AVOID</b><code>{record.resumeTip.avoid}</code></div>
          <p>{record.resumeTip.why}</p>
          <p className={art.adviceCta}>
            <Link
              href={RESUME_START}
              data-analytics-event="select_content"
              data-location="certifications_resume_tip"
              data-destination={RESUME_START}
              data-item={record.slug}
            >
              Put it on your resume →
            </Link>
            <span>TRADE <i className="brand-hustl3">HUSTL3</i> Resume Builder · free preview · ${RESUME_BUILDER_PRICE} one-time download</span>
          </p>
        </div>

        <div>
          <h3>Trades that use it</h3>
          <div className={styles.tradeLinks}>
            {record.tradeSlugs.map((slug) => (
              <a key={slug} href={`#trade-${slug}`}>{familyName.get(slug) ?? slug}</a>
            ))}
          </div>
        </div>

        <div>
          <h3>Official sources</h3>
          <ul className={`${styles.sources} ${art.sourceList}`}>
            {record.sources.map((source) => (
              <li key={source.url}>
                <a className={art.sourceLink} href={source.url} rel="noopener">
                  <span>{source.label}</span>
                  <small>{sourceHost(source.url)} <span aria-hidden="true">↗</span></small>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <p className={styles.verified}>
          Last checked {formatDate(record.lastVerified)} against the sources above · Reviewed by{" "}
          <Link href={REVIEWER_PAGE}>{CREDENTIAL_REVIEW.reviewer}</Link>, founder of TRADE <i className="brand-hustl3">HUSTL3</i>.
          Requirements can change — confirm with the issuer before you test or apply.
        </p>
        {hasCredentialGuidePage(record) ? (
          <Link
            className={styles.textLink}
            href={credentialGuidePath(record.slug)}
            data-analytics-event="select_content"
            data-location="certifications_directory"
            data-destination={credentialGuidePath(record.slug)}
            data-item={record.slug}
          >
            Open the full {record.name} guide →
          </Link>
        ) : null}
      </article>
    </details>
  );

  return (
    <main data-th3-page="" className={`th3 ${styles.page} ${homeDisplayFont.variable} ${homeBodyFont.variable}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <CtaAnalytics />
      <ResourceHeader current="certifications" />

      <section className={`banner ${art.credentialHero}`} aria-labelledby="page-title">
        <div className={art.heroFrame}>
          <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
            <Link href="/resources">Resource Center</Link> <span aria-hidden="true">/</span> Certifications &amp; Licenses
          </nav>
          <div className={art.cardPair}>
            <Image className={art.credentialCard} src="/credentials/aws-membership.webp" alt="AWS membership card reference" width={1000} height={636} unoptimized />
            <Image className={art.credentialCard} src="/credentials/georgia-plumbing.webp" alt="Georgia journeyman plumbing license reference" width={1000} height={667} unoptimized />
          </div>
          <div className={art.centerRow}>
            <Image className={`${art.credentialCard} ${art.sideLeft}`} src="/credentials/epa-608.webp" alt="EPA Section 608 Universal card reference" width={1000} height={667} unoptimized />
            <div className={art.heroContent}>
              <p className={art.goldKicker}>CREDENTIAL LIBRARY</p>
              <h1 id="page-title" className={`headline ${art.heroHeadline}`}>Certifications, licenses <span>&amp; training cards</span></h1>
              <div className={art.welcome}>
                <p className={art.welcomeLabel}>Welcome to the TRADE <i className="brand-hustl3">HUSTL3</i> Credential Library</p>
                <p className={art.welcomeQuestion}>Curious about the trades or trying to find your lane?</p>
                <p className={art.welcomeCopy}>See what the work looks like, which credentials you might need, and how to get started or take the next step.</p>
              </div>
              <div className={art.heroActions}>
                <a className="button primary" href="#browse-credentials">Find your credential</a>
                <Link
                  className="button outline"
                  href={RESUME_START}
                  data-analytics-event="select_content"
                  data-location="certifications_hero"
                  data-destination={RESUME_START}
                >
                  Build My Resume — Free Preview
                </Link>
              </div>
            </div>
            <Image className={`${art.credentialCard} ${art.sideRight}`} src="/credentials/cdl.webp" alt="Commercial driver license reference" width={1000} height={667} unoptimized />
          </div>
          <div className={art.cardPair}>
            <Image className={art.credentialCard} src="/credentials/cpo.webp" alt="Certified Pool and Spa Operator certificate reference" width={1000} height={667} unoptimized />
            <Image className={art.credentialCard} src="/credentials/twic.webp" alt="Transportation Worker Identification Credential reference" width={1000} height={667} unoptimized />
          </div>
          <p className={art.referenceNote}>These sample cards are for visual reference only. Credential designs vary by issuer and state. The AWS card shows a membership example.</p>
        </div>
      </section>

      <div className={art.directory}>
        <nav id="browse-credentials" className={`choices ${art.choices}`} aria-label="Browse credentials">
          {KIND_ORDER.map((kind) => {
            const count = CREDENTIAL_LIBRARY.filter((record) => record.kind === kind).length;
            return (
              <a key={kind} className={`card ${KIND_ACCENT[kind]}`} href={`#credentials-${kind}`} data-th3-card="">
                <b>{CREDENTIAL_KIND_LABELS[kind]}s</b>
                <small>{count} {count === 1 ? "credential" : "credentials"}</small>
              </a>
            );
          })}
        </nav>
        <a className={art.byTradeLink} href="#by-trade-title">Browse by trade →</a>
        <p className={art.trustNote}>
          Every entry links to the issuer&rsquo;s own pages and shows the date we last checked them. Reviewed by{" "}
          <Link href={REVIEWER_PAGE}>{CREDENTIAL_REVIEW.reviewer}</Link>, founder of TRADE <i className="brand-hustl3">HUSTL3</i> and an {REVIEWER_BACKGROUND}.
          The Resume Builder linked in each resume tip is TRADE <i className="brand-hustl3">HUSTL3</i>&rsquo;s own paid product.
        </p>

        {KIND_ORDER.map((kind) => (
          <section key={kind} id={`credentials-${kind}`} className={art.directoryGroup} aria-labelledby={`heading-${kind}`}>
            <h2 id={`heading-${kind}`} className={art.directoryHeading}>{CREDENTIAL_KIND_LABELS[kind]}s</h2>
            <p className={art.groupIntro}>{CREDENTIAL_KIND_DESCRIPTIONS[kind]}</p>
            {kind === "certification" && CERTIFICATION_GROUPS.map(({ title, slugs, card }) => (
              <section key={title} className={art.certificationCluster}>
                <h3 className={art.clusterHeading}>{title}</h3>
                {sorted.filter((record) => slugs.includes(record.slug)).map(renderCredential)}
                <CredentialExample {...card} />
              </section>
            ))}
            {sorted.filter((record) => record.kind === kind && !GROUPED_CERTIFICATION_SLUGS.has(record.slug)).map((record) => {
              const card = DIRECTORY_CARDS[record.slug];
              return card ? (
                <div key={record.slug} className={art.certificationCluster}>
                  {renderCredential(record)}
                  <CredentialExample {...card} />
                </div>
              ) : renderCredential(record);
            })}
          </section>
        ))}

        <section className={art.directoryGroup} aria-labelledby="by-trade-title">
          <h2 id="by-trade-title" className={art.directoryHeading}>Credentials by Trade</h2>
          {TRADE_CAREER_FAMILIES.map((family) => (
            <details key={family.slug} className={art.directoryCard} data-th3-card="">
              <summary className={art.directorySummary}>{family.name}</summary>
              <div id={`trade-${family.slug}`} className={styles.guide}>
                <div className={styles.tradeLinks}>
                  {credentialsForTrade(family.slug).map((record) => (
                    <a key={record.slug} href={`#${record.slug}`}>{record.name}</a>
                  ))}
                </div>
                <Link
                  className={styles.textLink}
                  href={`/resume-examples#${family.slug}`}
                  data-analytics-event="select_content"
                  data-location="certifications_by_trade"
                  data-destination={`/resume-examples#${family.slug}`}
                  data-item={family.slug}
                >
                  {family.name} job titles and resume track →
                </Link>
              </div>
            </details>
          ))}
        </section>
      </div>

      <CredentialPlanningArticle />
      <ResourceFooter />
    </main>
  );
}
