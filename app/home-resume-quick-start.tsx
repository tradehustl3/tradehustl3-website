import { ConversionCta } from './conversion-cta';
import styles from './home-resume-quick-start.module.css';

/**
 * Short Resume Builder entry placed right after the book hero on the hub
 * homepage, so a phone visitor reaches the builder without scrolling past the
 * whole resume section. It links to the same entry page as the main resume
 * button and keeps the current price terms. It is not `#resume-start`, so it
 * does not change when `resume_builder_start` fires.
 */
export function ResumeQuickStart() {
  return (
    <section className={styles.quickStart} id="resume-quick-start" aria-labelledby="resume-quick-start-title">
      <div className={styles.inner}>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>TRADE <i className="brand-hustl3">HUSTL3</i> RESUME BUILDER</p>
          <h2 id="resume-quick-start-title">Build your trade resume. <span>See it free before you pay.</span></h2>
        </div>
        <div className={styles.action}>
          {/* Outlined, not solid red: during the book promotion the book keeps the only
              solid red button in the first screen. Matches the header "Free book sample" style. */}
          <ConversionCta href="/resume-builder/start" variant="secondary" className={styles.outlined}
            data-primary-cta="true" data-analytics-event="cta_click"
            data-location="homepage_resume_quick_start" data-item="resume_builder">
            Start My Free Preview
          </ConversionCta>
          <p className={styles.price}>Free preview · $9.99 one-time to unlock · No subscription</p>
        </div>
      </div>
    </section>
  );
}
