"use client";

import { useState, type ReactNode } from "react";
import { FlowSteps } from "../flow-steps";
import { ResumeWizard } from "./wizard";

/**
 * Holds whether the visitor is a signed-out guest so the progress bar can show
 * Account stays pending until the wizard verifies the account, including
 * server rendering, slow connections and failed account lookups.
 */
export function IntakeShell({ intro }: { intro: ReactNode }) {
  const [guest, setGuest] = useState(true);
  return (
    <>
      <FlowSteps current={2} accountPending={guest} />
      {intro}
      <ResumeWizard onGuestChange={setGuest} />
    </>
  );
}
