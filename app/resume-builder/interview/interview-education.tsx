"use client";

/**
 * The education card (ticket #477): schooling, trade school, apprenticeships and
 * training in the Customer's own words. Nothing is suggested and nothing goes to
 * the Coach. "Not sure" keeps an item as a To-confirm item: it stays off the resume
 * until the Customer settles it on the checklist.
 */
import { useId, useRef, useState } from "react";
import { addEducationActions, factsOf, sameValue } from "./interview-actions";
import type { InterviewAction, InterviewState } from "./interview-state";

type Act = (build: (current: InterviewState) => InterviewAction[]) => void;

export function EducationCard({ state, act }: { state: InterviewState; act: Act }) {
  const baseId = useId();
  const [draft, setDraft] = useState("");
  const [unsure, setUnsure] = useState(false);
  const [status, setStatus] = useState("");
  const [duplicate, setDuplicate] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const items = factsOf(state, "education");

  function add() {
    const words = draft.trim();
    if (!words) return;
    // A repeat is not added twice; the draft stays so the Customer sees why.
    const existing = items.find((item) => sameValue(item.value, words));
    if (existing) {
      setDuplicate(existing.provenance === "to_confirm"
        ? "Already listed as not sure. You can confirm it on the last card."
        : "Already listed.");
      setStatus("");
      input.current?.focus();
      return;
    }
    const markUnsure = unsure;
    act((current) => addEducationActions(current, words, markUnsure));
    setDraft("");
    setUnsure(false);
    setDuplicate("");
    setStatus(`Added: ${words}`);
    input.current?.focus();
  }

  function remove(id: string, value: string) {
    act(() => [{ type: "dropFact", id }]);
    setDuplicate("");
    setStatus(`Removed: ${value}`);
    input.current?.focus();
  }

  return (
    <>
      <p className="rb-iv-muted">
        Add each one in your own words, like a diploma or GED, a trade school program, an apprenticeship or a training course.
        Nothing to list? That&apos;s fine: continue. This is never sent to the coach.
      </p>
      {items.length ? (
        <ul className="rb-iv-education-list" aria-label="Your education and training">
          {items.map((item) => (
            <li key={item.id}>
              <span id={`${baseId}-item-${item.id}`}>
                {item.value}
                {item.provenance === "to_confirm" ? <em className="rb-iv-muted"> (not sure: stays off until you confirm it)</em> : null}
              </span>
              <button
                type="button"
                className="rb-text-button"
                aria-describedby={`${baseId}-item-${item.id}`}
                onClick={() => remove(item.id, item.value)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="rb-field">
        <label htmlFor={`${baseId}-education`}>School or training <span>Optional</span></label>
        <input
          id={`${baseId}-education`}
          ref={input}
          value={draft}
          aria-invalid={duplicate ? true : undefined}
          aria-describedby={duplicate ? `${baseId}-duplicate` : undefined}
          maxLength={160}
          autoComplete="off"
          onChange={(event) => { setDraft(event.target.value); setDuplicate(""); }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
        />
        {duplicate ? <p id={`${baseId}-duplicate`} className="rb-inline-error" role="alert">{duplicate}</p> : null}
      </div>
      <label className="rb-check rb-iv-unsure-check">
        <input type="checkbox" checked={unsure} onChange={(event) => setUnsure(event.target.checked)} />
        Not sure of the details (stays off your resume until you confirm)
      </label>
      <button type="button" className="rb-button rb-button-secondary rb-iv-add-education" onClick={add} disabled={!draft.trim()}>
        Add it
      </button>
      <p className="sr-only" role="status" aria-live="polite">{status}</p>
    </>
  );
}
