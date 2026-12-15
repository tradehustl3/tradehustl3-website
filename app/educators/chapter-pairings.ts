import { BOOK_PARTS } from "../book/chapters";
import { LANE_FINDER_PATH, START_HERE_PATH, startPathHref } from "../start-here/paths";

/**
 * Each of the book's 21 chapters paired with one free page on the site that
 * covers the same topic, for teachers who want a free companion activity.
 *
 * These are pairings by topic, chosen by TRADE HUSTL3: the free pages don't
 * reproduce the book. Keyed by the printed chapter title in app/book/chapters.ts;
 * tests/educators.test.mjs fails if a chapter is missing or a page isn't live.
 */
export type ChapterLink = { label: string; href: string };
/** One free page per chapter, plus an optional second page when the chapter covers two trades. */
export type ChapterPairing = ChapterLink & { also?: ChapterLink };

export const CHAPTER_PAIRINGS: Readonly<Record<string, ChapterPairing>> = {
  "What a Skilled Trade Really Is": { label: "Trade families and job titles", href: "/resume-examples" },
  "Why Skilled Trades Are in High Demand": { label: "BLS projected openings each year", href: "/resources#outlook-title" },
  "College vs. Trades: The Real Math": { label: "HVAC career path with BLS pay", href: "/pathways/hvac" },
  "The No-Experience Path": { label: "Plan for people new to the trades", href: startPathHref("new-to-the-trades") },
  "Learning on the Job": { label: "How people start: the Train stage", href: "/pathways/facilities-maintenance#train" },
  "Trade Myths That Keep People Broke": { label: "OSHA card myth check", href: "/resources/certifications/osha-outreach-10-30#myth-check" },
  "The Different Types of Skilled Trades": { label: "Compare all trade families", href: "/resume-examples" },
  "Construction Trades": { label: "Construction and carpentry career path", href: "/pathways/construction" },
  "Mechanical Trades: HVAC, Plumbing, Pipefitting, and Refrigeration": {
    label: "HVAC career path",
    href: "/pathways/hvac",
    also: { label: "Plumbing and pipefitting career path", href: "/pathways/plumbing" },
  },
  "Electrical and Power Trades": { label: "Electrical career path", href: "/pathways/electrical" },
  "Industrial, Energy, and Infrastructure Trades": { label: "Industrial maintenance job titles", href: "/resume-examples#industrial-warehouse-maintenance" },
  "Fabrication and Precision Trades": { label: "Welding and fabrication career path", href: "/pathways/welding" },
  "Service, Maintenance, and Facilities Trades": { label: "Facilities maintenance career path", href: "/pathways/facilities-maintenance" },
  "Personal Skilled Trades and Solo Ownership Paths": { label: "The Own stage of a career path", href: "/pathways/hvac#own" },
  "Certifications That Actually Matter": { label: "Credential Center", href: "/resources/certifications" },
  "How Pay Really Increases in the Trades": { label: "The Earn stage, with BLS pay", href: "/pathways/hvac#earn" },
  "Side Work, Overtime, and Specialization": { label: "NATE certification guide", href: "/resources/certifications/nate" },
  "From Employee to Owner": { label: "The Own stage: state license rules", href: "/pathways/facilities-maintenance#own" },
  "Choosing the Right Trade for You": { label: "10-question lane finder", href: LANE_FINDER_PATH },
  "The Trade Hustle 90-Day Action Plan": { label: "Start Here step-by-step plans", href: START_HERE_PATH },
  "Final Word: Build Something That Belongs to You": { label: "Plan for moving up", href: startPathHref("ready-to-lead") },
};

export type ChapterRow = { number: number; title: string; part: string; pairing: ChapterPairing };

export function chapterRows(): { part: string; title: string; rows: ChapterRow[] }[] {
  let number = 0;
  return BOOK_PARTS.map((part) => ({
    part: part.label,
    title: part.title,
    rows: part.chapters.map((title) => {
      number += 1;
      const pairing = CHAPTER_PAIRINGS[title];
      if (!pairing) throw new Error(`No free page paired with chapter "${title}"`);
      return { number, title, part: part.label, pairing };
    }),
  }));
}
