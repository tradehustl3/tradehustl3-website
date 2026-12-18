import type { ToolGrade, ToolTier } from "./tool-catalog";
import type { ToolStoreTradeSlug } from "./trade-tool-guides";

type KitItem = {
  readonly id: string;
  readonly brand: string;
  readonly model: string;
  readonly name: string;
  readonly purpose: string;
  readonly proposedGrade: ToolGrade;
  /** USD planning allocation — not a retailer quote, listing price or offer. */
  readonly allocation: number;
  readonly source: string;
  readonly catalogId?: string;
};

export const HVAC_SCHOOL_READY_KIT = {
  id: "hvac-school-ready-200",
  title: "HVAC/R School Ready Kit",
  trade: "hvac",
  stage: "enter",
  audience: "Trade school student",
  budgetUSD: 200,
  status: "proposed",
  editorial: "pending",
  affiliate: "pending",
  photography: "pending",
  items: [
    { id: "3m-sf401af", brand: "3M", model: "SF401AF", name: "Clear anti-fog safety glasses", purpose: "First priority: confirm impact marking, fit and any task-specific protection required by your school.", proposedGrade: "G2", allocation: 8, source: "https://multimedia.3m.com/mws/media/2083208O/construction-personal-protective-equipment-ppe-catalog-united-states.pdf" },
    { id: "workpro-w081022a", brand: "WORKPRO", model: "W081022A", name: "16-inch tool bag", purpose: "Store and carry hand tools; confirm whether a lockable box is required.", proposedGrade: "G1", allocation: 20, source: "https://workprotools.com/products/workpro-16-inch-close-top-wide-mouth-tool-storage-bag-with-water-proof-rubber-base-w081022a-16" },
    { id: "klein-32500", brand: "Klein Tools", model: "32500", name: "11-in-1 screwdriver and nut driver", purpose: "Common panel fasteners and 1/4-, 5/16- and 3/8-inch nut sizes; not a substitute for separate magnetic drivers unless your instructor accepts it.", proposedGrade: "G2", allocation: 16, source: "https://www.kleintools.com/catalog/multi-bit-nut-drivers/11-1-multi-bit-screwdrivernut-driver-phillips-slotted-square-torx", catalogId: "klein-32500" },
    { id: "klein-1001", brand: "Klein Tools", model: "1001", name: "Wire stripper, crimper and cutter", purpose: "Match the required conductor gauges and terminal types. Ordinary hand tools are not for energized work.", proposedGrade: "G2", allocation: 22, source: "https://www.kleintools.com/catalog/combination-cutting-tools/multi-tool-stripper-crimper-wire-cutter-8-22-awg" },
    { id: "workpro-w003210ah", brand: "WORKPRO", model: "W003210AH", name: "6-, 8- and 10-inch adjustable wrench set", purpose: "Mechanical fittings; select the required jaw opening and wrench size.", proposedGrade: "G1", allocation: 33, source: "https://workprotools.com/products/workpro-3-piece-adjustable-wrench-set-forged-carbon-steel-chrome-plated-sae-metric-scale-6-inch-8-inch-10-inch" },
    { id: "irwin-2078216", brand: "IRWIN", model: "2078216", name: "6-inch long-nose pliers with cutter", purpose: "Grip and handle small components and wiring during supervised, de-energized work.", proposedGrade: "G2", allocation: 12, source: "https://www.irwintools.com/product/2078216/vise-grip-6-long-nose-pliers" },
    { id: "irwin-2078306", brand: "IRWIN", model: "2078306", name: "6-inch diagonal cutting pliers", purpose: "Cut compatible wire; follow the cutter's material and size limits.", proposedGrade: "G2", allocation: 14, source: "https://www.irwintools.com/product/2078306/vise-grip-6-diagonal-cutting-pliers" },
    { id: "irwin-7wr", brand: "IRWIN", model: "7WR / 702L3", name: "7-inch locking pliers", purpose: "Grip appropriate mechanical components.", proposedGrade: "G2", allocation: 22, source: "https://www.aih.com/Brands/Irwin/Catalog/Hand-Tools/PET7WR" },
    { id: "robinair-10696", brand: "Robinair", model: "10696", name: "Refrigeration service valve wrench", purpose: "Square ratchet sizes for service valves; confirm the required hex-key adapter and other model-specific accessories.", proposedGrade: "G2", allocation: 25, source: "https://www.robinair.com/products/reversible-ratchet-wrench-14-inch-316-inch-38-inch-and-516-inch-square" },
  ] as readonly KitItem[],
  followUp: [
    "CHANNELLOCK 430 (10-inch tongue-and-groove pliers), Stanley 30-455 (25-foot tape) and a school-accepted rechargeable headlamp.",
    "Required boots, gloves, high-visibility clothing, hard hat or other task-specific PPE take priority over optional tools; eyewear is the only PPE included here.",
    "If required, obtain the specified meter, manifold and hoses, separate magnetic nut drivers, tubing cutters, thermometers and other course equipment. This is a partial starter plan, not a complete school-required kit.",
    "Wireless gauges, Bluetooth clamps, vacuum pumps and recovery equipment are optional upgrades unless required by the school.",
  ],
} as const;

export function kitAllocationTotal(kit: typeof HVAC_SCHOOL_READY_KIT): number {
  return kit.items.reduce((total, item) => total + item.allocation, 0);
}

/** Unverified models and planning allocations must never enter the public product catalog. */
export function studentKitForReview(trade: ToolStoreTradeSlug, tier: ToolTier, review: boolean) {
  return review && trade === HVAC_SCHOOL_READY_KIT.trade && tier === HVAC_SCHOOL_READY_KIT.stage ? HVAC_SCHOOL_READY_KIT : undefined;
}
