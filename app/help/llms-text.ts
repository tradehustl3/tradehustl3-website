/**
 * Builds /llms.txt (https://llmstxt.org) from the help knowledge base, so AI
 * search tools read the same facts the HUSTL3 BOT and /help show.
 *
 * public/llms.txt is generated from this. After changing the knowledge base,
 * run `npm run llms:generate`. A test fails if the file falls behind.
 */
import { SITE_URL } from "../site";
import { HELP_ENTRIES, HELP_SUPPORT_EMAIL, HELP_TOPICS, type HelpEntry, type HelpLink } from "./knowledge-base";

function absolute(href: string): string {
  if (/^(https?:|mailto:)/.test(href)) return href;
  return `${SITE_URL}${href === "/" ? "/" : href}`;
}

function linkLine(link: HelpLink, note: string): string {
  return `- [${link.label}](${absolute(link.href)}): ${note}`;
}

/** Builder steps that need a session aren't useful to a crawler; cite the Help page instead. */
const PRIVATE_SOURCE_PREFIXES = ["/resume-builder/intake", "/resume-builder/review"];

function citedSource(entry: HelpEntry): string {
  const isPrivate = PRIVATE_SOURCE_PREFIXES.some((prefix) => entry.source.startsWith(prefix));
  return isPrivate ? `${SITE_URL}/help#${entry.id}` : absolute(entry.source);
}

function entryBlock(entry: HelpEntry): string {
  return `### ${entry.question}\n${entry.answer}\nSource: ${citedSource(entry)}`;
}

export function buildLlmsTxt(entries: readonly HelpEntry[] = HELP_ENTRIES): string {
  const lines: string[] = [
    "# TRADE HUSTL3",
    "",
    "> Skilled-trades career resources from TRADE HUSTL3 LLC (Atlanta, Georgia): the book TRADE HUSTL3 by Zachary Ellis, a Resume Builder for trade workers, and free career guides.",
    "",
    `Every answer below restates a page on ${SITE_URL}. The Help page has the same answers: ${SITE_URL}/help`,
    "",
    "## Start here",
    linkLine({ label: "Career hub", href: "/" }, "Free resources and career tools."),
    linkLine({ label: "Start Here", href: "/start-here" }, "Step-by-step skilled-trades career paths for students, new workers, career changers, working techs and future leads."),
    linkLine({ label: "Lane finder", href: "/start-here/lane-finder" }, "Free quiz that suggests trade families to explore, with reasons. No account."),
    linkLine({ label: "HVAC pathway map", href: "/pathways/hvac-refrigeration" }, "How to get into HVAC work and move up, with official sources."),
    linkLine({ label: "Facilities maintenance pathway map", href: "/pathways/facilities-maintenance" }, "How to get into facilities maintenance and move up, with official sources."),
    linkLine({ label: "For teachers and programs", href: "/educators" }, "Chapter-by-chapter curriculum map of the book to free pages."),
    linkLine({ label: "Help and FAQ", href: "/help" }, "Answers about the book, the Resume Builder and support."),
    linkLine({ label: "Resource Center", href: "/resources" }, "Trade and credential resources."),
    linkLine({ label: "Trade Explorer", href: "/resume-examples" }, "Trade families and resume examples."),
    linkLine({ label: "Credential Center", href: "/resources/certifications" }, "Certifications, licenses, and training linked to official issuers."),
    linkLine({ label: "Top 10 Trades preview", href: "/top-10-trades" }, "Free email-delivered preview guide."),
    linkLine({ label: "The book", href: "/book" }, "TRADE HUSTL3 by Zachary Ellis, with a free 7-page sample."),
    linkLine({ label: "Resume Builder", href: "/resume-builder/start" }, "Free preview first, then a one-time unlock."),
    "",
    "## Policies",
    linkLine({ label: "Terms", href: "/terms" }, "Terms of use."),
    linkLine({ label: "Privacy", href: "/privacy" }, "Privacy policy."),
    linkLine({ label: "Resume Builder refund policy", href: "/resume-builder/refund-policy" }, "Refunds for the Resume Builder."),
    linkLine({ label: "eBook refund policy", href: "/book/refund-policy" }, "Refunds for the direct eBook."),
    linkLine({ label: "AI disclosure", href: "/resume-builder/ai-disclosure" }, "How AI is used in the Resume Builder."),
    linkLine({ label: "Support", href: "/contact" }, `Email ${HELP_SUPPORT_EMAIL}.`),
  ];

  for (const topic of HELP_TOPICS) {
    const topicEntries = entries.filter((entry) => entry.topic === topic.id);
    if (!topicEntries.length) continue;
    lines.push("", `## ${topic.label}`, "", topicEntries.map(entryBlock).join("\n\n"));
  }

  return `${lines.join("\n")}\n`;
}
