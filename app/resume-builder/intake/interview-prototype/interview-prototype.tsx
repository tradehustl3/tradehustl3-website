"use client";

/**
 * PROTOTYPE (#460). THROWAWAY: lives only on branch prototype/460-interview-layouts
 * and is never merged or deployed.
 *
 * Question: what should the Interview session look like on a phone?
 * Three structurally different layouts on the real Guided intake route, switched by
 * `?variant=A|B|C`:
 *   A. Chat thread: questions, coaching and answers as one scrolling conversation.
 *   B. One card per round: a single full card at a time, coach tips folded into it.
 *   C. Steps + coach panel: step tabs on top, the form, and a coach sheet pinned below.
 *
 * Everything shown is real: the interview state module, the trade catalog, and the
 * live Coach endpoint (no sample coaching text). Question wording is draft product
 * copy for judging layout only. Stops after the target-job step (the first slice).
 */
import { useCallback, useEffect, useReducer, useState } from "react";
import { EXPERIENCE_LEVELS, TRADE_GUIDANCE, TRADE_TRACKS } from "../../trade-content";
import {
  interviewReducer,
  missingForStep,
  newInterview,
  type FactKind,
  type InterviewAction,
  type InterviewState,
  type InterviewStep,
} from "../../interview/interview-state";
import "./interview-prototype.css";

const HVAC = "HVAC & Refrigeration";
const COACH_ROUTE = "/api/resume-builder/interview/coach";
const PROTOTYPE_STEPS = ["trade", "experience", "skills", "target-job"] as const;
type ProtoStep = (typeof PROTOTYPE_STEPS)[number];

/** Draft fixed copy (ADR-0003). Judged for layout here, reviewed properly in #462. */
const COPY: Record<ProtoStep, { title: string; question: string; why: string }> = {
  trade: {
    title: "Trade",
    question: "What trade are you going for?",
    why: "Employers and ATS software sort resumes by trade first.",
  },
  experience: {
    title: "Experience",
    question: "How much paid experience do you have in this trade?",
    why: "It sets the tone: a helper resume reads differently from a lead tech's.",
  },
  skills: {
    title: "Skills",
    question: "Tap what you've used, and tell the coach what you did with it.",
    why: "Specific tools and systems are the words ATS software searches for.",
  },
  "target-job": {
    title: "Target job",
    question: "What job do you want next?",
    why: "Your resume should point at one job title, so a recruiter sees the fit in seconds.",
  },
};

type Coach =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ok"; coaching: string; example?: string; followUp?: string }
  | { status: "unavailable"; message: string };

// ---------------------------------------------------------------- shared state

function randomSessionId(): string {
  return `proto-${crypto.randomUUID()}`;
}

function useInterviewPrototype() {
  const [state, dispatch] = useReducer(
    (s: InterviewState, a: InterviewAction) => interviewReducer(s, a),
    undefined,
    () => newInterview(new Date()),
  );
  const [consent, setConsent] = useState(false);
  const [answer, setAnswer] = useState("");
  const [coach, setCoach] = useState<Record<string, Coach>>({});
  const [sessionId] = useState(randomSessionId);
  const step = state.step as InterviewStep;
  const inPrototype = (PROTOTYPE_STEPS as readonly string[]).includes(step);

  const askCoach = useCallback(async (forStep: ProtoStep, typed: string) => {
    if (!consent) return;
    setCoach((c) => ({ ...c, [forStep]: { status: "loading" } }));
    try {
      const response = await fetch(COACH_ROUTE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          consent: { adult: true, aiNotice: true },
          sessionId,
          step: forStep,
          facts: state.facts
            // To-confirm items are never sent (the server drops them too).
            .filter((f) => !f.roleId && f.provenance !== "to_confirm")
            .map(({ kind, value, provenance }) => ({ kind, value, provenance })),
          answer: typed,
        }),
      });
      const data = await response.json() as Record<string, unknown>;
      if (data.ok) {
        setCoach((c) => ({
          ...c,
          [forStep]: {
            status: "ok",
            coaching: String(data.coaching),
            example: typeof data.example === "string" ? data.example : undefined,
            followUp: typeof data.followUp === "string" ? data.followUp : undefined,
          },
        }));
        const suggestions = (data.suggestions as Array<{ kind: FactKind; value: string }>) ?? [];
        if (suggestions.length) dispatch({ type: "receiveSuggestions", suggestions });
      } else {
        setCoach((c) => ({ ...c, [forStep]: { status: "unavailable", message: `Coach unavailable, retry. (${String(data.code ?? response.status)})` } }));
      }
    } catch {
      setCoach((c) => ({ ...c, [forStep]: { status: "unavailable", message: "Coach unavailable, retry. (network)" } }));
    }
  }, [consent, sessionId, state.facts]);

  const toggle = (kind: FactKind, value: string) => {
    const existing = state.facts.find((f) => f.kind === kind && f.value === value);
    if (existing) dispatch({ type: "dropFact", id: existing.id });
    else dispatch({ type: "state", fact: { kind, value } });
  };

  /** Certifications cycle: off → I hold it → not sure → off. */
  const cycleCert = (value: string) => {
    const existing = state.facts.find((f) => f.kind === "certification" && f.value === value);
    if (!existing) dispatch({ type: "state", fact: { kind: "certification", value } });
    else if (existing.provenance !== "to_confirm") {
      dispatch({ type: "dropFact", id: existing.id });
      dispatch({ type: "markUnsure", fact: { kind: "certification", value } });
    } else dispatch({ type: "dropFact", id: existing.id });
  };

  /** One-choice steps: replace the answer. */
  const choose = (kind: FactKind, value: string) => {
    for (const f of state.facts.filter((x) => x.kind === kind)) dispatch({ type: "dropFact", id: f.id });
    dispatch({ type: "state", fact: { kind, value } });
  };

  const next = () => {
    dispatch({ type: "advance" });
    setAnswer("");
  };

  return { state, dispatch, step, inPrototype, consent, setConsent, answer, setAnswer, coach, askCoach, toggle, cycleCert, choose, next };
}

type Proto = ReturnType<typeof useInterviewPrototype>;

// ---------------------------------------------------------------- shared bits

function ConsentGate({ p }: { p: Proto }) {
  if (p.consent) return null;
  return (
    <div className="px-consent">
      <p><strong>Before we start:</strong> this interview has an AI coach. Your answers (never your name or contact details) go to our AI provider to write tips and suggested wording. Nothing goes on your resume unless you choose it.</p>
      <button type="button" className="px-primary" onClick={() => p.setConsent(true)}>I&apos;m 18 or older. Start</button>
    </div>
  );
}

function StepInputs({ p, step }: { p: Proto; step: ProtoStep }) {
  const g = TRADE_GUIDANCE[HVAC];
  const has = (kind: FactKind, value: string) => p.state.facts.find((f) => f.kind === kind && f.value === value);
  const chip = (kind: FactKind, value: string, onClick: () => void, label = value) => {
    const fact = has(kind, value);
    const cls = fact ? (fact.provenance === "to_confirm" ? "px-chip px-unsure" : "px-chip px-on") : "px-chip";
    return <button type="button" key={`${kind}:${value}`} className={cls} onClick={onClick}>{label}{fact?.provenance === "to_confirm" ? " (not sure)" : ""}</button>;
  };
  if (step === "trade") {
    return (
      <div className="px-chips">
        {TRADE_TRACKS.map((t) => t === HVAC
          ? chip("trade", t, () => p.choose("trade", t))
          : <button type="button" key={t} className="px-chip" disabled title="First slice: HVAC only">{t}</button>)}
      </div>
    );
  }
  if (step === "experience") {
    return <div className="px-chips">{EXPERIENCE_LEVELS.map((l) => chip("experienceLevel", l, () => p.choose("experienceLevel", l)))}</div>;
  }
  if (step === "skills") {
    return (
      <>
        <p className="px-label">Equipment</p>
        <div className="px-chips">{g.equipmentSystems.map((v) => chip("equipment", v, () => p.toggle("equipment", v)))}</div>
        <p className="px-label">Tools</p>
        <div className="px-chips">{g.tools.map((v) => chip("tool", v, () => p.toggle("tool", v)))}</div>
        <p className="px-label">Skills</p>
        <div className="px-chips">{g.technicalSkills.map((v) => chip("technicalSkill", v, () => p.toggle("technicalSkill", v)))}</div>
        <p className="px-label">Certifications <span>(tap once: I hold it. Tap again: not sure)</span></p>
        <div className="px-chips">{g.certifications.map((v) => chip("certification", v, () => p.cycleCert(v)))}</div>
      </>
    );
  }
  return null;
}

function AnswerBox({ p, step, placeholder }: { p: Proto; step: ProtoStep; placeholder: string }) {
  return (
    <div className="px-answer">
      <textarea value={p.answer} onChange={(e) => p.setAnswer(e.target.value)} placeholder={placeholder} rows={2} />
      <button type="button" className="px-secondary" disabled={!p.consent} onClick={() => {
        if (step === "target-job" && p.answer.trim()) p.dispatch({ type: "state", fact: { kind: "targetTitle", value: p.answer } });
        void p.askCoach(step, p.answer);
      }}>Ask coach</button>
    </div>
  );
}

function CoachBody({ coach }: { coach: Coach | undefined }) {
  if (!coach || coach.status === "idle") return <p className="px-muted">Answer, then tap “Ask coach”.</p>;
  if (coach.status === "loading") return <p className="px-muted">Coach is thinking…</p>;
  if (coach.status === "unavailable") return <p className="px-unavailable">{coach.message}</p>;
  return (
    <>
      <p>{coach.coaching}</p>
      {coach.example ? <p className="px-example"><span>Example only, not your resume:</span> {coach.example}</p> : null}
      {coach.followUp ? <p className="px-follow">{coach.followUp}</p> : null}
    </>
  );
}

function Suggestions({ p }: { p: Proto }) {
  if (!p.state.suggestions.length) return null;
  return (
    <div className="px-suggestions">
      <p className="px-label">Suggested wording, from your own words. Tap to use it:</p>
      {p.state.suggestions.map((s) => (
        <div key={s.id} className="px-suggestion">
          <button type="button" className="px-chip" onClick={() => p.dispatch({ type: "confirmSuggestion", id: s.id })}>+ {s.value}</button>
          <button type="button" className="px-x" aria-label="Dismiss" onClick={() => p.dispatch({ type: "dismissSuggestion", id: s.id })}>×</button>
        </div>
      ))}
    </div>
  );
}

function NextButton({ p }: { p: Proto }) {
  const missing = missingForStep(p.state);
  return <button type="button" className="px-primary" disabled={!p.consent || missing.length > 0} onClick={p.next}>Next</button>;
}

function Done({ p }: { p: Proto }) {
  return (
    <div className="px-done">
      <h2>End of the prototype</h2>
      <p>Work history and contact come next in the real flow. Here is what was recorded:</p>
      <StatePanel p={p} open />
    </div>
  );
}

/** Rule 5 of /prototype: surface the state. */
function StatePanel({ p, open = false }: { p: Proto; open?: boolean }) {
  return (
    <details className="px-state" open={open}>
      <summary>State ({p.state.facts.length} facts, {p.state.suggestions.length} suggestions)</summary>
      <ul>
        {p.state.facts.map((f) => <li key={f.id}><code>{f.kind}</code> {f.value} <em>{f.provenance}</em></li>)}
      </ul>
    </details>
  );
}

// ---------------------------------------------------------------- A: chat thread

export function VariantA() {
  const p = useInterviewPrototype();
  const reached = PROTOTYPE_STEPS.slice(0, PROTOTYPE_STEPS.indexOf(p.step as ProtoStep) + 1);
  useEffect(() => { window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }); }, [p.step, p.coach]);
  return (
    <section className="px-a">
      <ConsentGate p={p} />
      {(p.inPrototype ? reached : PROTOTYPE_STEPS).map((step) => {
        const answers = p.state.facts.filter((f) => (step === "trade" ? f.kind === "trade" : step === "experience" ? f.kind === "experienceLevel" : step === "target-job" ? f.kind === "targetTitle" : !["trade", "experienceLevel", "targetTitle"].includes(f.kind)));
        const current = step === p.step;
        return (
          <div key={step}>
            <div className="px-bubble px-q"><strong>{COPY[step].question}</strong><small>{COPY[step].why}</small></div>
            {answers.length && !current ? <div className="px-bubble px-me">{answers.map((f) => f.value).join(", ")}</div> : null}
            {p.coach[step] ? <div className="px-bubble px-coach"><b>Coach</b><CoachBody coach={p.coach[step]} /></div> : null}
          </div>
        );
      })}
      {p.inPrototype ? (
        <div className="px-tray">
          <StepInputs p={p} step={p.step as ProtoStep} />
          <Suggestions p={p} />
          {p.step === "skills" || p.step === "target-job"
            ? <AnswerBox p={p} step={p.step as ProtoStep} placeholder={p.step === "skills" ? "e.g. I fixed stuff on rooftop units" : "e.g. HVAC service tech"} />
            : <button type="button" className="px-secondary" disabled={!p.consent} onClick={() => void p.askCoach(p.step as ProtoStep, "")}>Ask coach</button>}
          <NextButton p={p} />
        </div>
      ) : <Done p={p} />}
      <StatePanel p={p} />
    </section>
  );
}

// ---------------------------------------------------------------- B: one card per round

export function VariantB() {
  const p = useInterviewPrototype();
  if (!p.inPrototype) return <section className="px-b"><Done p={p} /></section>;
  const step = p.step as ProtoStep;
  const index = PROTOTYPE_STEPS.indexOf(step);
  return (
    <section className="px-b">
      <ConsentGate p={p} />
      <div className="px-dots">{PROTOTYPE_STEPS.map((s, i) => <span key={s} className={i <= index ? "px-dot px-dot-on" : "px-dot"} />)}</div>
      <article className="px-card">
        <p className="px-kicker">{index + 1} of {PROTOTYPE_STEPS.length} · {COPY[step].title}</p>
        <h2>{COPY[step].question}</h2>
        <p className="px-why">Why: {COPY[step].why}</p>
        <StepInputs p={p} step={step} />
        {step === "skills" || step === "target-job"
          ? <AnswerBox p={p} step={step} placeholder={step === "skills" ? "Tell the coach what you did, in your words" : "The job you want"} />
          : null}
        <details className="px-coachfold" open={Boolean(p.coach[step])} onToggle={(e) => {
          if ((e.target as HTMLDetailsElement).open && !p.coach[step]) void p.askCoach(step, p.answer);
        }}>
          <summary>Coach tips</summary>
          <CoachBody coach={p.coach[step]} />
        </details>
        <Suggestions p={p} />
        <div className="px-cardnav">
          <button type="button" className="px-secondary" onClick={() => p.dispatch({ type: "back" })} disabled={index === 0}>Back</button>
          <NextButton p={p} />
        </div>
      </article>
      <StatePanel p={p} />
    </section>
  );
}

// ---------------------------------------------------------------- C: steps + coach panel

export function VariantC() {
  const p = useInterviewPrototype();
  const step = p.step as ProtoStep;
  const index = PROTOTYPE_STEPS.indexOf(step);
  const [sheetOpen, setSheetOpen] = useState(true);
  // The coach panel follows the step: it asks once the step has its first answer.
  const answered = p.inPrototype && missingForStep(p.state).length === 0;
  useEffect(() => {
    if (p.consent && answered && !p.coach[step]) void p.askCoach(step, "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.consent, step, answered]);
  return (
    <section className="px-c">
      <ConsentGate p={p} />
      <nav className="px-tabs">
        {PROTOTYPE_STEPS.map((s, i) => <span key={s} className={i === index ? "px-tab px-tab-on" : i < index ? "px-tab px-tab-done" : "px-tab"}>{i < index ? "✓ " : ""}{COPY[s].title}</span>)}
      </nav>
      {p.inPrototype ? (
        <div className="px-form">
          <h2>{COPY[step].question}</h2>
          <p className="px-why">{COPY[step].why}</p>
          <StepInputs p={p} step={step} />
          {step === "skills" || step === "target-job"
            ? <AnswerBox p={p} step={step} placeholder={step === "skills" ? "What did you do with them?" : "Job title you want"} />
            : null}
          <NextButton p={p} />
        </div>
      ) : <Done p={p} />}
      <StatePanel p={p} />
      {p.inPrototype ? (
        <aside className={sheetOpen ? "px-sheet px-sheet-open" : "px-sheet"}>
          <button type="button" className="px-sheet-handle" onClick={() => setSheetOpen(!sheetOpen)}>
            Coach {p.state.suggestions.length ? `· ${p.state.suggestions.length} suggestion${p.state.suggestions.length > 1 ? "s" : ""}` : ""} {sheetOpen ? "▾" : "▴"}
          </button>
          {sheetOpen ? <div className="px-sheet-body"><CoachBody coach={p.coach[step]} /><Suggestions p={p} /></div> : null}
        </aside>
      ) : null}
    </section>
  );
}

// ---------------------------------------------------------------- switcher

const VARIANTS = { A: { name: "Chat thread", C: VariantA }, B: { name: "One card per round", C: VariantB }, C: { name: "Steps + coach panel", C: VariantC } } as const;
type Key = keyof typeof VARIANTS;
const KEYS = Object.keys(VARIANTS) as Key[];

export function InterviewPrototype({ variant }: { variant: string }) {
  const current: Key = (KEYS as string[]).includes(variant) ? variant as Key : "A";
  const go = (by: 1 | -1) => {
    const nextKey = KEYS[(KEYS.indexOf(current) + by + KEYS.length) % KEYS.length];
    const url = new URL(window.location.href);
    url.searchParams.set("variant", nextKey);
    window.location.assign(url.toString());
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, [contenteditable]")) return;
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const Variant = VARIANTS[current].C;
  return (
    <>
      <Variant />
      <div className="px-switcher" role="toolbar" aria-label="Prototype variant">
        <button type="button" onClick={() => go(-1)} aria-label="Previous variant">←</button>
        <span>PROTOTYPE {current} ({VARIANTS[current].name})</span>
        <button type="button" onClick={() => go(1)} aria-label="Next variant">→</button>
      </div>
    </>
  );
}
