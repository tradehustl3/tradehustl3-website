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
  HANDBOOK_OCCUPATIONS,
  LABOR_MARKET_CHECKED_ON,
  LABOR_MARKET_FACTS,
  LABOR_MARKET_PERIOD,
  NATIONAL_PAY_RANGES,
  OCCUPATION_WAGES,
  OEWS_CHECKED_ON,
  OEWS_PERIOD,
  OOH_CHECKED_ON,
  OOH_JOBS_YEAR,
  OOH_PAY_PERIOD,
  type LaborMarketFact,
} from "../resources/labor-market";
import { TRADE_CAREER_FAMILIES, type TradeCareerFamily } from "../resume-examples/trade-career-catalog";
import type { CareerStage } from "../start-here/start-here-data";

/**
 * Career pathway maps: one trade from exploring it to running your own work.
 *
 * Three kinds of content, kept apart on the page and in this file:
 * - Facts: U.S. Bureau of Labor Statistics figures (labor-market.ts, each with
 *   its own source and checked date: OEWS for HVAC and maintenance, the
 *   Occupational Outlook Handbook for the other trades) and the BLS "How to become one" text already on the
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
  /** Where the pay figures come from. OEWS and OOH counts are never mixed. */
  pay:
    | { source: "oews"; occupation: keyof typeof OCCUPATION_WAGES; outlookId?: LaborMarketFact["id"] }
    | { source: "ooh"; occupation: keyof typeof HANDBOOK_OCCUPATIONS };
  /** Shown with the figures when the BLS occupation is narrower than the trade family. */
  payScope?: string;
  metaDescription: string;
  intro: string;
  stages: Record<PathwayStageId, StageDefinition>;
};

const DEFINITIONS: readonly PathwayDefinition[] = [
  {
    slug: "hvac",
    family: "hvac-refrigeration",
    name: "HVAC & Refrigeration",
    pay: { source: "oews", occupation: "hvac", outlookId: "hvacr" },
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
    pay: { source: "oews", occupation: "maintenance" },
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
  {
    slug: "electrical",
    family: "electrical-low-voltage",
    name: "Electrical",
    pay: { source: "ooh", occupation: "electricians" },
    payScope: "These figures are for electricians. Low-voltage and other jobs in this trade family can pay differently.",
    metaDescription: "The electrical career path in six stages, from exploring the trade to running your own work, with May 2025 BLS pay and the credentials each stage asks for.",
    intro: "Power, lighting, and control systems from your first look at the trade to running your own work: six stages, the credentials that go with them, and U.S. Bureau of Labor Statistics pay.",
    stages: {
      explore: {
        fact: "work",
        advice: "Ask an electrician what a normal week looks like, from new construction to service calls. Then take the lane finder to see if your answers point here too.",
        links: [
          { label: "Take the lane finder", href: "/start-here/lane-finder" },
          { label: "Electrical job titles", href: "/resume-examples#electrical-low-voltage" },
        ],
      },
      train: {
        fact: "start",
        credentials: ["nccer"],
        advice: "When you compare programs, ask how much of the time is hands-on and whether the hours count toward an apprenticeship where you live.",
        links: [{ label: "Credentials by trade", href: "/resources/certifications#trade-electrical-low-voltage" }],
      },
      enter: {
        credentials: ["osha-outreach-10-30", "lockout-tagout"],
        advice: "Apprentice and helper openings are the usual first jobs. Put your training and any safety cards you hold near the top of your resume.",
        links: [{ label: "Electrician resume guide", href: "/resume-builder/electrician" }],
      },
      earn: {
        fact: "roles",
        advice: "Keep your own record of your hours and the kinds of work you do, like service, new construction, or controls. It becomes your resume, and it helps when you apply for a license.",
        links: [{ label: "Trade resume examples", href: "/resume-examples/skilled-trades" }],
      },
      elevate: {
        credentials: ["state-trade-license"],
        variesByState: true,
        advice: "Lead and foreman roles go to people who can train apprentices and run a job safely. Check what license your state or city requires for the work you want to lead.",
        links: [{ label: "How to show lead experience", href: "/resume-examples/maintenance-resume-tips" }],
      },
      own: {
        credentials: ["state-trade-license"],
        variesByState: true,
        advice: "Running your own electrical work usually means a contractor license and insurance, and those rules are set where you work. Check your state and local requirements before you take on your own customers.",
        links: [{ label: "Read the free book sample", href: "/book/sample" }],
      },
    },
  },
  {
    slug: "plumbing",
    family: "plumbing-pipefitting",
    name: "Plumbing & Pipefitting",
    pay: { source: "ooh", occupation: "plumbers" },
    metaDescription: "The plumbing and pipefitting career path in six stages, from exploring the trade to running your own work, with May 2025 BLS pay and credentials.",
    intro: "Water, waste, and piping systems from your first look at the trade to running your own work: six stages, the credentials that go with them, and U.S. Bureau of Labor Statistics pay.",
    stages: {
      explore: {
        fact: "work",
        advice: "Plumbing, pipefitting, and steamfitting are related but different work. Ask people in each what their days look like, then take the lane finder to see if your answers point here too.",
        links: [
          { label: "Take the lane finder", href: "/start-here/lane-finder" },
          { label: "Plumbing job titles", href: "/resume-examples#plumbing-pipefitting" },
        ],
      },
      train: {
        fact: "start",
        credentials: ["nccer"],
        advice: "If you can, start with a pre-apprenticeship or a helper job. Both show apprenticeship programs that you already know the basics and show up ready to work.",
        links: [{ label: "Credentials by trade", href: "/resources/certifications#trade-plumbing-pipefitting" }],
      },
      enter: {
        credentials: ["osha-outreach-10-30"],
        advice: "Apply for apprentice and helper openings. On your resume, list any piping, fixture, or repair work you have done, even from a past job.",
        links: [{ label: "Plumbing resume guide", href: "/resume-builder/plumbing" }],
      },
      earn: {
        fact: "roles",
        advice: "Write down the systems and materials you work with and the jobs you finish. That record shows what to learn next and turns straight into your resume.",
        links: [{ label: "Trade resume examples", href: "/resume-examples/skilled-trades" }],
      },
      elevate: {
        credentials: ["state-trade-license"],
        variesByState: true,
        advice: "Lead roles go to people who can lay out a job, train apprentices, and pass inspection the first time. Check what license your state or city requires for the work you want to lead.",
        links: [{ label: "How to show lead experience", href: "/resume-examples/maintenance-resume-tips" }],
      },
      own: {
        credentials: ["state-trade-license"],
        variesByState: true,
        advice: "Running your own plumbing work usually means a contractor license and insurance, and those rules are set where you work. Check your state and local requirements before you take on your own customers.",
        links: [{ label: "Read the free book sample", href: "/book/sample" }],
      },
    },
  },
  {
    slug: "welding",
    family: "welding-fabrication-machining",
    name: "Welding & Fabrication",
    pay: { source: "ooh", occupation: "welders" },
    payScope: "These figures are for welders, cutters, solderers, and brazers. Machining and other jobs in this trade family can pay differently.",
    metaDescription: "The welding and fabrication career path in six stages, from exploring the trade to running your own work, with May 2025 BLS pay and credentials.",
    intro: "Joining, cutting, and fabricating metal from your first look at the trade to running your own work: six stages, the credentials that go with them, and U.S. Bureau of Labor Statistics pay.",
    stages: {
      explore: {
        fact: "work",
        advice: "Try a welding class or a shop day before you commit, and ask welders which processes their work uses most. Then take the lane finder to see if your answers point here too.",
        links: [
          { label: "Take the lane finder", href: "/start-here/lane-finder" },
          { label: "Welding job titles", href: "/resume-examples#welding-fabrication-machining" },
        ],
      },
      train: {
        fact: "start",
        credentials: ["nccer"],
        advice: "When you compare programs, ask how many hours you spend under the hood, which processes they teach, and whether you can test for a certification before you finish.",
        links: [{ label: "Credentials by trade", href: "/resources/certifications#trade-welding-fabrication-machining" }],
      },
      enter: {
        credentials: ["aws-certified-welder", "osha-outreach-10-30"],
        advice: "Be ready to show your welds. Some employers test applicants on the processes and positions the job uses, so list the ones you can run on your resume.",
        links: [{ label: "Welding resume guide", href: "/resume-builder/welding-fabrication" }],
      },
      earn: {
        fact: "roles",
        advice: "Track the processes, positions, metals, and thicknesses you weld. Adding a new one is the clearest way to show you are growing.",
        links: [{ label: "Trade resume examples", href: "/resume-examples/skilled-trades" }],
      },
      elevate: {
        credentials: ["aws-cwi"],
        advice: "Lead welder, fabrication lead, and inspector roles go to people who read drawings well and catch problems before they ship. The inspector credential asks for qualifying education and experience first.",
        links: [{ label: "How to show lead experience", href: "/resume-examples/maintenance-resume-tips" }],
      },
      own: {
        // State and local licenses are not mapped to this family in the Credential
        // Library, so the stage links to the license guide instead of listing it.
        variesByState: true,
        advice: "Some welders go on to run their own fabrication or mobile welding work. Business licenses, insurance, and any trade license are set where you work. Check before you take on your own customers.",
        links: [
          { label: "State and local license rules", href: "/resources/certifications#state-trade-license" },
          { label: "Read the free book sample", href: "/book/sample" },
        ],
      },
    },
  },
  {
    slug: "construction",
    family: "construction-carpentry",
    name: "Construction & Carpentry",
    pay: { source: "ooh", occupation: "carpenters" },
    payScope: "These figures are for carpenters. Other jobs in this trade family can pay differently.",
    metaDescription: "The construction and carpentry career path in six stages, from exploring the trade to running your own work, with May 2025 BLS pay and credentials.",
    intro: "Building and repairing structures from your first look at the trade to running your own work: six stages, the credentials that go with them, and U.S. Bureau of Labor Statistics pay.",
    stages: {
      explore: {
        fact: "work",
        advice: "Ask carpenters which kind of work they do, like framing, finish work, or commercial jobs, because the days look different. Then take the lane finder to see if your answers point here too.",
        links: [
          { label: "Take the lane finder", href: "/start-here/lane-finder" },
          { label: "Construction job titles", href: "/resume-examples#construction-carpentry" },
        ],
      },
      train: {
        fact: "start",
        credentials: ["nccer"],
        advice: "You can learn on the job or through an apprenticeship. If you are choosing, ask which one gives you a set training plan and steady raises as you learn.",
        links: [{ label: "Credentials by trade", href: "/resources/certifications#trade-construction-carpentry" }],
      },
      enter: {
        credentials: ["osha-outreach-10-30"],
        advice: "Helper and apprentice openings are common first jobs. On your resume, list the tools you can use and any building work you have done, even outside a job.",
        links: [{ label: "Construction resume guide", href: "/resume-builder/construction-carpentry" }],
      },
      earn: {
        fact: "roles",
        credentials: ["forklift-operator"],
        advice: "Pick up the training your sites use, and keep a list of the projects and tasks you handle. That list shows a lead what you are ready for next.",
        links: [{ label: "Trade resume examples", href: "/resume-examples/skilled-trades" }],
      },
      elevate: {
        credentials: ["state-trade-license"],
        variesByState: true,
        advice: "Lead carpenter and foreman roles go to people who read plans, keep a crew safe, and stay on schedule. Check what license your state or city requires for the work you want to lead.",
        links: [{ label: "How to show lead experience", href: "/resume-examples/maintenance-resume-tips" }],
      },
      own: {
        credentials: ["state-trade-license"],
        variesByState: true,
        advice: "Running your own building work usually means a contractor license and insurance, and those rules are set where you work. Check your state and local requirements before you take on your own customers.",
        links: [{ label: "Read the free book sample", href: "/book/sample" }],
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
  pay: PathwayPay;
  stages: PathwayStage[];
};

/**
 * The pay block on a map, in one shape for both BLS sources. `count` keeps its
 * own label because OEWS employment and the OOH number of jobs are different
 * measures and must never be shown under the same name.
 */
export type PathwayPay = {
  source: "oews" | "ooh";
  soc: string;
  title: string;
  medianAnnual: number;
  medianHourly: number;
  payPeriod: string;
  count: { label: string; value: number };
  /** Page the pay and count figures are quoted from. */
  sourceUrl: string;
  checkedOn: string;
  growth?: { percent: number; period: string; url: string; checkedOn: string };
  /** National spread around the median: lowest and highest 10 percent of annual wages. */
  range: { lowest10Annual: number; highest10Annual: number; period: string; url: string; checkedOn: string };
  scope?: string;
};

export const PATHWAY_FACT_DATES = {
  wages: { period: OEWS_PERIOD, checkedOn: OEWS_CHECKED_ON },
  handbook: { period: OOH_PAY_PERIOD, jobsYear: OOH_JOBS_YEAR, checkedOn: OOH_CHECKED_ON },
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

function nationalRange(soc: string): PathwayPay["range"] {
  const range = NATIONAL_PAY_RANGES[soc];
  if (!range) throw new Error(`No national pay range for SOC ${soc}`);
  return { lowest10Annual: range.lowest10Annual, highest10Annual: range.highest10Annual, period: OOH_PAY_PERIOD, url: range.sourceUrl, checkedOn: OOH_CHECKED_ON };
}

function buildPay(definition: PathwayDefinition): PathwayPay {
  const scope = definition.payScope;
  if (definition.pay.source === "oews") {
    const wages = OCCUPATION_WAGES[definition.pay.occupation];
    const { outlookId } = definition.pay;
    const outlook = outlookId ? LABOR_MARKET_FACTS.find((fact) => fact.id === outlookId) : undefined;
    if (outlookId && !outlook) throw new Error(`Unknown outlook: ${outlookId}`);
    return {
      source: "oews",
      soc: wages.soc,
      title: wages.title,
      medianAnnual: wages.medianAnnual,
      medianHourly: wages.medianHourly,
      payPeriod: OEWS_PERIOD,
      count: { label: `People employed, ${OEWS_PERIOD}`, value: wages.employment },
      sourceUrl: wages.oewsUrl,
      checkedOn: OEWS_CHECKED_ON,
      growth: outlook?.growthPercent !== undefined
        ? { percent: outlook.growthPercent, period: LABOR_MARKET_PERIOD, url: outlook.sourceUrl, checkedOn: LABOR_MARKET_CHECKED_ON }
        : undefined,
      range: nationalRange(wages.soc),
      scope,
    };
  }
  const handbook = HANDBOOK_OCCUPATIONS[definition.pay.occupation];
  return {
    source: "ooh",
    soc: handbook.soc,
    title: handbook.title,
    medianAnnual: handbook.medianAnnual,
    medianHourly: handbook.medianHourly,
    payPeriod: OOH_PAY_PERIOD,
    count: { label: `Jobs, ${OOH_JOBS_YEAR}`, value: handbook.jobs },
    sourceUrl: handbook.handbookUrl,
    checkedOn: OOH_CHECKED_ON,
    growth: { percent: handbook.growthPercent, period: LABOR_MARKET_PERIOD, url: handbook.handbookUrl, checkedOn: OOH_CHECKED_ON },
    range: nationalRange(handbook.soc),
    scope,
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
    pay: buildPay(definition),
    stages,
  };
}

export const PATHWAYS: readonly Pathway[] = DEFINITIONS.map(buildPathway);

export function pathwayBySlug(slug: string): Pathway | undefined {
  return PATHWAYS.find((pathway) => pathway.slug === slug);
}
