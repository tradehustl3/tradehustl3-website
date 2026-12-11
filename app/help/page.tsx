import type { Metadata } from "next";
import Link from "next/link";
import { brandText } from "../brand-text";
import { PolicyPage, PolicySection } from "../policy-page";
import { SITE_URL } from "../site";
import { HELP_ENTRIES, HELP_SUPPORT_EMAIL, HELP_TOPICS } from "./knowledge-base";
import { helpFaqStructuredData, jsonForScript } from "./structured-data";

const PAGE_DESCRIPTION =
  "Straight answers about the TRADE HUSTL3 book, the free Resume Builder preview, what's free, and how to reach support.";

export const metadata: Metadata = {
  title: { absolute: "Help and FAQ | TRADE HUSTL3" },
  description: PAGE_DESCRIPTION,
  alternates: { canonical: "/help" },
  openGraph: { title: "Help and FAQ | TRADE HUSTL3", description: PAGE_DESCRIPTION, url: `${SITE_URL}/help` },
};

export default function HelpPage() {
  return (
    <PolicyPage eyebrow="HUSTL3 BOT ANSWERS" title="HELP AND FAQ" summary={PAGE_DESCRIPTION} showUpdated={false}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonForScript(helpFaqStructuredData()) }} />
      <nav aria-label="Help topics">
        <ul>
          {HELP_TOPICS.map((topic) => (
            <li key={topic.id}><a href={`#${topic.id}`}>{topic.label}</a></li>
          ))}
        </ul>
      </nav>
      {HELP_TOPICS.map((topic) => {
        const entries = HELP_ENTRIES.filter((entry) => entry.topic === topic.id);
        if (!entries.length) return null;
        return (
          <div key={topic.id} id={topic.id}>
            <PolicySection title={topic.label}>
              {entries.map((entry) => (
                <div key={entry.id} id={entry.id}>
                  <h3>{brandText(entry.question)}</h3>
                  <p>{brandText(entry.answer)}</p>
                  {entry.links.length ? (
                    <p>
                      {entry.links.map((link, index) => {
                        const external = /^https?:\/\//.test(link.href);
                        const node = external || link.href.startsWith("mailto:") ? (
                          <a href={link.href} {...(external ? { rel: "noopener", target: "_blank" } : {})}>{link.label}</a>
                        ) : (
                          <Link href={link.href}>{link.label}</Link>
                        );
                        return <span key={link.href}>{index ? " · " : null}{node}</span>;
                      })}
                    </p>
                  ) : null}
                </div>
              ))}
            </PolicySection>
          </div>
        );
      })}
      <PolicySection title="Still stuck?">
        <p>
          Email <a href={`mailto:${HELP_SUPPORT_EMAIL}`}>{HELP_SUPPORT_EMAIL}</a>. A real person replies, usually within two
          business days. Please don&apos;t email passwords or full card numbers.
        </p>
      </PolicySection>
    </PolicyPage>
  );
}
