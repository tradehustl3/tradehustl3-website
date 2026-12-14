/**
 * The lane finder: 10 questions that suggest 2 or 3 trade families.
 *
 * How it works, in full (this file is the whole model):
 * - Each answer adds points to the trade families it fits. The weights are
 *   TRADE HUSTL3 career advice, not a test or a prediction; the page says so.
 * - The families with the most points are suggested, with the answers that gave
 *   each one its points quoted back as the reasons.
 * - Where a weight restates a fact (how people usually start a trade), it
 *   follows the "How to become one" text already on the site
 *   (app/home-find-your-lane-data.ts, from the BLS Occupational Outlook Handbook).
 *
 * The browser calculates suggestions. New share links put choices after #,
 * which a browser does not transmit in HTTP requests. Legacy query links
 * are accepted only to migrate them to the new share format.
 */

export type LaneFamilySlug =
  | "hvac-refrigeration"
  | "electrical-low-voltage"
  | "plumbing-pipefitting"
  | "construction-carpentry"
  | "facilities-property-apartment-maintenance"
  | "welding-fabrication-machining"
  | "general-labor-trade-helpers"
  | "commercial-driving-transportation"
  | "warehouse-logistics-material-handling"
  | "industrial-warehouse-maintenance"
  | "landscaping-grounds-maintenance"
  | "roadwork-paving-concrete-heavy-equipment"
  | "roofing-exterior-trades"
  | "automotive-diesel-fleet-maintenance";

export type LaneOption = {
  /** One letter, used in the shareable answer code. */
  id: string;
  label: string;
  weights: Partial<Record<LaneFamilySlug, number>>;
};

export type LaneQuestion = {
  id: string;
  prompt: string;
  options: readonly LaneOption[];
};

export const LANE_QUESTIONS: readonly LaneQuestion[] = [
  {
    id: "q1",
    prompt: "Where would you most like to work?",
    options: [
      { id: "a", label: "Inside buildings, like homes, offices, and apartments", weights: { "facilities-property-apartment-maintenance": 3, "hvac-refrigeration": 2, "electrical-low-voltage": 2, "plumbing-pipefitting": 2 } },
      { id: "b", label: "Outdoors, on job sites or the land", weights: { "construction-carpentry": 2, "roadwork-paving-concrete-heavy-equipment": 3, "landscaping-grounds-maintenance": 3, "roofing-exterior-trades": 3 } },
      { id: "c", label: "In a shop, plant, or warehouse", weights: { "welding-fabrication-machining": 3, "industrial-warehouse-maintenance": 3, "warehouse-logistics-material-handling": 3, "automotive-diesel-fleet-maintenance": 2 } },
      { id: "d", label: "On the road, moving between places", weights: { "commercial-driving-transportation": 4, "hvac-refrigeration": 1 } },
    ],
  },
  {
    id: "q2",
    prompt: "Which would you rather work on?",
    options: [
      { id: "a", label: "Heating, cooling, and refrigeration systems", weights: { "hvac-refrigeration": 4, "facilities-property-apartment-maintenance": 1 } },
      { id: "b", label: "Wiring, power, and controls", weights: { "electrical-low-voltage": 4, "industrial-warehouse-maintenance": 1 } },
      { id: "c", label: "Pipes, water, and drains", weights: { "plumbing-pipefitting": 4, "facilities-property-apartment-maintenance": 1 } },
      { id: "d", label: "Wood, framing, and finish work", weights: { "construction-carpentry": 4, "roofing-exterior-trades": 1 } },
      { id: "e", label: "Metal: cutting, joining, and shaping it", weights: { "welding-fabrication-machining": 4 } },
      { id: "f", label: "Engines, trucks, and machines", weights: { "automotive-diesel-fleet-maintenance": 4, "roadwork-paving-concrete-heavy-equipment": 1, "industrial-warehouse-maintenance": 1 } },
      { id: "g", label: "Plants, lawns, and outdoor spaces", weights: { "landscaping-grounds-maintenance": 4 } },
      { id: "h", label: "A little bit of everything", weights: { "facilities-property-apartment-maintenance": 3, "general-labor-trade-helpers": 2 } },
    ],
  },
  {
    id: "q3",
    prompt: "How do you feel about working up high, on ladders or roofs?",
    options: [
      { id: "a", label: "Heights don't bother me", weights: { "roofing-exterior-trades": 3, "construction-carpentry": 1, "electrical-low-voltage": 1 } },
      { id: "b", label: "I'd rather keep my feet on the ground", weights: { "landscaping-grounds-maintenance": 1, "warehouse-logistics-material-handling": 1, "commercial-driving-transportation": 1, "automotive-diesel-fleet-maintenance": 1 } },
      { id: "c", label: "Not sure yet", weights: {} },
    ],
  },
  {
    id: "q4",
    prompt: "How physical do you want your workday to be?",
    options: [
      { id: "a", label: "Heavy, physical work most of the day", weights: { "general-labor-trade-helpers": 2, "construction-carpentry": 2, "roofing-exterior-trades": 2, "roadwork-paving-concrete-heavy-equipment": 1, "landscaping-grounds-maintenance": 1, "warehouse-logistics-material-handling": 1 } },
      { id: "b", label: "Hands-on, but mixed with thinking and fixing", weights: { "hvac-refrigeration": 1, "plumbing-pipefitting": 1, "electrical-low-voltage": 1, "facilities-property-apartment-maintenance": 1, "welding-fabrication-machining": 1, "automotive-diesel-fleet-maintenance": 1 } },
      { id: "c", label: "Lighter physical work", weights: { "commercial-driving-transportation": 1, "industrial-warehouse-maintenance": 1 } },
    ],
  },
  {
    id: "q5",
    prompt: "How do you feel about working in the weather?",
    options: [
      { id: "a", label: "Rain or shine, I'm fine outside", weights: { "landscaping-grounds-maintenance": 2, "roofing-exterior-trades": 2, "roadwork-paving-concrete-heavy-equipment": 2, "construction-carpentry": 1 } },
      { id: "b", label: "Some time outside is fine", weights: { "hvac-refrigeration": 1, "plumbing-pipefitting": 1, "electrical-low-voltage": 1 } },
      { id: "c", label: "I'd rather stay indoors", weights: { "warehouse-logistics-material-handling": 1, "industrial-warehouse-maintenance": 1, "facilities-property-apartment-maintenance": 1 } },
    ],
  },
  {
    id: "q6",
    prompt: "Which kind of problem do you most like solving?",
    options: [
      { id: "a", label: "Figuring out why something broke", weights: { "hvac-refrigeration": 3, "automotive-diesel-fleet-maintenance": 3, "industrial-warehouse-maintenance": 3, "electrical-low-voltage": 2, "facilities-property-apartment-maintenance": 2 } },
      { id: "b", label: "Building something from a plan", weights: { "construction-carpentry": 3, "electrical-low-voltage": 1, "plumbing-pipefitting": 1, "welding-fabrication-machining": 1 } },
      { id: "c", label: "Doing careful, precise work", weights: { "welding-fabrication-machining": 3, "electrical-low-voltage": 2 } },
      { id: "d", label: "Keeping things moving and organized", weights: { "warehouse-logistics-material-handling": 3, "commercial-driving-transportation": 2, "general-labor-trade-helpers": 1 } },
    ],
  },
  {
    id: "q7",
    prompt: "Would you like to drive or run big machines as part of the job?",
    options: [
      { id: "a", label: "Yes, driving trucks or buses", weights: { "commercial-driving-transportation": 4 } },
      { id: "b", label: "Yes, running heavy equipment like loaders and excavators", weights: { "roadwork-paving-concrete-heavy-equipment": 4, "warehouse-logistics-material-handling": 1 } },
      { id: "c", label: "Driving between jobs is enough", weights: { "hvac-refrigeration": 1, "plumbing-pipefitting": 1, "electrical-low-voltage": 1, "facilities-property-apartment-maintenance": 1 } },
      { id: "d", label: "No, I'd rather not", weights: {} },
    ],
  },
  {
    id: "q8",
    prompt: "Who would you rather work around most days?",
    options: [
      { id: "a", label: "Customers and residents", weights: { "facilities-property-apartment-maintenance": 3, "hvac-refrigeration": 2, "plumbing-pipefitting": 2 } },
      { id: "b", label: "A crew", weights: { "construction-carpentry": 2, "roofing-exterior-trades": 2, "roadwork-paving-concrete-heavy-equipment": 2, "general-labor-trade-helpers": 2, "landscaping-grounds-maintenance": 1 } },
      { id: "c", label: "Mostly on my own", weights: { "commercial-driving-transportation": 3, "welding-fabrication-machining": 1, "industrial-warehouse-maintenance": 1, "automotive-diesel-fleet-maintenance": 1 } },
    ],
  },
  {
    id: "q9",
    prompt: "How would you like to get started?",
    options: [
      { id: "a", label: "Start working right away and learn on the job", weights: { "general-labor-trade-helpers": 3, "warehouse-logistics-material-handling": 3, "facilities-property-apartment-maintenance": 2, "landscaping-grounds-maintenance": 2, "roadwork-paving-concrete-heavy-equipment": 1 } },
      { id: "b", label: "A few months to two years of school or training first", weights: { "hvac-refrigeration": 2, "welding-fabrication-machining": 2, "commercial-driving-transportation": 2 } },
      { id: "c", label: "A multi-year paid apprenticeship", weights: { "electrical-low-voltage": 3, "plumbing-pipefitting": 3, "construction-carpentry": 1, "roadwork-paving-concrete-heavy-equipment": 1 } },
    ],
  },
  {
    id: "q10",
    prompt: "What matters most to you in the long run?",
    options: [
      { id: "a", label: "A skill I can get licensed or certified in", weights: { "electrical-low-voltage": 2, "plumbing-pipefitting": 2, "hvac-refrigeration": 2 } },
      { id: "b", label: "Steady work close to home", weights: { "facilities-property-apartment-maintenance": 2, "industrial-warehouse-maintenance": 1, "warehouse-logistics-material-handling": 1 } },
      { id: "c", label: "Running my own business someday", weights: { "landscaping-grounds-maintenance": 2, "hvac-refrigeration": 1, "plumbing-pipefitting": 1, "roofing-exterior-trades": 1, "construction-carpentry": 1, "automotive-diesel-fleet-maintenance": 1 } },
      { id: "d", label: "Getting in fast and moving up", weights: { "general-labor-trade-helpers": 2, "warehouse-logistics-material-handling": 1, "commercial-driving-transportation": 1 } },
    ],
  },
];

/** Catalog order, used to break ties the same way every time. */
export const LANE_FAMILY_ORDER: readonly LaneFamilySlug[] = [
  "hvac-refrigeration",
  "electrical-low-voltage",
  "plumbing-pipefitting",
  "construction-carpentry",
  "facilities-property-apartment-maintenance",
  "welding-fabrication-machining",
  "general-labor-trade-helpers",
  "commercial-driving-transportation",
  "warehouse-logistics-material-handling",
  "industrial-warehouse-maintenance",
  "landscaping-grounds-maintenance",
  "roadwork-paving-concrete-heavy-equipment",
  "roofing-exterior-trades",
  "automotive-diesel-fleet-maintenance",
];

/** Unanswered questions are "-" in the answer code. */
export const UNANSWERED = "-";
export const LANE_STORAGE_KEY = "tradehustl3_lane_finder_v1";

export type LaneAnswers = readonly (string | null)[];

/** Reads ?a=abcd... (the share link) or q1..q10 (the plain form submit). */
export function parseLaneAnswers(params: Record<string, string | string[] | undefined>): LaneAnswers {
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const code = first(params.a) ?? "";
  return LANE_QUESTIONS.map((question, index) => {
    const value = first(params[question.id]) ?? code[index];
    return question.options.some((option) => option.id === value) ? (value as string) : null;
  });
}

export function encodeLaneAnswers(answers: LaneAnswers): string {
  return answers.map((answer) => answer ?? UNANSWERED).join("");
}

export function hasAnyAnswer(answers: LaneAnswers): boolean {
  return answers.some((answer) => answer !== null);
}

export function unansweredQuestions(answers: LaneAnswers): LaneQuestion[] {
  return LANE_QUESTIONS.filter((_, index) => answers[index] === null);
}

export type LaneReason = { question: string; answer: string; points: number };
export type LaneSuggestion = { family: LaneFamilySlug; score: number; reasons: LaneReason[] };

/** At most this many reasons are quoted for each suggested family. */
const MAX_REASONS = 3;
/** A third family is suggested only when it scores at least this share of the top family. */
const THIRD_SUGGESTION_SHARE = 0.75;

export function suggestLanes(answers: LaneAnswers): LaneSuggestion[] {
  const scores = new Map<LaneFamilySlug, number>(LANE_FAMILY_ORDER.map((family) => [family, 0]));
  const reasons = new Map<LaneFamilySlug, LaneReason[]>(LANE_FAMILY_ORDER.map((family) => [family, []]));

  LANE_QUESTIONS.forEach((question, index) => {
    const option = question.options.find((candidate) => candidate.id === answers[index]);
    if (!option) return;
    for (const [family, points] of Object.entries(option.weights) as [LaneFamilySlug, number][]) {
      scores.set(family, (scores.get(family) ?? 0) + points);
      reasons.get(family)?.push({ question: question.prompt, answer: option.label, points });
    }
  });

  const ranked = [...LANE_FAMILY_ORDER]
    .filter((family) => (scores.get(family) ?? 0) > 0)
    .sort((a, b) => (scores.get(b) ?? 0) - (scores.get(a) ?? 0) || LANE_FAMILY_ORDER.indexOf(a) - LANE_FAMILY_ORDER.indexOf(b));

  const top = scores.get(ranked[0]) ?? 0;
  const count = ranked.length >= 3 && (scores.get(ranked[2]) ?? 0) >= top * THIRD_SUGGESTION_SHARE ? 3 : 2;

  return ranked.slice(0, count).map((family) => ({
    family,
    score: scores.get(family) ?? 0,
    // Strongest reasons first; ties keep question order.
    reasons: [...(reasons.get(family) ?? [])].sort((a, b) => b.points - a.points).slice(0, MAX_REASONS),
  }));
}


const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export function saveLaneAnswers(answers: LaneAnswers) {
  try {
    window.localStorage.setItem(LANE_STORAGE_KEY, JSON.stringify({ code: encodeLaneAnswers(answers), savedAt: Date.now() }));
  } catch {
    // Browsing restrictions should not prevent a result.
  }
}

export function clearLaneAnswers() {
  try { window.localStorage.removeItem(LANE_STORAGE_KEY); } catch { /* local storage unavailable */ }
}

export function readLaneAnswers(): LaneAnswers | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(LANE_STORAGE_KEY) ?? "null");
    if (!saved || typeof saved.code !== "string" || !Number.isFinite(saved.savedAt)) return null;
    if (Date.now() - saved.savedAt > RETENTION_MS) {
      clearLaneAnswers();
      return null;
    }
    const answers = parseLaneAnswers({ a: saved.code });
    return hasAnyAnswer(answers) ? answers : null;
  } catch {
    return null;
  }
}
