import type { Metadata } from "next";
import { ResumeIntakeAnalytics } from "../funnel-analytics";
import { ResumeBuilderHeader } from "../resume-builder-header";
import { IntakeShell } from "./intake-shell";

export const metadata: Metadata = {
  title: "Guided intake",
  robots: { index: false, follow: false },
};

export default function IntakePage() {
  return (
    <main data-th3-page="" className="rb-page rb-intake-page rb-wiz-page">
      <ResumeIntakeAnalytics />
      <ResumeBuilderHeader />
      <IntakeShell
        intro={(
          <section className="rb-flow-intro rb-wiz-intro">
            {/* Matches the path a guest can take now: the first four steps need no
                email. Upload needs a saved account, so it is offered after the save. */}
            <h1>Build your trade resume <span>step by step.</span></h1>
            <p>
              Start without an email. Verify your email to upload a resume or add work history before your free preview.
            </p>
          </section>
        )}
      />
    </main>
  );
}
