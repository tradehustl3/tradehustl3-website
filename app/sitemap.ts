import type { MetadataRoute } from "next";
import { TRADE_LANDING_PAGES, tradeLandingPath } from "./resume-builder/trade-landing-content";
import { CREDENTIAL_GUIDE_PAGES, credentialGuidePath } from "./resources/credential-library";
import { PATHWAYS } from "./pathways/pathway-data";
import { START_PATHS } from "./start-here/start-here-data";
import { LANE_FINDER_PATH, START_HERE_PATH, startPathHref } from "./start-here/paths";
import SITEMAP_LASTMOD from "./sitemap-lastmod.json";
import { SITE_URL } from "./site";
import { liveTrades, toolStorePath } from "./tools/tool-catalog";

/**
 * <lastmod> comes from app/sitemap-lastmod.json, never from dates typed here.
 * Each entry records the date a page's text last changed and a fingerprint of
 * that text (tools/sitemap/page-fingerprint.mjs). tests/sitemap-lastmod.test.mjs
 * fails when a page's words change without a new date, and
 * `npm run sitemap:refresh` records it. Styling and markup changes leave the
 * fingerprint, and so the date, alone, which keeps the dates trustworthy.
 */
const LASTMOD: Readonly<Record<string, { lastModified: string }>> = SITEMAP_LASTMOD.pages;

function withLastModified(entry: MetadataRoute.Sitemap[number]): MetadataRoute.Sitemap[number] {
  const date = LASTMOD[new URL(entry.url).pathname]?.lastModified;
  // A missing date is left out rather than guessed; the test requires one for every URL.
  return date ? { ...entry, lastModified: new Date(`${date}T00:00:00.000Z`) } : entry;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const publicPages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/join` },
    {
      url: SITE_URL,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${SITE_URL}/book`,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/book/sample`,
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/top-10-trades`,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/resume-examples`,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/resources`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/resources/certifications`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    { url: `${SITE_URL}${START_HERE_PATH}`, changeFrequency: "weekly", priority: 0.9 },
    // One plan per choice on the homepage path selector.
    ...START_PATHS.map((path) => ({
      url: `${SITE_URL}${startPathHref(path.slug)}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    { url: `${SITE_URL}${LANE_FINDER_PATH}`, changeFrequency: "weekly", priority: 0.8 },
    ...PATHWAYS.map((pathway) => ({
      url: `${SITE_URL}${pathway.path}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    { url: `${SITE_URL}/educators`, changeFrequency: "weekly", priority: 0.8 },
    // One page per credential with a full record.
    ...CREDENTIAL_GUIDE_PAGES.map((record) => ({
      url: `${SITE_URL}${credentialGuidePath(record.slug)}`,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    {
      url: `${SITE_URL}/resume-examples/skilled-trades`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/resume-examples/maintenance-resume-tips`,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/join`,
    },
    ...TRADE_LANDING_PAGES.map((page) => ({
      url: `${SITE_URL}${tradeLandingPath(page)}`,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
  // The public editorial guide is distinct from gated affiliate lists.
  const toolPages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}${toolStorePath()}`, changeFrequency: "weekly", priority: 0.7 },
    ...liveTrades().map((trade) => ({
      url: `${SITE_URL}${toolStorePath(trade.slug)}`,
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
    changeFrequency: "yearly" as const,
    priority: 0.3,
  }));
  return [...publicPages, ...toolPages, ...policyPages].map(withLastModified);
}
