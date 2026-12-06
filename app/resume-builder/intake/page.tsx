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
    <main className="rb-page rb-intake-page rb-wiz-page">
      <ResumeIntakeAnalytics />
      <ResumeBuilderHeader />
      <IntakeShell
        intro={(
          <section className="rb-flow-intro rb-wiz-intro">
            <h1>Upload your resume once. <span>We handle the rest.</span></h1>
            <p>
              <i className="brand-hustl3">HUSTL3</i> BOT reads your resume, flags only what needs your attention, and builds a professional,
              ATS-focused version for the trade you want to target. Starting from scratch uses the same guided trade intake.
              Your trade, skills and target job need no email; once you save with your email, your work autosaves to your account.
            </p>
          </section>
        )}
      />
    </main>
  );
}
