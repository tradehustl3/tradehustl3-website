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
 * ISBN and print length verified on Amazon.com 2026-11-28; list price from
 * the KDP Bookshelf. Kept off the public price list (schools are contact-only).
 */
export const TEACHERS_GUIDE = {
  title: "TRADE HUSTL3 Teacher's Guide",
  asin: "B0HT7LZHTP",
  url: "https://www.amazon.com/dp/B0HT7LZHTP",
  isbn: "9798146787626",
  pages: 364,
} as const;

export const AMAZON_KINDLE = {
  asin: "B0HPZ2KQ1R",
  url: "https://www.amazon.com/dp/B0HPZ2KQ1R",
  price: "9.99",
} as const;

/**
 * Google Play Books eBook, sold and delivered by Google. ID and $9.99 price
 * verified on the live Google Play store listing on 2026-12-03.
 */
export const GOOGLE_PLAY_EBOOK = {
  id: "2NAoEgAAQBAJ",
  url: "https://play.google.com/store/books/details?id=2NAoEgAAQBAJ",
  price: "9.99",
} as const;

/** Direct PDF eBook sold through Stripe and delivered by worker/ebook-stripe.ts. */
export const DIRECT_EBOOK = {
  url: "https://buy.stripe.com/4gM5kwaQ96EscGf2uKbfO02",
  price: "9.99",
} as const;

export const BOOK_PARTNERSHIPS_EMAIL = "partners@tradehustl3.com";
