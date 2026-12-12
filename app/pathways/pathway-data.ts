import { findYourLaneCards, FIND_YOUR_LANE_CHECKED_ON } from "../home-find-your-lane-data";
import {
  CREDENTIAL_REQUIREMENT_LABELS,
  credentialBySlug,
  credentialHref,
  credentialsForTrade,
  type CredentialRecord,
  type TradeFamilySlug,
} from "../resources/credential-library";
import {
  LABOR_MARKET_CHECKED_ON,
  LABOR_MARKET_FACTS,
  LABOR_MARKET_PERIOD,
  OCCUPATION_WAGES,
  OEWS_CHECKED_ON,
  OEWS_PERIOD,
  type LaborMarketFact,
  type OccupationWageFact,
} from "../resources/labor-market";
import { TRADE_CAREER_FAMILIES, type TradeCareerFamily } from "../resume-examples/trade-career-catalog";
import type { CareerStage } from "../start-here/start-here-data";

/**
 * Career pathway maps: one trade from exploring it to running your own work.
 *
 * Three kinds of content, kept apart on the page and in this file:
 * - Facts: U.S. Bureau of Labor Statistics figures (labor-market.ts, each with
 *   its own checked date) and the BLS "How to become one" text already on the
 *   homepage lane cards (home-find-your-lane-data.ts).
 * - Credentials: read from the Credential Library at build time, never typed
 *   here, so a correction there updates these maps.
 * - Advice: TRADE HUSTL3's own guidance, labeled as advice on the page.
 * Rules that vary by state are flagged, never stated as national rules.
 * Enforced in tests/pathways.test.mjs.
 */

export type PathwayStageId = "explore" | "train" | "enter" | "earn" | "elevate" | "own";

export const PATHWAY_STAGES: readonly { id: PathwayStageId; label: string; brandStage: CareerStage; question: string }[] = [
  { id: "explore", label: "Explore", brandStage: "enter", question: "Is this trade for me?" },
  { id: "train", label: "Train", brandStage: "enter", question: "How do people learn it?" },
  { id: "enter", label: "Enter", brandStage: "enter", question: "What does the first job take?" },
  { id: "earn", label: "Earn", brandStage: "earn", question: "How do I grow while I work?" },
  { id: "elevate", label: "Elevate", brandStage: "elevate", question: "How do I move up?" },
  { id: "own", label: "Own", brandStage: "elevate", question: "Can I run my own work?" },
];

export type PathwayLink = { label: string; href: string };

type StageDefinition = {
  /** Fact text with its source, when this stage restates one. */
  fact?: "work" | "start" | "roles";
  credentials?: readonly string[];
  advice: string;
  /** True when what this stage involves is set state by state (or locally). */
  variesByState?: boolean;
  links: readonly PathwayLink[];
};

type PathwayDefinition = {
  slug: string;
  family: TradeFamilySlug;
  name: string;
  occupation: keyof typeof OCCUPATION_WAGES;
  outlookId?: LaborMarketFact["id"];
  metaDescription: string;
  intro: string;
  stages: Record<PathwayStageId, StageDefinition>;
};

const DEFINITIONS: readonly PathwayDefinition[] = [
  {
    slug: "hvac",
    family: "hvac-refrigeration",
    name: "HVAC & Refrigeration",
    occupation: "hvac",
    outlookId: "hvacr",
    metaDescription: "The HVAC career path in six stages, from exploring the trade to running your own work, with May 2025 BLS pay and the credentials each stage asks for.",
    intro: "Heating, cooling, and refrigeration from your first look at the trade to running your own work: six stages, the credentials that go with them, and U.S. Bureau of Labor Statistics pay.",
    stages: {
      explore: {
        fact: "work",
        advice: "Before you commit, talk to someone who does the work, and ask what a hot summer week is like. Then take the lane finder to see if your answers point here too.",
        links: [
          { label: "Take the lane finder", href: "/start-here/lane-finder" },
          { label: "HVAC job titles", href: "/resume-examples#hvac-refrigeration" },
        ],
      },
      train: {
        fact: "start",
        advice: "When you compare programs, ask how much of the time is hands-on lab work and whether the program prepares you for the EPA 608 exam.",
        links: [{ label: "Credentials by trade", href: "/resources/certifications#trade-hvac-refrigeration" }],
      },
      enter: {
        credentials: ["epa-608", "osha-outreach-10-30"],
        advice: "Apply for helper, apprentice, and installer openings, and list any training and the EPA 608 type you hold near the top of your resume.",
        links: [{ label: "HVAC resume guide", href: "/resume-builder/hvac" }],
      },
      earn: {
        fact: "roles",
        credentials: ["nate"],
        advice: "Keep a running note of the systems, brands, and service calls you handle. It turns into your resume, and it shows what to learn next.",
        links: [{ label: "Trade resume examples", href: "/resume-examples/skilled-trades" }],
      },
      elevate: {
        credentials: ["state-trade-license"],
        variesByState: true,
        advice: "Lead and senior roles go to people who can train helpers and handle the hard calls. Track both, and check what license your state or city requires for the work you want to lead.",
        links: [{ label: "How to show lead experience", href: "/resume-examples/maintenance-resume-tips" }],
      },
      own: {
        credentials: ["state-trade-license"],
        variesByState: true,
        advice: "Running your own work usually means a contractor license and insurance, and those rules are set where you work. Check your state and local requirements before you take on your own customers.",
        links: [{ label: "Read the free book sample", href: "/book/sample" }],
      },
    },
  },
  {
    slug: "facilities-maintenance",
    family: "facilities-property-apartment-maintenance",
    name: "Facilities Maintenance",
    occupation: "maintenance",
    metaDescription: "The facilities maintenance career path in six stages, from exploring the work to running your own, with May 2025 BLS pay and the credentials for each stage.",
    intro: "Keeping apartments, schools, hospitals, and commercial buildings running, from your first look at the work to running your own: six stages, the credentials that go with them, and U.S. Bureau of Labor Statistics pay.",
    stages: {
      explore: {
        fact: "work",
        advice: "If you like variety, this lane gives you a little of every trade. Take the lane finder to see if your answers point here too.",
        links: [
          { label: "Take the lane finder", href: "/start-here/lane-finder" },
          { label: "Maintenance job titles", href: "/resume-examples#facilities-property-apartment-maintenance" },
        ],
      },
      train: {
        fact: "start",
        advice: "You can start without a credential. Learn safe habits first, then pick up the systems you see most on your site, like heating and cooling or plumbing.",
        links: [{ label: "Credentials by trade", href: "/resources/certifications#trade-facilities-property-apartment-maintenance" }],
      },
      enter: {
        credentials: ["osha-outreach-10-30", "lockout-tagout"],
        advice: "Make-ready, porter, and maintenance helper openings are common first jobs. On your resume, list the repairs you can already do, even from home or a past job.",
        links: [{ label: "Facilities maintenance resume guide", href: "/resume-builder/facilities-maintenance" }],
      },
      earn: {
        fact: "roles",
        credentials: ["epa-608", "camt", "cpo"],
        advice: "Count your work orders and preventive maintenance tasks, and note the systems you handle. Numbers like these are what managers look for.",
        links: [{ label: "Maintenance resume tips", href: "/resume-examples/maintenance-resume-tips" }],
      },
      elevate: {
        credentials: ["camt"],
        advice: "Lead tech and maintenance supervisor roles go to people who run make-readies, train others, and keep work orders closed. Show all three.",
        links: [{ label: "What maintenance managers look for", href: "/resume-examples/maintenance-resume-tips" }],
      },
      own: {
        // State and local licenses are not mapped to this family in the Credential
        // Library, so the stage links to the license guide instead of listing it.
        variesByState: true,
        advice: "Some maintenance pros go on to run their own handyman or property-service work. What you can do without a license, and the contractor license you need, is set where you work. Check before you take on your own customers.",
        links: [
          { label: "State and local license rules", href: "/resources/certifications#state-trade-license" },
          { label: "Read the free book sample", href: "/book/sample" },
        ],
      },
    },
  },
];

export type PathwayCredential = { slug: string; name: string; summary: string; requirementLabel: string; href: string; lastVerified: string };

export type PathwayStage = (typeof PATHWAY_STAGES)[number] & {
  fact?: { text: string; source: { label: string; url: string }; checkedOn: string } | { roles: readonly string[] };
  credentials: PathwayCredential[];
  advice: string;
  variesByState: boolean;
  links: readonly PathwayLink[];
};

export type Pathway = {
  slug: string;
  path: string;
  name: string;
  family: TradeCareerFamily;
  intro: string;
  metaDescription: string;
  wages: OccupationWageFact;
  outlook?: LaborMarketFact;
  stages: PathwayStage[];
};

export const PATHWAY_FACT_DATES = {
  wages: { period: OEWS_PERIOD, checkedOn: OEWS_CHECKED_ON },
  outlook: { period: LABOR_MARKET_PERIOD, checkedOn: LABOR_MARKET_CHECKED_ON },
  start: { checkedOn: FIND_YOUR_LANE_CHECKED_ON },
} as const;

export const pathwayPath = (slug: string) => `/pathways/${slug}`;

function pathwayCredential(record: CredentialRecord): PathwayCredential {
  return {
    slug: record.slug,
    name: record.name,
    summary: record.summary,
    requirementLabel: CREDENTIAL_REQUIREMENT_LABELS[record.requirement],
    href: credentialHref(record.slug),
    lastVerified: record.lastVerified,
  };
}

function buildPathway(definition: PathwayDefinition): Pathway {
  const family = TRADE_CAREER_FAMILIES.find((candidate) => candidate.slug === definition.family);
  if (!family) throw new Error(`Unknown trade family: ${definition.family}`);
  const lane = findYourLaneCards().find((card) => card.id === definition.family);
  if (!lane) throw new Error(`No BLS lane text for ${definition.family}`);
  const mapped = new Set(credentialsForTrade(definition.family).map((record) => record.slug));

  const stages = PATHWAY_STAGES.map((stage) => {
    const source = definition.stages[stage.id];
    const credentials = (source.credentials ?? []).map((slug) => {
      const record = credentialBySlug(slug);
      if (!record) throw new Error(`Unknown credential: ${slug}`);
      if (!mapped.has(slug)) throw new Error(`${slug} is not mapped to ${definition.family} in the Credential Library`);
      return pathwayCredential(record);
    });
    const fact = source.fact === "roles"
      ? { roles: family.roles }
      : source.fact
        ? { text: lane[source.fact], source: lane.source, checkedOn: FIND_YOUR_LANE_CHECKED_ON }
        : undefined;
    return { ...stage, fact, credentials, advice: source.advice, variesByState: source.variesByState ?? false, links: source.links };
  });

  return {
    slug: definition.slug,
    path: pathwayPath(definition.slug),
    name: definition.name,
    family,
    intro: definition.intro,
    metaDescription: definition.metaDescription,
    wages: OCCUPATION_WAGES[definition.occupation],
    outlook: definition.outlookId ? LABOR_MARKET_FACTS.find((fact) => fact.id === definition.outlookId) : undefined,
    stages,
  };
}

export const PATHWAYS: readonly Pathway[] = DEFINITIONS.map(buildPathway);

export function pathwayBySlug(slug: string): Pathway | undefined {
  return PATHWAYS.find((pathway) => pathway.slug === slug);
}
