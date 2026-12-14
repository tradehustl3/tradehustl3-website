"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { brandText } from "../brand-text";
import { HELP_FALLBACK, HELP_QUICK_PICKS, helpEntry, type HelpEntry, type HelpLink } from "./knowledge-base";
import { HELP_QUERY_MAX_LENGTH, searchHelp } from "./help-search";
import { isHelpBotHiddenOn } from "./visibility";
import styles from "./help-bot.module.css";

type AnalyticsWindow = Window & {
  gtag?: (command: "event", eventName: string, parameters?: Record<string, string>) => void;
};

/** Counts only which topic was used. The visitor's typed text is never sent. */
function trackHelp(action: string, topic: string) {
  (window as AnalyticsWindow).gtag?.("event", "help_bot", { help_action: action, help_topic: topic });
}

type Turn =
  | { kind: "asked"; text: string }
  | { kind: "answer"; entry: HelpEntry; related: HelpEntry[] }
  | { kind: "fallback" };

function AnswerLinks({ links, topic }: { links: readonly HelpLink[]; topic: string }) {
  return (
    <ul className={styles.links}>
      {links.map((link) => {
        const external = /^https?:\/\//.test(link.href);
        const isMail = link.href.startsWith("mailto:");
        const tracking = { "data-cta": `help-bot-${topic}`, "data-cta-location": "help_bot" };
        return (
          <li key={link.href}>
            {external || isMail ? (
              <a href={link.href} {...(external ? { rel: "noopener", target: "_blank" } : {})} {...tracking}>
                {link.label}
                {external ? <span className={styles.srOnly}> (opens Amazon in a new tab)</span> : null}
              </a>
            ) : (
              <Link href={link.href} {...tracking}>{link.label}</Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function HelpBot() {
  const pathname = usePathname();
  // The panel remembers the page it was opened on, so moving to another page closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn !== null && openOn === pathname;
  const [turns, setTurns] = useState<Turn[]>([]);
  const [query, setQuery] = useState("");
  const panelId = useId();
  const titleId = useId();
  const inputId = useId();
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setOpenOn(null);
    const trigger = document.getElementById("homepage-help");
    if (trigger && trigger.getBoundingClientRect().bottom > 0) trigger.focus();
    else launcherRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>("[data-help-autofocus]")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [turns]);

  useEffect(() => {
    if (pathname !== "/") return;
    const trigger = document.getElementById("homepage-help");
    const launcher = launcherRef.current;
    const sync = () => {
      if (launcher && trigger) launcher.style.display = !open && trigger.getBoundingClientRect().bottom > 0 ? "none" : "";
    };
    sync();
    const observer = trigger && typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(sync) : null;
    if (trigger) observer?.observe(trigger);
    const show = () => {
      trackHelp("open", "homepage");
      setOpenOn(pathname);
    };
    window.addEventListener("th3:help", show);
    return () => {
      observer?.disconnect();
      if (launcher) launcher.style.display = "";
      window.removeEventListener("th3:help", show);
    };
  }, [pathname, open]);

  if (isHelpBotHiddenOn(pathname)) return null;

  // Keeps the last few exchanges so the panel never grows without limit.
  const addTurns = (...added: Turn[]) => setTurns((previous) => [...previous, ...added].slice(-12));

  const showEntry = (entry: HelpEntry, asked: string, related: HelpEntry[] = []) => {
    addTurns({ kind: "asked", text: asked }, { kind: "answer", entry, related });
  };

  const pick = (entryId: string, label: string) => {
    const entry = helpEntry(entryId);
    if (!entry) return;
    trackHelp("quick_pick", entry.id);
    showEntry(entry, label);
  };

  const ask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = query.trim().slice(0, HELP_QUERY_MAX_LENGTH);
    if (!text) return;
    setQuery("");
    const [best, ...rest] = searchHelp(text);
    if (!best) {
      trackHelp("no_match", "none");
      addTurns({ kind: "asked", text }, { kind: "fallback" });
      return;
    }
    trackHelp("typed_match", best.entry.id);
    showEntry(best.entry, text, rest.map((match) => match.entry));
  };

  const toggle = () => {
    if (open) {
      setOpenOn(null);
      return;
    }
    trackHelp("open", "launcher");
    setOpenOn(pathname);
  };

  return (
    <div className={styles.root} data-floating-help="">
      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          className={styles.panel}
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
        >
          <header className={styles.header}>
            <span className={styles.avatar} aria-hidden="true">
              <Image src="/optimized/hustl3-bot-v1.webp" alt="" width={44} height={72} />
            </span>
            <div>
              <h2 id={titleId} className={styles.title}><i className="brand-hustl3">HUSTL3</i> BOT</h2>
              <p className={styles.subtitle}>Quick answers about the book, the Resume Builder and the site.</p>
            </div>
            <button type="button" className={styles.close} onClick={close} aria-label="Close HUSTL3 BOT">
              <span aria-hidden="true">×</span>
            </button>
          </header>

          <div ref={logRef} className={styles.log} aria-live="polite">
            <div className={styles.bot}>
              <p>{brandText("What can I help you find? Pick one, or type a question below.")}</p>
              <ul className={styles.picks}>
                {HELP_QUICK_PICKS.map((quick, index) => (
                  <li key={quick.entryId}>
                    <button
                      type="button"
                      onClick={() => pick(quick.entryId, quick.label)}
                      {...(index === 0 ? { "data-help-autofocus": "" } : {})}
                    >
                      {quick.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {turns.map((turn, index) => {
              if (turn.kind === "asked") {
                return <p key={index} className={styles.asked}><span className={styles.srOnly}>You asked: </span>{turn.text}</p>;
              }
              if (turn.kind === "fallback") {
                return (
                  <div key={index} className={styles.bot}>
                    <p>{HELP_FALLBACK.answer}</p>
                    <AnswerLinks links={HELP_FALLBACK.links} topic="fallback" />
                  </div>
                );
              }
              return (
                <div key={index} className={styles.bot}>
                  <p className={styles.answerQuestion}>{brandText(turn.entry.question)}</p>
                  <p>{brandText(turn.entry.answer)}</p>
                  <AnswerLinks links={turn.entry.links} topic={turn.entry.id} />
                  {turn.related.length ? (
                    <div className={styles.related}>
                      <p>Related:</p>
                      <ul className={styles.picks}>
                        {turn.related.map((entry) => (
                          <li key={entry.id}>
                            <button type="button" onClick={() => pick(entry.id, entry.question)}>{brandText(entry.question)}</button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          <form className={styles.form} onSubmit={ask}>
            <label htmlFor={inputId} className={styles.srOnly}>Type your question</label>
            <input
              id={inputId}
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              maxLength={HELP_QUERY_MAX_LENGTH}
              placeholder="Type your question"
              autoComplete="off"
              enterKeyHint="send"
            />
            <button type="submit">Ask</button>
          </form>
          <p className={styles.note}>
            Answers come from our <Link href="/help">help page</Link>. Please don&apos;t type personal or payment details.
          </p>
        </div>
      ) : null}

      <button
        ref={launcherRef}
        type="button"
        className={styles.launcher}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={open ? "Close HUSTL3 BOT" : "Open HUSTL3 BOT help"}
        onClick={toggle}
      >
        <span className={styles.launcherAvatar} aria-hidden="true">
          <Image src="/optimized/hustl3-bot-v1.webp" alt="" width={44} height={72} />
        </span>
        <span className={styles.launcherText} aria-hidden="true">{open ? "Close" : "Need help?"}</span>
      </button>
    </div>
  );
}
