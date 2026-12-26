"use client";

/**
 * The last two Interview steps (ticket #463, spec #454, ADR-0002, ADR-0004).
 *
 * Work history: employer, title and dates in the Customer's words. A date that
 * cannot be read is not recorded and no month is guessed; "Not sure" keeps their
 * words as a To-confirm item, and a length of time ("about 2 years, still there")
 * offers years to confirm with one tap. Duties are tapped from the trade's duty
 * types or typed; the Coach asks one follow-up and offers up to three rewordings
 * built from their own words, which they pick, edit or skip.
 *
 * Contact: a plain form. Contact details live only in the interview state's
 * contact field, which the Coach request never reads.
 */
import { useEffect, useId, useRef, useState } from "react";
import { ChipField } from "../intake/chip-field";
import { TRADE_GUIDANCE } from "../trade-content";
import type { CoachResult } from "./coach-client";
import {
  addDutyActions,
  confirmSuggestionActions,
  dutyRewordingActions,
  keepUnreadableDateActions,
  roleFactsOf,
  roleFieldActions,
  roleListActions,
  sameValue,
} from "./interview-actions";
import { INTERVIEW_TRADE } from "./interview-handoff";
import {
  durationSuggestions,
  type ContactField,
  type FactKind,
  type InterviewAction,
  type InterviewState,
} from "./interview-state";

type Act = (build: (current: InterviewState) => InterviewAction[]) => void;
type CoachView = { status: "idle" } | { status: "loading" } | CoachResult;

/** The trade's duty types, for tap-to-pick (the same list the wizard offers first). */
const DUTY_TYPES = TRADE_GUIDANCE[INTERVIEW_TRADE].dutyCategories;

const FIELDS: Array<{ kind: FactKind; label: string; hint: string }> = [
  { kind: "employer", label: "Company", hint: "The name as you know it." },
  { kind: "jobTitle", label: "Your job title there", hint: "What they called your job." },
  { kind: "startDate", label: "Started", hint: "A year like 2021, or month and year like May 2021." },
  { kind: "endDate", label: "Left", hint: "A year like 2023, or month and year." },
];
const DATE_KINDS: readonly FactKind[] = ["startDate", "endDate"];

const DATE_LABEL: Partial<Record<FactKind, string>> = { startDate: "Started", endDate: "Left" };

export function WorkHistoryCard({
  state,
  act,
  canAskCoach,
  askDutyCoach,
  followUpShown,
}: {
  state: InterviewState;
  act: Act;
  canAskCoach: boolean;
  /** Sends this job's duties and the typed text to the Coach; the Coach never sees employer, title, dates or contact. */
  askDutyCoach: (roleId: string, text: string) => Promise<CoachResult>;
  /** The job's one follow-up question is on screen (ticket #476): later replies only reword. */
  followUpShown: (roleId: string) => void;
}) {
  // Every interview starts with one job to fill in. `act` is a new function each render, so it is read from a ref.
  const actRef = useRef(act);
  useEffect(() => { actRef.current = act; });
  useEffect(() => {
    if (state.roles.length === 0) actRef.current((current) => (current.roles.length ? [] : [{ type: "addRole" }]));
  }, [state.roles.length]);

  return (
    <>
      {state.roles.map((roleId, index) => (
        <JobFields
          key={roleId}
          roleId={roleId}
          index={index}
          state={state}
          act={act}
          canAskCoach={canAskCoach}
          askDutyCoach={askDutyCoach}
          followUpShown={followUpShown}
          removable={state.roles.length > 1}
        />
      ))}
      <button type="button" className="rb-button rb-button-secondary rb-iv-add-job" onClick={() => act(() => [{ type: "addRole" }])}>
        + Add another job
      </button>
      <p className="rb-iv-muted">No paid jobs yet? That is fine. Leave this empty and continue.</p>
    </>
  );
}

function JobFields({
  roleId,
  index,
  state,
  act,
  canAskCoach,
  askDutyCoach,
  followUpShown,
  removable,
}: {
  roleId: string;
  index: number;
  state: InterviewState;
  act: Act;
  canAskCoach: boolean;
  askDutyCoach: (roleId: string, text: string) => Promise<CoachResult>;
  followUpShown: (roleId: string) => void;
  removable: boolean;
}) {
  const baseId = useId();
  // A reply that lands after the Customer left this card is not shown, so its question does not count as asked.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const today = new Date(`${state.today}T00:00:00Z`);
  // What the Customer typed, shown as typed; the fact holds what the rules accept.
  const [drafts, setDrafts] = useState<Partial<Record<FactKind, string>>>(() =>
    Object.fromEntries(FIELDS.map(({ kind }) => [kind, roleFactsOf(state, roleId, kind).at(-1)?.value ?? ""])));
  const [unsure, setUnsure] = useState<Partial<Record<FactKind, boolean>>>(() =>
    Object.fromEntries(FIELDS.map(({ kind }) => [kind, roleFactsOf(state, roleId, kind).at(-1)?.provenance === "to_confirm"])));
  const [howLong, setHowLong] = useState("");
  const [howLongNote, setHowLongNote] = useState("");
  const [dutyText, setDutyText] = useState("");
  /** The Coach wording moved into the box by Edit; added unchanged, it is still a confirmed Suggestion. */
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null);
  const [view, setView] = useState<CoachView>({ status: "idle" });

  const facts = state.facts.filter((fact) => fact.roleId === roleId);
  const current = facts.some((fact) => fact.kind === "endDate" && fact.value === "Present" && fact.provenance !== "to_confirm");
  const employer = facts.findLast((fact) => fact.kind === "employer")?.value;
  const dateSuggestions = state.suggestions.filter((s) => s.roleId === roleId && DATE_KINDS.includes(s.kind));
  const dutySuggestions = state.suggestions.filter((s) => s.roleId === roleId && s.kind === "duty");

  function type(kind: FactKind, value: string, sure = !unsure[kind]) {
    setDrafts((old) => ({ ...old, [kind]: value }));
    act((latest) => roleFieldActions(latest, roleId, kind, value, !sure));
  }

  function toggleUnsure(kind: FactKind, checked: boolean) {
    setUnsure((old) => ({ ...old, [kind]: checked }));
    type(kind, drafts[kind] ?? "", !checked);
  }

  function setCurrent(checked: boolean) {
    setUnsure((old) => ({ ...old, endDate: false }));
    type("endDate", checked ? "Present" : "", true);
  }

  function workOutYears() {
    const offered = durationSuggestions(howLong, today, roleId);
    if (!offered.length) {
      setHowLongNote("We could not work out years from that. Type the years you know, or tick Not sure.");
      return;
    }
    setHowLongNote("Tap a year below to use it.");
    act((latest) => {
      const fresh = offered.filter((item) => !latest.suggestions.some((s) => s.roleId === roleId && s.kind === item.kind && s.value === item.value));
      return fresh.length ? [{ type: "receiveSuggestions", suggestions: fresh }] : [];
    });
  }

  function confirm(id: string, kind: FactKind, value: string) {
    act((latest) => confirmSuggestionActions(latest, id));
    if (DATE_KINDS.includes(kind)) {
      setHowLongNote("");
      setDrafts((old) => ({ ...old, [kind]: value }));
      setUnsure((old) => ({ ...old, [kind]: false }));
    }
  }

  async function coachDuty() {
    setView({ status: "loading" });
    const result = await askDutyCoach(roleId, dutyText);
    if (!mounted.current) return;
    setView(result);
    if (result.status === "ok" && result.followUp) followUpShown(roleId);
    if (result.status === "ok") {
      setEditing(null);
      act((latest) => dutyRewordingActions(latest, roleId, result.suggestions));
    }
  }

  function addDuty() {
    const text = dutyText;
    const edited = editing;
    if (edited && sameValue(text, edited.value)) act((latest) => confirmSuggestionActions(latest, edited.id));
    else act((latest) => [...addDutyActions(latest, roleId, text), ...(edited ? [{ type: "dismissSuggestion", id: edited.id } as InterviewAction] : [])]);
    setDutyText("");
    setEditing(null);
  }

  /** "Edit" a reworded duty: it moves into the box, where the Customer changes it and adds it. */
  function editSuggestion(id: string, value: string) {
    setDutyText(value);
    setEditing({ id, value });
  }

  /** Leaving a date box: words that are not a readable date are kept as a To-confirm item, never guessed. */
  function leaveDate(kind: FactKind) {
    const typed = drafts[kind] ?? "";
    act((latest) => keepUnreadableDateActions(latest, roleId, kind, typed));
    if (typed.trim() && !roleFactsOf(state, roleId, kind).length) setUnsure((old) => ({ ...old, [kind]: true }));
  }

  return (
    <fieldset className="rb-iv-job">
      <legend>Job {index + 1}{employer ? `: ${employer}` : ""}</legend>
      {FIELDS.map(({ kind, label, hint }) => {
        const id = `${baseId}-${kind}`;
        const typed = drafts[kind] ?? "";
        // A date kept as "not sure" (ticked, or words that are not a readable date) stays off the resume.
        const kept = DATE_KINDS.includes(kind) && typed.trim() !== "" && roleFactsOf(state, roleId, kind).at(-1)?.provenance === "to_confirm";
        if (kind === "endDate" && current) {
          return (
            <label key={kind} className="rb-check">
              <input type="checkbox" checked onChange={(event) => setCurrent(event.target.checked)} /> I still work here
            </label>
          );
        }
        return (
          <div key={kind} className="rb-field rb-iv-job-field">
            <label htmlFor={id}>{label} <span>{hint}</span></label>
            <input
              id={id}
              value={typed}
              maxLength={120}
              autoComplete="off"
              aria-describedby={kept ? `${id}-note` : undefined}
              onChange={(event) => type(kind, event.target.value)}
              onBlur={() => (DATE_KINDS.includes(kind) ? leaveDate(kind) : undefined)}
            />
            {kept ? (
              <p id={`${id}-note`} className="rb-iv-muted">Kept as &quot;not sure&quot;, off your resume until you confirm it. To use it, type a year like 2021.</p>
            ) : null}
            <label className="rb-check rb-iv-unsure-check">
              <input type="checkbox" checked={Boolean(unsure[kind])} onChange={(event) => toggleUnsure(kind, event.target.checked)} />
              Not sure yet (stays off your resume)
            </label>
            {kind === "endDate" ? (
              <label className="rb-check">
                <input type="checkbox" checked={false} onChange={(event) => setCurrent(event.target.checked)} /> I still work here
              </label>
            ) : null}
          </div>
        );
      })}

      <div className="rb-field rb-iv-how-long">
        <label htmlFor={`${baseId}-long`}>Don&apos;t know the dates? How long were you there? <span>For example: &quot;about 2 years, still there&quot; or &quot;3 years, left in 2023&quot;.</span></label>
        <input id={`${baseId}-long`} value={howLong} maxLength={120} autoComplete="off" onChange={(event) => setHowLong(event.target.value)} />
        <button type="button" className="rb-button rb-button-ghost" onClick={workOutYears} disabled={!howLong.trim()}>Work out the years</button>
        {howLongNote ? <p className="rb-iv-muted" role="status">{howLongNote}</p> : null}
        {dateSuggestions.length ? (
          <ul className="rb-iv-suggest-list" aria-label="Years to confirm">
            {dateSuggestions.map((suggestion) => (
              <li key={suggestion.id}>
                <button type="button" className="rb-chip" onClick={() => confirm(suggestion.id, suggestion.kind, suggestion.value)}>
                  <span aria-hidden="true">+ </span>{DATE_LABEL[suggestion.kind]}: {suggestion.value}
                </button>
                <button type="button" className="rb-iv-dismiss" aria-label={`Skip: ${DATE_LABEL[suggestion.kind]} ${suggestion.value}`} onClick={() => act(() => [{ type: "dismissSuggestion", id: suggestion.id }])}>
                  <span aria-hidden="true">×</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <ChipField
        label="What did you do at this job?"
        hint="Tap what you actually did, or add your own in your words."
        suggestions={DUTY_TYPES}
        visibleCount={8}
        values={roleFactsOf(state, roleId, "duty").map((fact) => fact.value)}
        onChange={(next) => act((latest) => roleListActions(latest, roleId, "duty", next))}
      />

      <section className="rb-iv-coach" aria-labelledby={`${baseId}-coach`}>
        <h3 id={`${baseId}-coach`}>Not sure how to say it?</h3>
        <div className="rb-field">
          <label htmlFor={`${baseId}-duty`}>Tell the coach what you did, in your own words <span>For example: &quot;I fixed stuff on rooftop units&quot;. This goes to the AI coach so it can suggest wording. Nothing is added to your resume until you add it.</span></label>
          <textarea id={`${baseId}-duty`} rows={2} maxLength={600} value={dutyText} onChange={(event) => setDutyText(event.target.value)} />
        </div>
        <div className="rb-iv-duty-actions">
          <button type="button" className="rb-button rb-button-secondary" disabled={!canAskCoach || !dutyText.trim() || view.status === "loading"} onClick={() => void coachDuty()}>
            {view.status === "loading" ? "Asking the coach…" : view.status === "unavailable" ? "Retry" : "Help me say it better"}
          </button>
          <button type="button" className="rb-button rb-button-ghost" disabled={!dutyText.trim()} onClick={addDuty}>Add it as I wrote it</button>
        </div>
        <div aria-live="polite">
          {view.status === "loading" ? <p className="rb-iv-muted">The coach is thinking…</p> : null}
          {view.status === "unavailable" ? (
            <>
              <p className="rb-iv-unavailable">{view.message}</p>
              <p className="rb-iv-muted">You can still tap or add your duties without it.</p>
            </>
          ) : null}
          {view.status === "ok" ? (
            <>
              <p>{view.coaching}</p>
              {view.example ? <p className="rb-iv-example"><strong>Example only, not your resume:</strong> {view.example}</p> : null}
              {view.followUp ? <p className="rb-iv-follow"><strong>Coach asks:</strong> {view.followUp}</p> : null}
            </>
          ) : null}
        </div>
        {dutySuggestions.length ? (
          <div className="rb-iv-suggest">
            <p>Suggested wording, built from your own words. Tap to use it, Edit to change it, or × to skip it.</p>
            <ul>
              {dutySuggestions.map((suggestion) => (
                <li key={suggestion.id}>
                  <button type="button" className="rb-chip" onClick={() => confirm(suggestion.id, suggestion.kind, suggestion.value)}>
                    <span aria-hidden="true">+ </span>{suggestion.value}
                  </button>
                  <button type="button" className="rb-text-button" aria-label={`Edit suggestion: ${suggestion.value}`} onClick={() => editSuggestion(suggestion.id, suggestion.value)}>Edit</button>
                  <button type="button" className="rb-iv-dismiss" aria-label={`Skip suggestion: ${suggestion.value}`} onClick={() => act(() => [{ type: "dismissSuggestion", id: suggestion.id }])}>
                    <span aria-hidden="true">×</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {removable ? (
        <button type="button" className="rb-text-button rb-iv-remove-job" onClick={() => act(() => [{ type: "removeRole", roleId }])}>
          Remove job {index + 1}
        </button>
      ) : null}
    </fieldset>
  );
}

const CONTACT_FIELDS: Array<{ field: ContactField; label: string; autoComplete: string; type: string; hint?: string; missing: string }> = [
  { field: "fullName", label: "Full name", autoComplete: "name", type: "text", missing: "Add your full name." },
  { field: "phone", label: "Phone", autoComplete: "tel", type: "tel", missing: "Add a phone number employers can call." },
  { field: "cityState", label: "City and state", autoComplete: "address-level2", type: "text", hint: "City and state only. No street address.", missing: "Add your city and state." },
];

export function ContactCard({
  state,
  act,
  email,
  missing,
  attempted,
}: {
  state: InterviewState;
  act: Act;
  email: string;
  missing: string[];
  attempted: boolean;
}) {
  const baseId = useId();
  // Shown as typed (spaces included); the interview state keeps each value trimmed.
  const [drafts, setDrafts] = useState<Partial<Record<ContactField, string>>>(() => ({ ...state.contact }));
  // The account name is set before this card opens, so it starts in the drafts.
  return (
    <>
      <p className="rb-iv-muted">These go at the top of your resume. They are never sent to the coach.</p>
      {CONTACT_FIELDS.map(({ field, label, autoComplete, type, hint, missing: message }) => {
        const invalid = attempted && missing.includes(field);
        return (
        <div key={field} className="rb-field">
          <label htmlFor={`${baseId}-${field}`}>{label}{hint ? <span> {hint}</span> : null}</label>
          <input
            id={`${baseId}-${field}`}
            type={type}
            autoComplete={autoComplete}
            maxLength={120}
            value={drafts[field] ?? ""}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? `${baseId}-${field}-error` : undefined}
            onChange={(event) => {
              const value = event.target.value;
              setDrafts((old) => ({ ...old, [field]: value }));
              act(() => [{ type: "setContact", field, value }]);
            }}
          />
          {invalid ? <p id={`${baseId}-${field}-error`} className="rb-inline-error">{message}</p> : null}
        </div>
        );
      })}
      {email ? <p className="rb-iv-muted">Email: {email} (from your account)</p> : null}
    </>
  );
}
