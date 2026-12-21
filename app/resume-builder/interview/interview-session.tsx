"use client";

/**
 * The Interview session (ticket #462, spec #454, layout B chosen in #460): one card
 * per round, easiest question first, for HVAC & Refrigeration. Each card has a
 * fixed question and "why this matters" line (ADR-0003), tap-to-pick choices from
 * the trade catalog, an optional live Coach, and Suggestions the Customer taps to
 * use. Only the Customer's own taps, typing and confirmations become facts
 * (ADR-0002). After the target-job card the answers go to the Guided wizard, which
 * runs the email save, work history and the server draft as it does today.
 *
 * Guests' answers stay in this browser. A signed-in Customer's answers also save
 * through the existing draft save, but only Customer-stated and Customer-confirmed
 * facts: resume generation reads the saved intake as verified, so To-confirm items
 * never go there (interview-handoff.ts).
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChipField } from "../intake/chip-field";
import { createDraftSaver, writeResumeDraft } from "../intake/draft-save";
import { skillGroupsFor, type SkillGroupKey } from "../intake/skill-suggestions";
import { draftBody } from "../intake/wizard-data";
import {
  INTERVIEW_FUNNEL_PARAMS,
  trackInterviewStepViewed,
  trackResumeGuestIntakeStarted,
  trackResumeIntakeStarted,
} from "../funnel-analytics";
import { EXPERIENCE_LEVELS, STEP, TRADE_TRACKS, WIZARD_STEPS } from "../trade-content";
import { recallIntakeTrade } from "../trade-preselect";
import { interviewStartTrade } from "./intake-mode";
import {
  COACH_SUGGESTION_KINDS,
  COACH_UNAVAILABLE,
  askCoach,
  coachRequestBody,
  type CoachResult,
  type CoachStep,
} from "./coach-client";
import {
  chooseOneActions,
  confirmSuggestionActions,
  cycleCredentialActions,
  factsOf,
  finishesInterview,
  freshSuggestions,
  sameValue,
  setListActions,
  typeTitleActions,
} from "./interview-actions";
import { ConfirmCard } from "./interview-checklist";
import { EducationCard } from "./interview-education";
import { ContactCard, WorkHistoryCard } from "./interview-jobs";
import {
  INTERVIEW_DONE_WIZARD_STEP,
  INTERVIEW_TRADE,
  interviewSupportsTrade,
  toWizardData,
  wizardStepFor,
  type WizardHandoff,
} from "./interview-handoff";
import {
  INTERVIEW_STEPS,
  interviewReducer,
  missingForStep,
  toConfirmItems,
  type FactKind,
  type InterviewAction,
  type InterviewState,
  type InterviewStep,
  type ResumeFact,
} from "./interview-state";
import {
  followUpAskedFor,
  loadInterviewRecord,
  newInterviewRecord,
  reusableRecord,
  saveInterviewRecord,
  withFollowUpAsked,
  type InterviewRecord,
} from "./interview-storage";

type User = { email: string; fullName: string | null };
type CoachView = { status: "idle" } | { status: "loading" } | CoachResult;

/** Fixed question text (ADR-0003). Plain language; the Coach adds the live part. */
const CARD: Record<InterviewStep, { title: string; question: string; why: string }> = {
  trade: {
    title: "Trade",
    question: "What trade is this resume for?",
    why: "Employers and their hiring software (ATS) sort resumes by trade first, so this shapes everything else.",
  },
  experience: {
    title: "Experience",
    question: "How much paid experience do you have in this trade?",
    why: "A helper's resume and a lead tech's resume lead with different things. No paid experience yet is fine.",
  },
  skills: {
    title: "Skills",
    question: "What have you actually worked with?",
    why: "Hiring software (ATS) looks for the exact names of tools, equipment and certifications, so tap the ones you have used.",
  },
  "target-job": {
    title: "Target job",
    question: "What job do you want next?",
    why: "A resume aimed at one job title gets read. A general one gets skipped.",
  },
  "work-history": {
    title: "Work history",
    question: "Where have you worked?",
    why: "Employers want to see where you worked and what you did there, newest job first. Only what you tell us goes on it.",
  },
  education: {
    title: "Education",
    question: "Any school or training to list?",
    why: "Employers look for a diploma or GED, trade school and apprenticeships. Only what you add goes on your resume.",
  },
  contact: {
    title: "Contact",
    question: "How can employers reach you?",
    why: "A resume with no phone number gets set aside. Your street address is not needed.",
  },
  confirm: {
    title: "Check",
    question: "Anything you weren't sure about?",
    why: "A resume has to be true. Employers check certifications and dates, so only what you confirm goes on it.",
  },
};

const MISSING_MESSAGE: Record<string, string> = {
  trade: "Choose the trade this resume is for.",
  experienceLevel: "Pick the experience that matches your real history.",
  skill: "Tap or add at least one certification, tool, skill or system.",
  targetTitle: "Add the job title you want.",
  fullName: "Add your full name.",
  phone: "Add a phone number employers can call.",
  cityState: "Add your city and state.",
};

/** Chip groups other than certifications, with the wizard's own labels. */
const SKILL_GROUPS: Array<{ key: Exclude<SkillGroupKey, "certifications">; kind: FactKind; label: string; hint?: string }> = [
  { key: "technicalSkills", kind: "technicalSkill", label: "Which of these have you actually performed?", hint: "Select only work you have personally performed." },
  { key: "tools", kind: "tool", label: "Tools" },
  { key: "equipmentSystems", kind: "equipment", label: "Equipment & systems" },
  { key: "software", kind: "software", label: "Software / CMMS" },
  { key: "safety", kind: "safety", label: "Safety training" },
];

const KIND_LABEL: Partial<Record<FactKind, string>> = {
  tool: "tool",
  equipment: "equipment",
  technicalSkill: "skill",
  software: "software",
  safety: "safety training",
  targetTitle: "job title",
};

const CERT_VISIBLE = 6;

/** Steps with the shared Coach panel. Work history coaches each job's duties in its own card; contact never goes to the Coach. */
const PANEL_STEPS = ["trade", "experience", "skills", "target-job"] as const satisfies readonly CoachStep[];
type PanelStep = (typeof PANEL_STEPS)[number];

function isPanelStep(step: InterviewStep): step is PanelStep {
  return (PANEL_STEPS as readonly string[]).includes(step);
}

/** The last step a guest reaches before saving with their email. */
const LAST_GUEST_STEP: InterviewStep = "target-job";

function settled(fact: ResumeFact): boolean {
  return fact.provenance !== "to_confirm";
}

function latestSettled(state: InterviewState, kind: FactKind): ResumeFact | undefined {
  return state.facts.findLast((fact) => fact.kind === kind && settled(fact) && !fact.roleId);
}

/** A draft from an earlier visit is reused only if it is this account's and still an unpaid draft. */
async function draftStillOpen(resumeId: string): Promise<boolean> {
  try {
    const response = await fetch(`/api/resume-builder/resumes/${encodeURIComponent(resumeId)}`, { credentials: "same-origin", cache: "no-store" });
    if (!response.ok) return false;
    const result = await response.json() as { resume?: { status?: string; paid?: boolean } };
    return result.resume?.status === "draft" && result.resume.paid === false;
  } catch {
    return false;
  }
}

export function InterviewSession({
  onGuestChange,
  onHandoff,
}: {
  onGuestChange?: (guest: boolean) => void;
  onHandoff: (handoff: WizardHandoff) => void;
}) {
  const [record, setRecord] = useState<InterviewRecord | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [coach, setCoach] = useState<Partial<Record<PanelStep, CoachView>>>({});
  const [answer, setAnswer] = useState("");
  const [titleDraft, setTitleDraft] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showAllCerts, setShowAllCerts] = useState(false);
  const [ownCredential, setOwnCredential] = useState("");
  const [ownCredentialKind, setOwnCredentialKind] = useState<"certification" | "license">("certification");
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const [saver] = useState(() => createDraftSaver(writeResumeDraft));
  const ids = { answer: useId(), title: useId(), posting: useId(), coach: useId(), own: useId(), ownKind: useId(), consent: useId() };

  // ---- load: the kept interview (if still this visitor's), and the account --
  useEffect(() => {
    let active = true;
    (async () => {
      const stored = loadInterviewRecord();
      let account: User | null = null;
      try {
        const response = await fetch("/api/resume-builder/me", { credentials: "same-origin", cache: "no-store" });
        if (response.ok) account = ((await response.json()) as { user?: User }).user ?? null;
      } catch {
        // Treated as a guest: answers stay in this browser until the email save.
      }
      // Never show or edit another visitor's answers, or a draft that is no longer an unpaid draft.
      const draftOpen = Boolean(account && stored?.resumeId && await draftStillOpen(stored.resumeId));
      let base: InterviewRecord;
      if (stored && reusableRecord(stored, { signedIn: Boolean(account), draftOpen })) base = stored;
      else {
        base = newInterviewRecord(new Date());
        // The trade they already chose on a trade page starts picked; they can change it.
        const startTrade = interviewStartTrade({ search: window.location.search, recalledTrade: recallIntakeTrade() });
        if (startTrade) base = { ...base, state: chooseOneActions(base.state, "trade", startTrade).reduce(interviewReducer, base.state) };
      }
      // Work history and contact come after the email save, on the Customer's draft.
      if (!account && INTERVIEW_STEPS.indexOf(base.state.step) > INTERVIEW_STEPS.indexOf(LAST_GUEST_STEP)) {
        base = { ...base, state: { ...base.state, step: LAST_GUEST_STEP } };
      }
      // Their account name starts the contact card; they can change it.
      if (account?.fullName && !base.state.contact.fullName) {
        base = { ...base, state: interviewReducer(base.state, { type: "setContact", field: "fullName", value: account.fullName }) };
      }
      base = { ...base, state: interviewReducer(base.state, { type: "setToday", today: new Date() }) };
      if (!active) return;
      if (base.resumeId) saver.hydrate(base.resumeId, "");
      setUser(account);
      setRecord(base);
      setTitleDraft(latestSettled(base.state, "targetTitle")?.value ?? "");
      if (account) trackResumeIntakeStarted(INTERVIEW_FUNNEL_PARAMS);
      else trackResumeGuestIntakeStarted(INTERVIEW_FUNNEL_PARAMS);
    })();
    return () => { active = false; };
  }, [saver]);

  useEffect(() => { if (record) onGuestChange?.(!user); }, [record, user, onGuestChange]);

  // Keep the interview in this browser after every change.
  const latestRecord = useRef<InterviewRecord | null>(null);
  useEffect(() => {
    latestRecord.current = record;
    if (record) saveInterviewRecord(record);
  }, [record]);
  // One Continue at a time: a double tap must not skip a card.
  const advancing = useRef(false);

  const step: InterviewStep = record ? record.state.step : "trade";
  const ready = Boolean(record);
  const consented = Boolean(record?.consent);

  useEffect(() => {
    if (!ready || !consented) return;
    headingRef.current?.focus();
  }, [step, ready, consented]);

  // Guests: the same per-step view the wizard records, marked as the interview.
  useEffect(() => {
    if (!ready || !consented || user) return;
    trackInterviewStepViewed(WIZARD_STEPS[wizardStepFor(step)].key);
  }, [step, ready, consented, user]);

  if (!record) {
    return (
      <div className="rb-wiz-loading" role="status">
        <span aria-hidden="true" />
        <p>Loading your interview…</p>
      </div>
    );
  }

  const state = record.state;
  const trade = latestSettled(state, "trade")?.value ?? "";
  const otherTrade = Boolean(trade) && !interviewSupportsTrade(trade);
  const missing = missingForStep(state);
  // The checklist step counts only when there is something to check (or the Customer is on it).
  const shownSteps = INTERVIEW_STEPS.filter((item) => item !== "confirm" || step === "confirm" || toConfirmItems(state).length > 0);
  const stepIndex = shownSteps.indexOf(step);
  const view: CoachView = (isPanelStep(step) ? coach[step] : undefined) ?? { status: "idle" };

  /** Each tap is worked out from the latest answers, so quick taps never act on stale ones. */
  function act(build: (current: InterviewState) => InterviewAction[]) {
    setRecord((current) => current && { ...current, state: build(current.state).reduce(interviewReducer, current.state) });
  }

  function choose(kind: FactKind, value: string) {
    act((current) => chooseOneActions(current, kind, value));
    setAttempted(false);
  }

  function addOwnCredential() {
    const value = ownCredential.trim();
    if (!value) return;
    const kind = ownCredentialKind;
    act((current) => (factsOf(current, kind).some((fact) => sameValue(fact.value, value)) ? [] : [{ type: "state", fact: { kind, value } }]));
    setOwnCredential("");
  }

  /** The box shows exactly what was typed; the fact holds it trimmed. */
  function typeTitle(value: string) {
    setTitleDraft(value);
    act((current) => typeTitleActions(current, value));
  }

  function confirmSuggestion(id: string, kind: FactKind, value: string) {
    act((current) => confirmSuggestionActions(current, id));
    if (kind === "targetTitle") setTitleDraft(value);
  }

  async function runCoach() {
    if (!record || !interviewSupportsTrade(trade) || !isPanelStep(step)) return;
    const forStep = step;
    setCoach((current) => ({ ...current, [forStep]: { status: "loading" } }));
    const typed = forStep === "target-job" ? titleDraft : forStep === "skills" ? answer : "";
    const result = await askCoach(coachRequestBody(record.state, { sessionId: record.sessionId, step: forStep, answer: typed }));
    setCoach((current) => ({ ...current, [forStep]: result }));
    if (result.status === "ok" && result.suggestions.length) {
      // Only new wording: a value the Customer already has, or already sees, is not offered again.
      act((current) => {
        const fresh = freshSuggestions(current, result.suggestions);
        return fresh.length ? [{ type: "receiveSuggestions", suggestions: fresh }] : [];
      });
    }
  }

  /** One job's duty coaching: only that job's settled duties and the typed text are sent (never employer, title, dates or contact). */
  /** One follow-up question per job (ticket #476): once a job's question was shown, later replies only reword. */
  async function askDutyCoach(roleId: string, text: string): Promise<CoachResult> {
    const current = latestRecord.current ?? record;
    if (!current) return { status: "unavailable", message: COACH_UNAVAILABLE };
    const followUpAsked = followUpAskedFor(current, roleId);
    return askCoach(coachRequestBody(current.state, { sessionId: current.sessionId, step: "work-history", answer: text, roleId, followUpAsked }));
  }

  /** Marked only once the question is on screen, so a reply the Customer never saw does not use up the job's question. */
  function followUpShown(roleId: string) {
    setRecord((latest) => latest && withFollowUpAsked(latest, roleId));
  }

  async function saveForAccount(next: InterviewState): Promise<string | null> {
    if (!user || !record) return record?.resumeId ?? "";
    if (!interviewSupportsTrade(latestSettled(next, "trade")?.value ?? "")) return record.resumeId;
    const data = toWizardData(next, { posting: record.posting });
    if (!data.contact.fullName) data.contact.fullName = user.fullName ?? "";
    setSaving(true);
    try {
      const resumeId = await saver.save(JSON.stringify(draftBody(data, user.email)));
      setRecord((current) => current && { ...current, resumeId });
      setError("");
      return resumeId;
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "We could not save your progress.");
      return null;
    } finally {
      setSaving(false);
    }
  }

  /** Hand the answers to the Guided wizard. The record is kept for the To-confirm checklist (#464). */
  function handOff(next: InterviewState, wizardStep: number, openSavePrompt: boolean, resumeId: string) {
    const current = latestRecord.current ?? record;
    if (!current) return;
    saveInterviewRecord({ ...current, state: next, resumeId, handedOff: true });
    const data = toWizardData(next, { posting: current.posting });
    onHandoff({ data, step: wizardStep, openSavePrompt, resumeId });
  }

  async function goNext() {
    if (!record || saving || advancing.current) return;
    if (missing.length) {
      setAttempted(true);
      return;
    }
    if (step === "trade" && otherTrade) {
      // The first slice covers HVAC only: other trades continue in the step-by-step form.
      handOff(state, STEP.experience, false, record.resumeId);
      return;
    }
    advancing.current = true;
    try {
      const resumeId = await saveForAccount(interviewReducer(state, { type: "advance" }));
      if (resumeId === null) return;
      // Taps made while the save was running are in the latest record, not in `state`.
      const latest = latestRecord.current?.state ?? state;
      if (latest.step !== step || missingForStep(latest).length) return;
      if (step === LAST_GUEST_STEP && !user) {
        // Guests save with their email in the wizard, then come back for work history (#463).
        handOff(latest, STEP["target-job"], true, "");
        return;
      }
      // The interview ends after contact when nothing is left to check, else after the checklist (#464).
      if (finishesInterview(latest)) {
        handOff(latest, INTERVIEW_DONE_WIZARD_STEP, false, resumeId);
        return;
      }
      setRecord((current) => current && current.state.step === step
        ? { ...current, state: interviewReducer(current.state, { type: "advance" }), resumeId }
        : current);
      setAnswer("");
      setAttempted(false);
    } finally {
      advancing.current = false;
    }
  }

  function goBack() {
    setError("");
    setAttempted(false);
    act(() => [{ type: "back" }]);
  }

  function switchToForm() {
    if (!record) return;
    handOff(state, wizardStepFor(state.step), false, record.resumeId);
  }

  function uploadInstead() {
    if (!record) return;
    handOff(state, STEP.trade, false, record.resumeId);
  }

  // ---- 18+ and AI notice, before anything goes to the Coach (ADR-0005) -----
  if (!record.consent) {
    return (
      <section className="rb-iv" aria-labelledby={ids.consent}>
        <article className="rb-iv-card rb-iv-consent">
          <p className="rb-kicker">Quick interview · a few minutes</p>
          <h2 id={ids.consent}>Before we start</h2>
          <p>
            We&apos;ll ask a few short questions, one card at a time. An AI coach can give you tips along the way. When you ask it
            for help, your answers to these questions go to our AI provider so it can write tips and suggested wording. Your name,
            phone number, email address and city are never sent to the coach, and answers you mark as unsure are not sent.
          </p>
          <p>Nothing goes on your resume unless you type it, tap it or choose it.</p>
          <p>The Resume Builder is for people 18 and older.</p>
          <button type="button" className="rb-button rb-button-primary" onClick={() => setRecord({ ...record, consent: true })}>
            I&apos;m 18 or older. Start
          </button>
          <p className="rb-iv-fineprint">
            <a href="/privacy">Privacy Policy</a>
            <span aria-hidden="true"> · </span>
            <a href="/resume-builder/ai-disclosure#resume-interview-coach">How the AI coach works</a>
          </p>
        </article>
        <UploadInstead onClick={uploadInstead} />
        <SwitchToForm onClick={switchToForm} unsure={toConfirmItems(record.state).length} />
      </section>
    );
  }

  // ---- the card for this round ----------------------------------------------
  const certGroup = skillGroupsFor(INTERVIEW_TRADE).find((group) => group.key === "certifications");
  const certSuggestions = certGroup?.suggestions ?? [];
  const credentialFacts = [...factsOf(state, "certification"), ...factsOf(state, "license")];
  const extraCredentials = credentialFacts.filter((fact) => !certSuggestions.some((value) => sameValue(value, fact.value)));
  const shownCerts = showAllCerts ? certSuggestions : certSuggestions.filter((value, index) =>
    index < CERT_VISIBLE || credentialFacts.some((fact) => sameValue(fact.value, value)));
  const hiddenCerts = certSuggestions.length - shownCerts.length;
  const stepSuggestions = isPanelStep(step)
    ? state.suggestions.filter((suggestion) => !suggestion.roleId && COACH_SUGGESTION_KINDS[step].includes(suggestion.kind))
    : [];
  const canAskCoach = interviewSupportsTrade(trade);

  function credentialChip(kind: "certification" | "license", value: string, key: string) {
    const fact = factsOf(state, kind).find((item) => sameValue(item.value, value));
    const pressed = !fact ? "false" : settled(fact) ? "true" : "mixed";
    return (
      <button
        type="button"
        key={key}
        className={`rb-chip${fact ? " rb-chip-selected" : ""}${fact && !settled(fact) ? " rb-iv-unsure" : ""}`}
        aria-pressed={pressed}
        onClick={() => act((current) => cycleCredentialActions(current, kind, value))}
      >
        {fact?.value ?? value}
        {fact && !settled(fact) ? <span className="rb-iv-unsure-tag"> (not sure)</span> : null}
        {kind === "license" ? <span className="rb-iv-kind"> · license</span> : null}
      </button>
    );
  }

  let inputs: ReactNode = null;
  if (step === "trade") {
    inputs = (
      <>
        <div className="rb-level-grid" role="radiogroup" aria-label="Trade">
          {TRADE_TRACKS.map((track) => (
            <button
              type="button"
              key={track}
              role="radio"
              aria-checked={trade === track}
              className={`rb-level-card${trade === track ? " rb-level-card-on" : ""}`}
              onClick={() => choose("trade", track)}
            >
              {track}
            </button>
          ))}
        </div>
        {otherTrade ? (
          <p className="rb-iv-note" role="status">
            The interview covers HVAC &amp; Refrigeration for now. For {trade}, Continue opens the step-by-step form with your trade already picked.
          </p>
        ) : null}
      </>
    );
  } else if (step === "experience") {
    const level = latestSettled(state, "experienceLevel")?.value ?? "";
    inputs = (
      <div className="rb-level-grid" role="radiogroup" aria-label="Paid experience in this trade">
        {EXPERIENCE_LEVELS.map((option) => (
          <button
            type="button"
            key={option}
            role="radio"
            aria-checked={level === option}
            className={`rb-level-card${level === option ? " rb-level-card-on" : ""}`}
            onClick={() => choose("experienceLevel", option)}
          >
            {option}
          </button>
        ))}
      </div>
    );
  } else if (step === "skills") {
    inputs = (
      <>
        <div className="rb-chipfield">
          <p className="rb-iv-label">Certifications &amp; licenses</p>
          <p className="rb-chipfield-hint">
            Tap once if you hold it. Tap again if you&apos;re not sure: it stays off your resume until you confirm it. Tap a third time to remove it.
          </p>
          <div className="rb-chips" role="group" aria-label="Certifications and licenses">
            {shownCerts.map((value) => credentialChip("certification", value, `cert-${value}`))}
            {extraCredentials.map((fact) => credentialChip(fact.kind as "certification" | "license", fact.value, `own-${fact.id}`))}
            {hiddenCerts > 0 ? (
              <button type="button" className="rb-chip rb-chip-more" onClick={() => setShowAllCerts(true)}>Show {hiddenCerts} more</button>
            ) : null}
          </div>
          <div className="rb-chip-add rb-iv-own">
            <label className="rb-sr-only" htmlFor={ids.ownKind}>Type</label>
            <select id={ids.ownKind} value={ownCredentialKind} onChange={(event) => setOwnCredentialKind(event.target.value as "certification" | "license")}>
              <option value="certification">Certification</option>
              <option value="license">License</option>
            </select>
            <label className="rb-sr-only" htmlFor={ids.own}>Add your own certification or license</label>
            <input
              id={ids.own}
              className="rb-chip-input"
              value={ownCredential}
              maxLength={80}
              placeholder="Add your own…"
              onChange={(event) => setOwnCredential(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addOwnCredential();
                }
              }}
            />
            <button type="button" className="rb-chip-add-btn" onClick={addOwnCredential}>Add</button>
          </div>
        </div>
        {SKILL_GROUPS.map((group) => {
          const config = skillGroupsFor(INTERVIEW_TRADE).find((item) => item.key === group.key);
          return (
            <ChipField
              key={group.key}
              label={group.label}
              hint={group.hint}
              suggestions={config?.suggestions ?? []}
              visibleCount={config?.visibleCount}
              collapsible={config?.collapsed}
              values={factsOf(state, group.kind).map((fact) => fact.value)}
              onChange={(next) => act((current) => setListActions(current, group.kind, next))}
            />
          );
        })}
        <div className="rb-field rb-iv-answer">
          <label htmlFor={ids.answer}>In your own words, what did you do with these? <span>Optional. This goes to the AI coach so it can suggest wording. It is not added to your resume unless you choose a suggestion.</span></label>
          <textarea id={ids.answer} rows={3} maxLength={600} value={answer} onChange={(event) => setAnswer(event.target.value)} />
        </div>
      </>
    );
  } else if (step === "work-history") {
    inputs = <WorkHistoryCard state={state} act={act} canAskCoach={canAskCoach} askDutyCoach={askDutyCoach} followUpShown={followUpShown} />;
  } else if (step === "education") {
    inputs = <EducationCard state={state} act={act} />;
  } else if (step === "contact") {
    inputs = <ContactCard state={state} act={act} email={user?.email ?? ""} missing={missing} attempted={attempted} />;
  } else if (step === "confirm") {
    inputs = <ConfirmCard state={state} act={act} />;
  } else {
    inputs = (
      <>
        <div className="rb-field">
          <label htmlFor={ids.title}>Job title you want</label>
          <input
            id={ids.title}
            value={titleDraft}
            maxLength={120}
            autoComplete="off"
            aria-invalid={attempted && missing.includes("targetTitle")}
            onChange={(event) => typeTitle(event.target.value)}
          />
        </div>
        <div className="rb-field">
          <label htmlFor={ids.posting}>Paste the job posting <span>Optional. It helps match the employer&apos;s words to your real experience.</span></label>
          <textarea
            id={ids.posting}
            rows={5}
            maxLength={12000}
            value={record.posting}
            onChange={(event) => setRecord({ ...record, posting: event.target.value })}
          />
        </div>
      </>
    );
  }

  const coachButtonLabel = view.status === "loading"
    ? "Asking the coach…"
    : view.status === "unavailable"
      ? "Retry"
      : view.status === "ok"
        ? "Ask again"
        : step === "skills" || step === "target-job" ? "Ask the coach" : "Get a coach tip";

  return (
    <section className="rb-iv" aria-label="Resume interview" data-step={step}>
      <ol className="rb-iv-dots" aria-label="Interview progress">
        {shownSteps.map((item, index) => (
          <li key={item} className={index <= stepIndex ? "rb-iv-dot rb-iv-dot-on" : "rb-iv-dot"} aria-current={index === stepIndex ? "step" : undefined}>
            <span className="rb-sr-only">{CARD[item].title}{index < stepIndex ? ", done" : index === stepIndex ? ", current" : ""}</span>
          </li>
        ))}
      </ol>

      <article className="rb-iv-card" key={step}>
        <p className="rb-kicker">{stepIndex + 1} of {shownSteps.length} · {CARD[step].title}</p>
        <h2 ref={headingRef} tabIndex={-1}>{CARD[step].question}</h2>
        <p className="rb-iv-why"><strong>Why this matters:</strong> {CARD[step].why}</p>

        {inputs}

        {isPanelStep(step) ? <section className="rb-iv-coach" aria-labelledby={ids.coach}>
          <h3 id={ids.coach}>Coach</h3>
          <div aria-live="polite">
            {view.status === "idle" ? <p className="rb-iv-muted">{canAskCoach ? "Optional. Ask for a tip on this question." : "Pick your trade first."}</p> : null}
            {view.status === "loading" ? <p className="rb-iv-muted">The coach is thinking…</p> : null}
            {view.status === "unavailable" ? (
              <>
                <p className="rb-iv-unavailable">{view.message}</p>
                <p className="rb-iv-muted">You can still answer and continue without it.</p>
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
          <button
            type="button"
            className="rb-button rb-button-secondary"
            disabled={!canAskCoach || view.status === "loading"}
            onClick={() => void runCoach()}
          >
            {coachButtonLabel}
          </button>
        </section> : null}

        {stepSuggestions.length ? (
          <section className="rb-iv-suggest" aria-label="Suggested wording">
            <p>{step === "target-job" ? "Recommended title wording. It is your choice: tap to use it, or × to skip it." : "Suggested wording, built from your own answers. Tap to use it, or × to skip it."}</p>
            <ul>
              {stepSuggestions.map((suggestion) => (
                <li key={suggestion.id}>
                  <button type="button" className="rb-chip" onClick={() => confirmSuggestion(suggestion.id, suggestion.kind, suggestion.value)}>
                    <span aria-hidden="true">+ </span>{suggestion.value}
                    <span className="rb-iv-kind"> · {KIND_LABEL[suggestion.kind] ?? "answer"}</span>
                  </button>
                  <button
                    type="button"
                    className="rb-iv-dismiss"
                    aria-label={`Skip suggestion: ${suggestion.value}`}
                    onClick={() => act(() => [{ type: "dismissSuggestion", id: suggestion.id }])}
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {attempted && missing.length ? (
          <div className="rb-wiz-errors" role="alert">
            <ul>{missing.map((item) => <li key={item}>{MISSING_MESSAGE[item] ?? "Answer this question to continue."}</li>)}</ul>
          </div>
        ) : null}
        {error ? <p className="rb-inline-error" role="alert">{error}</p> : null}

        <div className="rb-wiz-nav rb-iv-nav">
          <button type="button" className="rb-button rb-button-ghost" onClick={goBack} disabled={stepIndex === 0 || saving}>
            <span aria-hidden="true">←</span> Back
          </button>
          <span className="rb-save-state" data-state={user ? (saving ? "saving" : "saved") : "guest"} aria-live="polite">
            {user ? (saving ? "Saving…" : null) : "Not saved to an account yet"}
          </span>
          <button type="button" className="rb-button rb-button-primary" onClick={() => void goNext()} disabled={saving}>
            Continue <span aria-hidden="true">→</span>
          </button>
        </div>
      </article>

      {step === "trade" ? <UploadInstead onClick={uploadInstead} /> : null}
      <SwitchToForm onClick={switchToForm} unsure={toConfirmItems(state).length} />
    </section>
  );
}

/** The upload start lives on the wizard's first screen; answers so far come along. */
function UploadInstead({ onClick }: { onClick: () => void }) {
  return (
    <p className="rb-iv-switch">
      <button type="button" className="rb-text-button" onClick={onClick}>Already have a resume? Upload it instead</button>
    </p>
  );
}

/**
 * The form has no To-confirm checklist, so the link says how many "not sure" items
 * stay behind: the Customer can add them in the form if they are true (#464).
 */
function SwitchToForm({ onClick, unsure }: { onClick: () => void; unsure: number }) {
  return (
    <p className="rb-iv-switch">
      <button type="button" className="rb-text-button" onClick={onClick}>Prefer a regular form? Switch to it</button>
      <span> Your answers come with you. Anything marked &quot;not sure&quot; stays off your resume.</span>
      {unsure > 0 ? (
        <span> You have {unsure} {unsure === 1 ? "item" : "items"} marked &quot;not sure&quot;; add {unsure === 1 ? "it" : "them"} in the form only if true.</span>
      ) : null}
    </p>
  );
}
