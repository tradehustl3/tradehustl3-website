import { SITE_URL } from "../site";
import { HELP_ENTRIES, type HelpEntry } from "./knowledge-base";

/** FAQPage structured data. It repeats the visible questions and answers word for word. */
export function helpFaqStructuredData(entries: readonly HelpEntry[] = HELP_ENTRIES) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${SITE_URL}/help#faq`,
    url: `${SITE_URL}/help`,
    name: "TRADE HUSTL3 Help and FAQ",
    mainEntity: entries.map((entry) => ({
      "@type": "Question",
      name: entry.question,
      acceptedAnswer: { "@type": "Answer", text: entry.answer },
    })),
  };
}

/** JSON for a <script> tag, with "<" escaped so answer text can never close the tag. */
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

