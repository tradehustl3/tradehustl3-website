import { FIRST_STEP_SOURCES } from "../home-first-steps-sources";
import { HUB_STAGES, type HubStage } from "../home-hub-stages-data";
import { credentialHref } from "../resources/credential-library";
import { RESUME_BUILDER_PRICE } from "../site";
import { LANE_FINDER_QUESTIONS } from "./lane-finder-data";

/**
 * TRADE HUSTL3 career platform: the six-stage career path and the "Start Here"
 * hub for each choice on the homepage path selector.
 *
 * Rules (enforced in tests/start-here.test.ts):
 * - Every step links to a page that is live today, or to an official
 *   government finder already cited on the site. Add a step when its page ships.
 * - No pay figures, job guarantees, or outcome promises in hub copy.
 * - Each hub offers each paid product at most once, after the free steps.
 * - Labels and headlines come from the homepage selector (HUB_STAGES), so the
 *   two can never disagree.
 *
 * Plain data only: no React or Next imports, so tests can load it directly.
 */

export const START_HERE_PATH = "/start-here";
export const LANE_FINDER_PATH = `${START_HERE_PATH}/lane-finder`;

export type CareerStageId = "awareness" | "exploration" | "training" | "job-readiness" | "employment" | "advancement";
export type BrandWord = "ENTER" | "EARN" | "ELEVATE";

export type CareerStage = {
  id: CareerStageId;
  number: number;
  word: BrandWord;
  title: string;
  question: string;
};

/** The one career path every page and module maps to: ENTER • EARN • ELEVATE. */
export const CAREER_STAGES: readonly CareerStage[] = [
  { id: "awareness", number: 1, word: "ENTER", title: "Awareness", question: "What are the trades, and is one right for me?" },
  { id: "exploration", number: 2, word: "ENTER", title: "Exploration", question: "Which lane fits me?" },
  { id: "training", number: 3, word: "EARN", title: "Training & credentials", question: "How do I get qualified?" },
  { id: "job-readiness", number: 4, word: "EARN", title: "Job readiness", question: "How do I prove I'm ready?" },
  { id: "employment", number: 5, word: "ELEVATE", title: "Employment", question: "Where do I work, and how do I get in?" },
  { id: "advancement", number: 6, word: "ELEVATE", title: "Advancement & ownership", question: "How do I lead, earn more, or start my own shop?" },
];

export function careerStage(id: CareerStageId): CareerStage {
  const stage = CAREER_STAGES.find((candidate) => candidate.id === id);
  if (!stage) throw new Error(`Unknown career stage: ${id}`);
  return stage;
}

export type JourneyStep = {
  stage: CareerStageId;
  title: string;
  text: string;
  href: string;
  /** Analytics item id (snake_case, no personal data). */
  item: string;
};

export type PaidProductId = "book" | "resume_builder";

export type PaidProduct = {
  id: PaidProductId;
  kicker: string;
  title: string;
  text: string;
  href: string;
  cta: string;
};

/** Paid products as offered on the hubs. Prices come from app/site.ts, never typed here. */
export const PAID_PRODUCTS: Record<PaidProductId, PaidProduct> = {
  book: {
    id: "book",
    kicker: "THE BOOK",
    title: "TRADE HUSTL3: Built by Hustle, Backed by Trades",
    text: "21 chapters in four parts, a directory of 200 trades, and a 90-Day Action Plan. Read the free 7-page sample first.",
    href: "/book",
    cta: "See the book",
  },
  resume_builder: {
    id: "resume_builder",
    kicker: "RESUME BUILDER",
    title: "A resume built for your trade",
    text: `Start with a free preview using just your email. Unlock the PDF and Word files for $${RESUME_BUILDER_PRICE}, one time.`,
    href: "/resume-builder/start",
    cta: "Start my free preview",
  },
};

export type JourneySlug = "in-school" | "new-to-the-trades" | "already-in-the-field" | "ready-to-lead" | "changing-careers";

export type Journey = {
  slug: JourneySlug;
  /** The homepage path-selector stage this hub expands. */
  hubStageId: HubStage["id"];
  label: string;
  headline: string;
  intro: string;
  /** Who this path is written for, in one line. */
  audience: string;
  steps: readonly JourneyStep[];
  products: readonly PaidProductId[];
  /** Optional note for a parent, counselor, or teacher helping this learner. */
  helperNote?: string;
};

const LANE_FINDER_STEP: JourneyStep = {
  stage: "exploration",
  title: "Take the lane finder",
  text: `${LANE_FINDER_QUESTIONS.length} quick questions about how you like to work. You get two or three trade families to look at first, with the reasons. No account needed.`,
  href: LANE_FINDER_PATH,
  item: "lane_finder",
};

const PATHWAYS_STEP: JourneyStep = {
  stage: "training",
  title: "Follow a pathway map",
  text: "Step by step from curious to leading a crew, with every requirement linked to its official source. HVAC and facilities maintenance are up first.",
  href: `${START_HERE_PATH}#pathways`,
  item: "pathway_maps",
};

type JourneyDraft = Omit<Journey, "label" | "headline" | "intro"> & { intro?: string };

const DRAFTS: readonly JourneyDraft[] = [
  {
    slug: "in-school",
    hubStageId: "student",
    audience: "High school students, and the parents and counselors helping them.",
    steps: [
      { stage: "awareness", title: "See what the trades are", text: "Browse every trade family, the job titles inside it, and what the work involves.", href: "/resume-examples", item: "trade_explorer" },
      LANE_FINDER_STEP,
      { stage: "awareness", title: "Read the free book sample", text: "The first seven pages of TRADE HUSTL3, including the table of contents and the start of Chapter 1.", href: "/book/sample", item: "book_sample" },
      { stage: "exploration", title: "Get the Top 10 Trades guide", text: "A free preview guide, sent to your email.", href: "/top-10-trades", item: "top_10_trades" },
      PATHWAYS_STEP,
      { stage: "training", title: "Check what each trade requires", text: "Certifications, licenses, and training cards, each linked to the agency or organization that issues it.", href: "/resources/certifications", item: "credential_center" },
    ],
    products: ["book"],
    helperNote: "Parents and counselors: the lane finder gives you a results link you can save and open together. Nothing is stored and no account is made.",
  },
  {
    slug: "new-to-the-trades",
    hubStageId: "new",
    audience: "First-time job seekers who want a way into a trade.",
    steps: [
      LANE_FINDER_STEP,
      PATHWAYS_STEP,
      { stage: "training", title: "Look for a paid apprenticeship", text: "Search Registered Apprenticeships near you on the U.S. Department of Labor's official finder.", href: FIRST_STEP_SOURCES.apprenticeshipFinder.url, item: "apprenticeship_finder" },
      { stage: "training", title: "Learn what OSHA 10 is", text: "What the OSHA Outreach card is, who asks for it, and how to earn it from an authorized trainer.", href: credentialHref("osha-outreach-10-30"), item: "osha_10" },
      { stage: "job-readiness", title: "Check the starter tool list", text: "What to carry for your trade. Ask your school or employer what they supply before you buy.", href: "/tools", item: "tool_lists" },
      { stage: "job-readiness", title: "See real trade resume examples", text: "Seven detailed examples written for trade jobs.", href: "/resume-examples/skilled-trades", item: "resume_examples" },
    ],
    products: ["resume_builder", "book"],
  },
  {
    slug: "already-in-the-field",
    hubStageId: "working",
    audience: "Students, apprentices, and entry-level workers already on the job.",
    steps: [
      { stage: "training", title: "Pick your next credential", text: "Sourced guides for every certification, license, and training card on the site.", href: "/resources/certifications", item: "credential_center" },
      PATHWAYS_STEP,
      { stage: "job-readiness", title: "Find your exact job title", text: "Match your work to the titles employers post, across every trade family.", href: "/resume-examples", item: "job_titles" },
      { stage: "job-readiness", title: "Check your tools against the list", text: "Trade tool lists by stage. Confirm what your employer supplies first.", href: "/tools", item: "tool_lists" },
    ],
    products: ["resume_builder", "book"],
  },
  {
    slug: "ready-to-lead",
    hubStageId: "leading",
    audience: "Experienced technicians stepping up to lead, supervisor, or their own shop.",
    steps: [
      { stage: "advancement", title: "Read the maintenance resume tips", text: "How to show crew, safety, and work-order experience the way managers look for it.", href: "/resume-examples/maintenance-resume-tips", item: "maintenance_resume_tips" },
      { stage: "advancement", title: "See where a pathway leads", text: "The lead and ownership stage of each pathway map, with the official source for every step.", href: `${START_HERE_PATH}#pathways`, item: "pathway_maps" },
      { stage: "training", title: "Add a credential that carries weight", text: "Industry certifications and state licenses, each linked to its issuer.", href: "/resources/certifications", item: "credential_center" },
      { stage: "advancement", title: "Read Part IV of the book", text: "From Employee to Owner, Choosing the Right Trade for You, and the 90-Day Action Plan.", href: "/book", item: "book_part_iv" },
    ],
    products: ["resume_builder", "book"],
  },
  {
    slug: "changing-careers",
    hubStageId: "changer",
    audience: "Adults coming from another career, the military, or time away from work.",
    steps: [
      LANE_FINDER_STEP,
      { stage: "exploration", title: "Compare the trades", text: "Every trade family side by side, with the job titles inside each one.", href: "/resume-examples", item: "trade_explorer" },
      PATHWAYS_STEP,
      { stage: "training", title: "Check your state's license rules", text: "Licenses for some trades are set by states and localities. Look up yours on the official CareerOneStop License Finder.", href: FIRST_STEP_SOURCES.licenseFinder.url, item: "license_finder" },
      { stage: "job-readiness", title: "See how trade resumes read", text: "Real examples, so you can show your past experience honestly.", href: "/resume-examples/skilled-trades", item: "resume_examples" },
    ],
    products: ["resume_builder", "book"],
  },
];

export const JOURNEYS: readonly Journey[] = DRAFTS.map((draft) => {
  const stage = HUB_STAGES.find((candidate) => candidate.id === draft.hubStageId);
  if (!stage) throw new Error(`No homepage stage for ${draft.slug}`);
  return { ...draft, label: stage.label, headline: stage.headline, intro: draft.intro ?? stage.copy };
});

export function journeyPath(slug: JourneySlug): string {
  return `${START_HERE_PATH}/${slug}`;
}

export function journeyBySlug(slug: JourneySlug): Journey {
  const journey = JOURNEYS.find((candidate) => candidate.slug === slug);
  if (!journey) throw new Error(`Unknown journey: ${slug}`);
  return journey;
}

/** The hub for a homepage path-selector stage, so the selector can link to it. */
export function journeyForHubStage(hubStageId: string): Journey | undefined {
  return JOURNEYS.find((journey) => journey.hubStageId === hubStageId);
}

/** Highest stage a journey reaches; the hub shows the stage after it as "where this leads". */
export function nextStageAfter(journey: Journey): CareerStage | undefined {
  const reached = Math.max(...journey.steps.map((step) => careerStage(step.stage).number));
  return CAREER_STAGES.find((stage) => stage.number === reached + 1);
}

/** The organization journey (schools and programs) points to the educator page. */
export const EDUCATOR_PATH = "/educators";
