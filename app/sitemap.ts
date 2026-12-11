import type { MetadataRoute } from "next";
import { TRADE_LANDING_PAGES, tradeLandingPath } from "./resume-builder/trade-landing-content";
import { CREDENTIAL_GUIDE_PAGES, credentialGuidePath } from "./resources/credential-library";
import { SITE_URL } from "./site";
import { liveTrades, toolStorePath } from "./tools/tool-catalog";

const CONTENT_REFRESHED_AT = new Date("2026-09-28T00:00:00.000Z");
const RESOURCE_CENTER_REFRESHED_AT = new Date("2026-12-10T00:00:00.000Z");
// The homepage became the TRADE HUSTL3 hub on 2026-10-21.
const HOMEPAGE_REFRESHED_AT = new Date("2026-10-21T00:00:00.000Z");
// /book and /book/sample were rebuilt for the final book on 2026-11-03:
// corrected cover, final 486-page interior, author credentials, sample and FAQ.
// lastmod must track substantive content changes only (not slogan or styling
// tweaks), so Google keeps trusting it. Bump these when that content changes.
const BOOK_REFRESHED_AT = new Date("2026-11-03T00:00:00.000Z");
const TOOL_HUB_REFRESHED_AT = new Date("2026-12-10T00:00:00.000Z");
// Bump when the approved tool picks change.
const TOOL_STORE_REFRESHED_AT = new Date("2026-12-08T00:00:00.000Z");

export default function sitemap(): MetadataRoute.Sitemap {
  const publicPages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/join` },
    {
      url: SITE_URL,
      lastModified: HOMEPAGE_REFRESHED_AT,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${SITE_URL}/book`,
      lastModified: new Date("2026-12-10T00:00:00.000Z"),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/book/sample`,
      lastModified: BOOK_REFRESHED_AT,
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/top-10-trades`,
      lastModified: CONTENT_REFRESHED_AT,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/resume-examples`,
      lastModified: CONTENT_REFRESHED_AT,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/resources`,
      lastModified: RESOURCE_CENTER_REFRESHED_AT,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/resources/certifications`,
      lastModified: new Date("2026-10-21T00:00:00.000Z"),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    // One page per credential with a full record; lastmod is the date its facts were last checked.
    ...CREDENTIAL_GUIDE_PAGES.map((record) => ({
      url: `${SITE_URL}${credentialGuidePath(record.slug)}`,
      lastModified: new Date(`${record.lastVerified}T00:00:00.000Z`),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    {
      url: `${SITE_URL}/resume-examples/skilled-trades`,
      lastModified: CONTENT_REFRESHED_AT,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/resume-examples/maintenance-resume-tips`,
      lastModified: new Date("2026-10-14T00:00:00.000Z"),
      changeFrequency: "weekly",
      priority: 0.7,
    },
    ...TRADE_LANDING_PAGES.map((page) => ({
      url: `${SITE_URL}${tradeLandingPath(page)}`,
      lastModified: page.slug === "heavy-equipment-operator"
        ? new Date("2026-10-20T00:00:00.000Z")
        : page.slug === "facilities-maintenance"
        ? new Date("2026-10-13T00:00:00.000Z")
        : page.slug === "plumbing"
          ? new Date("2026-10-19T00:00:00.000Z")
          : CONTENT_REFRESHED_AT,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
  // The public editorial guide is distinct from gated affiliate lists.
  const toolPages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}${toolStorePath()}`, lastModified: TOOL_HUB_REFRESHED_AT, changeFrequency: "weekly", priority: 0.7 },
    ...liveTrades().map((trade) => ({
      url: `${SITE_URL}${toolStorePath(trade.slug)}`,
      lastModified: TOOL_STORE_REFRESHED_AT,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
  const policyPages = [
    "/privacy",
    "/terms",
    "/resume-builder/refund-policy",
    "/book/refund-policy",
    "/contact",
    "/help",
    "/data-deletion",
    "/resume-builder/ai-disclosure",
  ].map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: new Date("2026-09-24T00:00:00.000Z"),
    changeFrequency: "yearly" as const,
    priority: 0.3,
  }));
  return [...publicPages, ...toolPages, ...policyPages];
}
