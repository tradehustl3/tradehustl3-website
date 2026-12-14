import { HUB_STAGES, type HubStage } from "../home-hub-stages-data";
import { credentialBySlug, credentialHref, CREDENTIAL_INDEX_PATH, CREDENTIAL_REQUIREMENT_LABELS } from "../resources/credential-library";
import { RESUME_BUILDER_PRICE } from "../site";
import { LANE_FINDER_PATH } from "./paths";

/**
 * "Start Here" plans: one page per choice on the homepage path selector.
 *
 * Editorial rules (enforced in tests/start-here.test.mjs):
 * - Every step is free and links to a page that is live today.
 * - Each step names the ENTER / EARN / ELEVATE stage it serves.
 * - A plan offers one paid product, once, after the free steps.
 * - No pay figures, job guarantees, or outcome promises. Credential labels come
 *   from the Credential Library, so a correction there updates these plans.
 *
 * Labels and headlines come from HUB_STAGES so the homepage selector and these
 * pages can never disagree. This module imports the trade catalog (through
 * HUB_STAGES), so only server components may import it.
 */

export type CareerStage = "enter" | "earn" | "elevate";

export const CAREER_STAGE_LABELS: Record<CareerStage, string> = {
  enter: "ENTER",
  earn: "EARN",
  elevate: "ELEVATE",
};

export const CAREER_STAGE_MEANINGS: Record<CareerStage, string> = {
  enter: "Getting into a trade: choosing one, training, and landing the first job.",
  earn: "Working in the trade: building skills, credentials, and a record of results.",
  elevate: "Moving up: leading work, carrying more responsibility, or running your own.",
};

export type PlanStep = {
  title: string;
  body: string;
  href: string;
  stage: CareerStage;
};

export type PlanOffer = {
  product: "book" | "resume_builder";
  title: string;
  body: string;
  href: string;
  cta: string;
};

export type StartPath = {
  /** URL segment under /start-here. */
  slug: string;
  /** The homepage selector choice this page expands. */
  hubId: HubStage["id"];
  label: string;
  headline: string;
  intro: string;
  metaDescription: string;
  steps: readonly PlanStep[];
  offer: PlanOffer;
};

export { LANE_FINDER_PATH, START_HERE_PATH, startPathHref } from "./paths";

function credentialStep(slug: string, stage: CareerStage, title: string, body: string): PlanStep {
  const record = credentialBySlug(slug);
  if (!record) throw new Error(`Unknown credential: ${slug}`);
  return { title, body: `${body} Who requires it: ${CREDENTIAL_REQUIREMENT_LABELS[record.requirement]}.`, href: credentialHref(slug), stage };
}

const BOOK_OFFER = (body: string): PlanOffer => ({
  product: "book",
  title: "Want the whole plan in one place?",
  body: `${body} Read the free 7-page sample before you buy.`,
  href: "/book",
  cta: "See the book",
});

const RESUME_OFFER = (body: string): PlanOffer => ({
  product: "resume_builder",
  title: "Ready to apply?",
  body: `${body} See your resume free first; unlocking the PDF and Word files is $${RESUME_BUILDER_PRICE} once.`,
  href: "/resume-builder/start",
  cta: "Start my free resume preview",
});

type PathDefinition = Omit<StartPath, "label" | "headline">;

const DEFINITIONS: readonly PathDefinition[] = [
  {
    slug: "in-school",
    hubId: "student",
    intro: "You don't have to pick a trade today. Work through these free steps in order, and you'll know which trades fit you and what each one takes to get into.",
    metaDescription: "A free, step-by-step plan for students exploring the skilled trades: find trades that fit you, compare them, and see what training each takes.",
    steps: [
      { title: "Take the 10-question lane finder", body: "No account and no email. It suggests 2 or 3 trade families and shows which of your answers pointed there.", href: LANE_FINDER_PATH, stage: "enter" },
      { title: "Compare the trade families", body: "See what the work is in each family and the job titles inside it.", href: "/resume-examples", stage: "enter" },
      { title: "Walk one career path start to finish", body: "Follow one trade, like HVAC, electrical, plumbing, welding, construction, or facilities maintenance, through six stages, from exploring to running your own work, with U.S. Bureau of Labor Statistics pay.", href: "/pathways/hvac", stage: "enter" },
      { title: "See which credentials each trade asks for", body: "Every credential links to its official issuer and shows when we last checked it.", href: CREDENTIAL_INDEX_PATH, stage: "enter" },
      { title: "Get the Top 10 Trades preview", body: "A free guide sent to your email.", href: "/top-10-trades", stage: "enter" },
    ],
    offer: BOOK_OFFER("TRADE HUSTL3 the book walks through choosing a trade, the real math of college versus the trades, and a 90-day action plan."),
  },
  {
    slug: "new-to-the-trades",
    hubId: "new",
    intro: "You've decided on the trades, or you're close. These free steps take you from picking a lane to sending a resume, in that order.",
    metaDescription: "A free, step-by-step plan for getting your first trade job: pick a lane, learn how people start, earn a first credential, and build your resume.",
    steps: [
      { title: "Not sure which trade? Take the lane finder", body: "Ten questions, no account. Skip this step if you already know your trade.", href: LANE_FINDER_PATH, stage: "enter" },
      { title: "See how people start in your trade", body: "The Train and Enter stages of each career path show the usual ways in, from school programs to apprenticeships and on-the-job training.", href: "/pathways/facilities-maintenance#train", stage: "enter" },
      credentialStep("osha-outreach-10-30", "enter", "Look at a first safety card", "The OSHA 10-Hour card is a short safety course many new workers take first."),
      { title: "See real trade resume examples", body: "Seven detailed examples written for trade work.", href: "/resume-examples/skilled-trades", stage: "enter" },
      { title: "Plan your first tools", body: "Tool lists by trade, sorted by career stage.", href: "/tools", stage: "enter" },
    ],
    offer: RESUME_OFFER("The Resume Builder asks about your trade, tools, and training, then writes a resume from your answers."),
  },
  {
    slug: "already-in-the-field",
    hubId: "working",
    intro: "You're working in a trade now. These free steps help you name what you already do, add the right credential, and see where your path goes next.",
    metaDescription: "A free, step-by-step plan for working tradespeople: match your job title, add a credential that fits your next move, and map your next stage.",
    steps: [
      { title: "Find your job title", body: "The trade catalog lists the titles employers post, grouped by trade family.", href: "/resume-examples", stage: "earn" },
      { title: "Choose a credential for your next move", body: "Compare certifications, licenses, and training cards, each with its official source.", href: CREDENTIAL_INDEX_PATH, stage: "earn" },
      credentialStep("epa-608", "earn", "Working on HVAC or refrigeration equipment? Read the EPA 608 guide", "Who needs it, Types I, II, III and Universal, and how to test."),
      { title: "See how your work reads on a resume", body: "Examples that show tools, systems, and results instead of a list of duties.", href: "/resume-examples/skilled-trades", stage: "earn" },
      { title: "See what comes after Earn", body: "The Elevate and Own stages of the career paths show what leads and owners take on.", href: "/pathways/hvac#elevate", stage: "elevate" },
    ],
    offer: RESUME_OFFER("The Resume Builder turns your real experience into a resume built for your trade."),
  },
  {
    slug: "ready-to-lead",
    hubId: "leading",
    intro: "You're ready for more responsibility: lead, supervisor, or running your own work. These free steps show what that stage looks like and how to show you're ready.",
    metaDescription: "A free, step-by-step plan for tradespeople moving into lead, supervisor, or owner roles: what the stage asks for and how to show you're ready.",
    steps: [
      { title: "See the Elevate and Own stages", body: "What leads, supervisors, and owners take on, trade by trade.", href: "/pathways/hvac#elevate", stage: "elevate" },
      { title: "Read what maintenance managers look for", body: "How to show crew, safety, and work-order experience.", href: "/resume-examples/maintenance-resume-tips", stage: "elevate" },
      { title: "Pick credentials that carry weight", body: "Voluntary certifications such as NATE and CAMT, with what each one proves.", href: CREDENTIAL_INDEX_PATH, stage: "elevate" },
      credentialStep("state-trade-license", "elevate", "Check your state's license rules", "Contractor and trade licenses are set by states, and sometimes cities or counties."),
    ],
    offer: BOOK_OFFER("Parts III and IV of TRADE HUSTL3 the book cover how pay increases, specialization, and moving from employee to owner."),
  },
  {
    slug: "changing-careers",
    hubId: "changer",
    intro: "Your past work still counts. These free steps help you find trades that use what you already know, see how people start without trade experience, and show your background honestly.",
    metaDescription: "A free, step-by-step plan for changing careers into the skilled trades: find trades that fit, see how people start, and show your past work honestly.",
    steps: [
      { title: "Take the 10-question lane finder", body: "It suggests 2 or 3 trade families and shows which of your answers pointed there.", href: LANE_FINDER_PATH, stage: "enter" },
      { title: "Compare the trade families", body: "What the work is in each family, and the job titles inside it.", href: "/resume-examples", stage: "enter" },
      { title: "See how people start without trade experience", body: "The Train and Enter stages of each career path show the usual ways in.", href: "/pathways/facilities-maintenance#train", stage: "enter" },
      { title: "See what training each trade takes", body: "Credentials by trade, each linked to its official issuer.", href: CREDENTIAL_INDEX_PATH, stage: "enter" },
      { title: "See how past work shows on a trade resume", body: "Examples written for trade work, including people early in a trade.", href: "/resume-examples/skilled-trades", stage: "enter" },
    ],
    offer: BOOK_OFFER("TRADE HUSTL3 the book has chapters on the no-experience path and on choosing the right trade for you."),
  },
];

export const START_PATHS: readonly StartPath[] = DEFINITIONS.map((definition) => {
  const hub = HUB_STAGES.find((stage) => stage.id === definition.hubId);
  if (!hub) throw new Error(`No homepage selector choice for ${definition.hubId}`);
  if (hub.planHref !== `/start-here/${definition.slug}`) throw new Error(`Homepage choice ${hub.id} links to ${hub.planHref}, not /start-here/${definition.slug}`);
  return { ...definition, label: hub.label, headline: hub.headline };
});

export function startPathBySlug(slug: string): StartPath | undefined {
  return START_PATHS.find((path) => path.slug === slug);
}

export function startPathForHub(hubId: string): StartPath | undefined {
  return START_PATHS.find((path) => path.hubId === hubId);
}
