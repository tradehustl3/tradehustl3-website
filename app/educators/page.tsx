import Image from "next/image";
import Link from "next/link";
import "../page-shell.css";
import { BOOK_CHAPTER_COUNT, BOOK_PROGRAM_HIGHLIGHTS } from "../book/chapters";
import {
  AMAZON_HARDCOVER,
  BOOK_PAPERBACK_ISBN,
  BOOK_PARTNERSHIPS_EMAIL,
  GOOGLE_PLAY_TEACHERS_EDITION,
  TEACHERS_EDITION_COPY_TERMS,
  TEACHERS_EDITION_SECTIONS,
  TEACHERS_GUIDE,
} from "../book/editions";
import { ProgramInquiryForm } from "../book/program-inquiry-form";
import { brandText } from "../brand-text";
import { CtaAnalytics } from "../cta-analytics";
import { homeBodyFont, homeDisplayFont } from "../home-fonts";
import { ResourceFooter, ResourceHeader } from "../resources/resource-chrome";
import { SITE_URL } from "../site";
import styles from "../resources/resources.module.css";
import { guidePageMetadata, guideStructuredData } from "../start-here/page-metadata";
import plan from "../start-here/plan.module.css";
import { LANE_FINDER_PATH, START_HERE_PATH } from "../start-here/paths";
import { chapterRows } from "./chapter-pairings";
import edu from "./educators.module.css";

/** The official Teacher's Guide front cover, the same file /book and the homepage use. */
const TEACHERS_GUIDE_COVER = { src: "/optimized/teachers-guide-cover-v1.webp", width: 850, height: 1100 } as const;

const PATH = "/educators";
const TITLE = "For Educators: Teacher's Guide, Program Copies & Free Lessons | TRADE HUSTL3";
const DESCRIPTION = "For teachers, counselors, and program leads: the printed Teacher's Guide, copies for your program, and every book chapter paired with a free page.";

export const metadata = guidePageMetadata({ path: PATH, title: TITLE, description: DESCRIPTION });

export default function EducatorsPage() {
  const parts = chapterRows();
  const guidePrice = TEACHERS_GUIDE.price.replace(/\.00$/, "");

  return (
    <main data-th3-page="" className={`${styles.page} ${homeDisplayFont.variable} ${homeBodyFont.variable}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(guideStructuredData({
            path: PATH,
            title: TITLE,
            description: DESCRIPTION,
            crumbs: [{ name: "For Educators", path: PATH }],
            extra: [{
              "@type": "Book",
              "@id": `${PATH}#teachers-guide`,
              name: TEACHERS_GUIDE.title,
              isbn: TEACHERS_GUIDE.isbn,
              numberOfPages: TEACHERS_GUIDE.pages,
              bookFormat: "https://schema.org/Paperback",
              url: TEACHERS_GUIDE.url,
              image: `${SITE_URL}${TEACHERS_GUIDE_COVER.src}`,
              offers: {
                "@type": "Offer",
                price: TEACHERS_GUIDE.price,
                priceCurrency: "USD",
                availability: "https://schema.org/InStock",
                url: TEACHERS_GUIDE.url,
              },
            }, {
              "@type": "Book",
              "@id": `${PATH}#teachers-edition-ebook`,
              name: GOOGLE_PLAY_TEACHERS_EDITION.title,
              numberOfPages: GOOGLE_PLAY_TEACHERS_EDITION.pages,
              bookFormat: "https://schema.org/EBook",
              url: GOOGLE_PLAY_TEACHERS_EDITION.url,
              image: `${SITE_URL}${TEACHERS_GUIDE_COVER.src}`,
            }],
          })),
        }}
      />
      <CtaAnalytics />
      <ResourceHeader current="educators" />

      <section className={edu.hero} aria-labelledby="page-title">
        <div className={styles.heroInner}>
          <div className={edu.heroGrid}>
            <div className={edu.heroCopy}>
              <p className={styles.kicker}>FOR EDUCATORS &amp; PROGRAMS</p>
              <h1 id="page-title" className={styles.h1}>Teach the trades <span>path.</span></h1>
              <p className={styles.lead}>
                For high school CTE teachers, counselors, trade schools, Job Corps centers, and workforce programs: the printed Teacher&apos;s Guide, copies for your program,
                and a free page on the site to pair with every chapter of the book.
              </p>
              <div className={edu.heroActions}>
                <a data-th3-action="" className={styles.primaryCta} href={TEACHERS_GUIDE.url} rel="noopener" data-cta="amazon-teachers-guide" data-cta-location="educators-hero">
                  Get the Teacher&apos;s Guide <span aria-hidden="true">→</span>
                </a>
                <a className={edu.heroSecondary} href="#program-copies" data-cta="program-copies" data-cta-location="educators-hero">
                  Request program copies
                </a>
              </div>
            </div>
            <a className={edu.heroCover} href={TEACHERS_GUIDE.url} rel="noopener" data-cta="amazon-teachers-guide" data-cta-location="educators-hero-cover">
              <Image
                src={TEACHERS_GUIDE_COVER.src}
                alt={`Cover of the ${TEACHERS_GUIDE.title}`}
                width={TEACHERS_GUIDE_COVER.width}
                height={TEACHERS_GUIDE_COVER.height}
                sizes="(max-width: 760px) 50vw, 300px"
                priority
              />
              <span className={edu.coverLabel}>Teacher&apos;s Guide · {TEACHERS_GUIDE.pages} pages</span>
            </a>
          </div>
        </div>
      </section>

      <div className={plan.wrap}>
        <section className={plan.block} aria-labelledby="guide-title">
          <h2 id="guide-title" className={`${styles.h2} ${edu.raised}`}>The Teacher&apos;s Guide</h2>
          <div className={`${edu.guideCard} ${edu.slab}`}>
            <a className={edu.guideCover} href={TEACHERS_GUIDE.url} rel="noopener" data-cta="amazon-teachers-guide" data-cta-location="educators-guide-cover">
              <Image
                src={TEACHERS_GUIDE_COVER.src}
                alt={`${TEACHERS_GUIDE.title} paperback cover`}
                width={TEACHERS_GUIDE_COVER.width}
                height={TEACHERS_GUIDE_COVER.height}
                sizes="(max-width: 760px) 40vw, 180px"
              />
            </a>
            <div className={edu.guideDetails}>
              <p className={styles.body}>
                {brandText(TEACHERS_GUIDE.title)} is a separate companion to the book for educators and programs, in print on Amazon and as an eBook on Google Play Books.
              </p>
              <dl>
                <dt>Print</dt><dd>Paperback, {TEACHERS_GUIDE.pages} pages · Amazon</dd>
                <dt>eBook</dt><dd>Teacher&apos;s Edition, {GOOGLE_PLAY_TEACHERS_EDITION.pages} pages · Google Play Books</dd>
                <dt>ISBN</dt><dd>{TEACHERS_GUIDE.isbn}</dd>
                <dt>Book ISBNs</dt><dd>Paperback {BOOK_PAPERBACK_ISBN} · Hardcover {AMAZON_HARDCOVER.isbn}</dd>
              </dl>
              <div className={edu.guideActions}>
                <a data-th3-action="" className={styles.primaryCta} href={TEACHERS_GUIDE.url} rel="noopener" data-cta="amazon-teachers-guide" data-cta-location="educators-guide">
                  Buy one copy on Amazon <span aria-hidden="true">→</span>
                </a>
                <a className={edu.outlineCta} href={GOOGLE_PLAY_TEACHERS_EDITION.url} rel="noopener" data-cta="google-play-teachers-edition" data-cta-location="educators-guide">
                  eBook on Google Play <span aria-hidden="true">↗</span>
                </a>
                <a className={styles.textLink} href="#program-copies" data-cta="program-copies" data-cta-location="educators-guide">
                  Ordering for a class? Request program copies
                </a>
              </div>
            </div>
          </div>
          <div className={edu.inside}>
            <h3>What&apos;s inside the Teacher&apos;s Edition</h3>
            <ul>
              {TEACHERS_EDITION_SECTIONS.map((item) => <li key={item}>{item}</li>)}
            </ul>
            <p>{TEACHERS_EDITION_COPY_TERMS}</p>
          </div>
          <h3 className={`${edu.h3} ${edu.raised}`}>What the book gives your class</h3>
          <ul className={edu.checks}>
            {BOOK_PROGRAM_HIGHLIGHTS.map((item) => <li key={item}>{item}</li>)}
          </ul>
          <p className={styles.body}>
            <Link className={styles.textLink} href="/book/sample" data-analytics-event="select_content" data-location="educators" data-destination="/book/sample" data-item="book_sample">Read the free 7-page sample</Link> to see if it fits your class.
          </p>
        </section>

        <section id="pricing" className={plan.block} aria-labelledby="pricing-title">
          <h2 id="pricing-title" className={`${styles.h2} ${edu.raised}`}>Price and how schools pay</h2>
          <div className={edu.priceGrid}>
            <div className={`${edu.priceCard} ${edu.slab}`}>
              <p className={edu.priceAmount}>${guidePrice}</p>
              <p className={edu.priceLabel}>per Teacher&apos;s Guide, paperback</p>
              <a data-th3-action="" className={styles.primaryCta} href={TEACHERS_GUIDE.url} rel="noopener" data-cta="amazon-teachers-guide" data-cta-location="educators-pricing">
                Buy on Amazon <span aria-hidden="true">→</span>
              </a>
              <a className={styles.textLink} href="#program-copies" data-cta="classroom-set-quote" data-cta-location="educators-pricing">
                Classroom sets: request a quote
              </a>
            </div>
            <ul className={edu.payWays}>
              <li><strong>One copy:</strong> buy it on Amazon with a card.</li>
              <li><strong>Larger orders:</strong> send a purchase order through the form below or to <a className={styles.textLink} href={`mailto:${BOOK_PARTNERSHIPS_EMAIL}`}>{BOOK_PARTNERSHIPS_EMAIL}</a>. We email an invoice you can pay by card or bank transfer, due in 30 days.</li>
              <li><strong>Vendor forms:</strong> we send a W-9 on request.</li>
            </ul>
          </div>
        </section>

        <section className={plan.block} aria-labelledby="chapters-title">
          <h2 id="chapters-title" className={`${styles.h2} ${edu.raised}`}>All {BOOK_CHAPTER_COUNT} chapters, with a free page for each</h2>
          <p className={styles.body}>
            We matched each chapter to a free page on the site about the same topic, for a warm-up, homework, or a computer-lab day. The free pages don&apos;t reproduce the book.
          </p>
          <table className={`${plan.chapterTable} ${edu.slabTable}`}>
            <caption>Book chapters paired with free TRADE HUSTL3 pages</caption>
            <thead>
              <tr><th scope="col">Chapter</th><th scope="col">Free page to pair with it</th></tr>
            </thead>
            {parts.map((part) => (
              <tbody key={part.part}>
                <tr className={plan.partRow}><th scope="colgroup" colSpan={2}>{part.part}: {part.title}</th></tr>
                {part.rows.map((row) => (
                  <tr key={row.title}>
                    <th scope="row">{row.number}. {row.title}</th>
                    <td>
                      <Link href={row.pairing.href} data-analytics-event="select_content" data-location="educators_chapter_table" data-destination={row.pairing.href} data-item={`chapter_${row.number}`}>
                        {row.pairing.label}
                      </Link>
                      {row.pairing.also ? (
                        <>
                          {" · "}
                          <Link href={row.pairing.also.href} data-analytics-event="select_content" data-location="educators_chapter_table" data-destination={row.pairing.also.href} data-item={`chapter_${row.number}`}>
                            {row.pairing.also.label}
                          </Link>
                        </>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
          <p className={styles.body}>
            Two free tools work well with a whole class: the <a className={styles.textLink} href={LANE_FINDER_PATH}>10-question lane finder</a>, whose results link students can share with you or a parent,
            and the <Link className={styles.textLink} href={START_HERE_PATH}>Start Here plans</Link>.
          </p>
        </section>

        <section id="program-copies" className={`${plan.formPanel} ${edu.formPanel}`} aria-labelledby="copies-title">
          <h2 id="copies-title">Copies for your program</h2>
          <p>Tell us what your program needs, including the Teacher&apos;s Guide, and we&apos;ll reply by email with the options available. Or email <a className="text-link" href={`mailto:${BOOK_PARTNERSHIPS_EMAIL}`}>{BOOK_PARTNERSHIPS_EMAIL}</a>.</p>
          <ProgramInquiryForm fallbackEmail={BOOK_PARTNERSHIPS_EMAIL} placement="educators" />
        </section>
      </div>

      <ResourceFooter ctaLocation="educators_footer" />
    </main>
  );
}
