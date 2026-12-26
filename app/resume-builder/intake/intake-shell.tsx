"use client";

import { useEffect, useState, type ReactNode } from "react";
import { FlowSteps } from "../flow-steps";
import { interviewSessionEnabled } from "../interview/coach-client";
import { chooseIntakeMode, type IntakeMode } from "../interview/intake-mode";
import { InterviewSession } from "../interview/interview-session";
import { loadInterviewRecord, resumeAfterSave, saveInterviewRecord } from "../interview/interview-storage";
import type { WizardHandoff } from "../interview/interview-handoff";
import { recallIntakeTrade } from "../trade-preselect";
import { loadGuestDraft } from "./guest-draft";
import { ResumeWizard } from "./wizard";

/**
 * Holds whether the visitor is a signed-out guest so the progress bar can show
 * Account stays pending until the wizard verifies the account, including
 * server rendering, slow connections and failed account lookups.
 *
 * Also picks the intake (ticket #462): with INTERVIEW_SESSION_ENABLED off, or for
 * a saved draft, a guest's wizard answers or another trade, the Guided wizard runs
 * exactly as before. Otherwise the Interview session runs first and hands its
 * answers to the wizard.
 */
export function IntakeShell({ intro }: { intro: ReactNode }) {
  const [guest, setGuest] = useState(true);
  const [mode, setMode] = useState<IntakeMode | "pending">("pending");
  const [handoff, setHandoff] = useState<WizardHandoff | undefined>(undefined);

  /** A guest from the interview saved with their email: the interview continues at work history. */
  function returnToInterview(resumeId: string): boolean {
    const next = resumeAfterSave(loadInterviewRecord(), resumeId);
    if (!next) return false;
    saveInterviewRecord(next);
    setHandoff(undefined);
    setMode("interview");
    return true;
  }

  useEffect(() => {
    let active = true;
    const search = window.location.search;
    const hasGuestWizardDraft = loadGuestDraft() !== null;
    const recalledTrade = recallIntakeTrade();
    // Only ask the server when the answer could change the intake.
    const wizardAnyway = chooseIntakeMode({ search, hasGuestWizardDraft, recalledTrade, interviewEnabled: true }) === "wizard";
    void (wizardAnyway ? Promise.resolve(false) : interviewSessionEnabled()).then((interviewEnabled) => {
      if (active) setMode(chooseIntakeMode({ search, hasGuestWizardDraft, recalledTrade, interviewEnabled }));
    });
    return () => { active = false; };
  }, []);

  return (
    <>
      <FlowSteps current={2} accountPending={guest} />
      {intro}
      {mode === "pending" ? (
        <div className="rb-wiz-loading" role="status">
          <span aria-hidden="true" />
          <p>Loading your secure workspace…</p>
        </div>
      ) : null}
      {mode === "interview" ? (
        <InterviewSession
          onGuestChange={setGuest}
          onHandoff={(next) => {
            setHandoff(next);
            setMode("wizard");
          }}
        />
      ) : null}
      {mode === "wizard" ? <ResumeWizard onGuestChange={setGuest} handoff={handoff} onGuestSaved={returnToInterview} /> : null}
    </>
  );
}
