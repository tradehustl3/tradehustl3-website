/**
 * Local question matching for the HUSTL3 BOT.
 *
 * Runs entirely in the visitor's browser against the fixed knowledge base: no
 * network call, no model, nothing typed is stored or sent. The bot can only
 * ever show an approved answer from `knowledge-base.ts` or the fallback.
 */
import { HELP_ENTRIES, type HelpEntry } from "./knowledge-base";

/** Longest question the bot reads. Anything past this is ignored. */
export const HELP_QUERY_MAX_LENGTH = 200;

/** A match needs at least this score to be shown as an answer. */
export const HELP_MATCH_THRESHOLD = 2;

const STOPWORDS = new Set([
  "a", "an", "the", "is", "are", "was", "be", "do", "does", "did", "i", "im", "me", "my", "you", "your", "we", "us",
  "to", "of", "for", "and", "or", "can", "could", "it", "its", "in", "on", "at", "with", "what", "whats", "how", "when",
  "where", "why", "which", "who", "this", "that", "there", "any", "have", "has", "if", "so", "just", "get", "got",
  "want", "need", "please", "hi", "hello", "hey", "about", "from", "will", "would", "should", "much", "many", "some",
  "one", "out", "up", "by", "as", "not", "no", "yes",
]);

export function normalizeHelpText(text: string): string {
  return text
    .slice(0, HELP_QUERY_MAX_LENGTH)
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/'/g, "")
    .replace(/[^a-z0-9.$ ]+/g, " ")
    .replace(/(^|\s)\.+|\.+(\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stem(token: string): string {
  if (token.length > 4 && token.endsWith("ies")) return `${token.slice(0, -3)}y`;
  if (token.length > 3 && token.endsWith("s") && !token.endsWith("ss")) return token.slice(0, -1);
  return token;
}

function contentTokens(text: string): string[] {
  return normalizeHelpText(text)
    .split(" ")
    .filter((token) => token && !STOPWORDS.has(token))
    .map(stem);
}

export type HelpMatch = { entry: HelpEntry; score: number };

export function scoreHelpEntry(query: string, entry: HelpEntry): number {
  const normalized = ` ${normalizeHelpText(query)} `;
  const queryTokens = new Set(contentTokens(query));
  if (queryTokens.size === 0 && normalized.trim() === "") return 0;

  let score = 0;
  const matchedKeywordTokens = new Set<string>();
  for (const keyword of entry.keywords) {
    const phrase = normalizeHelpText(keyword);
    if (!phrase) continue;
    if (phrase.includes(" ")) {
      if (normalized.includes(` ${phrase} `)) {
        score += 3;
        for (const token of contentTokens(phrase)) matchedKeywordTokens.add(token);
      }
      continue;
    }
    const token = stem(phrase);
    if (queryTokens.has(token) && !matchedKeywordTokens.has(token)) {
      score += 2;
      matchedKeywordTokens.add(token);
    }
  }

  // Words the question shares with the visitor's, not already counted as keywords.
  for (const token of new Set(contentTokens(entry.question))) {
    if (queryTokens.has(token) && !matchedKeywordTokens.has(token)) score += 1;
  }
  return score;
}

/** Best matches first. Empty when nothing clears the threshold. */
export function searchHelp(query: string, entries: readonly HelpEntry[] = HELP_ENTRIES, limit = 3): HelpMatch[] {
  if (!normalizeHelpText(query)) return [];
  return entries
    .map((entry, index) => ({ entry, score: scoreHelpEntry(query, entry), index }))
    .filter((match) => match.score >= HELP_MATCH_THRESHOLD)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map(({ entry, score }) => ({ entry, score }));
}
