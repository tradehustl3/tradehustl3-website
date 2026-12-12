/**
 * Single source for the book's structure. Part and chapter titles match the
 * printed table of contents of the final 486-page interior (Nov 3, 2026), which
 * is also used in the seven-page sample reader. The Roadmap summaries and
 * hero chapter count, and the /educators chapter table all use this list.
 */
export const BOOK_PARTS = [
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
] as const;

export const BOOK_CHAPTERS: readonly string[] = BOOK_PARTS.flatMap((part) => part.chapters);
export const BOOK_CHAPTER_COUNT = BOOK_CHAPTERS.length;

/** What a program gets with the book, shown on /book and /educators. Restates the printed book. */
export const BOOK_PROGRAM_HIGHLIGHTS = [
  "21 chapters in four parts, from the no-experience path to a 90-Day Action Plan",
  "Every chapter opens with “What You Will Learn” objectives, so it can anchor a lesson plan",
  "Part II walks through construction, mechanical, electrical, industrial, fabrication, service, maintenance, and facilities careers",
  "Appendix A lists 200 skilled trades; Appendix B is a training, certification, and supply-house resource directory; Appendix C holds the official source notes",
  "Written for people starting from zero, so no trade experience is required",
];
