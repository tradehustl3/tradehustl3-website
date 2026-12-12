/**
 * Single source for the book's structure. Part and chapter titles match the
 * printed table of contents of the final interior (Nov 3, 2026), which is also
 * used in the seven-page sample reader. The /book Roadmap, the hero chapter
 * count, and the educator curriculum map (/educators) all read this list, so a
 * correction here updates every page at once.
 *
 * Plain data only: no React or Next imports, so tests can load it directly.
 */

export type BookPart = {
  label: string;
  title: string;
  summary: string;
  chapters: readonly string[];
};

export const BOOK_PARTS: readonly BookPart[] = [
  {
    label: "PART I",
    title: "Build the Foundation",
    summary: "Understand what skilled work really is, why demand is growing, and how to begin without experience.",
    chapters: [
      "What a Skilled Trade Really Is",
      "Why Skilled Trades Are in High Demand",
      "College vs. Trades: The Real Math",
      "The No-Experience Path",
      "Learning on the Job",
      "Trade Myths That Keep People Broke",
    ],
  },
  {
    label: "PART II",
    title: "Know the Tradescape",
    summary: "Explore construction, mechanical, electrical, industrial, fabrication, service, maintenance, and facilities careers.",
    chapters: [
      "The Different Types of Skilled Trades",
      "Construction Trades",
      "Mechanical Trades: HVAC, Plumbing, Pipefitting, and Refrigeration",
      "Electrical and Power Trades",
      "Industrial, Energy, and Infrastructure Trades",
      "Fabrication and Precision Trades",
      "Service, Maintenance, and Facilities Trades",
      "Personal Skilled Trades and Solo Ownership Paths",
    ],
  },
  {
    label: "PART III",
    title: "Turn Skill Into Money and Leverage",
    summary: "Learn how certifications, specialization, overtime, side work, and reputation can increase your value.",
    chapters: [
      "Certifications That Actually Matter",
      "How Pay Really Increases in the Trades",
      "Side Work, Overtime, and Specialization",
    ],
  },
  {
    label: "PART IV",
    title: "Turn Leverage Into Control",
    summary: "Move from employee thinking toward leadership, ownership, and a focused 90-Day Action Plan.",
    chapters: [
      "From Employee to Owner",
      "Choosing the Right Trade for You",
      "The Trade Hustle 90-Day Action Plan",
      "Final Word: Build Something That Belongs to You",
    ],
  },
];

export type BookChapter = { number: number; title: string; part: BookPart };

/** Every chapter, numbered in print order (1–21). */
export const BOOK_CHAPTERS: readonly BookChapter[] = BOOK_PARTS.flatMap((part) => part.chapters.map((title) => ({ title, part }))).map(
  (chapter, index) => ({ ...chapter, number: index + 1 }),
);

export const BOOK_CHAPTER_COUNT = BOOK_CHAPTERS.length;

/** Looks up a chapter by its exact printed title; throws so a typo fails the build. */
export function bookChapter(title: string): BookChapter {
  const chapter = BOOK_CHAPTERS.find((candidate) => candidate.title === title);
  if (!chapter) throw new Error(`Unknown book chapter: ${title}`);
  return chapter;
}
