"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import styles from "../../resources/resources.module.css";
import { SITE_URL } from "../../site";
import { LANE_FINDER_PATH, START_HERE_PATH, startPathHref } from "../paths";
import plan from "../plan.module.css";
import {
  clearLaneAnswers, encodeLaneAnswers, LANE_QUESTIONS, parseLaneAnswers,
  readLaneAnswers, saveLaneAnswers, suggestLanes, unansweredQuestions, type LaneAnswers,
} from "./lane-finder-data";

type Family = { slug: string; name: string; description: string; guideHref?: string; pathwayHref?: string };
const EMPTY = parseLaneAnswers({});

export function LaneFinder({ families }: { families: Record<string, Family> }) {
  const [answers, setAnswers] = useState<LaneAnswers>(EMPTY);
  const [result, setResult] = useState<LaneAnswers | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [restored, setRestored] = useState(false);
  const [ready, setReady] = useState(false);
  const [shareStatus, setShareStatus] = useState("");
  const focusResults = useRef(false);

  useEffect(() => {
    function openSharedOrSaved() {
      const url = new URL(window.location.href);
      if (url.hash.startsWith("#answers=")) {
        const candidate = parseLaneAnswers({ a: url.hash.slice("#answers=".length) });
        // Never leave a share code in the active document's URL once read.
        window.history.replaceState(window.history.state, "", url.pathname + url.search);
        if (unansweredQuestions(candidate).length === 0) {
          focusResults.current = true;
          setAnswers(candidate);
          setResult(candidate);
          saveLaneAnswers(candidate);
        }
      } else {
        const saved = readLaneAnswers();
        if (saved) {
          setAnswers(saved);
          setRestored(true);
        }
      }
      setReady(true);
    }
    openSharedOrSaved();
    window.addEventListener("hashchange", openSharedOrSaved);
    return () => window.removeEventListener("hashchange", openSharedOrSaved);
  }, []);

  useEffect(() => {
    if (!result || !focusResults.current) return;
    focusResults.current = false;
    document.getElementById("results")?.focus();
  }, [result]);

  const missing = submitted ? unansweredQuestions(answers) : [];
  const missingIds = new Set(missing.map((question) => question.id));
  const complete = result !== null;
  const suggestions = result ? suggestLanes(result) : [];
  const shareUrl = result ? `${SITE_URL}${LANE_FINDER_PATH}#answers=${encodeLaneAnswers(result)}` : "";

  function choose(index: number, value: string) {
    const next = answers.map((previous, i) => i === index ? value : previous);
    setAnswers(next);
    saveLaneAnswers(next);
  }

  function calculate() {
    setSubmitted(true);
    setShareStatus("");
    if (unansweredQuestions(answers).length) {
      const next = unansweredQuestions(answers)[0];
      document.getElementsByName(next.id)[0]?.focus();
      return;
    }
    focusResults.current = true;
    if (result === answers) {
      focusResults.current = false;
      document.getElementById("results")?.focus();
    } else setResult(answers);
  }

  function reset() {
    clearLaneAnswers();
    setResult(null);
    setAnswers(EMPTY);
    setRestored(false);
    setSubmitted(false);
    setShareStatus("");
    document.getElementsByName(LANE_QUESTIONS[0].id)[0]?.focus();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareStatus("Link copied. Paste it into a text or email.");
    } catch {
      const input = document.getElementById("lane-share-url");
      if (input instanceof HTMLInputElement) input.select();
      setShareStatus("Select the link above and copy it.");
    }
  }

  return (
    <>
        {complete ? (
          <section id="results" className={plan.finder} aria-labelledby="results-title" tabIndex={-1}>
            <h2 id="results-title" className={styles.h2}>Trade families to look at</h2>
            <p className={styles.body}>These are suggestions from your answers, not a test or a promise. Use them as a starting point, then read about each one.</p>
            <ol className={plan.results}>
              {suggestions.map((suggestion, index) => {
                const family = families[suggestion.family];
                if (!family) return null;
                const links = [
                  { label: "Job titles in this family", href: `/resume-examples#${family.slug}` },
                  { label: "Credentials for this trade", href: `/resources/certifications#trade-${family.slug}` },
                  ...(family.pathwayHref ? [{ label: "Walk the full career path", href: family.pathwayHref }] : []),
                  ...(family.guideHref ? [{ label: "Trade resume guide", href: family.guideHref }] : []),
                ];
                return (
                  <li key={family.slug} className={plan.result}>
                    <span className={plan.offerLabel}>SUGGESTION {index + 1}</span>
                    <h3>{family.name}</h3>
                    <p>{family.description}</p>
                    <p><strong>Why it came up:</strong></p>
                    <ul className={plan.reasons}>
                      {suggestion.reasons.map((reason) => (
                        <li key={reason.question}>You answered &ldquo;{reason.answer}&rdquo; to &ldquo;{reason.question}&rdquo;</li>
                      ))}
                    </ul>
                    <div className={plan.resultLinks}>
                      {links.map((link) => (
                        <Link key={link.href} href={link.href}>
                          {link.label} →
                        </Link>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ol>

            <div className={plan.share}>
              <p><strong>Send these results to a parent or counselor.</strong> The link holds your answers, so it opens this same page. It has no name or contact details.</p>
              <div className={plan.shareRow}>
                <label className={plan.srOnly} htmlFor="lane-share-url">Results link</label>
                <input id="lane-share-url" className={plan.shareUrl} type="url" readOnly value={shareUrl} />
                <button type="button" className={plan.shareButton} onClick={copyLink}>Copy link</button>
              </div>
              <p aria-live="polite">{shareStatus}</p>
            </div>

            <p className={styles.body}>
              Next: <Link className={styles.textLink} href={startPathHref("in-school")}>a free plan for students</Link> or{" "}
              <Link className={styles.textLink} href={startPathHref("changing-careers")}>a free plan for career changers</Link>.
            </p>
            <h2 className={styles.h2}>Change your answers</h2>
          </section>
        ) : null}

        <section className={plan.finder} aria-label="Lane finder questions">
          {complete ? null : <h2 className={styles.h2}>Your 10 questions</h2>}
          <p className={plan.privacyNote}>
            The quiz scores your answers on this device without submitting them. Your browser can remember them for up to 30 days. If you copy a results link, anyone with that link can see your answers.
          </p>
          {restored ? <p className={plan.notice}>We picked up where you left off.</p> : null}
          <noscript><p className={plan.notice}>This quiz needs JavaScript to score answers on your device. You can still <a href={START_HERE_PATH}>browse the free career plans</a>.</p></noscript>
          {missing.length ? (
            <p className={`${plan.notice} ${plan.noticeError}`} role="alert">
              Answer {missing.length === 1 ? "one more question" : `${missing.length} more questions`} to see your results: {missing.map((question) => `question ${LANE_QUESTIONS.indexOf(question) + 1}`).join(", ")}.
            </p>
          ) : null}

          {LANE_QUESTIONS.map((question, index) => (
            <fieldset key={question.id} className={plan.question} data-missing={missingIds.has(question.id) || undefined}>
              <legend>
                <span className={plan.questionNumber}>QUESTION {index + 1} OF {LANE_QUESTIONS.length}</span>
                {question.prompt}
              </legend>
              {question.options.map((option) => (
                <label key={option.id} className={plan.choice}>
                  <input type="radio" name={question.id} value={option.id} disabled={!ready} checked={answers[index] === option.id} onChange={() => choose(index, option.id)} />
                  <span>{option.label}</span>
                </label>
              ))}
            </fieldset>
          ))}

          <div className={plan.finderActions}>
            <button type="button" disabled={!ready} onClick={calculate} className={`${styles.primaryCta} ${plan.submit}`}>{complete ? "Update my results" : "See my trade lanes"} <span aria-hidden="true">→</span></button>
            <button type="button" disabled={!ready} className={styles.textLink} onClick={reset}>Start over</button>
            <Link className={styles.textLink} href={START_HERE_PATH}>Back to Start Here</Link>
          </div>
          <p className={plan.privacyNote}>
            How it works: each answer adds points to the trade families it fits, and the families with the most points are shown. The points are TRADE HUSTL3 career advice.
            How people usually get started in a trade follows the U.S. Bureau of Labor Statistics descriptions on our trade pages.
          </p>
        </section>
    </>
  );
}
