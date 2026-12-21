"use client";

/**
 * The education card (ticket #477): schooling, trade school, apprenticeships and
 * training in the Customer's own words. Nothing is suggested and nothing goes to
 * the Coach. "Not sure" keeps an item as a To-confirm item: it stays off the resume
 * until the Customer settles it on the checklist.
 */
import { useId, useState } from "react";
import { addEducationActions, factsOf } from "./interview-actions";
import type { InterviewAction, InterviewState } from "./interview-state";

type Act = (build: (current: InterviewState) => InterviewAction[]) => void;

export function EducationCard({ state, act }: { state: InterviewState; act: Act }) {
  const baseId = useId();
  const [draft, setDraft] = useState("");
  const [unsure, setUnsure] = useState(false);
  const items = factsOf(state, "education");

  function add() {
    const words = draft;
    const markUnsure = unsure;
    act((current) => addEducationActions(current, words, markUnsure));
    setDraft("");
    setUnsure(false);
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
              <span>
                {item.value}
                {item.provenance === "to_confirm" ? <em className="rb-iv-muted"> (not sure: stays off until you confirm it)</em> : null}
              </span>
              <button
                type="button"
                className="rb-text-button"
                aria-label={`Remove: ${item.value}`}
                onClick={() => act(() => [{ type: "dropFact", id: item.id }])}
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
          value={draft}
          maxLength={160}
          autoComplete="off"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              add();
            }
          }}
        />
      </div>
      <label className="rb-check rb-iv-unsure-check">
        <input type="checkbox" checked={unsure} onChange={(event) => setUnsure(event.target.checked)} />
        Not sure of the details (stays off your resume until you confirm)
      </label>
      <button type="button" className="rb-button rb-button-secondary rb-iv-add-education" onClick={add} disabled={!draft.trim()}>
        Add it
      </button>
    </>
  );
}
