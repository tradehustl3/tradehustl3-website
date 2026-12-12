import { BOOK_CHAPTERS, type BookChapter } from "../book/chapters";
import { pathwayPath } from "../pathways/pathway-data";
import { LANE_FINDER_PATH, START_HERE_PATH, journeyPath } from "../start-here/journeys";

/**
 * Educator curriculum map: each book chapter, and the free TRADE HUSTL3 pages a
 * class can use alongside it.
 *
 * Rules (enforced in tests/educators.test.ts):
 * - Every chapter in the book appears, in print order (chapter titles come from
 *   app/book/chapters.ts).
 * - Links go only to pages that are live today. A chapter with no matching page
 *   stays "book only" rather than getting a loose link.
 * - Learning objectives are the book's own "What You Will Learn" lists. They are
 *   not on the site yet, so `objectives` stays empty until the founder supplies
 *   them from the final interior. Never write objectives here from memory.
 *
 * Plain data only: no React or Next imports, so tests can load it directly.
 */

export type CurriculumLink = { label: string; href: string };

export type CurriculumRow = {
  chapter: BookChapter;
  /** Verbatim "What You Will Learn" objectives from the book, once supplied. */
  objectives: readonly string[];
  links: readonly CurriculumLink[];
};

const tradeFamily = (slug: string, label: string): CurriculumLink => ({ label, href: `/resources/certifications#trade-${slug}` });

const LINKS_BY_CHAPTER: Readonly<Record<number, readonly CurriculumLink[]>> = {
  1: [
    { label: "Trade Explorer: every trade family and its job titles", href: "/resume-examples" },
    { label: "Start Here: pick a path", href: START_HERE_PATH },
  ],
  2: [{ label: "Job outlook from the U.S. Bureau of Labor Statistics", href: "/resources#outlook-title" }],
  3: [{ label: "Job outlook and median pay, with sources", href: "/resources#outlook-title" }],
  4: [{ label: "Start Here: New to the Trades", href: journeyPath("new-to-the-trades") }],
  5: [{ label: "Facilities maintenance pathway: learning on the job", href: pathwayPath("facilities-maintenance") }],
  6: [],
  7: [
    { label: "Trade Explorer", href: "/resume-examples" },
    { label: "Lane finder quiz", href: LANE_FINDER_PATH },
  ],
  8: [tradeFamily("construction-carpentry", "Construction & carpentry credentials")],
  9: [
    { label: "HVAC & Refrigeration pathway map", href: pathwayPath("hvac-refrigeration") },
    tradeFamily("plumbing-pipefitting", "Plumbing & pipefitting credentials"),
  ],
  10: [tradeFamily("electrical-low-voltage", "Electrical & low-voltage credentials")],
  11: [
    tradeFamily("industrial-warehouse-maintenance", "Industrial maintenance credentials"),
    tradeFamily("roadwork-paving-concrete-heavy-equipment", "Heavy equipment credentials"),
  ],
  12: [tradeFamily("welding-fabrication-machining", "Welding & fabrication credentials")],
  13: [{ label: "Facilities maintenance pathway map", href: pathwayPath("facilities-maintenance") }],
  14: [],
  15: [{ label: "Credential Center: every certification, license, and training card", href: "/resources/certifications" }],
  16: [{ label: "Median pay by occupation, with sources", href: "/resources#outlook-title" }],
  17: [{ label: "Where a pathway leads: specializing and advancing", href: `${pathwayPath("hvac-refrigeration")}#stage-advancement` }],
  18: [{ label: "Start Here: Ready to Lead", href: journeyPath("ready-to-lead") }],
  19: [{ label: "Lane finder quiz", href: LANE_FINDER_PATH }],
  20: [
    { label: "Start Here: pick a path and its next steps", href: START_HERE_PATH },
    { label: "Trade tool lists", href: "/tools" },
  ],
  21: [],
};

/** Objectives keyed by chapter number. Empty until supplied from the book. */
const OBJECTIVES_BY_CHAPTER: Readonly<Record<number, readonly string[]>> = {};

export const CURRICULUM_MAP: readonly CurriculumRow[] = BOOK_CHAPTERS.map((chapter) => ({
  chapter,
  objectives: OBJECTIVES_BY_CHAPTER[chapter.number] ?? [],
  links: LINKS_BY_CHAPTER[chapter.number] ?? [],
}));
