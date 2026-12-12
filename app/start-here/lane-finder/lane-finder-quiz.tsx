"use client";

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { trackJourneyEvent } from "../../meta-pixel";
import platform from "../../platform/platform.module.css";

export type QuizQuestion = { id: string; prompt: string; options: readonly string[] };

const STORAGE_KEY = "tradehustl3_lane_finder_v1";
const SKIPPED = "x";

type Saved = { answers: (number | null)[]; index: number };

/*
 * Progress store: this browser only. localStorage keeps it across a closed tab
 * or a dropped connection; the in-memory copy covers private browsing or
 * blocked storage, where the quiz still works but won't resume.
 */
let memoryCopy: string | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readRaw(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? memoryCopy ?? "";
  } catch {
    return memoryCopy ?? "";
  }
}

function writeSaved(saved: Saved | null) {
  memoryCopy = saved ? JSON.stringify(saved) : null;
  try {
    if (memoryCopy) window.localStorage.setItem(STORAGE_KEY, memoryCopy);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage blocked: the in-memory copy is enough for this visit.
  }
  listeners.forEach((listener) => listener());
}

function parseSaved(raw: string, count: number): Saved {
  const empty: Saved = { answers: Array.from({ length: count }, () => null), index: 0 };
  if (!raw) return empty;
  try {
    const parsed = JSON.parse(raw) as Partial<Saved>;
    if (!Array.isArray(parsed.answers) || parsed.answers.length !== count || typeof parsed.index !== "number") return empty;
    const answers = parsed.answers.map((answer) => (typeof answer === "number" && Number.isInteger(answer) && answer >= 0 ? answer : null));
    return { answers, index: Math.min(Math.max(0, Math.floor(parsed.index)), count - 1) };
  } catch {
    return empty;
  }
}

const noopSubscribe = () => () => {};

/**
 * The lane finder form.
 *
 * Without JavaScript (or before it loads) every question is shown in one GET
 * form, so the quiz works on any phone. Once hydrated it shows one question per
 * screen and keeps progress in this browser only, so a dropped connection or a
 * closed tab picks up where the visitor left off. Answers are never sent
 * anywhere except as the ?a= value of the results page request.
 */
export function LaneFinderQuiz({ questions, action, minAnswered }: { questions: readonly QuizQuestion[]; action: string; minAnswered: number }) {
  const enhanced = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const raw = useSyncExternalStore(subscribe, readRaw, () => "");
  const { answers, index } = useMemo(() => parseSaved(raw, questions.length), [raw, questions.length]);
  const headingRef = useRef<HTMLLegendElement>(null);

  const answered = answers.filter((answer) => answer !== null).length;
  const isLast = index === questions.length - 1;

  function choose(questionIndex: number, option: number) {
    if (answers.every((answer) => answer === null)) trackJourneyEvent("lane_finder_start", { journey_id: "lane_finder" });
    const next = [...answers];
    next[questionIndex] = option;
    writeSaved({ answers: next, index });
  }

  function go(nextIndex: number) {
    writeSaved({ answers, index: nextIndex });
    // Move focus to the new question so keyboard and screen-reader users land on it.
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  function finish() {
    const encoded = answers.map((answer) => (answer === null ? SKIPPED : String(answer))).join("");
    // Progress stays saved until the results load, so a dropped request loses nothing.
    window.location.assign(`${action}?a=${encoded}&done=1`);
  }

  if (!enhanced) {
    return (
      <form className={platform.quiz} method="get" action={action}>
        {questions.map((question, questionIndex) => (
          <fieldset key={question.id} className={platform.question}>
            <legend>
              <span className={platform.questionCount}>Question {questionIndex + 1} of {questions.length}</span>
              {question.prompt}
            </legend>
            {question.options.map((label, option) => (
              <label key={label} className={platform.option}>
                <input type="radio" name={`q${questionIndex}`} value={option} />
                {label}
              </label>
            ))}
          </fieldset>
        ))}
        <input type="hidden" name="done" value="1" />
        <div className={platform.quizActions}>
          <button className={platform.button} type="submit">See my lanes</button>
        </div>
      </form>
    );
  }

  const question = questions[index];
  const current = answers[index];

  return (
    <div className={platform.quiz}>
      <div
        className={platform.progress}
        role="progressbar"
        aria-label="Lane finder progress"
        aria-valuemin={0}
        aria-valuemax={questions.length}
        aria-valuenow={index + 1}
        aria-valuetext={`Question ${index + 1} of ${questions.length}`}
      >
        <span style={{ width: `${((index + 1) / questions.length) * 100}%` }} />
      </div>
      <fieldset className={platform.question}>
        <legend ref={headingRef} tabIndex={-1}>
          <span className={platform.questionCount}>Question {index + 1} of {questions.length}</span>
          {question.prompt}
        </legend>
        {question.options.map((label, option) => (
          <label key={label} className={platform.option}>
            <input type="radio" name={`q${index}`} value={option} checked={current === option} onChange={() => choose(index, option)} />
            {label}
          </label>
        ))}
      </fieldset>
      <div className={platform.quizActions}>
        {index > 0 ? (
          <button className={`${platform.button} ${platform.buttonGhost}`} type="button" onClick={() => go(index - 1)}>Back</button>
        ) : null}
        {isLast ? (
          <button className={platform.button} type="button" onClick={finish} disabled={answered < minAnswered}>See my lanes</button>
        ) : (
          <button className={platform.button} type="button" onClick={() => go(index + 1)}>{current === null ? "Skip" : "Next"}</button>
        )}
      </div>
      {isLast && answered < minAnswered ? (
        <p className={platform.note} role="status">Answer at least {minAnswered} questions to see your lanes. You&apos;ve answered {answered}.</p>
      ) : null}
    </div>
  );
}

/** Clears saved progress once results are on screen, and counts one completion. */
export function LaneFinderComplete({ families, count, clearDone }: { families: string; count: number; clearDone: boolean }) {
  useEffect(() => {
    writeSaved(null);
    if (!clearDone) return;
    trackJourneyEvent("lane_finder_complete", { journey_id: "lane_finder", result_families: families, result_count: String(count) });
    // Drop done=1 so a saved or shared results link doesn't count as another completion.
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("done");
      window.history.replaceState(window.history.state, "", url.toString());
    } catch {
      // Older browsers: leaving the parameter is harmless.
    }
  }, [families, count, clearDone]);
  return null;
}
