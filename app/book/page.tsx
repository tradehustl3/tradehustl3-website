import { brandText } from "../brand-text";
import { AUTHOR_PORTRAIT } from "../author-portrait";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { SocialLinks } from "../social-links";
import { SITE_NAME, SITE_URL } from "../site";
import { ResourceForm } from "../resource-form";
import LaunchPurchaseButton from "./launch-purchase-button";
import { ProgramInquiryForm } from "./program-inquiry-form";
import { READER_REVIEWS, type ReaderReview } from "./reader-reviews";
import { isHolidayGiftSeason } from "./holiday-gift";
import { BrandLockup } from "../brand-lockup";
import { CtaAnalytics } from "../cta-analytics";
import promotion from "../book-promotion.module.css";
import {
  AMAZON_HARDCOVER,
  AMAZON_KINDLE,
  AMAZON_PAPERBACK,
  BOOK_PAPERBACK_ISBN,
  BOOK_PAPERBACK_PAGES,
  BOOK_PARTNERSHIPS_EMAIL,
  DIRECT_EBOOK,
  GOOGLE_PLAY_EBOOK,
  TEACHERS_GUIDE,
} from "./editions";

const BOOK_TITLE = "TRADE HUSTL3: Built by Hustle, Backed by Trades";
const BOOK_PAGE_TITLE = "TRADE HUSTL3 Book by Zachary Ellis (Mr. HUSTL3)";
const BOOK_DESCRIPTION =
  "A 200-trade career guide by Zachary Ellis (Mr. HUSTL3): certifications, career paths, and a 90-Day Action Plan. Paperback, hardcover, Kindle, and eBook.";

const SCHOOLS_MAILTO = `mailto:${BOOK_PARTNERSHIPS_EMAIL}?subject=${encodeURIComponent("TRADE HUSTL3 book order for our program")}`;

export const metadata: Metadata = {
  title: BOOK_PAGE_TITLE,
  description: BOOK_DESCRIPTION,
  alternates: { canonical: "/book" },
  openGraph: {
    title: BOOK_PAGE_TITLE,
    description: BOOK_DESCRIPTION,
    url: "/book",
    siteName: SITE_NAME,
    type: "book",
    images: [
      {
        url: "/optimized/og-book-v3.jpg",
        type: "image/jpeg",
        width: 800,
        height: 1280,
        alt: "Official TRADE HUSTL3 book cover",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: BOOK_PAGE_TITLE,
    description: BOOK_DESCRIPTION,
    images: ["/optimized/og-book-v3.jpg"],
  },
};

const IN_STOCK = "https://schema.org/InStock";
const amazonSeller = { "@type": "Organization", name: "Amazon.com" };

const bookStructuredData = {
  "@context": "https://schema.org",
  "@type": "Book",
  "@id": `${SITE_URL}/book#book`,
  name: BOOK_TITLE,
  description: BOOK_DESCRIPTION,
  isbn: BOOK_PAPERBACK_ISBN,
  datePublished: "2026-09-15",
  inLanguage: "en-US",
  url: `${SITE_URL}/book`,
  image: `${SITE_URL}/optimized/book-cover-v4.webp`,
  sameAs: [AMAZON_PAPERBACK.url, AMAZON_HARDCOVER.url, AMAZON_KINDLE.url],
  author: {
    "@id": `${SITE_URL}/#zachary-ellis`,
  },
  publisher: {
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
  },
  workExample: [
    {
      "@type": "Book",
      "@id": `${SITE_URL}/book#paperback`,
      name: BOOK_TITLE,
      bookFormat: "https://schema.org/Paperback",
      isbn: BOOK_PAPERBACK_ISBN,
      numberOfPages: BOOK_PAPERBACK_PAGES,
      url: AMAZON_PAPERBACK.url,
      offers: {
        "@type": "Offer",
        url: AMAZON_PAPERBACK.url,
        price: AMAZON_PAPERBACK.price,
        priceCurrency: "USD",
        availability: IN_STOCK,
        seller: amazonSeller,
      },
    },
    {
      "@type": "Book",
      "@id": `${SITE_URL}/book#hardcover`,
      name: BOOK_TITLE,
      bookFormat: "https://schema.org/Hardcover",
      isbn: AMAZON_HARDCOVER.isbn,
      numberOfPages: AMAZON_HARDCOVER.pages,
      url: AMAZON_HARDCOVER.url,
      offers: {
        "@type": "Offer",
        url: AMAZON_HARDCOVER.url,
        price: AMAZON_HARDCOVER.price,
        priceCurrency: "USD",
        availability: IN_STOCK,
        seller: amazonSeller,
      },
    },
    {
      "@type": "Book",
      "@id": `${SITE_URL}/book#kindle`,
      name: BOOK_TITLE,
      bookFormat: "https://schema.org/EBook",
      identifier: { "@type": "PropertyValue", propertyID: "ASIN", value: AMAZON_KINDLE.asin },
      url: AMAZON_KINDLE.url,
      offers: {
        "@type": "Offer",
        url: AMAZON_KINDLE.url,
        price: AMAZON_KINDLE.price,
        priceCurrency: "USD",
        availability: IN_STOCK,
        seller: amazonSeller,
      },
    },
    {
      "@type": "Book",
      "@id": `${SITE_URL}/book#direct-ebook`,
      name: BOOK_TITLE,
      bookFormat: "https://schema.org/EBook",
      url: `${SITE_URL}/book#availability`,
      offers: {
        "@type": "Offer",
        url: `${SITE_URL}/book#availability`,
        price: DIRECT_EBOOK.price,
        priceCurrency: "USD",
        availability: IN_STOCK,
        seller: { "@id": `${SITE_URL}/#organization` },
      },
    },
  ],
};

const discoveries = [
  "A directory of 200 skilled trades, plus a chapter on each major trade family",
  "How to enter the trades with no experience and start building value",
  "Training, certifications, apprenticeships, and real-world career paths",
  "How skill can create income, leverage, leadership, and ownership",
];

const audiences = [
  "Students and young adults exploring careers",
  "Job seekers and career changers",
  "Parents, educators, and workforce programs",
  "Working tradespeople ready to earn more",
  "Future supervisors, specialists, and business owners",
];

/**
 * Single source for the book's structure. Part and chapter titles match the
 * printed table of contents of the final 486-page interior (Nov 3, 2026), which
 * is also used in the seven-page sample reader. The Roadmap summaries and
 * hero chapter count both use this list.
 */
const chapterParts = [
  {
    label: "PART I",
    title: "Build the Foundation",
    summary: "Understand what skilled work really is, why demand is growing, and how to begin without experience.",
    chapters: [
      "What a Skilled Trade Really Is",
      "Why Skilled Trades Are in High Demand",
      "College vs. Trades: The Real Math",
      "The No-Experience Path",
      "Learning on the Job",
      "Trade Myths That Keep People Broke",
    ],
  },
  {
    label: "PART II",
    title: "Know the Tradescape",
    summary: "Explore construction, mechanical, electrical, industrial, fabrication, service, maintenance, and facilities careers.",
    chapters: [
      "The Different Types of Skilled Trades",
      "Construction Trades",
      "Mechanical Trades: HVAC, Plumbing, Pipefitting, and Refrigeration",
      "Electrical and Power Trades",
      "Industrial, Energy, and Infrastructure Trades",
      "Fabrication and Precision Trades",
      "Service, Maintenance, and Facilities Trades",
      "Personal Skilled Trades and Solo Ownership Paths",
    ],
  },
  {
    label: "PART III",
    title: "Turn Skill Into Money and Leverage",
    summary: "Learn how certifications, specialization, overtime, side work, and reputation can increase your value.",
    chapters: [
      "Certifications That Actually Matter",
      "How Pay Really Increases in the Trades",
      "Side Work, Overtime, and Specialization",
    ],
  },
  {
    label: "PART IV",
    title: "Turn Leverage Into Control",
    summary: "Move from employee thinking toward leadership, ownership, and a focused 90-Day Action Plan.",
    chapters: [
      "From Employee to Owner",
      "Choosing the Right Trade for You",
      "The Trade Hustle 90-Day Action Plan",
      "Final Word: Build Something That Belongs to You",
    ],
  },
];

const CHAPTER_COUNT = chapterParts.reduce((total, part) => total + part.chapters.length, 0);

/**
 * Every answer is grounded in a verified source: editions.ts (Amazon listings
 * checked 2026-11-03), the eBook Delivery and Refund Policy, and the 7-page
 * sample PDF. Update the source first, then this copy.
 */
const faqs: Array<{ question: string; answer: ReactNode }> = [
  {
    question: "What formats can I buy?",
    answer: (
      <>
        Five: the paperback (${AMAZON_PAPERBACK.price}, {BOOK_PAPERBACK_PAGES} pages), the hardcover (${AMAZON_HARDCOVER.price}, {AMAZON_HARDCOVER.pages} pages), and the Kindle eBook (${AMAZON_KINDLE.price}) are sold on Amazon. The Google Play eBook (${GOOGLE_PLAY_EBOOK.price}) is sold on Google Play Books. The direct eBook (${DIRECT_EBOOK.price}) is a PDF sold by TRADE HUSTL3 through secure Stripe checkout.
      </>
    ),
  },
  {
    question: "Is there a Teacher's Guide?",
    answer: <>
      Yes. The {TEACHERS_GUIDE.pages}-page TRADE <i className="brand-hustl3">HUSTL3</i> Teacher&apos;s Guide is a separate printed companion for educators and programs. <a href={TEACHERS_GUIDE.url} rel="noopener" data-cta="amazon-teachers-guide" data-cta-location="book-faq">Buy the Teacher&apos;s Guide on Amazon</a>.
    </>,
  },
  {
    question: "How can a trade school use the book and Teacher’s Guide?",
    answer: <>Use the book as a career-readiness supplement and the printed Teacher’s Guide as an instructor companion. <Link href="/book/sample">Read the free sample</Link> to see if it fits your class, or <a href="#schools">ask about copies for your program</a>.</>,
  },
  {
    question: "Who ships the print editions?",
    answer: <>Amazon sells, prints, and ships the paperback and hardcover and delivers the Kindle edition. Orders, shipping, and returns for those formats are handled by Amazon under Amazon&apos;s terms.</>,
  },
  {
    question: "How do I get the direct eBook after I pay?",
    answer: <>After a successful purchase, a protected PDF download link is emailed to the address you used at checkout. Delivery can take several minutes, so check your spam and promotions folders before contacting support.</>,
  },
  {
    question: "Can I get a refund on the direct eBook?",
    answer: (
      <>
        Duplicate charges and nondelivery we can&apos;t fix are reviewed and refunded when confirmed. Except where required by law, change-of-mind refunds aren&apos;t offered once the PDF has been delivered or accessed. See the full <Link href="/book/refund-policy">eBook Delivery and Refund Policy</Link>. Amazon purchases follow Amazon&apos;s policies.
      </>
    ),
  },
  {
    question: "Can I read some of it before I buy?",
    answer: <>Yes. The <a href="#book-sample">free 7-page sample</a> includes the cover, the full table of contents, and the opening of Chapter 1. No purchase required.</>,
  },
  {
    question: "Do I need trade experience to use this book?",
    answer: <>No. Part I is written for people starting from zero, including a full chapter on the no-experience path into the trades.</>,
  },
  {
    question: "Can I share the PDF with my class or team?",
    answer: (
      <>
        No. Each direct eBook purchase is a personal, non-transferable license, so the file can&apos;t be shared, uploaded, or redistributed. Schools and programs that need copies for a group can <a href="#schools">send a program request</a>.
      </>
    ),
  },
];

const programHighlights = [
  "21 chapters in four parts, from the no-experience path to a 90-Day Action Plan",
  "Every chapter opens with “What You Will Learn” objectives, so it can anchor a lesson plan",
  "Part II walks through construction, mechanical, electrical, industrial, fabrication, service, maintenance, and facilities careers",
  "Appendix A lists 200 skilled trades; Appendix B is a training, certification, and supply-house resource directory; Appendix C holds the official source notes",
  "Written for people starting from zero, so no trade experience is required",
];

function StarRating({ rating }: { rating: NonNullable<ReaderReview["rating"]> }) {
  return (
    <p className="reader-review-rating" aria-label={`${rating} out of 5 stars`}>
      <span aria-hidden="true">{"★".repeat(rating)}{"☆".repeat(5 - rating)}</span>
    </p>
  );
}

/** Renders nothing until a real, permissioned review exists in reader-reviews.ts. */
function ReaderReviews({ reviews }: { reviews: readonly ReaderReview[] }) {
  const approved = reviews.filter((review) => review.permissionToQuote === true && review.quote.trim().length > 0);
  if (approved.length === 0) return null;

  return (
    <section className="book-reviews" id="reviews" aria-labelledby="book-reviews-title">
      <div className="book-section-heading">
        <p className="section-label">/ FROM READERS</p>
        <h2 id="book-reviews-title">WHAT READERS<br /><span>ARE SAYING.</span></h2>
      </div>
      <ul className="reader-review-grid">
        {approved.map((review) => (
          <li className="reader-review" key={review.id}>
            {review.rating ? <StarRating rating={review.rating} /> : null}
            <blockquote>“{review.quote}”</blockquote>
            <p className="reader-review-credit">
              <strong>{review.name}</strong>
              <span>{review.role}{review.source === "amazon" ? " · Amazon review" : ""}</span>
            </p>
          </li>
        ))}
      </ul>
      <p className="reader-review-more">
        <a href={AMAZON_PAPERBACK.url} rel="noopener" data-cta="amazon-reviews" data-cta-location="book-reviews">Read all reviews on Amazon <span aria-hidden="true">↗</span></a>
      </p>
    </section>
  );
}

function HolidayGiftBanner() {
  return (
    <aside className="book-gift-banner" aria-label="Gift season">
      <p>
        <strong>Gift season:</strong> Help someone plan their next move.
      </p>
      <a href="#availability" data-cta="book-gift" data-cta-location="book-gift-banner">Pick a format <span aria-hidden="true">↗</span></a>
    </aside>
  );
}

export default function BookPage() {
  const showGiftBanner = isHolidayGiftSeason();
  return (
    <main className={`book-page ${promotion.bookPage}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(bookStructuredData) }}
      />
      <CtaAnalytics />

      <header className="site-header book-site-header">
        <Link className="brand-link" href="/" aria-label="TRADE HUSTL3 home">
          <BrandLockup />
        </Link>
        <nav aria-label="Book page navigation">
          <Link href="/">Home</Link>
          <a href="#sample">Free sample</a>
          <a href="#author">Author</a>
          <a href="#schools">Schools</a>
          <a className="nav-cta nav-cta-buy" href="#availability" data-cta="buy-the-book" data-cta-location="book-header">Buy the Book</a>
        </nav>
      </header>

      {showGiftBanner ? <HolidayGiftBanner /> : null}

      <section className="book-hero" id="top">
        <div className={promotion.bookFigures} aria-hidden="true"><span /><span /><span /><span /></div>
        <div className={promotion.bookProducts} role="group" aria-label="The book and Teacher's Guide">
          <a className={promotion.productLink} href={AMAZON_PAPERBACK.url} rel="noopener" data-cta="amazon-paperback" data-cta-location="book-hero-covers">
            <Image
              className={promotion.productCover}
              src="/optimized/book-cover-v4.webp"
              alt="Official front cover of TRADE HUSTL3"
              width={1000}
              height={1600}
              sizes="(max-width: 900px) 43vw, 230px"
              priority
            />
            <span className={promotion.productLabel}>The Book</span>
          </a>
          <a className={promotion.productLink} href={TEACHERS_GUIDE.url} rel="noopener" data-cta="amazon-teachers-guide" data-cta-location="book-hero-covers">
            <Image
              className={promotion.productCover}
              src="/optimized/teachers-guide-cover-v1.webp"
              alt="Official cover of the TRADE HUSTL3 Teacher's Guide"
              width={850}
              height={1100}
              sizes="(max-width: 900px) 50vw, 285px"
              priority
            />
            <span className={promotion.productLabel}>Teacher&apos;s Guide</span>
          </a>
        </div>
        {/* Layout follows the approved Nov 2026 book hero mockup. Every figure
            here reads from the verified sources above (editions.ts, chapterParts). */}
        <div className="book-hero-copy">
          <p className="book-hero-eyebrow">The Book + Teacher&apos;s Guide</p>
          <h1>TRADE<br /><i className="brand-hustl3">HUSTL3</i></h1>
          <p className="book-subtitle">Built by Hustle, Backed by Trades.</p>
          <p className="book-byline">By Zachary Ellis <span aria-hidden="true">·</span> Mr. <i className="brand-hustl3">HUSTL3</i></p>
          <h2 className={promotion.bookPromise}>Find your trade<br /><span>Plan your first move</span></h2>
          <p className={promotion.bookLead}>Starting with no experience? Explore trade careers, understand training and credentials, and work toward a practical 90-day plan.</p>
          <div className="book-hero-proof" aria-label="Book highlights">
            <span><strong>200</strong><small>Trades</small></span>
            <span><strong>{CHAPTER_COUNT}</strong><small>Chapters</small></span>
            <span><strong>90-Day</strong><small>Action Plan</small></span>
          </div>
          <p className="book-hero-tagline">Choose your path. Build your skills. Create your future.</p>
          <div className="hero-actions">
            <a
              className="button button-primary"
              href={AMAZON_PAPERBACK.url}
              rel="noopener"
              data-cta="amazon-paperback"
              data-cta-location="book-hero"
            >
              Buy the Paperback
            </a>
            <a className="button button-secondary" href="#book-sample" data-cta="book-sample" data-cta-location="book-hero">
              Read 7 Pages Free
            </a>
            <a className="button button-secondary" href={TEACHERS_GUIDE.url} rel="noopener" data-cta="amazon-teachers-guide" data-cta-location="book-hero">
              Buy the Teacher&apos;s Guide
            </a>
          </div>
          <p className={promotion.deliveryNote}>Paperback ${AMAZON_PAPERBACK.price} · Digital editions ${DIRECT_EBOOK.price}<br />Free sample opens here after email signup.</p>
          <div className="book-hero-links">
            <p className="book-hero-formats">
              <a href="#availability" data-cta="book-formats" data-cta-location="book-hero">
                Paperback <span aria-hidden="true">·</span> Hardcover <span aria-hidden="true">·</span> Kindle <span aria-hidden="true">·</span> eBook
              </a>
            </p>
            <a className="book-hero-program" href="#schools" data-cta="schools-inquiry" data-cta-location="book-hero">
              School, workforce, or apprenticeship program? <strong>Explore group copies <span aria-hidden="true">→</span></strong>
            </a>
          </div>
        </div>
      </section>

      <p className="book-hero-band">Enter. Earn. Elevate.</p>

      <section className="book-facts" aria-label="Book details">
        <div><span>Paperback</span><strong>{BOOK_PAPERBACK_PAGES} pages</strong></div>
        <div><span>Formats</span><strong>Paperback · Hardcover · Kindle · eBook</strong></div>
        <div><span>Starting point</span><strong>No experience required</strong></div>
        <div><span>Also inside</span><strong>200-trade list + resource directory</strong></div>
      </section>

      <section className="book-sample" id="sample" aria-labelledby="book-sample-heading">
        <div className="book-section-heading">
          <p className="section-label">/ READ BEFORE YOU BUY</p>
          <h2 id="book-sample-heading">START READING<br /><span>FREE.</span></h2>
        </div>
        <article className="sample-card sample-card-book" id="book-sample" aria-labelledby="book-sample-card-title">
          <div className="sample-card-intro">
            <p className="sample-card-kicker">Free book sample · 7 pages</p>
            <h3 id="book-sample-card-title">Read the opening of the book.</h3>
            <p>
              Get the first seven pages of <em>TRADE <i className="brand-hustl3">HUSTL3</i>: Built by Hustle, Backed by Trades</em>: the cover, the full table of contents, and the opening of Chapter 1. Open it here after submitting your email. We&apos;ll also send the link to your inbox.
            </p>
          </div>
          <div className="sample-card-action">
            <ResourceForm
              resourceName="free 7-page TRADE HUSTL3 book sample"
              buttonLabel="Email me the 7-page sample"
              ctaId="book-sample"
              ctaLocation="book-page-sample"
              metaLeadContentName="book_sample"
              signupInterest="Book 7-Page Sample"
            />
            <small className="sample-consent">No purchase required. By requesting the sample, you agree to receive TRADE <i className="brand-hustl3">HUSTL3</i> book and career updates. Unsubscribe anytime.</small>
          </div>
        </article>
        {/* Secondary offer: same guide and signup contract as before, folded so it
            no longer competes with the book sample. */}
        <details className="sample-guide-alt">
          <summary>
            <span className="sample-card-kicker">Free 2026-2027 guide</span>
            <strong>Still choosing a trade? Get the Free Guide preview.</strong>
          </summary>
          <div className="sample-guide-alt-body">
            <p>
              Enter your email to unlock the six-page preview of <em>TRADE <i className="brand-hustl3">HUSTL3</i>: 10 High-Opportunity Trades — 2026-2027 Edition</em> (cover included). It includes the guide&apos;s source standard, verified power-line and HVAC profiles, national pay context, and practical next steps.
            </p>
            <ResourceForm resourceName="Top 10 Trades guide preview" buttonLabel="Get the free guide preview"
              ctaId="top-10-trades" ctaLocation="book_page_guide" metaLeadContentName="top_10_trades"
              signupInterest="The TRADE HUSTL3 Book" successLinkLabel="Open the guide PDF" />
            <small className="sample-consent">By unlocking the free guide, you agree to receive TRADE <i className="brand-hustl3">HUSTL3</i> book and career updates. Unsubscribe anytime.</small>
          </div>
        </details>
      </section>

      <section className="book-discover" id="inside">
        <div className={promotion.discoverCredentials} aria-hidden="true"><span /><span /><span /></div>
        <div className="book-section-heading">
          <p className="section-label">/ WHAT YOU WILL DISCOVER</p>
          <h2>A CAREER GUIDE BUILT FOR<br /><span>REAL MOVES.</span></h2>
        </div>
        <div className="book-discover-grid">
          {discoveries.map((item, index) => (
            <article key={item}>
              <span>0{index + 1}</span>
              <p>{item}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="book-mindset" aria-label="The TRADE HUSTL3 mindset">
        {/* Verbatim from the final interior (Nov 3, 2026), Chapter 21, book page 463.
            Anything inside the quotation marks must appear in the book word for word. */}
        <figure className="sample-quote">
          <blockquote>
            “Do not build your future on hype. Build it on ability. Do not chase the image. Build the worker. Do not fake the skill. Earn it. Do not wait for somebody to hand you leverage. Create value.” <span>BUILT BY <i className="brand-hustl3">HUSTL3</i>. BACKED BY TRADES.</span>
          </blockquote>
          <figcaption>From Chapter 21 · Final Word: Build Something That Belongs to You</figcaption>
        </figure>
      </section>

      <section className="book-structure">
        <div className="book-structure-intro">
          <p className="section-label">/ THE ROADMAP</p>
          <h2>ENTER.<br />EARN.<br /><span>ELEVATE.</span></h2>
          <p>
            Twenty-one chapters move from the foundation of skilled work to career selection, certifications, pay growth, specialization, leadership, ownership, and a practical 90-Day Action Plan.
          </p>
        </div>
        <div className="book-parts">
          {chapterParts.map((part) => (
            <article key={part.label}>
              <span>{part.label}</span>
              <div><h3>{part.title}</h3><p>{part.summary}</p></div>
            </article>
          ))}
        </div>
      </section>

      <section className="book-audience">
        <div>
          <p className="section-label">/ WHO THIS BOOK IS FOR</p>
          <h2>START WHERE YOU ARE.<br /><span>BUILD FROM THERE.</span></h2>
        </div>
        <ul>
          {audiences.map((audience) => <li key={audience}>{audience}</li>)}
        </ul>
      </section>

      <section className="book-schools" id="schools" aria-labelledby="book-schools-title">
        <div className="book-schools-copy">
          <p className="section-label">/ FOR SCHOOLS &amp; PROGRAMS</p>
          <h2 id="book-schools-title">BRING IT TO<br /><span>YOUR PROGRAM.</span></h2>
          <p>
            High schools, trade schools, Job Corps centers, workforce programs, apprenticeship programs, and employers: if you want copies of TRADE <i className="brand-hustl3">HUSTL3</i> for your students, trainees, or new hires, send a request and we&apos;ll reply with the options available for your order.
          </p>
          <h3>What your program gets</h3>
          <ul className="book-schools-highlights">
            {programHighlights.map((item) => <li key={item}>{item}</li>)}
          </ul>
          <dl className="book-schools-details">
            <div><dt>Formats</dt><dd>Paperback, hardcover, or direct eBook (PDF). Each PDF is a personal license, so group copies go through a program request.</dd></div>
            <div><dt>Paperback ISBN</dt><dd>{BOOK_PAPERBACK_ISBN}</dd></div>
            <div><dt>Hardcover ISBN</dt><dd>{AMAZON_HARDCOVER.isbn}</dd></div>
            <div>
              <dt>Instructor edition</dt>
              <dd>
                <a
                  className="text-link"
                  href={TEACHERS_GUIDE.url}
                  rel="noopener"
                  data-cta="amazon-teachers-guide"
                  data-cta-location="book-schools"
                >
                  {brandText(TEACHERS_GUIDE.title)}
                </a>{" "}
                ({TEACHERS_GUIDE.pages} pages, ISBN {TEACHERS_GUIDE.isbn}) on Amazon
              </dd>
            </div>
          </dl>
          <p className="book-schools-sample">
            Reviewing it first? <a className="text-link" href="#book-sample" data-cta="book-sample" data-cta-location="book-schools">Read the free 7-page sample</a>
          </p>
        </div>
        <div className="book-schools-form">
          <ProgramInquiryForm fallbackEmail={BOOK_PARTNERSHIPS_EMAIL} />
          <p className="book-schools-email">
            Prefer email?{" "}
            <a
              href={SCHOOLS_MAILTO}
              data-cta="schools-inquiry"
              data-cta-location="book-schools"
            >
              {BOOK_PARTNERSHIPS_EMAIL}
            </a>
          </p>
        </div>
      </section>

      <section className="book-author" id="author">
        <div className="author-photo-frame">
          <Image
            src={AUTHOR_PORTRAIT.src}
            width={AUTHOR_PORTRAIT.width}
            height={AUTHOR_PORTRAIT.height}
            alt="Zachary Ellis, author of TRADE HUSTL3"
            sizes="(max-width: 440px) 86vw, 380px"
          />
        </div>
        <div className="author-copy">
          <p className="section-label">/ ABOUT THE AUTHOR · MR. <i className="brand-hustl3">HUSTL3</i></p>
          <h2>ZACHARY<br /><span>ELLIS.</span></h2>
          <p>
            Zachary Ellis, known as Mr. <i className="brand-hustl3">HUSTL3</i>, is an HVAC and facilities maintenance professional with more than a decade of hands-on experience solving real problems in the field. He holds EPA 608 Universal certification, an HVAC certification, NCCER, and OSHA 10. His background includes residential and commercial systems, preventive maintenance, facilities operations, team leadership, vendor coordination, and large-scale equipment.
          </p>
          <p>
            TRADE <i className="brand-hustl3">HUSTL3</i> was born from real work, real lessons, and a clear purpose: help the next generation enter skilled trades, earn through useful ability, and elevate into leadership, ownership, and long-term opportunity.
          </p>
        </div>
      </section>

      <ReaderReviews reviews={READER_REVIEWS} />

      <section className="book-faq" id="faq" aria-labelledby="book-faq-title">
        <div className="book-section-heading">
          <p className="section-label">/ QUESTIONS</p>
          <h2 id="book-faq-title">BEFORE YOU<br /><span>BUY.</span></h2>
        </div>
        <div className="faq-list">
          {faqs.map((faq) => (
            <details className="faq-item" key={faq.question}>
              <summary>{brandText(faq.question)}</summary>
              <p>{brandText(faq.answer)}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="book-availability" id="availability" aria-labelledby="final-cta-title">
        <p className="section-label">/ AVAILABILITY</p>
        <h2 id="final-cta-title">PICK YOUR FORMAT.<br /><span>AVAILABLE NOW.</span></h2>
        <p>
          The paperback, hardcover, and Kindle editions are sold and delivered by Amazon. The direct eBook is a PDF from TRADE <i className="brand-hustl3">HUSTL3</i>, delivered by email after secure checkout.
        </p>
        <div className="availability-grid">
          <article className="availability-featured">
            <span>AMAZON PAPERBACK</span>
            <strong>${AMAZON_PAPERBACK.price}</strong>
            <small>{BOOK_PAPERBACK_PAGES} pages · Ships from Amazon</small>
            <a
              className="button button-primary"
              href={AMAZON_PAPERBACK.url}
              rel="noopener"
              data-cta="amazon-paperback"
              data-cta-location="book-availability"
            >
              Buy on Amazon <span>↗</span>
            </a>
          </article>
          <article>
            <span>AMAZON HARDCOVER</span>
            <strong>${AMAZON_HARDCOVER.price}</strong>
            <small>{AMAZON_HARDCOVER.pages} pages · Ships from Amazon</small>
            <a
              className="button button-outline"
              href={AMAZON_HARDCOVER.url}
              rel="noopener"
              data-cta="amazon-hardcover"
              data-cta-location="book-availability"
            >
              Buy on Amazon <span>↗</span>
            </a>
          </article>
          <article>
            <span>KINDLE eBOOK</span>
            <strong>${AMAZON_KINDLE.price}</strong>
            <small>Read on Kindle devices and the Kindle app</small>
            <a
              className="button button-outline"
              href={AMAZON_KINDLE.url}
              rel="noopener"
              data-cta="amazon-kindle"
              data-cta-location="book-availability"
            >
              Buy on Amazon <span>↗</span>
            </a>
          </article>
          <article>
            <span>DIRECT eBOOK</span>
            <strong>${DIRECT_EBOOK.price}</strong>
            <small>Available now · secure PDF delivered by email after payment</small>
            <LaunchPurchaseButton />
          </article>
        </div>
        <article className={promotion.teacherOffer} id="teachers-guide" aria-labelledby="teachers-guide-title">
          <Image
            className={promotion.productCover}
            src="/optimized/teachers-guide-cover-v1.webp"
            alt="TRADE HUSTL3 Teacher's Guide paperback cover"
            width={850}
            height={1100}
            sizes="(max-width: 600px) 45vw, 160px"
          />
          <div>
            <p className={promotion.eyebrow}>FOR EDUCATORS &amp; PROGRAMS</p>
            <h3 id="teachers-guide-title">TRADE <i className="brand-hustl3">HUSTL3</i> Teacher&apos;s Guide</h3>
            <p>A separate printed companion for teachers, schools, and workforce programs.</p>
            <p>{TEACHERS_GUIDE.pages} pages · Paperback · Available on Amazon</p>
            <a className="button button-primary" href={TEACHERS_GUIDE.url} rel="noopener" data-cta="amazon-teachers-guide" data-cta-location="book-availability">
              Buy the Teacher&apos;s Guide
            </a>
          </div>
        </article>
        <p className="purchase-terms"><strong>Direct eBook: Secure checkout powered by Stripe · One-time purchase · No subscription.</strong></p>
        <p className="purchase-terms">By purchasing the direct eBook, you agree to the <Link href="/terms">Terms of Service</Link>, <Link href="/privacy">Privacy Policy</Link>, and <Link href="/book/refund-policy">eBook Delivery and Refund Policy</Link>. Amazon purchases are covered by Amazon&apos;s terms.</p>
      </section>

      {/* Mobile-only quick-buy bar. CtaAnalytics shows it once the hero is
          scrolled past and hides it while the availability section is visible. */}
      <div className="book-sticky-buy" data-location="mobile_sticky" aria-hidden="true">
        <a
          className="button button-primary"
          href={AMAZON_PAPERBACK.url}
          rel="noopener"
          data-cta="amazon-paperback"
          data-cta-location="book-mobile-sticky"
        >
          Paperback ${AMAZON_PAPERBACK.price} <span aria-hidden="true">↗</span>
        </a>
        <a className="book-sticky-formats" href="#availability" data-cta="book-formats" data-cta-location="book-mobile-sticky">
          All formats
        </a>
      </div>

      <footer>
        <div className="footer-brand"><div className="wordmark">TRADE <i className="brand-hustl3">HUSTL3</i></div><p>BUILT BY <i className="brand-hustl3">HUSTL3</i>. BACKED BY TRADES.</p><SocialLinks /></div>
        <div className="footer-links"><Link href="/">Home</Link><a href="#sample">Free sample</a><Link href="/book/sample">Sample page</Link><a href="#author">Author</a><a href="#faq">FAQ</a><a href="#availability">Buy the Book</a><a href="#schools">Schools &amp; programs</a><a href={`mailto:${BOOK_PARTNERSHIPS_EMAIL}`}>Partnerships</a></div>
        <div className="footer-legal"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/book/refund-policy">eBook policy</Link><Link href="/data-deletion">Data requests</Link><Link href="/contact">Support</Link></div>
        <p className="copyright">© 2026 TRADE <i className="brand-hustl3">HUSTL3</i>. ALL GRIT RESERVED.</p>
      </footer>
    </main>
  );
}
