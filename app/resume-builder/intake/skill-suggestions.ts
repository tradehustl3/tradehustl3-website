/**
 * Suggestion lists for the "Skills & Certs" intake step.
 *
 * The trade lists and the shared lists overlap ("Forklift" and "Forklift
 * operator", LOTO under both certifications and safety training). This module
 * merges near-duplicates and gives every suggestion exactly one group, so a
 * customer sees each choice once. It only shapes the example chips: a value a
 * customer already picked or typed is never removed (ChipField keeps showing
 * selected values even when they are no longer a suggestion).
 */
import {
  COMMON_CERTIFICATIONS,
  SAFETY_TRAINING_EXAMPLES,
  SOFTWARE_EXAMPLES,
  TRADE_GUIDANCE,
  type TradeTrack,
} from "../trade-content";

export type SkillGroupKey = "certifications" | "technicalSkills" | "tools" | "equipmentSystems" | "software" | "safety";

export type SkillGroup = {
  key: SkillGroupKey;
  suggestions: string[];
  /** Chips shown before "Show more". Undefined = all. */
  visibleCount?: number;
  /** Starts closed: the step opens with the most common choices only. */
  collapsed: boolean;
};

/**
 * Names that mean the same credential or training. The first one listed for a
 * trade is kept, so a trade's own wording wins over the shared wording.
 */
const SAME_AS: Record<string, string> = {
  "forklift": "forklift",
  "forklift operator": "forklift",
  "forklift operation": "forklift",
  "forklift / lift": "forklift",
  "forklift / telehandler": "forklift",
  "forklift / skid steer": "forklift",
  "lockout/tagout (loto)": "loto",
  "osha loto": "loto",
  "confined space": "confined-space",
  "confined space entry": "confined-space",
  "aerial / scissor lift": "aerial-lift",
  "scissor / boom lift": "aerial-lift",
  "arc flash / nfpa 70e": "nfpa-70e",
  "nfpa 70e arc flash": "nfpa-70e",
  "nfpa 70e": "nfpa-70e",
  "hot work / fire watch": "hot-work",
  "hot-work training": "hot-work",
  "silica awareness": "silica",
  "respirator fit / silica": "silica",
  "scaffold": "scaffold",
  "scaffold user": "scaffold",
  "scaffold user / builder": "scaffold",
  "ladder & scaffold safety": "scaffold",
};

/** A generic suggestion dropped when the list already has a specific one. */
const COVERED_BY: Record<string, RegExp> = {
  "cdl (any class)": /^(cdl class|commercial driver)/i,
};

/** Safety-training families: these live in Safety training, not Certifications. */
const SAFETY_FAMILIES = new Set(
  SAFETY_TRAINING_EXAMPLES.map((value) => skillKey(value)),
);

export function skillKey(value: string): string {
  const normalized = value.trim().toLowerCase().replace(/\s+/g, " ");
  return SAME_AS[normalized] ?? normalized;
}

/** Keeps the first of each same-meaning name and drops generics covered by a specific one. */
export function mergeSuggestions(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    const covered = COVERED_BY[value.trim().toLowerCase()];
    if (covered && values.some((other) => other !== value && covered.test(other.trim()))) continue;
    const key = skillKey(value);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out;
}

/**
 * The step's groups in display order. Certifications and work performed open
 * with the first choices listed for the trade (about 14 chips in all); tools,
 * equipment, software and safety start closed. Search covers every group.
 */
export function skillGroupsFor(trade: TradeTrack | ""): SkillGroup[] {
  const guidance = trade ? TRADE_GUIDANCE[trade] : null;
  const claimed = new Set<string>();
  const take = (values: string[], exclude: (key: string) => boolean = () => false) => {
    const out: string[] = [];
    for (const value of mergeSuggestions(values)) {
      const key = skillKey(value);
      if (claimed.has(key) || exclude(key)) continue;
      claimed.add(key);
      out.push(value);
    }
    return out;
  };

  // Safety training claims its families first, so LOTO, confined space, arc
  // flash and hot work appear only there. The trade's own safety wording is
  // used when the trade lists one.
  const tradeCerts = guidance?.certifications ?? [];
  const tradeSafetyWording = tradeCerts.filter((value) => SAFETY_FAMILIES.has(skillKey(value)));
  const safety = take([...tradeSafetyWording, ...SAFETY_TRAINING_EXAMPLES]);
  const certifications = take([...tradeCerts, ...COMMON_CERTIFICATIONS], (key) => SAFETY_FAMILIES.has(key));
  const technicalSkills = take([...(guidance?.dutyCategories ?? []), ...(guidance?.technicalSkills ?? [])]);
  const tools = take(guidance?.tools ?? []);
  const equipmentSystems = take(guidance?.equipmentSystems ?? []);
  const software = take(SOFTWARE_EXAMPLES);

  return [
    { key: "certifications", suggestions: certifications, visibleCount: 6, collapsed: false },
    { key: "technicalSkills", suggestions: technicalSkills, visibleCount: 8, collapsed: false },
    { key: "tools", suggestions: tools, collapsed: true },
    { key: "equipmentSystems", suggestions: equipmentSystems, collapsed: true },
    { key: "software", suggestions: software, collapsed: true },
    { key: "safety", suggestions: safety, collapsed: true },
  ];
}

/** Suggestions to show for a search: case-insensitive substring match. */
export function matchSuggestions(suggestions: string[], query: string): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return suggestions;
  return suggestions.filter((value) => value.toLowerCase().includes(q));
}
