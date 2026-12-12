import Image from 'next/image';
import Link from 'next/link';
import { TEACHERS_GUIDE } from './book/editions';
import { HomeBookPreview } from './home-book-preview';
import styles from './home-storefront.module.css';
import promotion from './book-promotion.module.css';

export function HomeStorefront() {
  return (
    <section className={`${styles.storefront} ${promotion.home}`} id="book-details" aria-labelledby="storefront-heading">
      <div className={`${styles.pexFrame} ${promotion.homeArtwork}`} aria-hidden="true">
        <span className={`${styles.pexPipe} ${styles.pexHot}`} />
        <span className={`${styles.pexPipe} ${styles.pexCold}`} />
        <span className={`${styles.bookWoman} ${promotion.homeWorker}`} />
        <span className={styles.pexValve} />
        <div className={styles.pexVerticalClips}><i /><i /><i /><i /></div>
        <div className={styles.pexHorizontalClips}><i /><i /></div>
      </div>
      <div className={`${styles.hero} ${promotion.homeHero}`}>
        <div className={`${styles.bookCopy} ${promotion.homeCopy}`}>
          <p className={`${styles.kicker} ${styles.bookEyebrow} ${promotion.homeEyebrow}`}>THE BOOK · YOUR NEXT CHAPTER</p>
          <h2 className={`${styles.bookTitle} ${promotion.homeTitle}`} id="storefront-heading">TRADE <i className="brand-hustl3">HUSTL3</i></h2>
          <p className={`${styles.bookAuthor} ${promotion.homeAuthor}`}>By Zachary Ellis<span>10+ years in HVAC &amp; facilities maintenance</span></p>
          <div className={promotion.homeCover} role="group" aria-label="The book and Teacher’s Guide">
            <Link className={promotion.productLink} href="/book" data-cta="the-book" data-cta-location="homepage_book_hero">
              <Image className={promotion.productCover} src="/optimized/book-cover-v4.webp" width={1000} height={1600}
                sizes="(max-width: 720px) 43vw, (max-width: 1100px) 20vw, 250px"
                alt="Official cover of TRADE HUSTL3: Built by Hustle, Backed by Trades" priority />
              <span className={promotion.productLabel}>The Book <span aria-hidden="true">→</span></span>
            </Link>
            <a className={promotion.productLink} href={TEACHERS_GUIDE.url} rel="noopener" data-cta="amazon-teachers-guide" data-cta-location="homepage_book_hero">
              <Image className={promotion.productCover} src="/optimized/teachers-guide-cover-v1.webp" width={850} height={1100}
                sizes="(max-width: 720px) 50vw, (max-width: 1100px) 25vw, 310px"
                alt="Official cover of the TRADE HUSTL3 Teacher’s Guide" priority />
              <span className={promotion.productLabel}>Teacher’s Guide <span aria-hidden="true">→</span></span>
            </a>
          </div>
          <h2 className={`${styles.bookMessage} ${promotion.homeMessage}`}>
            <span>Find Your Trade</span>{' '}
            <strong>Plan Your First Move</strong>
          </h2>
          <p className={promotion.homeLead}>Starting with no experience? Explore trade careers, understand training and credentials, and work toward a practical 90-day plan.</p>
          <p className={`${styles.slogan} ${promotion.homeSlogan}`}>BUILT BY <i className="brand-hustl3">HUSTL3</i>. BACKED BY TRADES.</p>
          <HomeBookPreview />
        </div>
      </div>
    </section>
  );
}
