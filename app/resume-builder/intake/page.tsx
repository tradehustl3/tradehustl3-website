import type { Metadata } from "next";
import { ResumeIntakeAnalytics } from "../funnel-analytics";
import { ResumeBuilderHeader } from "../resume-builder-header";
import { IntakeShell } from "./intake-shell";
// PROTOTYPE (#460): throwaway branch only, never merged.
import { InterviewPrototype } from "./interview-prototype/interview-prototype";

export const metadata: Metadata = {
  title: "Guided intake",
  robots: { index: false, follow: false },
};

export default async function IntakePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // PROTOTYPE (#460): `?variant=A|B|C` swaps the wizard for an interview layout,
  // never in a production build.
  const variant = (await searchParams).variant;
  if (process.env.NODE_ENV !== "production" && typeof variant === "string") {
    return (
      <main data-th3-page="" className="rb-page rb-intake-page rb-wiz-page">
        <ResumeBuilderHeader />
        <InterviewPrototype variant={variant} />
      </main>
    );
  }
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
              Start with your trade, skills and the job you want. No email needed yet. Save with your email to add work history
              or upload a resume you already have, then see your free preview.
            </p>
          </section>
        )}
      />
    </main>
  );
}
