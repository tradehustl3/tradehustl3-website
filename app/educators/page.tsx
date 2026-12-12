import type { Metadata } from "next";
import Link from "next/link";
import { BOOK_CHAPTER_COUNT, BOOK_PARTS } from "../book/chapters";
import { BOOK_PARTNERSHIPS_EMAIL, TEACHERS_GUIDE } from "../book/editions";
import { CtaAnalytics } from "../cta-analytics";
import { homeBodyFont, homeDisplayFont } from "../home-fonts";
import { PATHWAYS } from "../pathways/pathway-data";
import { JourneyView } from "../platform/journey-view";
import platform from "../platform/platform.module.css";
import { ResourceFooter, ResourceHeader } from "../resources/resource-chrome";
import styles from "../resources/resources.module.css";
import { HUB_OG_IMAGE, SITE_NAME, SITE_URL } from "../site";
import { EDUCATOR_PATH, LANE_FINDER_PATH, START_HERE_PATH } from "../start-here/journeys";
import { CURRICULUM_MAP } from "./curriculum-map";

const PAGE_TITLE = "For Teachers and Programs: Skilled-Trades Curriculum Map | TRADE HUSTL3";
const PAGE_DESCRIPTION = `Use the TRADE HUSTL3 book and Teacher's Guide in your class: a chapter-by-chapter map of all ${BOOK_CHAPTER_COUNT} chapters to free trade-career pages students can use without an account.`;

export const metadata: Metadata = {
  title: { absolute: PAGE_TITLE },
  description: PAGE_DESCRIPTION,
  alternates: { canonical: EDUCATOR_PATH },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: EDUCATOR_PATH,
    siteName: SITE_NAME,
    locale: "en_US",
    type: "website",
    images: [{ url: HUB_OG_IMAGE, type: "image/jpeg", width: 1200, height: 630, alt: PAGE_TITLE }],
  },
  twitter: { card: "summary_large_image", title: PAGE_TITLE, description: PAGE_DESCRIPTION, images: [HUB_OG_IMAGE] },
};

const PAGE_URL = `${SITE_URL}${EDUCATOR_PATH}`;
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "For teachers and programs", item: PAGE_URL },
  ],
};

const FREE_PAGES = [
  { label: "Start Here: a step-by-step path for each kind of learner", href: START_HERE_PATH, item: "start_here" },
  { label: "Lane finder: a short quiz that suggests trade families to explore", href: LANE_FINDER_PATH, item: "lane_finder" },
  ...PATHWAYS.map((pathway) => ({ label: `${pathway.title} pathway map`, href: pathway.path, item: `pathway_${pathway.slug}` })),
  { label: "Credential Center: certifications and licenses linked to official issuers", href: "/resources/certifications", item: "credential_center" },
  { label: "Trade Explorer: every trade family and its job titles", href: "/resume-examples", item: "trade_explorer" },
];

export default function EducatorsPage() {
  return (
    <main className={`${styles.page} ${homeDisplayFont.variable} ${homeBodyFont.variable}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <CtaAnalytics />
      <JourneyView page="educators" journey="educators" />
      <ResourceHeader current="educators" />

      <section className={styles.hero} aria-labelledby="page-title">
        <div className={styles.heroInner}>
          <p className={styles.kicker}>FOR TEACHERS &amp; PROGRAMS</p>
          <h1 id="page-title" className={styles.h1}>Teach the trades <span>with a plan.</span></h1>
          <p className={styles.lead}>
            For high schools, trade schools, Job Corps centers, and workforce programs. The TRADE <i className="brand-hustl3">HUSTL3</i> book anchors the lessons, the Teacher&apos;s Guide supports the instructor, and the free pages on this site give students something to do between chapters.
          </p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="kit-title">
        <h2 id="kit-title" className={styles.h2}>What you can use today</h2>
        <ul className={platform.cardGrid}>
          <li>
            <div className={platform.card}>
              <h3>The book</h3>
              <p>{BOOK_CHAPTER_COUNT} chapters in {BOOK_PARTS.length} parts. Every chapter opens with &ldquo;What You Will Learn&rdquo; objectives, so it can anchor a lesson plan.</p>
              <Link className={platform.stepLink} href="/book" data-analytics-event="cta_click" data-location="educators_kit" data-destination="/book" data-item="the_book">See the book <span aria-hidden="true">→</span></Link>
            </div>
          </li>
          <li>
            <div className={platform.card}>
              <h3>Teacher&apos;s Guide</h3>
              <p>A separate {TEACHERS_GUIDE.pages}-page printed companion for teachers, schools, and workforce programs.</p>
              <a className={platform.stepLink} href={TEACHERS_GUIDE.url} rel="noopener" data-analytics-event="cta_click" data-location="educators_kit" data-destination={TEACHERS_GUIDE.url} data-item="teachers_guide">See it on Amazon <span aria-hidden="true">↗</span></a>
            </div>
          </li>
          <li>
            <div className={`${platform.card} ${platform.cardDark}`}>
              <h3>Copies for your program</h3>
              <p>Tell us about your program and how many students, and we&apos;ll reply with the options for your order.</p>
              <Link className={platform.stepLink} href="/book#schools" data-analytics-event="cta_click" data-location="educators_kit" data-destination="/book#schools" data-item="program_copies" data-primary-cta="true">Send a program request <span aria-hidden="true">→</span></Link>
            </div>
          </li>
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="free-title">
        <h2 id="free-title" className={styles.h2}>Free pages for your students</h2>
        <p className={styles.body}>No account, no email, and nothing to install. Students can use these on a phone.</p>
        <ul className={platform.linkList}>
          {FREE_PAGES.map((page) => (
            <li key={page.href}>
              <Link href={page.href} data-analytics-event="select_content" data-location="educators_free_pages" data-destination={page.href} data-item={page.item}>
                {page.label} <span aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} id="curriculum-map" aria-labelledby="map-title">
        <h2 id="map-title" className={styles.h2}>Curriculum map</h2>
        <p className={styles.body}>
          Each chapter of the book, and the free pages that go with it. The learning objectives for each chapter are printed at the start of the chapter in the book.
        </p>
        <table className={platform.curriculum}>
          <caption>All {BOOK_CHAPTER_COUNT} chapters, in book order</caption>
          <thead>
            <tr>
              <th scope="col">Chapter</th>
              <th scope="col">Learning objectives</th>
              <th scope="col">Free pages to use with it</th>
            </tr>
          </thead>
          <tbody>
            {BOOK_PARTS.map((part) => (
              <PartRows key={part.label} partLabel={part.label} partTitle={part.title} />
            ))}
          </tbody>
        </table>
      </section>

      <section className={styles.section} aria-labelledby="contact-title">
        <h2 id="contact-title" className={styles.h2}>Questions about using it in class?</h2>
        <p className={styles.body}>
          Email <a href={`mailto:${BOOK_PARTNERSHIPS_EMAIL}`}>{BOOK_PARTNERSHIPS_EMAIL}</a> or <Link href="/book#schools">send a program request</Link>.
        </p>
      </section>

      <div className={platform.spacer} aria-hidden="true" />
      <ResourceFooter ctaLocation="educators_footer" />
    </main>
  );
}

function PartRows({ partLabel, partTitle }: { partLabel: string; partTitle: string }) {
  const rows = CURRICULUM_MAP.filter((row) => row.chapter.part.label === partLabel);
  return (
    <>
      <tr className={platform.partRow}>
        <th scope="colgroup" colSpan={3}>{partLabel}: {partTitle}</th>
      </tr>
      {rows.map((row) => (
        <tr key={row.chapter.number}>
          <th scope="row">Chapter {row.chapter.number}: {row.chapter.title}</th>
          <td data-label="Learning objectives">
            {row.objectives.length > 0 ? (
              <ul>{row.objectives.map((objective) => <li key={objective}>{objective}</li>)}</ul>
            ) : (
              <span className={platform.muted}>See &ldquo;What You Will Learn&rdquo; at the start of the chapter.</span>
            )}
          </td>
          <td data-label="Free pages">
            {row.links.length > 0 ? (
              <ul>
                {row.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} data-analytics-event="select_content" data-location="educators_curriculum_map" data-destination={link.href} data-item={`chapter_${row.chapter.number}`}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            ) : (
              <span className={platform.muted}>Book only for now</span>
            )}
          </td>
        </tr>
      ))}
    </>
  );
}
