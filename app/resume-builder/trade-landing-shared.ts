/**
 * Wording shared by every trade landing page: the funnel steps, the package and
 * the price answer. Kept in its own module so each trade's content file can
 * import it without a cycle through trade-landing-content.ts.
 */

// The 4 "how it works" steps are the same funnel for every trade; only the
// trade label, the preselected intake track, and the BOT's focus differ.
// `corrections` lets a trade use its reviewed wording; the others keep the shared sentence.
export const HOW_IT_WORKS = (tradeLabel: string, intakeTrade: string, botFocus: string, corrections = "Up to 3 corrections.") => [
  {
    title: "Start without an email",
    body: "No email for the first four steps. When there's work to save, confirm a 6-digit code sent to your email. No password.",
  },
  {
    title: `Answer the guided ${tradeLabel} intake`,
    body:
      `The trade is preselected to ${intakeTrade}. Add your certifications and licenses, the ${botFocus} you know, `
      + "each role, and the job you're targeting. HUSTL3 BOT prompts you for the specifics at every step.",
  },
  {
    title: `Preview your ${tradeLabel} resume free`,
    body: "See your summary, skills, certifications and first bullets in a watermarked, ATS-friendly draft before paying. The rest unlocks with your purchase.",
  },
  {
    title: "Unlock for $9.99 one-time",
    body:
      `Remove the watermark and download a clean PDF plus an editable DOCX. ${corrections} `
      + "No subscription, no auto-renewal.",
  },
];

/** The corrections wording approved for the Terms and the plumbing page. */
const CORRECTIONS = "Up to three AI-assisted correction runs within seven days.";

export const PACKAGE_BULLETS = [
  "PDF + editable DOCX after payment",
  "Up to three AI-assisted correction runs within seven days",
  "No subscription · no auto-renewal",
];

export const PACKAGE_NOTE =
  "Matching cover letter, PDF + editable DOCX, and up to three AI-assisted correction runs within seven days.";

export const EXAMPLES_DISCLAIMER = (work: string) =>
  `These are examples of how verified ${work} turns into resume language, not customer results. `
  + "Your resume uses only the facts and numbers you enter — it does not invent experience or numbers.";

export const COST_FAQ = {
  question: "What do I get, and what does it cost?",
  answer:
    "The preview is free and shows your summary, skills, certifications and first bullets with a watermark. One $9.99 payment unlocks the full resume and matching cover letter as clean PDFs and editable DOCX files, with up to three AI-assisted correction runs within seven days. No subscription.",
};

export const tradeSteps = (tradeLabel: string, intakeTrade: string, botFocus: string) =>
  HOW_IT_WORKS(tradeLabel, intakeTrade, botFocus, CORRECTIONS);
