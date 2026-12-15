import { SiteSignature } from "../site-signature";
import { brandText } from "../brand-text";
import Image from "next/image";
import { CtaAnalytics } from "../cta-analytics";
import { ResumeBuilderHeader } from "./resume-builder-header";
import { ResumeBuilderStartAnalytics } from "./funnel-analytics";
import { JOBSITE_TRUTHS, type JobsiteTruth } from "./jobsite-truths";
import { ResumeHeroTexture } from "./resume-hero-texture";
import { intakeWizardHref } from "./trade-preselect";
import { TRADE_WORKSITE_IMAGES } from "./trade-worksite-images";
import {
  buildTradeLandingJsonLd,
  type LabeledGroup,
  type TradeLandingContent,
} from "./trade-landing-content";
import styles from "./trade-landing.module.css";

/** Every trade page, listed once. Trade pages link here instead of listing each other. */
const ALL_TRADES_HREF = "/resume-examples#career-catalog";

function BuildCta({ content, location, label, className, withArrow = true }: {
  content: TradeLandingContent;
  location: string;
  label: string;
  className: string;
  withArrow?: boolean;
}) {
  const href = intakeWizardHref(content.trade);
  return (
    <a className={className} href={href} data-analytics-event="cta_click"
      data-location={location} data-destination={href} data-item={content.analyticsItem}>
      <span>{label}</span>{withArrow ? <span aria-hidden="true">→</span> : null}
    </a>
  );
}

function ChipCards({ groups }: { groups: LabeledGroup[] }) {
  return (
    <div className={styles.groupGrid}>
      {groups.map((group) => (
        <article key={group.label} data-th3-card="" className={styles.groupCard}>
          <h3>{group.label}</h3>
          <ul className={styles.chipList}>{group.items.map((item) => <li key={item}>{item}</li>)}</ul>
        </article>
      ))}
    </div>
  );
}

function TruthText({ truth }: { truth: JobsiteTruth }) {
  return (
    <>
      <p className={styles.truthKicker}>{truth.label} jobsite truth</p>
      <p className={styles.truthFact}>{truth.fact}</p>
      <p className={styles.truthLine}>{truth.line}</p>
    </>
  );
}

function CompleteResumeExample({ content }: { content: TradeLandingContent }) {
  const example = content.resumeExample;
  if (!example) return null;

  return (
    <section className={`${styles.section} ${styles.whiteSection}`} aria-labelledby="resume-example-title">
      <header className={styles.sectionHeader}>
        <p className="rb-kicker">{example.kicker}</p>
        <h2 id="resume-example-title">{example.heading}</h2>
        <p>{example.intro}</p>
      </header>
      <div className={styles.resumeExampleGrid}>
        <article className={styles.resumeSample} aria-label="Fill-in resume example">
          <header>
            <strong>{example.name}</strong>
            <p>{example.contact}</p>
            <h3>{example.targetTitle}</h3>
          </header>
          {example.sections.map((section) => (
            <section key={section.label}>
              <h4>{section.label}</h4>
              {section.body ? <p>{section.body}</p> : null}
              {section.items ? <ul>{section.items.map((item) => <li key={item}>{item}</li>)}</ul> : null}
            </section>
          ))}
        </article>
        <aside className={styles.resumeGuidance} aria-labelledby="resume-guidance-title">
          <h3 id="resume-guidance-title">Choose the right emphasis</h3>
          {example.guidance.map((note) => (
            <div data-th3-card="" className={styles.groupCard} key={note.label}>
              <h4>{note.label}</h4><p>{note.body}</p>
            </div>
          ))}
          <div data-th3-card="" className={styles.groupCard}>
            <h4>Use numbers you can verify</h4><p>{example.bulletTip}</p>
          </div>
        </aside>
      </div>
      <div className={styles.exampleNextStep}>
        <BuildCta content={content} location={`${content.ctaLocations.hero}_resume_example`}
          label="Build my free preview" className="rb-button rb-button-primary" />
        <p>$9.99 once to unlock your resume and matching cover letter as PDF + DOCX. No subscription.</p>
        <nav aria-label="More skilled-trades resume guidance">
          <a href="/resume-examples/skilled-trades">More resume examples</a>
          <a href="/resume-examples">Looking for a different trade?</a>
        </nav>
      </div>
    </section>
  );
}

export function TradeLandingPage({ content }: { content: TradeLandingContent }) {
  const worksiteImage = TRADE_WORKSITE_IMAGES[content.trade] ?? {
    src: "/trade-hustl3-resume-builder-home-hero.webp",
    alt: "Skilled tradespeople working across field and maintenance careers",
    width: 1536,
    height: 1024,
  };

  const truth = JOBSITE_TRUTHS[content.trade];
  // Some trades use the same photo for the hero and the truth. Those show the
  // truth under the hero photo so the page never repeats a picture.
  const truthInHero = truth?.image === worksiteImage.src;

  return (
    <main data-th3-page="" className={`rb-page ${styles.page}`}>
      <script type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(buildTradeLandingJsonLd(content)) }} />
      <CtaAnalytics />
      <ResumeBuilderStartAnalytics trigger="visible" />
      <ResumeBuilderHeader action={
        <BuildCta content={content} location={content.ctaLocations.header} label="Build my resume"
          className="rb-button rb-button-primary rb-header-cta" withArrow={false} />
      } />

      <div className={styles.tradeBar}>
        <span>{content.breadcrumbName} career tool</span><span>Built from the field</span>
        <a href={ALL_TRADES_HREF}>All trades</a>
      </div>

      <section className={`rb-entry ${styles.hero}`}>
        <div className={styles.heroCopy}>
          <ResumeHeroTexture trade={content.trade} />
          <p className="rb-kicker">{content.hero.kicker}</p>
          <h1>{content.hero.heading} <span>{content.hero.headingAccent}</span></h1>
          <p className={styles.heroLead}>{brandText(content.hero.lead)}</p>
          <div className={styles.heroActions}>
            <BuildCta content={content} location={content.ctaLocations.hero} label={content.hero.ctaLabel}
              className={`rb-button rb-button-primary ${styles.primaryCta}`} />
            <p><strong>$0 to preview</strong><span>No card required</span></p>
          </div>
          <div className={styles.proofRow} aria-label="Resume package highlights">
            {content.hero.proofStats.map((stat) => (
              <div key={stat.label}><strong>{stat.value}</strong><span>{stat.label}</span></div>
            ))}
          </div>
        </div>

        <aside className={styles.heroProof} aria-labelledby="pricing-title">
          <div className={styles.workspaceFrame}>
            <Image src={worksiteImage.src} alt={worksiteImage.alt}
              width={worksiteImage.width} height={worksiteImage.height} priority />
            <span className={styles.previewBadge}>Preview before payment</span>
          </div>
          {truth && truthInHero ? <div className={styles.truthCaption}><TruthText truth={truth} /></div> : null}
          <div className={styles.priceCard} id="resume-start">
            <p className={styles.eyebrow}>One completed resume package</p>
            <h2 id="pricing-title">{content.pricing.heading}</h2>
            <div className="rb-package-price" aria-label="$9.99 one-time">
              <span>$</span><strong>9</strong><sup>99</sup>
            </div>
            <p>{content.pricing.subhead}</p>
            <ul><li>✓ Matching cover letter included at no extra cost</li>{content.pricing.bullets.slice(0, 3).map((bullet) => <li key={bullet}>✓ {bullet}</li>)}</ul>
            <BuildCta content={content} location={content.ctaLocations.pricing} label={content.pricing.ctaLabel}
              className="rb-button rb-button-primary rb-button-full" />
            <small>Secure checkout powered by Stripe · One-time $9.99 · No subscription · <a href="/resume-builder/refund-policy">Refund policy</a></small>
          </div>
        </aside>
      </section>

      <section className={styles.promiseStrip} aria-label="How the purchase works">
        <div><strong>01</strong><span>Build free</span><small>Guided trade intake</small></div>
        <div><strong>02</strong><span>Preview first</span><small>Summary, skills &amp; first bullets</small></div>
        <div><strong>03</strong><span>Unlock once</span><small>$9.99 · no subscription</small></div>
        <div><strong>04</strong><span>Leave ready</span><small>PDF + DOCX + cover letter</small></div>
      </section>

      {truth && !truthInHero ? (
        <section className={`${styles.section} ${styles.truthBand}`} aria-label={`${truth.label} jobsite truth`}>
          <div className={styles.truthPhoto}>
            <Image src={truth.image} alt={truth.alt} fill sizes="(max-width: 820px) 92vw, 46vw" />
          </div>
          <div><TruthText truth={truth} /></div>
        </section>
      ) : null}

      <section className={`${styles.section} ${styles.whiteSection}`} aria-labelledby="why-title">
        <header className={styles.sectionHeader}>
          <p className="rb-kicker">{content.valueProps.kicker}</p>
          <h2 id="why-title">{content.valueProps.heading}</h2>
          <p>Your field experience should sound as valuable on paper as it is on the jobsite.</p>
        </header>
        <div className={styles.valueGrid}>
          {content.valueProps.items.map((prop, index) => (
            <article key={prop.label} data-th3-card="" className={styles.valueCard}>
              <span>{String(index + 1).padStart(2, "0")}</span><h3>{prop.label}</h3>
              {prop.items.map((item) => <p key={item}>{item}</p>)}
            </article>
          ))}
        </div>
      </section>

      <CompleteResumeExample content={content} />

      <section className={`${styles.section} ${styles.proofSection}`} aria-labelledby="examples-title">
        <div className={styles.botPanel}>
          <div className={styles.botImage}>
            <Image src="/optimized/hustl3-bot-v1.webp" alt="HUSTL3 BOT Resume Builder guide"
              width={1122} height={1402} />
          </div>
          <div><p className="rb-kicker"><i className="brand-hustl3">HUSTL3</i> BOT FIELD GUIDANCE</p>
            <h2>TURN THE WORK YOU DID INTO PROOF.</h2><p>{brandText(content.accomplishments.intro)}</p></div>
        </div>
        <div>
          <p className={styles.eyebrow}>{content.accomplishments.kicker}</p>
          <h2 id="examples-title">{content.accomplishments.heading}</h2>
          <ul className={styles.exampleList}>{content.accomplishments.examples.map((example) => <li key={example}>{example}</li>)}</ul>
          <p className={styles.disclaimer}>{brandText(content.accomplishments.disclaimer)}</p>
        </div>
      </section>

      <section className={`${styles.section} ${styles.fieldSection}`} aria-labelledby="skills-title">
        <header className={styles.sectionHeader}>
          <p className="rb-kicker">YOUR FIELD VALUE</p>
          <h2 id="skills-title">MAKE THE RIGHT {content.breadcrumbName.toUpperCase()} DETAILS EASY TO FIND.</h2>
          <p>Hiring managers scan fast. Put your strongest skills, tools, and credentials where they can see them.</p>
        </header>
        <div className={styles.fieldBlock}>
          <div className={styles.fieldBlockTitle}><span>01</span><div><p>{content.skills.kicker}</p>
            <h3>{content.skills.heading}</h3><small>{content.skills.intro}</small></div></div>
          <ChipCards groups={content.skills.groups} />
        </div>
        <div className={styles.fieldBlock}>
          <div className={styles.fieldBlockTitle}><span>02</span><div><p>{content.tools.kicker}</p>
            <h3>{content.tools.heading}</h3><small>{content.tools.intro}</small></div></div>
          <ChipCards groups={content.tools.groups} />
        </div>
        <div className={styles.fieldBlock}>
          <div className={styles.fieldBlockTitle}><span>03</span><div><p>{content.certifications.kicker}</p>
            <h3>{content.certifications.heading}</h3><small>{content.certifications.intro}</small></div></div>
          <div><ul className={styles.certList}>{content.certifications.items.map((cert) => <li key={cert}>✓ {cert}</li>)}</ul>
            <p className={styles.note}>{content.certifications.note}</p></div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.stepsSection}`} aria-labelledby="how-title">
        <header className={styles.sectionHeader}>
          <p className="rb-kicker">FROM EXPERIENCE TO DOWNLOADS</p>
          <h2 id="how-title">BUILD IT IN FOUR STRAIGHTFORWARD STEPS.</h2>
          <p>No subscription trap. See your summary, skills and first bullets before checkout.</p>
        </header>
        <ol className={styles.steps}>{content.howItWorks.map((step, index) => (
          <li key={step.title}><span>{String(index + 1).padStart(2, "0")}</span>
            <h3>{step.title}</h3><p>{brandText(step.body)}</p></li>
        ))}</ol>
        <BuildCta content={content} location={`${content.ctaLocations.hero}_how_it_works`}
          label="Start my free preview" className={`rb-button rb-button-primary ${styles.midCta}`} />
      </section>

      <section className={`${styles.section} ${styles.fitSection}`} aria-labelledby="who-title">
        <div><p className="rb-kicker">{content.whoItIsFor.kicker}</p><h2 id="who-title">{content.whoItIsFor.heading}</h2>
          <ul className={styles.fitList}>{content.whoItIsFor.items.map((item) => <li key={item}>{item}</li>)}</ul></div>
        <div className={styles.atsCard}><p className={styles.eyebrow}>ATS + JOB KEYWORDS</p><h2>{content.ats.heading}</h2>
          {content.ats.body.map((paragraph) => <p key={paragraph}>{brandText(paragraph)}</p>)}</div>
      </section>

      <section className={`${styles.section} ${styles.faqSection}`} aria-labelledby="faq-title">
        <header className={styles.sectionHeader}><p className="rb-kicker">{content.faq.kicker}</p>
          <h2 id="faq-title">{content.faq.heading}</h2></header>
        <div className={styles.faqList}>{content.faq.items.map((faq, index) => (
          <details key={faq.question} className={styles.faq} open={index === 0}>
            <summary>{brandText(faq.question)}</summary><p>{brandText(faq.answer)}</p></details>
        ))}</div>
      </section>

      <section className={`rb-package ${styles.closingSection}`} aria-labelledby="closing-title">
        <div><p className="rb-kicker">{content.closingCta.kicker}</p><h2 id="closing-title">{content.closingCta.heading}</h2>
          <p>{brandText(content.closingCta.body)}</p></div>
        <div className={styles.closingCard}>
          <p><strong>$0</strong><span>Build and preview</span></p>
          <p><strong>$9.99</strong><span>Unlock once · no subscription</span></p>
          <BuildCta content={content} location={content.ctaLocations.closing} label={content.closingCta.ctaLabel}
            className="rb-button rb-button-primary rb-button-full" />
          <small>{content.closingCta.packageNote ?? "Resume, matching cover letter, PDF + DOCX downloads, and up to 3 corrections."}</small>
          <small>Secure checkout powered by Stripe · Need help? support@tradehustl3.com</small>
        </div>
      </section>

      <SiteSignature />
      <footer data-th3-footer="" className="rb-footer">
        <strong>TRADE <i className="brand-hustl3">HUSTL3</i></strong><p>BUILT BY <i className="brand-hustl3">HUSTL3</i>. BACKED BY TRADES.</p>
        <div className="rb-footer-links"><a href={intakeWizardHref(content.trade)}>Resume Builder</a><a href="/top-10-trades">Top 10 Trades</a>
          <a href="/privacy">Privacy</a><a href="/terms">Terms</a>
          <a href="/resume-builder/refund-policy">Refunds</a><a href="/contact">Support</a></div>
      </footer>
    </main>
  );
}
