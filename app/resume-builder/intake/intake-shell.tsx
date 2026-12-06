"use client";

import { useState, type ReactNode } from "react";
import { FlowSteps } from "../flow-steps";
import { ResumeWizard } from "./wizard";

/**
 * Holds whether the visitor is a signed-out guest so the progress bar can show
 * Account as not saved yet. The bar renders as before (Account complete) until
 * the wizard learns the visitor is a guest.
 */
export function IntakeShell({ intro }: { intro: ReactNode }) {
  const [guest, setGuest] = useState(false);
  return (
    <>
      <FlowSteps current={2} accountPending={guest} />
      {intro}
      <ResumeWizard onGuestChange={setGuest} />
    </>
  );
}
