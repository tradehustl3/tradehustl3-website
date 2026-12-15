/**
 * Single source of truth for where the TRADE HUSTL3 book can be bought.
 *
 * Amazon details were verified against the live Amazon.com product pages on
 * 2026-11-28 (paperback, Kindle, hardcover and Teacher's Guide ASINs) and the
 * KDP Bookshelf list prices. If a price changes in KDP, update it here: the
 * book page copy, buttons and structured data all read from these values.
 */

export const BOOK_PAPERBACK_ISBN = "9798193043355";
/**
 * Paperback print length as shown on the live Amazon.com product page
 * (B0HFQ2ZNJN) on 2026-11-28, after the 2026-11-23 interior update.
 * Previously 486 pages (2026-11-03 interior).
 */
export const BOOK_PAPERBACK_PAGES = 550;

export const AMAZON_PAPERBACK = {
  asin: "B0HFQ2ZNJN",
  url: "https://www.amazon.com/dp/B0HFQ2ZNJN",
  price: "24.99",
} as const;

/** Hardcover, published 2026-11-24. Verified on Amazon.com 2026-11-28. */
export const AMAZON_HARDCOVER = {
  asin: "B0HSTJ78MP",
  url: "https://www.amazon.com/dp/B0HSTJ78MP",
  isbn: "9798145460834",
  pages: 550,
  price: "34.99",
} as const;

/**
 * Instructor companion sold as a printed paperback, published 2026-11-28.
 * ISBN and print length verified on Amazon.com 2026-11-28. List price $79
 * (KDP Bookshelf); the owner approved showing it on /educators on 2026-12-15.
 * /book still keeps school pricing off its page (schools use the request form).
 */
export const TEACHERS_GUIDE = {
  title: "TRADE HUSTL3 Teacher's Guide",
  asin: "B0HT7LZHTP",
  url: "https://www.amazon.com/dp/B0HT7LZHTP",
  isbn: "9798146787626",
  pages: 364,
  price: "79.00",
} as const;

export const AMAZON_KINDLE = {
  asin: "B0HPZ2KQ1R",
  url: "https://www.amazon.com/dp/B0HPZ2KQ1R",
  price: "9.99",
} as const;

/**
 * Google Play Books eBook, sold and delivered by Google. ID, $9.99 price and
 * 551-page length verified on the live Google Play (US) listing on 2026-12-14
 * (first checked 2026-12-03).
 */
export const GOOGLE_PLAY_EBOOK = {
  id: "2NAoEgAAQBAJ",
  url: "https://play.google.com/store/books/details?id=2NAoEgAAQBAJ",
  price: "9.99",
  pages: 551,
} as const;

/**
 * Teacher's Edition eBook on Google Play Books, sold and delivered by Google.
 * Title, ID, 364-page length, publisher and contents verified on the live
 * Google Play (US) listing on 2026-12-14. Like the printed Teacher's Guide,
 * its price is kept off the site (schools are contact-only); Google shows it.
 */
export const GOOGLE_PLAY_TEACHERS_EDITION = {
  title: "TRADE HUSTL3 Teacher's Edition: Teacher's Guide, Answer Key and Reproducible Student Masters",
  id: "DQY1EgAAQBAJ",
  url: "https://play.google.com/store/books/details?id=DQY1EgAAQBAJ",
  pages: 364,
} as const;

/**
 * What the Teacher's Edition holds, restated from the publisher's own
 * description on its Google Play listing (checked 2026-12-14). The printed
 * Teacher's Guide on Amazon is the same 364-page instructor package.
 */
export const TEACHERS_EDITION_SECTIONS = [
  "Teacher’s Guide: course overview, learning outcomes by unit, pacing guides, grading guidance, 21 chapter lesson plans, the 90-Day Action Plan capstone, and a unit test and final exam blueprint",
  "Answer Key: model answers for every reflection question, plus guided reading, quiz, unit test and final exam keys",
  "Student Masters: 21 chapter worksheets, 21 chapter quizzes, 4 unit tests, a final exam, 5 rubrics and a certificate of completion, ready to copy",
] as const;

/** Classroom copy terms stated on the Teacher's Edition listing (checked 2026-12-14). */
export const TEACHERS_EDITION_COPY_TERMS =
  "Buyers may copy the Student Masters for students in their own classes. The Teacher’s Guide and Answer Key are for the instructor only, and each student needs a copy of the book.";

/** Direct PDF eBook sold through Stripe and delivered by worker/ebook-stripe.ts. */
export const DIRECT_EBOOK = {
  url: "https://buy.stripe.com/4gM5kwaQ96EscGf2uKbfO02",
  price: "9.99",
} as const;

export const BOOK_PARTNERSHIPS_EMAIL = "partners@tradehustl3.com";
