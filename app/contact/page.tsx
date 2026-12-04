import type { Metadata } from "next";
import { PolicyPage, PolicySection, SUPPORT_EMAIL } from "../policy-page";

const PAGE_DESCRIPTION = "One clear contact for Resume Builder, book delivery, payments, refunds, and privacy requests.";

export const metadata: Metadata = { title: { absolute: "Contact Support | TRADE HUSTL3" }, description: PAGE_DESCRIPTION, alternates: { canonical: "/contact" } };

export default function ContactPage() {
  return (
    <PolicyPage eyebrow="WE HAVE YOUR BACK" title="CONTACT SUPPORT" summary={PAGE_DESCRIPTION}>
      <div className="policy-contact-card"><span>Customer support</span><a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a><p>TRADE <i className="brand-hustl3">HUSTL3</i> LLC · Atlanta, Georgia</p></div>
      <PolicySection title="What we can help with"><ul><li>Missing magic-link or account access</li><li>Resume generation, correction, preview, PDF, or DOCX problems</li><li>Payment, duplicate charge, or refund questions</li><li>Missing free guide or purchased eBook delivery</li><li>Privacy, account access, correction, or deletion requests</li><li>General TRADE <i className="brand-hustl3">HUSTL3</i> questions</li></ul></PolicySection>
      <PolicySection title="What to include"><p>Email us from the address connected to your account or order. Include your name, the product involved, approximate purchase date, and a clear description of the issue. Do not send passwords, Social Security numbers, or complete card information.</p></PolicySection>
      <PolicySection title="Response target"><p>We aim to respond within two business days. Complex payment, privacy, or security matters may require additional verification and time.</p></PolicySection>
    </PolicyPage>
  );
}
