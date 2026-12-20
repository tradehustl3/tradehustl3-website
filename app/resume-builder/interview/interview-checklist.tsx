"use client";

/**
 * The To-confirm checklist (ticket #464, ADR-0002): the last interview card. Every
 * item the Customer marked "not sure" is listed. They settle it in their own words
 * or leave it off. An item left here never reaches the resume: only settled facts
 * cross to the draft (interview-handoff.ts), and nothing on this card goes to the Coach.
 */
import { useId, useRef, useState } from "react";
import { NOT_KNOWN, sameValue, settleItemActions } from "./interview-actions";
import { toConfirmItems, type FactKind, type InterviewAction, type InterviewState, type ResumeFact } from "./interview-state";

type Act = (build: (current: InterviewState) => InterviewAction[]) => void;

const ITEM_LABEL: Record<FactKind, string> = {
  trade: "Trade",
  experienceLevel: "Experience",
  certification: "Certification",
  license: "License",
  tool: "Tool",
  equipment: "Equipment or system",
  technicalSkill: "Skill",
  software: "Software",
  safety: "Safety training",
  targetTitle: "Job title you want",
  employer: "Company name",
  jobTitle: "Your job title",
  startDate: "Start date",
  endDate: "End date",
  duty: "What you did",
  education: "Education",
};

const DATE_KINDS: readonly FactKind[] = ["startDate", "endDate"];

const SETTLE_ERROR = {
  empty: "Type it the way it should appear on your resume, or leave it off.",
  date: "Type a year like 2021 or a month and year like March 2021. It can't be later than today.",
  invalid: "That can't be added as written. Check it, or leave it off.",
  not_found: "This item has already been handled.",
} as const;

function jobLabel(state: InterviewState, roleId: string): string {
  const index = state.roles.indexOf(roleId);
  const employer = state.facts.findLast((fact) => fact.roleId === roleId && fact.kind === "employer" && fact.provenance !== "to_confirm");
  return `Job ${index + 1}${employer ? ` (${employer.value})` : ""}`;
}

export function ConfirmCard({ state, act }: { state: InterviewState; act: Act }) {
  const items = toConfirmItems(state);
  // A settled or dropped item leaves the list; focus moves here instead of being lost.
  const introRef = useRef<HTMLParagraphElement>(null);
  const handled = () => requestAnimationFrame(() => introRef.current?.focus());
  if (!items.length) {
    return <p ref={introRef} tabIndex={-1} className="rb-iv-muted">Nothing left to check. Continue to review your resume details.</p>;
  }
  return (
    <>
      <p ref={introRef} tabIndex={-1} className="rb-iv-muted">
        You weren&apos;t sure about these. Add each one only if it is true, in the words it should appear. Anything you leave here
        stays off your resume.
      </p>
      <ul className="rb-iv-checklist">
        {items.map((item) => <ConfirmItem key={item.id} state={state} item={item} act={act} onHandled={handled} />)}
      </ul>
    </>
  );
}

function ConfirmItem({ state, item, act, onHandled }: { state: InterviewState; item: ResumeFact; act: Act; onHandled: () => void }) {
  const baseId = useId();
  const unknown = sameValue(item.value, NOT_KNOWN);
  const [draft, setDraft] = useState(unknown ? "" : item.value);
  const [error, setError] = useState<keyof typeof SETTLE_ERROR | null>(null);
  const label = ITEM_LABEL[item.kind];
  const context = item.roleId ? `${jobLabel(state, item.roleId)} · ` : "";

  function settle() {
    const result = settleItemActions(state, item.id, draft);
    if (!result.ok) {
      setError(result.reason);
      return;
    }
    setError(null);
    // Re-checked against the latest answers; if the item was already handled it is gone from the list.
    act((current) => {
      const fresh = settleItemActions(current, item.id, draft);
      return fresh.ok ? fresh.actions : [];
    });
    onHandled();
  }

  return (
    <li className="rb-iv-checklist-item">
      <p id={`${baseId}-label`} className="rb-iv-checklist-label"><strong>{context}{label}</strong></p>
      <p className="rb-iv-muted">{unknown ? "You weren't sure yet." : <>You said: &ldquo;{item.value}&rdquo;</>}</p>
      <div className="rb-field">
        <label htmlFor={`${baseId}-value`}>
          {DATE_KINDS.includes(item.kind) ? "Year, or month and year" : "As it should appear"}
        </label>
        <input
          id={`${baseId}-value`}
          value={draft}
          maxLength={120}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${baseId}-error` : undefined}
          onChange={(event) => {
            setDraft(event.target.value);
            setError(null);
          }}
        />
        {error ? <p id={`${baseId}-error`} className="rb-inline-error" role="alert">{SETTLE_ERROR[error]}</p> : null}
      </div>
      <div className="rb-iv-checklist-actions">
        <button type="button" className="rb-button rb-button-primary" aria-describedby={`${baseId}-label`} onClick={settle}>Yes, add it</button>
        <button
          type="button"
          className="rb-button rb-button-ghost"
          aria-describedby={`${baseId}-label`}
          onClick={() => {
            act(() => [{ type: "dropFact", id: item.id }]);
            onHandled();
          }}
        >
          Leave it off
        </button>
      </div>
    </li>
  );
}
