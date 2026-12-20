/**
 * The Suggestion check (ADR-0004, spec #454). The Coach may offer wording, but a
 * Suggestion is shown only when every Resume fact in it already came from the
 * Customer: their typed or tapped answers, confirmed facts and tapped duty types.
 */
import { MONTH_SOURCE } from "./resume-dates";
import { EDUCATION_EVIDENCE_RE } from "./resume-extraction-coverage";
import { TRADE_GUIDANCE } from "../app/resume-builder/trade-content";
import { CREDENTIAL_WORDS, ROLE_NOUNS, TRADE_ACRONYMS, credentialMentionSupportedByStatements, normalized, unsupportedCredentialPhrases } from "./resume-quality";

export type SuggestionRejection = "added_credential" | "added_date" | "added_education" | "added_employer" | "added_job_title" | "added_number" | "added_tool"
  | "unsupported_word";

const MONTH = new RegExp(`^${MONTH_SOURCE}$`);
const YEAR = /^(?:19|20)\d{2}$/;

export type SuggestionCheck = { ok: true } | { ok: false; reason: SuggestionRejection; term: string };

function tokens(value: string): string[] {
  return normalized(value).split(" ").filter(Boolean);
}

/** "Compressors" and "compressor" are the same word for this check. */
function singular(token: string): string {
  return token.length > 3 && token.endsWith("s") && !token.endsWith("ss") ? token.slice(0, -1) : token;
}

function containsPhrase(text: string[], phrase: string[]): boolean {
  return text.some((_, start) => phrase.every((word, offset) => text[start + offset] !== undefined && singular(text[start + offset]) === singular(word)));
}

/** Word stem, so "serviced", "servicing" and "service" match. */
function stem(token: string): string {
  const word = singular(token);
  return (word.length > 4 ? word.replace(/(?:ing|ed|es|e)$/, "") : word).slice(0, 6);
}

/** Joining words, which state no fact. */
const JOINING_WORDS = new Set([
  "a", "an", "the", "and", "or", "of", "on", "in", "at", "to", "for", "with", "by", "from", "as", "into", "onto", "per", "under", "across", "including",
]);

/**
 * Generic verbs that say work was done without naming a duty. Specific duty
 * verbs (diagnosed, installed, inspected, maintained…) are claims and must come
 * from the Customer's words or a duty type they tapped.
 */
const GENERIC_VERBS = new Set(["fix", "repair", "work", "help", "assist", "support", "perform", "handle", "complete"].map(stem));

/** Every tool and piece of equipment in the trade catalog, across all trades. */
const CATALOG_TOOLS: string[][] = Object.values(TRADE_GUIDANCE)
  .flatMap((trade) => [...trade.tools, ...trade.equipmentSystems])
  .flatMap((item) => item.split("/"))
  .map(tokens)
  .filter((phrase) => phrase.length > 0);

/**
 * Capitalised names after the first word ("for Polar Air Services LLC"). Any
 * name the Customer didn't give is treated as an added employer.
 */
function namesIn(suggestion: string): string[] {
  const names: string[][] = [];
  let run: string[] = [];
  suggestion.split(/\s+/).forEach((raw, index) => {
    const word = raw.replace(/^[^A-Za-z0-9&]+|[^A-Za-z0-9&]+$/g, "");
    if (index > 0 && /^[A-Z]/.test(word)) {
      run.push(word);
      return;
    }
    if (run.length) names.push(run);
    run = [];
  });
  if (run.length) names.push(run);
  return names.map((name) => name.join(" "));
}

/**
 * Accepts a Suggestion only when it adds no Resume fact. `evidence` is what the
 * Customer gave: Customer-stated and Customer-confirmed facts, tapped duty types
 * and their trade. To-confirm items are not evidence. The specific rules run
 * first so the reason names the fact type; the last rule rejects any other word
 * that is not the Customer's, a joining word or a generic verb. A rejected
 * Suggestion is never shown. `term` may echo Customer-adjacent text: return it to
 * the caller, never log it (log `reason` only).
 *
 * Known strictness: "may" counts as a month, and a brand name reads as an
 * employer. Both reject rather than accept, which is the safe direction.
 */
export function checkSuggestion(evidence: readonly string[], suggestion: string): SuggestionCheck {
  const words = tokens(suggestion);
  const evidenceWords = evidence.map(tokens);
  const givenWords = new Set(evidenceWords.flat().flatMap((word) => [word, singular(word)]));
  const givenStems = new Set(evidenceWords.flat().map(stem));
  const givenText = evidenceWords.map((item) => ` ${item.join(" ")} `);
  const given = (phrase: string[]) => evidenceWords.some((item) => containsPhrase(item, phrase));
  const reject = (reason: SuggestionRejection, term: string): SuggestionCheck => ({ ok: false, reason, term });

  // Credentials first: "OSHA 30" is a credential claim before it is a number.
  const credential = unsupportedCredentialPhrases(suggestion, evidence)[0];
  if (credential) return reject("added_credential", credential);
  if (!credentialMentionSupportedByStatements(suggestion, evidence)) {
    return reject("added_credential", words.find((word) => CREDENTIAL_WORDS.has(word)) ?? "");
  }

  const tool = CATALOG_TOOLS.find((phrase) => containsPhrase(words, phrase) && !given(phrase))
    ?? words.filter((word) => TRADE_ACRONYMS.has(word)).map((word) => [word]).find((phrase) => !given(phrase));
  if (tool) {
    const start = words.findIndex((_, index) => containsPhrase(words.slice(index, index + tool.length), tool));
    return reject("added_tool", words.slice(start, start + tool.length).join(" "));
  }

  const education = suggestion.match(EDUCATION_EVIDENCE_RE)?.[0].toLowerCase();
  if (education && !givenText.some((item) => item.includes(` ${normalized(education)} `))) return reject("added_education", education);

  const added = words.filter((word) => !givenWords.has(word) && !givenWords.has(singular(word)));
  const title = added.find((word) => ROLE_NOUNS.includes(singular(word)));
  if (title) return reject("added_job_title", title);
  // A month is never inferred, and a year is a date before it is a number.
  const date = added.find((word) => YEAR.test(word) || MONTH.test(word));
  if (date) return reject("added_date", date);
  const number = added.find((word) => /^\d+$/.test(word));
  if (number) return reject("added_number", number);

  const employer = namesIn(suggestion).find((name) => !givenText.some((item) => item.includes(` ${normalized(name)} `)));
  if (employer) return reject("added_employer", employer);

  const unsupported = words.find((word) => !JOINING_WORDS.has(word) && !GENERIC_VERBS.has(stem(word)) && !givenStems.has(stem(word)));
  if (unsupported) return reject("unsupported_word", unsupported);
  return { ok: true };
}
