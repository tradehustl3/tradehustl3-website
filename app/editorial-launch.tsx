import Link from "next/link";
import styles from "./editorial-launch.module.css";
import { BUILDER_START_HREF } from "./resume-builder/trade-preselect";

function BookNextStep({ location }: { location: string }) {
  return (
    <div className={styles.next}>
      <h3>Take your next step</h3>
      <p>Keep exploring your options with the TRADE <i className="brand-hustl3">HUSTL3</i> book. When you are ready to present your own experience professionally, the Resume Builder is a separate, optional next step.</p>
      <div className={styles.actions}>
        <Link className={styles.primary} href="/book" data-cta="buy-the-book" data-cta-location={location}><span>Explore the TRADE <i className="brand-hustl3">HUSTL3</i> book</span></Link>
        <Link href={BUILDER_START_HREF} data-cta="resume-builder" data-cta-location={location}>Explore the Resume Builder</Link>
        <Link href="/join" data-cta="join-the-hustl3" data-cta-location={location}>Join the <i className="brand-hustl3">HUSTL3</i></Link>
      </div>
    </div>
  );
}

export function FindYourLaneArticle() {
  return (
    <section className={styles.editorial} aria-labelledby="find-your-lane-heading">
      <p className={styles.kicker}>TRADE <i className="brand-hustl3">HUSTL3</i> • CAREER GUIDANCE</p>
      <h2 id="find-your-lane-heading">Best trades to get into in 2027: how to find your lane</h2>
      <p>Choosing a trade isn’t about chasing somebody else’s idea of success. It’s about finding work you can learn, enjoy and build on. If you’re planning your next move for 2027, start by comparing what you would actually do on the job.</p>
      <h3>Trades worth exploring</h3>
      <ul>
        <li><strong>Electrical:</strong> If you enjoy troubleshooting and working with systems, explore the work of electricians, who install and maintain electrical systems.</li>
        <li><strong>Plumbing:</strong> If you like practical problem-solving, learn how plumbing and pipefitting work with piping systems in buildings and other settings.</li>
        <li><strong>HVAC:</strong> If mechanical systems interest you, look at heating, ventilation, air conditioning and refrigeration work.</li>
        <li><strong>Carpentry:</strong> If you enjoy building and working with materials, explore construction and repair of structures and fixtures.</li>
        <li><strong>Facilities maintenance:</strong> If you like variety, learn about maintaining buildings and equipment and coordinating repairs within your qualifications.</li>
      </ul>
      <p>These are options to investigate, not a nationwide ranking or prediction about your earnings.</p>
      <h3>How to choose the right path</h3>
      <ul>
        <li>What type of work would I be comfortable doing regularly?</li>
        <li>What training routes are available near me?</li>
        <li>What safety training, credentials and local requirements apply?</li>
        <li>Can I speak with a training provider or working tradesperson before committing?</li>
      </ul>
      <p>Make a shortlist, compare the actual requirements and ask about supervised learning opportunities. Start a record of the skills and training you complete so you can show employers what you really know.</p>
      <h3>Official sources</h3>
      <ul className={styles.sources}>
        <li><a href="https://www.bls.gov/ooh/construction-and-extraction/electricians.htm">BLS: Electricians</a></li>
        <li><a href="https://www.bls.gov/ooh/construction-and-extraction/plumbers-pipefitters-and-steamfitters.htm">BLS: Plumbers, Pipefitters, and Steamfitters</a></li>
        <li><a href="https://www.bls.gov/ooh/installation-maintenance-and-repair/heating-air-conditioning-and-refrigeration-mechanics-and-installers.htm">BLS: HVAC mechanics and installers</a></li>
        <li><a href="https://www.bls.gov/ooh/construction-and-extraction/carpenters.htm">BLS: Carpenters</a></li>
        <li><a href="https://www.bls.gov/ooh/installation-maintenance-and-repair/general-maintenance-and-repair-workers.htm">BLS: General Maintenance and Repair Workers</a></li>
      </ul>
      <BookNextStep location="find-your-lane-article" />
    </section>
  );
}

export function CredentialPlanningArticle() {
  return (
    <section className={styles.editorial} aria-labelledby="credential-planning-heading">
      <p className={styles.kicker}>TRADE <i className="brand-hustl3">HUSTL3</i> • CREDENTIAL GUIDANCE</p>
      <h2 id="credential-planning-heading">Construction trade certifications: what exams and coursework do you need?</h2>
      <p>Before paying for a course, identify the exact credential you need. A course completion card, a professional credential and a license are not interchangeable. Your next employer or the authority responsible for the work may ask for something specific.</p>
      <h3>Start with the issuer</h3>
      <p>Find the organization that issues the credential. Read its current requirements rather than relying on a course advertisement. Ask the training provider:</p>
      <ul>
        <li>Is there required coursework or prior experience?</li>
        <li>Is the assessment written, practical, or both?</li>
        <li>Who issues the credential, and can I verify it afterwards?</li>
        <li>What is the total cost, including exams, equipment and any retests?</li>
        <li>Does the credential meet the requirements for the work I want to do?</li>
      </ul>
      <p>For example, <a href="https://www.nccer.org/media/2024/03/Core-6e_Level-1_Level-Test_Spec-Sheet.pdf">NCCER’s published Core assessment specification</a> describes a level test and corresponding performance profiles for earning Core credentials. Check the current requirements for the exact NCCER program before enrolling.</p>
      <h3>Understand safety training</h3>
      <p><a href="https://www.osha.gov/training/outreach">OSHA’s Outreach Training Program</a> provides safety awareness education. OSHA explains that its Outreach courses are not certifications and do not replace employer training obligations under specific OSHA standards. Describe the course you actually completed accurately on your resume.</p>
      <h3>Know when you need a license</h3>
      <p>If a job or project requires licensed work, check the relevant licensing authority before assuming a training certificate is enough. Requirements depend on the trade and jurisdiction. Confirm them directly instead of relying on a generic national checklist.</p>
      <h3>Make a credential plan</h3>
      <p>Write down the job you want, the issuing organization, the required training and the documents you need. Keep copies of course completion records and credentials. Never list a credential as earned if you haven’t earned it.</p>
      <BookNextStep location="credential-planning-article" />
    </section>
  );
}
