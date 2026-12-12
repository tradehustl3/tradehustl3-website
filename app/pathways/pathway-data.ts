import { FIRST_STEP_SOURCES } from "../home-first-steps-sources";
import { findYourLaneCards } from "../home-find-your-lane-data";
import { bookChapter, type BookChapter } from "../book/chapters";
import {
  CREDENTIAL_KIND_LABELS,
  CREDENTIAL_REQUIREMENT_LABELS,
  credentialBySlug,
  credentialHref,
  type TradeFamilySlug,
} from "../resources/credential-library";
import { LABOR_MARKET_FACTS, LABOR_MARKET_PERIOD, type LaborMarketFact } from "../resources/labor-market";
import { TRADE_CAREER_FAMILIES } from "../resume-examples/trade-career-catalog";
import { LANE_FINDER_PATH } from "../start-here/journeys";

/**
 * Pathway maps: one per trade family, from "curious" to "leading a crew".
 *
 * Editorial rules (enforced in tests/pathway-maps.test.ts):
 * - Every fact carries the official source it restates. Facts here restate the
 *   U.S. Bureau of Labor Statistics Occupational Outlook Handbook "How to Become
 *   One" and "Pay" sections, checked on PATHWAY_CHECKED_ON. Re-check the page
 *   before changing a fact.
 * - What the work is, and how people start, come from the homepage Find Your
 *   Lane cards; credentials come from the Credential Library; job titles from
 *   the trade career catalog. None of those are retyped here.
 * - Anything not backed by a source is labeled TRADE HUSTL3 advice in the UI
 *   (`advice`), never presented as a requirement.
 * - Entry routes the source does not name (for example military or Job Corps)
 *   stay out until a source for that trade is added.
 * - Pay is the BLS national median with its period. Nothing is projected.
 *
 * Plain data only: no React or Next imports, so tests can load it directly.
 */

export const PATHWAY_CHECKED_ON = "2026-12-11";
export const PATHWAY_PAY_PERIOD = "May 2025";

export type PathwaySource = { label: string; url: string };
export type PathwayFact = { text: string; source: PathwaySource };
export type PathwayLink = { label: string; href: string; item: string; note?: string };

export type PathwayCredential = {
  slug: string;
  name: string;
  kindLabel: string;
  requirementLabel: string;
  summary: string;
  href: string;
};

export type PathwaySlug = "hvac-refrigeration" | "facilities-maintenance";

type PathwayDefinition = {
  slug: PathwaySlug;
  family: TradeFamilySlug;
  /** Short name for headings. */
  title: string;
  bls: PathwaySource;
  pay: { annual: number; hourly: number };
  /** LABOR_MARKET_FACTS id, when the Resource Center already publishes outlook data for this occupation. */
  outlookId?: string;
  entryRoutes: readonly { title: string; text: string; link?: PathwayLink }[];
  /** Credential Library slugs, in the order a beginner usually meets them. */
  credentials: readonly string[];
  licenseFacts: readonly string[];
  bookChapters: readonly string[];
  toolsHref: string;
  resumeHref: string;
  advancement: { facts: readonly string[]; advice: readonly string[]; links: readonly PathwayLink[] };
};

const BLS_HVAC: PathwaySource = {
  label: "BLS Occupational Outlook Handbook — Heating, Air Conditioning, and Refrigeration Mechanics and Installers",
  url: "https://www.bls.gov/ooh/installation-maintenance-and-repair/heating-air-conditioning-and-refrigeration-mechanics-and-installers.htm",
};

const BLS_MAINTENANCE: PathwaySource = {
  label: "BLS Occupational Outlook Handbook — General Maintenance and Repair Workers",
  url: "https://www.bls.gov/ooh/installation-maintenance-and-repair/general-maintenance-and-repair-workers.htm",
};

const APPRENTICESHIP_FINDER_LINK: PathwayLink = {
  label: `Search the ${FIRST_STEP_SOURCES.apprenticeshipFinder.label}`,
  href: FIRST_STEP_SOURCES.apprenticeshipFinder.url,
  item: "apprenticeship_finder",
  note: "U.S. Department of Labor",
};

const LICENSE_FINDER_LINK: PathwayLink = {
  label: `Check your state on the ${FIRST_STEP_SOURCES.licenseFinder.label}`,
  href: FIRST_STEP_SOURCES.licenseFinder.url,
  item: "license_finder",
  note: "U.S. Department of Labor, CareerOneStop",
};

const DEFINITIONS: readonly PathwayDefinition[] = [
  {
    slug: "hvac-refrigeration",
    family: "hvac-refrigeration",
    title: "HVAC & Refrigeration",
    bls: BLS_HVAC,
    pay: { annual: 61_010, hourly: 29.33 },
    outlookId: "hvacr",
    entryRoutes: [
      {
        title: "Technical school or community college",
        text: "HVAC technicians typically need postsecondary instruction. These programs generally last from 6 months to 2 years and lead to a certificate or an associate's degree. Employers sometimes consider candidates with only a high school diploma.",
      },
      {
        title: "Apprenticeship",
        text: "Some technicians train through an apprenticeship, which usually lasts several years and pairs paid on-the-job training with technical instruction.",
        link: APPRENTICESHIP_FINDER_LINK,
      },
      {
        title: "Learn on the job",
        text: "Newly hired technicians typically work alongside experienced technicians, starting with basic tasks.",
      },
    ],
    credentials: ["epa-608", "state-trade-license", "osha-outreach-10-30", "nate"],
    licenseFacts: [
      "The EPA requires nearly all HVAC technicians to be certified in proper refrigerant handling.",
      "Some states and localities require HVAC technicians to be licensed.",
      "Manufacturer or industry certification is available, and many of these certifications are optional.",
      "Technicians may need a driver's license to travel to job sites.",
    ],
    bookChapters: ["Mechanical Trades: HVAC, Plumbing, Pipefitting, and Refrigeration", "Certifications That Actually Matter", "From Employee to Owner"],
    toolsHref: "/tools/hvac",
    resumeHref: "/resume-builder/hvac",
    advancement: {
      facts: [],
      advice: [
        "Add an industry certification such as NATE once you have field experience. It is optional, so treat it as a way to show your skill, not a requirement.",
        "Specialize where your work already points: controls, building automation, commercial refrigeration, or chillers are all titles in this trade family.",
        "Write your resume around the systems you service and the results you can show, so a lead or supervisor role reads as the next step.",
      ],
      links: [
        { label: "Maintenance and lead-level resume tips", href: "/resume-examples/maintenance-resume-tips", item: "maintenance_resume_tips" },
        { label: "Facilities maintenance pathway", href: "/pathways/facilities-maintenance", item: "pathway_facilities", note: "Many HVAC techs also lead building maintenance" },
      ],
    },
  },
  {
    slug: "facilities-maintenance",
    family: "facilities-property-apartment-maintenance",
    title: "Facilities Maintenance",
    bls: BLS_MAINTENANCE,
    pay: { annual: 49_590, hourly: 23.84 },
    entryRoutes: [
      {
        title: "High school diploma, then learn on the job",
        text: "A high school diploma or equivalent is typically required. Workers usually start by watching and learning from skilled maintenance workers, beginning with simple tasks like fixing leaky faucets and replacing lightbulbs.",
      },
      {
        title: "Helper work on a repair or construction crew",
        text: "Some learn the work by assisting other repair or construction workers.",
      },
      {
        title: "Apprenticeship",
        text: "Others complete apprenticeships.",
        link: APPRENTICESHIP_FINDER_LINK,
      },
    ],
    credentials: ["osha-outreach-10-30", "epa-608", "camt"],
    licenseFacts: [
      "Licensing requirements vary by state and locality.",
      "More complex tasks may require a license or certification in a specialty, such as electrical or plumbing work.",
    ],
    bookChapters: ["Learning on the Job", "Service, Maintenance, and Facilities Trades", "Certifications That Actually Matter", "From Employee to Owner"],
    toolsHref: "/tools/facilities-maintenance",
    resumeHref: "/resume-builder/facilities-maintenance",
    advancement: {
      facts: [
        "Some general maintenance and repair workers train in one specific trade and become trades workers, such as electricians, HVAC mechanics, or plumbers.",
        "Others go on to become supervisors or managers, or open their own repair business.",
      ],
      advice: [
        "Track your work orders, preventive maintenance, and the buildings or units you cover. Those numbers are what a supervisor role is judged on.",
      ],
      links: [
        { label: "HVAC & Refrigeration pathway", href: "/pathways/hvac-refrigeration", item: "pathway_hvac", note: "Specialize in one trade" },
        { label: "Maintenance and lead-level resume tips", href: "/resume-examples/maintenance-resume-tips", item: "maintenance_resume_tips" },
      ],
    },
  },
];

export type Pathway = {
  slug: PathwaySlug;
  path: string;
  family: TradeFamilySlug;
  title: string;
  familyName: string;
  familyDescription: string;
  work: string;
  source: PathwaySource;
  pay: { annual: number; hourly: number; period: string; source: PathwaySource };
  outlook?: LaborMarketFact & { period: string };
  roles: readonly string[];
  entryRoutes: PathwayDefinition["entryRoutes"];
  licenseFacts: readonly PathwayFact[];
  credentials: readonly PathwayCredential[];
  stateRules: PathwayLink;
  bookChapters: readonly BookChapter[];
  links: {
    laneFinder: PathwayLink;
    trade: PathwayLink;
    tools: PathwayLink;
    resumeExamples: PathwayLink;
    resumeBuilder: PathwayLink;
    apprenticeships: PathwayLink;
  };
  advancement: { facts: readonly PathwayFact[]; advice: readonly string[]; links: readonly PathwayLink[] };
};

export function pathwayPath(slug: PathwaySlug): string {
  return `/pathways/${slug}`;
}

function buildPathway(definition: PathwayDefinition): Pathway {
  const family = TRADE_CAREER_FAMILIES.find((candidate) => candidate.slug === definition.family);
  if (!family) throw new Error(`Unknown trade family ${definition.family}`);
  const lane = findYourLaneCards().find((card) => card.id === definition.family);
  if (!lane) throw new Error(`No Find Your Lane card for ${definition.family}`);
  const outlookFact = definition.outlookId ? LABOR_MARKET_FACTS.find((fact) => fact.id === definition.outlookId) : undefined;
  if (definition.outlookId && !outlookFact) throw new Error(`Unknown labor market fact ${definition.outlookId}`);

  const credentials = definition.credentials.map((slug) => {
    const record = credentialBySlug(slug);
    if (!record) throw new Error(`Unknown credential ${slug}`);
    if (!record.tradeSlugs.includes(definition.family)) throw new Error(`${slug} is not mapped to ${definition.family}`);
    return {
      slug,
      name: record.name,
      kindLabel: CREDENTIAL_KIND_LABELS[record.kind],
      requirementLabel: CREDENTIAL_REQUIREMENT_LABELS[record.requirement],
      summary: record.summary,
      href: credentialHref(slug),
    };
  });

  const sourced = (text: string): PathwayFact => ({ text, source: definition.bls });

  return {
    slug: definition.slug,
    path: pathwayPath(definition.slug),
    family: definition.family,
    title: definition.title,
    familyName: family.name,
    familyDescription: family.description,
    work: lane.work,
    source: lane.source,
    pay: { ...definition.pay, period: PATHWAY_PAY_PERIOD, source: definition.bls },
    outlook: outlookFact ? { ...outlookFact, period: LABOR_MARKET_PERIOD } : undefined,
    roles: family.roles,
    entryRoutes: definition.entryRoutes,
    licenseFacts: definition.licenseFacts.map(sourced),
    credentials,
    stateRules: LICENSE_FINDER_LINK,
    bookChapters: definition.bookChapters.map(bookChapter),
    links: {
      laneFinder: { label: "Not sure this is your lane? Take the lane finder", href: LANE_FINDER_PATH, item: "lane_finder" },
      trade: { label: `See every ${definition.title} credential`, href: lane.exploreHref, item: "trade_family" },
      tools: { label: `${definition.title} tool list`, href: definition.toolsHref, item: "tool_list" },
      resumeExamples: { label: "Real trade resume examples", href: "/resume-examples/skilled-trades", item: "resume_examples" },
      resumeBuilder: { label: `Build a ${definition.title} resume`, href: definition.resumeHref, item: "resume_builder" },
      apprenticeships: APPRENTICESHIP_FINDER_LINK,
    },
    advancement: {
      facts: definition.advancement.facts.map(sourced),
      advice: definition.advancement.advice,
      links: definition.advancement.links,
    },
  };
}

export const PATHWAYS: readonly Pathway[] = DEFINITIONS.map(buildPathway);

export function pathwayBySlug(slug: PathwaySlug): Pathway {
  const pathway = PATHWAYS.find((candidate) => candidate.slug === slug);
  if (!pathway) throw new Error(`Unknown pathway ${slug}`);
  return pathway;
}

/** The pathway map for a trade family, when one is published. */
export function pathwayForFamily(family: string): Pathway | undefined {
  return PATHWAYS.find((pathway) => pathway.family === family);
}
