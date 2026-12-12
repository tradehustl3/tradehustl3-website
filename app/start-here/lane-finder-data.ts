import type { TradeFamilySlug } from "../resources/credential-library";
import { TRADE_CAREER_FAMILIES } from "../resume-examples/trade-career-catalog";

/**
 * Lane finder: a short preference quiz that suggests two or three trade
 * families to look at first.
 *
 * DRAFT FOR FOUNDER REVIEW: the questions, answers, and weights below are
 * TRADE HUSTL3's editorial sorting of the trades. Change them freely; the
 * tests check structure, not wording.
 *
 * Rules (enforced in tests/start-here.test.ts):
 * - Results are suggestions, never a verdict. The quiz does not measure
 *   aptitude or personality and promises no pay, job, or placement.
 * - A result's "reasons" repeat the visitor's own answers. They make no claim
 *   about the trade that a source would have to back.
 * - Answers live only in the URL (?a=) and the visitor's own browser. Nothing
 *   is sent to the server except the page request, and no account is needed.
 *
 * Plain data only: no React or Next imports, so tests can load it directly.
 */

type Weights = Partial<Record<TradeFamilySlug, number>>;

export type LaneOption = {
  label: string;
  /** Second-person phrase used in result reasons: "you'd rather work outdoors". */
  reason: string;
  weights: Weights;
};

export type LaneQuestion = {
  id: string;
  prompt: string;
  options: readonly LaneOption[];
};

export const LANE_FINDER_QUESTIONS: readonly LaneQuestion[] = [
  {
    id: "setting",
    prompt: "Where would you rather spend most of your workday?",
    options: [
      { label: "Inside buildings", reason: "you'd rather work indoors", weights: { "facilities-property-apartment-maintenance": 3, "industrial-warehouse-maintenance": 2, "warehouse-logistics-material-handling": 2, "automotive-diesel-fleet-maintenance": 2, "hvac-refrigeration": 1, "electrical-low-voltage": 1, "plumbing-pipefitting": 1, "welding-fabrication-machining": 1 } },
      { label: "Outdoors, in all kinds of weather", reason: "you'd rather work outdoors", weights: { "landscaping-grounds-maintenance": 3, "roofing-exterior-trades": 3, "roadwork-paving-concrete-heavy-equipment": 3, "construction-carpentry": 2, "general-labor-trade-helpers": 2 } },
      { label: "On the road, driving", reason: "you like being on the road", weights: { "commercial-driving-transportation": 3 } },
      { label: "A mix of inside and outside", reason: "you want a mix of inside and outside work", weights: { "hvac-refrigeration": 2, "electrical-low-voltage": 2, "plumbing-pipefitting": 2, "construction-carpentry": 1, "facilities-property-apartment-maintenance": 1, "general-labor-trade-helpers": 1 } },
    ],
  },
  {
    id: "work",
    prompt: "What kind of work pulls you in?",
    options: [
      { label: "Figuring out why something broke and fixing it", reason: "you like troubleshooting and repair", weights: { "hvac-refrigeration": 3, "facilities-property-apartment-maintenance": 3, "industrial-warehouse-maintenance": 3, "automotive-diesel-fleet-maintenance": 3, "plumbing-pipefitting": 1, "electrical-low-voltage": 1 } },
      { label: "Building something new you can point to", reason: "you like building things you can see", weights: { "construction-carpentry": 3, "welding-fabrication-machining": 2, "roofing-exterior-trades": 2, "electrical-low-voltage": 1, "plumbing-pipefitting": 1 } },
      { label: "Running machines and equipment", reason: "you like running machines and equipment", weights: { "roadwork-paving-concrete-heavy-equipment": 3, "commercial-driving-transportation": 2, "warehouse-logistics-material-handling": 2, "welding-fabrication-machining": 1, "industrial-warehouse-maintenance": 1 } },
      { label: "Moving, sorting, and keeping things organized", reason: "you like moving and organizing materials", weights: { "warehouse-logistics-material-handling": 3, "general-labor-trade-helpers": 3, "landscaping-grounds-maintenance": 1 } },
    ],
  },
  {
    id: "spaces",
    prompt: "How do you feel about heights and tight spaces?",
    options: [
      { label: "Ladders, roofs, and lifts don't bother me", reason: "you're fine working up high", weights: { "roofing-exterior-trades": 3, "construction-carpentry": 2, "electrical-low-voltage": 1, "hvac-refrigeration": 1 } },
      { label: "Attics and crawl spaces don't bother me", reason: "you're fine in tight spaces", weights: { "hvac-refrigeration": 2, "plumbing-pipefitting": 2, "facilities-property-apartment-maintenance": 1, "electrical-low-voltage": 1 } },
      { label: "I'd rather keep both feet on the ground", reason: "you'd rather stay on the ground", weights: { "roadwork-paving-concrete-heavy-equipment": 1, "commercial-driving-transportation": 1, "warehouse-logistics-material-handling": 1, "automotive-diesel-fleet-maintenance": 1, "landscaping-grounds-maintenance": 1, "welding-fabrication-machining": 1, "industrial-warehouse-maintenance": 1 } },
    ],
  },
  {
    id: "pace",
    prompt: "Which workday sounds best?",
    options: [
      { label: "On my feet and moving all day", reason: "you want to be moving all day", weights: { "general-labor-trade-helpers": 2, "construction-carpentry": 2, "roofing-exterior-trades": 2, "landscaping-grounds-maintenance": 2, "warehouse-logistics-material-handling": 1 } },
      { label: "Hands-on work mixed with thinking it through", reason: "you want hands-on work mixed with problem solving", weights: { "hvac-refrigeration": 2, "facilities-property-apartment-maintenance": 2, "plumbing-pipefitting": 2, "electrical-low-voltage": 2, "industrial-warehouse-maintenance": 2, "automotive-diesel-fleet-maintenance": 2, "welding-fabrication-machining": 1 } },
      { label: "Operating or driving more than carrying", reason: "you'd rather operate or drive", weights: { "roadwork-paving-concrete-heavy-equipment": 3, "commercial-driving-transportation": 3, "warehouse-logistics-material-handling": 1 } },
    ],
  },
  {
    id: "numbers",
    prompt: "How do you feel about numbers and measurements?",
    options: [
      { label: "I like working out numbers and readings", reason: "you like working with numbers and readings", weights: { "electrical-low-voltage": 3, "hvac-refrigeration": 2, "welding-fabrication-machining": 1, "plumbing-pipefitting": 1, "industrial-warehouse-maintenance": 1 } },
      { label: "Measuring and basic math are fine", reason: "you're comfortable with measuring and basic math", weights: { "construction-carpentry": 2, "facilities-property-apartment-maintenance": 2, "plumbing-pipefitting": 1, "automotive-diesel-fleet-maintenance": 1, "roofing-exterior-trades": 1 } },
      { label: "I'd rather keep the math light", reason: "you'd rather keep the math light", weights: { "general-labor-trade-helpers": 2, "landscaping-grounds-maintenance": 2, "warehouse-logistics-material-handling": 2, "commercial-driving-transportation": 1 } },
    ],
  },
  {
    id: "power",
    prompt: "How do you feel about working with electricity?",
    options: [
      { label: "I want to learn how power and controls work", reason: "you want to learn power and controls", weights: { "electrical-low-voltage": 3, "hvac-refrigeration": 2, "industrial-warehouse-maintenance": 2, "facilities-property-apartment-maintenance": 1 } },
      { label: "Fine with it once I'm trained", reason: "you're open to electrical work once trained", weights: { "hvac-refrigeration": 1, "facilities-property-apartment-maintenance": 2, "industrial-warehouse-maintenance": 1, "automotive-diesel-fleet-maintenance": 1, "plumbing-pipefitting": 1 } },
      { label: "I'd rather stay away from electrical work", reason: "you'd rather avoid electrical work", weights: { "plumbing-pipefitting": 1, "construction-carpentry": 1, "welding-fabrication-machining": 1, "landscaping-grounds-maintenance": 1, "roofing-exterior-trades": 1, "commercial-driving-transportation": 1, "roadwork-paving-concrete-heavy-equipment": 1, "warehouse-logistics-material-handling": 1, "general-labor-trade-helpers": 1 } },
    ],
  },
  {
    id: "travel",
    prompt: "How far do you want to travel for work?",
    options: [
      { label: "Same site most days", reason: "you want to report to the same site", weights: { "facilities-property-apartment-maintenance": 3, "industrial-warehouse-maintenance": 2, "warehouse-logistics-material-handling": 2, "automotive-diesel-fleet-maintenance": 2, "welding-fabrication-machining": 1 } },
      { label: "Different job sites around town", reason: "you're fine moving between job sites", weights: { "hvac-refrigeration": 2, "plumbing-pipefitting": 2, "electrical-low-voltage": 2, "landscaping-grounds-maintenance": 2, "roofing-exterior-trades": 1, "construction-carpentry": 1, "general-labor-trade-helpers": 1 } },
      { label: "Long trips and nights away are fine", reason: "you're open to long trips", weights: { "commercial-driving-transportation": 3, "roadwork-paving-concrete-heavy-equipment": 2, "welding-fabrication-machining": 1, "construction-carpentry": 1 } },
    ],
  },
  {
    id: "schedule",
    prompt: "What schedule can you work with?",
    options: [
      { label: "Steady daytime hours", reason: "you want steady daytime hours", weights: { "facilities-property-apartment-maintenance": 2, "automotive-diesel-fleet-maintenance": 1, "industrial-warehouse-maintenance": 1, "landscaping-grounds-maintenance": 1 } },
      { label: "Early starts are fine", reason: "early starts are fine with you", weights: { "construction-carpentry": 2, "roofing-exterior-trades": 2, "landscaping-grounds-maintenance": 2, "roadwork-paving-concrete-heavy-equipment": 2, "general-labor-trade-helpers": 2 } },
      { label: "Nights, shifts, or on-call are fine", reason: "you're open to shifts or on-call work", weights: { "hvac-refrigeration": 2, "industrial-warehouse-maintenance": 2, "warehouse-logistics-material-handling": 2, "commercial-driving-transportation": 2, "facilities-property-apartment-maintenance": 1, "plumbing-pipefitting": 1 } },
    ],
  },
  {
    id: "learning",
    prompt: "How do you want to learn the trade?",
    options: [
      { label: "Get paid while I learn on the job", reason: "you want to earn while you learn on the job", weights: { "general-labor-trade-helpers": 2, "facilities-property-apartment-maintenance": 2, "warehouse-logistics-material-handling": 2, "landscaping-grounds-maintenance": 2, "roofing-exterior-trades": 1, "construction-carpentry": 1 } },
      { label: "A short school or training program first", reason: "you'd take a short training program first", weights: { "hvac-refrigeration": 2, "welding-fabrication-machining": 2, "automotive-diesel-fleet-maintenance": 2, "commercial-driving-transportation": 2 } },
      { label: "A multi-year apprenticeship with classes", reason: "you're ready for a multi-year apprenticeship", weights: { "electrical-low-voltage": 3, "plumbing-pipefitting": 3, "construction-carpentry": 1, "hvac-refrigeration": 1 } },
    ],
  },
  {
    id: "future",
    prompt: "Where do you see yourself down the road?",
    options: [
      { label: "Running my own business", reason: "you want your own business someday", weights: { "hvac-refrigeration": 2, "plumbing-pipefitting": 2, "electrical-low-voltage": 2, "landscaping-grounds-maintenance": 2, "roofing-exterior-trades": 2, "construction-carpentry": 1 } },
      { label: "Leading a crew or running a building", reason: "you want to lead a crew or a building", weights: { "facilities-property-apartment-maintenance": 2, "construction-carpentry": 2, "industrial-warehouse-maintenance": 2, "roadwork-paving-concrete-heavy-equipment": 1, "warehouse-logistics-material-handling": 1 } },
      { label: "Being the go-to specialist", reason: "you want to be the go-to specialist", weights: { "hvac-refrigeration": 1, "electrical-low-voltage": 1, "welding-fabrication-machining": 2, "automotive-diesel-fleet-maintenance": 2, "industrial-warehouse-maintenance": 1 } },
      { label: "Not sure yet", reason: "", weights: {} },
    ],
  },
];

/** A skipped question is stored as this character in the answer string. */
export const SKIPPED = "x";
/** Results need at least this many answered questions to mean anything. */
export const MIN_ANSWERED = 6;
/** Show a third suggestion only when it scores at least this share of the top one. */
const THIRD_RESULT_SHARE = 0.6;
const MAX_REASONS = 3;

export type LaneAnswers = readonly (number | null)[];

/**
 * Parses the ?a= value: one character per question, the option index (0–9) or
 * "x" for skipped. Anything malformed returns null, so a hand-edited or old
 * link falls back to an empty quiz instead of a wrong result.
 */
export function parseLaneAnswers(value: string | null | undefined): LaneAnswers | null {
  if (typeof value !== "string" || value.length !== LANE_FINDER_QUESTIONS.length) return null;
  const answers: (number | null)[] = [];
  for (const [index, char] of [...value].entries()) {
    if (char === SKIPPED) {
      answers.push(null);
      continue;
    }
    const option = Number(char);
    if (!/^\d$/.test(char) || option >= LANE_FINDER_QUESTIONS[index].options.length) return null;
    answers.push(option);
  }
  return answers;
}

export function encodeLaneAnswers(answers: LaneAnswers): string {
  return LANE_FINDER_QUESTIONS.map((_, index) => {
    const answer = answers[index];
    return answer === null || answer === undefined ? SKIPPED : String(answer);
  }).join("");
}

export function answeredCount(answers: LaneAnswers): number {
  return answers.filter((answer) => answer !== null && answer !== undefined).length;
}

export type LaneResult = {
  slug: TradeFamilySlug;
  name: string;
  description: string;
  score: number;
  /** The visitor's own answers that pointed here, strongest first. */
  reasons: readonly string[];
};

/**
 * Scores every trade family and returns two or three suggestions. Ties keep
 * the catalog's order, so the same answers always give the same result.
 * Returns an empty list when too few questions were answered.
 */
export function laneFinderResults(answers: LaneAnswers): LaneResult[] {
  if (answeredCount(answers) < MIN_ANSWERED) return [];
  const scored = TRADE_CAREER_FAMILIES.map((family, order) => {
    const slug = family.slug as TradeFamilySlug;
    const contributions: { reason: string; points: number }[] = [];
    LANE_FINDER_QUESTIONS.forEach((question, index) => {
      const answer = answers[index];
      if (answer === null || answer === undefined) return;
      const option = question.options[answer];
      const points = option.weights[slug] ?? 0;
      if (points > 0 && option.reason) contributions.push({ reason: option.reason, points });
    });
    const score = contributions.reduce((total, contribution) => total + contribution.points, 0);
    const reasons = [...contributions].sort((a, b) => b.points - a.points).slice(0, MAX_REASONS).map((contribution) => contribution.reason);
    return { slug, name: family.name, description: family.description, score, reasons, order };
  })
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order);

  if (scored.length === 0) return [];
  const top = scored[0].score;
  const count = scored[2] && scored[2].score >= top * THIRD_RESULT_SHARE ? 3 : 2;
  return scored.slice(0, count).map(({ slug, name, description, score, reasons }) => ({ slug, name, description, score, reasons }));
}
