import type { Metadata } from "next";
import { PolicyPage, PolicySection, SUPPORT_EMAIL } from "../../policy-page";

const PAGE_DESCRIPTION = "How artificial intelligence assists the TRADE HUSTL3 Resume Builder and HUSTL3 BOT, and what every customer must review.";

export const metadata: Metadata = { title: { absolute: "Resume Builder AI Disclosure | TRADE HUSTL3" }, description: PAGE_DESCRIPTION, alternates: { canonical: "/resume-builder/ai-disclosure" } };

export default function AiDisclosurePage() {
  return (
    <PolicyPage eyebrow="HUMAN FACTS. AI ASSISTED." title="AI DISCLOSURE" summary={PAGE_DESCRIPTION}>
      <PolicySection title="How AI is used"><p>The Resume Builder uses Google&apos;s Gemini model through Vertex AI to organize and rewrite information supplied by the customer into an ATS-friendly resume. Anthropic&apos;s Claude model may be used temporarily if the Gemini service requires a controlled rollback. AI also assists with customer-requested corrections. It does not independently verify your employment, credentials, licenses, education, or identity.</p></PolicySection>
      <PolicySection title="Truth safeguards"><p>The system instructs the model to use only customer-provided facts and includes automated checks designed to reject unsupported numeric claims and incomplete output. These safeguards reduce risk but cannot guarantee that every statement, omission, or formatting decision is correct.</p></PolicySection>
      <PolicySection title="Your review is required"><p>You must review all names, contact details, employers, job titles, dates, licenses, certifications, education, duties, metrics, and other claims before submitting the resume to an employer. Request a correction when something is inaccurate or unclear.</p></PolicySection>
      <PolicySection title="No hiring guarantee"><p>AI-assisted output does not guarantee ATS acceptance, interviews, job offers, compensation, licensing, or any particular employment outcome. Employers and hiring systems make independent decisions.</p></PolicySection>
      <PolicySection title="Information processing"><p>Your intake, text extracted from an uploaded resume, existing generated resume, target job posting, and correction request may be processed by Google Cloud or, during a controlled rollback, Anthropic to provide the service. The original uploaded PDF or DOCX is processed in your browser and is not stored by TRADE <i className="brand-hustl3">HUSTL3</i>. Do not enter sensitive information that does not belong on a resume.</p></PolicySection>
      <PolicySection title="HUSTL3 BOT chat" id="hustl3-bot-chat"><p>When chat is available, <i className="brand-hustl3">HUSTL3</i> BOT uses Anthropic&apos;s Claude model, with Google&apos;s Gemini model as a backup, to answer questions about the site, the book, the tools page, and the Resume Builder. It is instructed to state only facts published on this site and to point you to the page that has the details. Replies are checked automatically for prices, pay figures, and links that don&apos;t match the site; a reply that fails is replaced with an approved help answer. AI can still get things wrong, so confirm prices, policies, and dates on the linked page before you buy or rely on them. The bot does not write resumes in chat, cannot see your account or orders, and does not give legal, licensing, tax, or medical advice. What happens to the messages you type is explained in Section 5 of our <a href="/privacy">Privacy Policy</a>. Do not type personal, payment, or account details into the chat.</p></PolicySection>
      <PolicySection title="Questions"><p>If you believe generated content is inaccurate or unsafe, stop using that version and contact <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p></PolicySection>
    </PolicyPage>
  );
}
