import type { ToolStoreTradeSlug } from "./trade-tool-guides";

type ChecklistItem = { name: string; purpose: string };
type Section = { title: string; items: readonly ChecklistItem[] };
type PilotGuide = { heading: string; title: string; answer: string; sources: readonly { name: string; url: string }[]; sections: readonly Section[] };

const item = (name: string, purpose: string): ChecklistItem => ({ name, purpose });
const basics = [
  item("Required tool storage", "Check whether your school requires a lockable box or a bag; a small pouch alone may not suffice."),
  item("Tape measure and hand tools", "Match the specified sizes and types of wrenches, drivers and pliers; check what you already own."),
] as const;
export const SAFETY_CHECKLIST = [
  item("Eye protection", "Choose protection with the markings and coverage required for the lab or task."),
  item("Footwear and head protection", "Confirm the required boot, hard hat or safety helmet type, class, fit and markings."),
  item("High-visibility clothing, gloves and hearing protection", "Use the correct task-specific protection whenever required; no one glove or vest covers every hazard."),
] as const;

export const STUDENT_PILOT_GUIDES: Partial<Record<ToolStoreTradeSlug, PilotGuide>> = {
  hvac: {
    heading: "HVAC Trade School Tool Checklist",
    title: "HVAC Trade School Tool List & Starter Tools | TRADE HUSTL3",
    answer: "Start with required hand tools, safety equipment and storage. Confirm the required meter, manifold and exact tool sizes with your instructor before buying. Wireless probes are not automatically a substitute for a required manifold.",
    sources: [
      { name: "Ferris State HVACR program", url: "https://www.ferris.edu/CET/built-env/hvacr/hvacr-technology-associate/" },
      { name: "DMACC HACR tool list (revised Nov 2025)", url: "https://dmacc.edu/pathways/btt/documents/HACR-tool-list.pdf" },
    ],
    sections: [
      { title: "Start Smart — foundational tools", items: [...basics, item("Wire stripper and crimper", "Check wire gauges and terminal types."), item("Hex drivers and nut drivers", "Match required fastener sizes, shaft lengths and compatible drivers.")] },
      { title: "School Ready — confirm with your instructor", items: [item("Tubing cutters and service wrenches", "Match tube material and diameter, wrench sizes, and required hex keys."), item("Thermometer, inspection mirror and snips", "Confirm temperature range and sheet-metal cutting requirements."), item("Meter and leads", "Match required capacitance, current, temperature and measurement category; use only under appropriate training."), item("Manifold and hoses", "Confirm port count, valve type and refrigerant compatibility. Do not substitute probes without instructor approval.")] },
      { title: "Career Ready — optional upgrades", items: [item("Wireless diagnostic probes and pipe-temperature clamps", "Optional advanced service equipment for qualified technicians; check whether your employer supplies it."), item("Digital manifold", "Compare supported refrigerants and included accessories only after the required kit is covered.")] },
    ],
  },
  electrical: {
    heading: "Electrical Trade School Tool Checklist", title: "Electrician Apprentice Tool List & Starter Tools | TRADE HUSTL3",
    answer: "Prioritize specified pliers, strippers, drivers, measuring tools and protection. Verify the exact meter and electrical safety requirements before buying.",
    sources: [
      { name: "Alfred State electrical construction and maintenance", url: "https://www.alfredstate.edu/sat-required-tools/electrical-construction-maintenance-electrician" },
      { name: "Johnson College electrical construction tool list (2026–27)", url: "https://johnson.edu/wp-content/uploads/2026/06/ECT-Tool-List-March-26-full.pdf" },
    ],
    sections: [
      { title: "Start Smart — foundational tools", items: [...basics, item("Lineman, diagonal and long-nose pliers", "Check required lengths, jaw types and whether individual tools or sets are accepted."), item("Wire stripper, crimper and screwdrivers", "Match required gauges, tips and terminal types."), item("Level and hammer", "Check specified types and sizes.")] },
      { title: "School Ready — confirm with your instructor", items: [item("Required insulated tools", "Confirm markings and standards; insulation is not permission to work energized."), item("Specified meter and outlet tester", "Check prescribed model, functions, leads and category. A non-contact indicator alone cannot establish de-energization."), item("Hacksaw, hex keys and drill accessories", "Buy only the types required and equipment not provided by school.")] },
      { title: "Career Ready — optional upgrades", items: [item("Breaker finder or advanced diagnostic meter", "Choose according to assigned work; neither substitutes for a required meter."), item("Specialized crimping equipment", "Often supplied by an employer; training and compatibility govern selection.")] },
    ],
  },
  plumbing: {
    heading: "Plumbing Trade School Tool Checklist", title: "Plumbing Apprentice Tool List & Starter Tools | TRADE HUSTL3",
    answer: "Start with the specified pipe wrenches, pliers, hand tools and protection. Select cutters by pipe material and outside diameter. Drain machines are optional service equipment, not a default student requirement.",
    sources: [
      { name: "SUNY Delhi plumbing, heating and pipefitting tools", url: "https://www.delhi.edu/academics/majors-programs/associates/plumbing-electrical-instrumentation/tool-list/" },
      { name: "Northeast Community College plumbing tool list (2026)", url: "https://northeast.edu/_documents/degrees-and-programs/tools/plmb-tool-list.pdf" },
    ],
    sections: [
      { title: "Start Smart — foundational tools", items: [...basics, item("Tongue-and-groove pliers and pipe wrenches", "Buy the specified sizes and wrench material; protect finished surfaces."), item("Level and hammer", "Check exact length and type.")] },
      { title: "School Ready — confirm with your instructor", items: [item("Tubing and plastic-pipe cutters", "Match pipe material, diameter and required cut quality."), item("Basin wrench, combination wrenches and hex keys", "Check size and access requirements."), item("Hacksaw, drill accessories and other course equipment", "Check deadline, supplies and what the lab provides."), item("Required meter", "Some curricula include electrical testing; follow the specified model and instruction.")] },
      { title: "Career Ready — optional upgrades", items: [item("Toilet auger", "Fixture-specific drain-clearing tool; optional for service work, not universal."), item("Mainline drain machine", "Specialist equipment; verify configuration, reach, training and employer provision.")] },
    ],
  },
  "facilities-maintenance": {
    heading: "Facilities Maintenance Student Tool Checklist", title: "Facilities Maintenance Technician Tool List | TRADE HUSTL3",
    answer: "Build a flexible hand-tool collection for routine mechanical, plumbing and electrical training. Match specialized instruments to your school's program, your training and the equipment you are authorized to service.",
    sources: [
      { name: "Johnson College building/property maintenance list (2026–27)", url: "https://johnson.edu/wp-content/uploads/2026/06/BPM-Tool-List-March-2026.pdf" },
      { name: "Portland Community College facilities maintenance tools", url: "https://www.pcc.edu/programs/facilities-maintenance/tools/" },
    ],
    sections: [
      { title: "Start Smart — foundational tools", items: [...basics, item("Pliers and wire-handling tools", "Match required slip-joint, long-nose, diagonal and tongue-and-groove types."), item("Level and hammer", "Check sizes before buying.")] },
      { title: "School Ready — confirm with your instructor", items: [item("Nut drivers and hex drivers", "Select the required individual sizes."), item("Meter, leads and outlet tester", "Match clamp, temperature and capacitance requirements; follow electrical safety instruction."), item("Tubing cutter, sheet-metal tools and inspection mirror", "Verify tubing sizes and material; compare the school list.")] },
      { title: "Career Ready — optional upgrades", items: [item("Cordless drill and impact driver", "Check batteries, bits and employer equipment before investing."), item("Breaker finder, toilet auger and thermal imaging", "Select according to actual service assignments; advanced diagnostics require training.")] },
    ],
  },
};

export function studentPilotGuide(trade: ToolStoreTradeSlug) {
  return STUDENT_PILOT_GUIDES[trade];
}
