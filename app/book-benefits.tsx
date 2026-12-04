import Link from 'next/link';
import styles from './book-promotion.module.css';

const benefits = [
  { stage: 'ENTER', title: 'Find a path that fits.', text: 'Explore trade families and learn how people begin with training, apprenticeships, and hands-on work.' },
  { stage: 'EARN', title: 'Understand your next step.', text: 'Get perspective on credentials, specialization, and the experience that can help you build value.' },
  { stage: 'ELEVATE', title: 'Give your ambition a plan.', text: 'Work through a 90-day action plan and explore the move toward leadership and ownership.' },
] as const;

export function BookBenefits() {
  return (
    <section className={styles.benefits} aria-labelledby="book-next-move">
      <div className={styles.benefitsInner}>
        <div className={styles.benefitsIntro}>
          <p className={styles.eyebrow}>INSIDE TRADE <i className="brand-hustl3">HUSTL3</i></p>
          <h2 id="book-next-move">Your future needs<br /><span>a starting point.</span></h2>
          <p>Practical guidance for students, career changers, and people ready to build a skill.</p>
          <Link href="/book#inside" className={styles.insideLink} data-cta="the-book" data-cta-location="homepage_book_inside">See what’s inside the book</Link>
        </div>
        <ul className={styles.benefitList}>
          {benefits.map(({ stage, title, text }) => (
            <li key={stage}>
              <span className={styles.stage}>{stage}</span>
              <div><h3>{title}</h3><p>{text}</p></div>
            </li>
          ))}
        </ul>
      </div>
      <div className={styles.programStrip}>
        <p><strong>Bring TRADE <i className="brand-hustl3">HUSTL3</i> to your program.</strong><span>For classrooms, workforce programs, and apprenticeship groups.</span></p>
        <Link href="/book#schools" data-cta="schools-inquiry" data-cta-location="homepage_book_program">Explore program copies</Link>
      </div>
    </section>
  );
}
