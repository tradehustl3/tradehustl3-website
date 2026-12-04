import Image from 'next/image';
import { HomeBookPreview } from './home-book-preview';
import styles from './home-storefront.module.css';
import promotion from './book-promotion.module.css';

export function HomeStorefront() {
  return (
    <section className={`${styles.storefront} ${promotion.home}`} id="top" aria-labelledby="storefront-heading">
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
          <h1 className={`${styles.bookTitle} ${promotion.homeTitle}`} id="storefront-heading">TRADE <i className="brand-hustl3">HUSTL3</i></h1>
          <p className={`${styles.bookAuthor} ${promotion.homeAuthor}`}>By Zachary Ellis<span>10+ years in HVAC &amp; facilities maintenance</span></p>
          <h2 className={`${styles.bookMessage} ${promotion.homeMessage}`}>
            <span>Find Your Trade.</span>{' '}
            <strong>Plan Your First Move.</strong>
          </h2>
          <p className={promotion.homeLead}>Starting with no experience? Explore trade careers, understand training and credentials, and work toward a practical 90-day plan.</p>
          <p className={`${styles.slogan} ${promotion.homeSlogan}`}>BUILT BY <i className="brand-hustl3">HUSTL3</i>. BACKED BY TRADES.</p>
          <HomeBookPreview />
        </div>
        <div className={`${styles.coverFrame} ${promotion.homeCover}`}>
          <Image className={styles.cover} src="/optimized/book-cover-v4.webp" width={1000} height={1600}
            sizes="(max-width: 720px) 32vw, (max-width: 1100px) 25vw, 320px"
            alt="Official cover of TRADE HUSTL3: Built by Hustle, Backed by Trades" priority />
          <figure className={promotion.excerpt}>
            <figcaption>INSIDE CHAPTER 1</figcaption>
            <blockquote>“A skilled trade is a trained ability applied to a real-world problem.”</blockquote>
          </figure>
        </div>
      </div>
    </section>
  );
}
