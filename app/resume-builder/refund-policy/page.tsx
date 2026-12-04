import type { Metadata } from "next";
import { PolicyPage, PolicySection, SUPPORT_EMAIL } from "../../policy-page";

const PAGE_DESCRIPTION = "A straightforward policy for the $9.99 one-time TRADE HUSTL3 Resume Builder purchase.";

export const metadata: Metadata = { title: { absolute: "Resume Builder Refund Policy | TRADE HUSTL3" }, description: PAGE_DESCRIPTION, alternates: { canonical: "/resume-builder/refund-policy" } };

export default function ResumeRefundPolicyPage() {
  return (
    <PolicyPage eyebrow="RESUME BUILDER" title="REFUND POLICY" summary={PAGE_DESCRIPTION}>
      <PolicySection title="What the purchase includes"><p>Your initial AI-assisted resume and protected watermarked preview are created before payment. Your $9.99 purchase removes the watermark and includes one completed resume, one matching cover letter, clean PDF and editable DOCX downloads for both documents, and up to three AI-assisted correction runs shared across the resume and cover letter during the seven-day correction period. The first cover-letter generation does not use a correction.</p></PolicySection>
      <PolicySection title="When a refund is available"><p>A full refund is available when TRADE <i className="brand-hustl3">HUSTL3</i> LLC permanently cannot generate or deliver the purchased resume after a reasonable opportunity to correct the problem. Duplicate charges and charges confirmed to be unauthorized will also be reviewed and corrected as appropriate.</p></PolicySection>
      <PolicySection title="Failed attempts"><p>A resume or cover-letter generation attempt that fails before successful delivery is designed not to consume a correction run. Your payment remains attached to the paid package while you retry or correct required intake information.</p></PolicySection>
      <PolicySection title="When a refund is normally unavailable"><p>Except when required by law, refunds are normally unavailable because you changed your mind after generation began, did not use all corrections, entered inaccurate or incomplete information, missed the correction window, or did not receive an interview or job.</p></PolicySection>
      <PolicySection title="Effect of refunds"><p>A partial refund does not revoke access unless the original $9.99 charge has been fully refunded. A full refund revokes the related entitlement, including remaining resume and cover-letter generation, correction, preview, and download access.</p></PolicySection>
      <PolicySection title="How to request help"><p>Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> from the email connected to your account. Include your name, purchase email, approximate purchase date, and a brief description of the problem. Do not email complete card information.</p></PolicySection>
      <PolicySection title="Processing time"><p>Approved refunds are submitted to the original payment method. Your bank or card issuer controls when the credit appears. This policy does not limit rights that cannot be waived under applicable law.</p></PolicySection>
    </PolicyPage>
  );
}
