import type { Metadata } from "next";
import Link from "next/link";
import { BUILDER_START_HREF } from "../resume-builder/trade-preselect";
import { PolicyPage, PolicySection, SUPPORT_EMAIL } from "../policy-page";

const PAGE_DESCRIPTION = "Your email is confirmed. You're on the TRADE HUSTL3 list for skilled-trades career updates.";

/** Thank-you page people land on after confirming their mailing-list sign-up
 * (set as the confirmation landing page of the Zoho Campaigns list; see
 * worker/zoho-campaigns.ts). Reached only from the confirmation email, so it is
 * kept out of search results and the sitemap. */
export const metadata: Metadata = {
  title: { absolute: "You're Confirmed | TRADE HUSTL3" },
  description: PAGE_DESCRIPTION,
  robots: { index: false, follow: false },
};

export default function SubscribedPage() {
  return (
    <PolicyPage eyebrow="ENTER. EARN. ELEVATE." title="YOU'RE CONFIRMED" summary={PAGE_DESCRIPTION} showUpdated={false}>
      <PolicySection title="What happens next">
        <p>Watch your inbox for practical skilled-trades guidance from TRADE <i className="brand-hustl3">HUSTL3</i>. You can unsubscribe from any email at any time.</p>
      </PolicySection>
      <PolicySection title="Keep moving">
        <ul>
          <li><Link href="/book">TRADE <i className="brand-hustl3">HUSTL3</i>: the book</Link></li>
          <li><Link href={BUILDER_START_HREF}>Build your skilled-trades resume</Link></li>
          <li><Link href="/resources">Free skilled-trades resource center</Link></li>
        </ul>
      </PolicySection>
      <PolicySection title="Need help?">
        <p>Email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
      </PolicySection>
    </PolicyPage>
  );
}
