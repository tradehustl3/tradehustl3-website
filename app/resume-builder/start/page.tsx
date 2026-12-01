import type { Metadata } from 'next';
import { AccountStart } from '../account-start';
import { FlowSteps } from '../flow-steps';
import { ResumeBuilderHeader } from '../resume-builder-header';
import { ResumeBuilderStartAnalytics, ResumeEmailPageAnalytics } from '../funnel-analytics';

export const metadata: Metadata = {
  title: 'Start your free resume preview',
  robots: { index: false, follow: false },
};

/**
 * What the visitor gets, what it costs and what happens after the email box.
 * Funnel data showed visitors reaching this page and leaving before typing an
 * email, so the sample, the price and the next steps sit above the form. Every
 * claim here matches the product as sold: free watermarked preview, one $9.99
 * unlock for the resume and matching cover letter as PDF and Word files.
 */
function StartPageValue() {
  return (
    <div className="rb-start-value">
      <div className="rb-start-value-row">
        <figure className="rb-start-sample">
          {/* Same sample the style picker shows: a fictional person with an example.com contact. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/resume-templates/plain.png" width={371} height={480} alt="Sample resume in the Field Pro style" decoding="async" />
          <figcaption>Sample resume</figcaption>
        </figure>
        <div>
          <h2 className="rb-start-next-title" id="start-next-title">What happens next</h2>
          <ol className="rb-start-next">
            <li><strong>Verify your email.</strong> We send a 6-digit code. No password.</li>
            <li><strong>Add your experience.</strong> Upload your resume or answer guided questions for your trade.</li>
            <li><strong>Review your free preview.</strong> Pay $9.99 once only if you want your resume and matching cover letter as PDF and Word files.</li>
          </ol>
        </div>
      </div>
      <p className="rb-start-price"><strong>$0</strong> to build and preview · <strong>$9.99</strong> one-time to unlock · No subscription</p>
    </div>
  );
}

/** Dedicated account entry; the same verified-account process used by campaigns. */
export default function ResumeStartPage() {
  return (
    <main className="rb-page rb-flow-page">
      <ResumeBuilderStartAnalytics />
      <ResumeEmailPageAnalytics />
      <ResumeBuilderHeader />
      <FlowSteps current={1} />
      <section className="rb-centered-stage" aria-labelledby="account-entry-title">
        <div className="rb-confirm-card">
          <h1 id="account-entry-title">Start your free resume preview</h1>
          <p>Verify your email so your work is saved. No card is needed to build and review your preview.</p>
          <StartPageValue />
          <AccountStart />
        </div>
      </section>
    </main>
  );
}
