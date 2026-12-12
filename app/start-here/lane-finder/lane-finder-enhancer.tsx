"use client";

import { useEffect } from "react";
import { trackLaneFinderEvent } from "../../meta-pixel";
import { LANE_FINDER_PATH } from "../paths";
import { LANE_QUESTIONS, LANE_STORAGE_KEY, UNANSWERED } from "./lane-finder-data";

/** Saved answers older than this are ignored and cleared. */
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const STARTED_KEY = "tradehustl3_lane_finder_started";

type Saved = { code: string; savedAt: number };

function readSaved(): Saved | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(LANE_STORAGE_KEY) ?? "null") as Saved | null;
    if (!saved || typeof saved.code !== "string" || typeof saved.savedAt !== "number") return null;
    if (Date.now() - saved.savedAt > MAX_AGE_MS) {
      window.localStorage.removeItem(LANE_STORAGE_KEY);
      return null;
    }
    return saved;
  } catch {
    return null;
  }
}

function writeSaved(code: string) {
  try {
    window.localStorage.setItem(LANE_STORAGE_KEY, JSON.stringify({ code, savedAt: Date.now() } satisfies Saved));
  } catch {
    // Private browsing or full storage: the finder still works, it just can't resume.
  }
}

function formCode(form: HTMLFormElement): string {
  const data = new FormData(form);
  return LANE_QUESTIONS.map((question) => String(data.get(question.id) ?? UNANSWERED)).join("");
}

function applyCode(form: HTMLFormElement, code: string): boolean {
  let applied = false;
  LANE_QUESTIONS.forEach((question, index) => {
    const value = code[index];
    if (!value || value === UNANSWERED) return;
    const input = form.querySelector<HTMLInputElement>(`input[name="${question.id}"][value="${CSS.escape(value)}"]`);
    if (input) {
      input.checked = true;
      applied = true;
    }
  });
  return applied;
}

/**
 * Progressive enhancement for the server-rendered lane finder. Without
 * JavaScript the form still submits (GET) and the results still render.
 * This adds: resume after the tab closes (answers in localStorage only),
 * a short shareable address, a copy button, and three analytics events
 * that carry no answers.
 */
export function LaneFinderEnhancer({ started, complete, code, families }: { started: boolean; complete: boolean; code: string; families: readonly string[] }) {
  useEffect(() => {
    const form = document.getElementById("lane-finder-form");
    if (!(form instanceof HTMLFormElement)) return;
    const restoredNotice = form.querySelector<HTMLElement>("[data-lane-restored]");

    if (started) {
      writeSaved(code);
    } else {
      const saved = readSaved();
      if (saved && applyCode(form, saved.code) && restoredNotice) restoredNotice.hidden = false;
    }

    if (complete) {
      // Replace the long q1=..&q10=.. address with the short share form.
      const shortUrl = `${LANE_FINDER_PATH}?a=${code}${window.location.hash}`;
      if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== shortUrl) {
        window.history.replaceState(window.history.state, "", shortUrl);
      }
      trackLaneFinderEvent("lane_finder_complete", { families });
      document.getElementById("results")?.focus({ preventScroll: true });
    }

    const onChange = () => {
      writeSaved(formCode(form));
      try {
        if (window.sessionStorage.getItem(STARTED_KEY)) return;
        window.sessionStorage.setItem(STARTED_KEY, "1");
      } catch {
        // Without session storage the start event may repeat; that's acceptable.
      }
      trackLaneFinderEvent("lane_finder_start");
    };
    form.addEventListener("change", onChange);

    const reset = form.querySelector<HTMLButtonElement>("[data-lane-reset]");
    const onReset = () => {
      try {
        window.localStorage.removeItem(LANE_STORAGE_KEY);
      } catch {
        // Nothing saved to clear.
      }
      form.reset();
      form.querySelectorAll<HTMLInputElement>("input[type=radio]").forEach((input) => { input.checked = false; });
      if (restoredNotice) restoredNotice.hidden = true;
      form.querySelector<HTMLInputElement>("input[type=radio]")?.focus();
    };
    reset?.addEventListener("click", onReset);

    const share = document.querySelector<HTMLButtonElement>("[data-lane-share]");
    const shareStatus = document.querySelector<HTMLElement>("[data-lane-share-status]");
    const shareInput = document.getElementById("lane-share-url");
    const onShare = async () => {
      const url = shareInput instanceof HTMLInputElement ? shareInput.value : window.location.href;
      try {
        await navigator.clipboard.writeText(url);
        if (shareStatus) shareStatus.textContent = "Link copied. Paste it into a text or email.";
      } catch {
        if (shareInput instanceof HTMLInputElement) shareInput.select();
        if (shareStatus) shareStatus.textContent = "Select the link above and copy it.";
      }
      trackLaneFinderEvent("lane_finder_share", { families });
    };
    if (share && "clipboard" in navigator) {
      share.hidden = false;
      share.addEventListener("click", onShare);
    }

    return () => {
      form.removeEventListener("change", onChange);
      reset?.removeEventListener("click", onReset);
      share?.removeEventListener("click", onShare);
    };
  }, [started, complete, code, families]);

  return null;
}
