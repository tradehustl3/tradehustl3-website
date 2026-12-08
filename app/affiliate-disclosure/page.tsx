import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage, PolicySection, SUPPORT_EMAIL } from "../policy-page";
import { HUB_OG_IMAGE, SITE_NAME } from "../site";

const TITLE = "Affiliate Disclosure | TRADE HUSTL3";
const DESCRIPTION = "How TRADE HUSTL3 handles affiliate commissions, retailer links, sponsored content, and tool recommendations.";

export const metadata: Metadata = {
  title: { absolute: TITLE }, description: DESCRIPTION, alternates: { canonical: "/affiliate-disclosure" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/affiliate-disclosure", siteName: SITE_NAME, type: "website",
    images: [{ url: HUB_OG_IMAGE, type: "image/jpeg", width: 1200, height: 630, alt: "TRADE HUSTL3 affiliate disclosure" }] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [HUB_OG_IMAGE] },
};

export default function AffiliateDisclosurePage() {
  return (
    <PolicyPage eyebrow="TRANSPARENCY" title="AFFILIATE DISCLOSURE" summary={DESCRIPTION} updated="December 7, 2026">
      <PolicySection title="Our current tool guides">
        <p>TRADE <i className="brand-hustl3">HUSTL3</i> LLC operates tradehustl3.com. Our <Link href="/tools">Tools page</Link> currently provides planning checklists and buying considerations. It does not contain commission-earning tool shopping links, and tool orders are not available through these guides.</p>
      </PolicySection>
      <PolicySection title="How affiliate links work">
        <p>When we publish approved affiliate links, we may earn a commission if you click a link and make a qualifying purchase. The retailer or affiliate program pays that commission. We will explain this connection near the relevant recommendation or purchase link so you can see it before clicking.</p>
        <p>This disclosure describes how we handle those links; it does not mean that we are approved by, sponsored by, or partnered with any particular retailer.</p>
      </PolicySection>
      <PolicySection title="How we present tools and recommendations">
        <p>Our tool guides focus on the work a tool supports, compatibility, and what a student or worker should check before buying. A planning checklist is not a claim that we have tested every product in that category. We identify hands-on experience when a recommendation is based on it.</p>
        <p>If a brand pays for content or supplies a free or discounted product connected to a recommendation, we will disclose that relationship with the content. A retailer name or product mention alone does not establish a sponsorship.</p>
      </PolicySection>
      <PolicySection title="Retailer purchases and tracking">
        <p>When a shopping link sends you to another seller, you complete your purchase with that seller. Check its current price, availability, shipping, warranty, and return terms. TRADE <i className="brand-hustl3">HUSTL3</i> does not fulfill those tool orders.</p>
        <p>Affiliate programs may use cookies or other tracking to attribute a purchase. Review the retailer’s and affiliate program’s privacy information before using their services. Our <Link href="/privacy">Privacy Policy</Link> explains our website’s data practices.</p>
      </PolicySection>
      <PolicySection title="Our own books and career products">
        <p>The TRADE <i className="brand-hustl3">HUSTL3</i> book, Teacher’s Guide, and Resume Builder are our own products. We benefit financially from their sales. Book royalties and our direct product sales are separate from third-party tool affiliate commissions.</p>
      </PolicySection>
      <PolicySection title="Questions about a link?">
        <p>Contact <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> or use our <Link href="/contact">Support page</Link>. For general background, see the <a href="https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking" target="_blank" rel="noopener noreferrer">FTC’s guidance on endorsements and affiliate marketing</a>.</p>
      </PolicySection>
    </PolicyPage>
  );
}
