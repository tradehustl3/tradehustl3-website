import type { TradeLandingContent } from "./trade-landing-content";
import { COST_FAQ, EXAMPLES_DISCLAIMER, PACKAGE_BULLETS, PACKAGE_NOTE, tradeSteps } from "./trade-landing-shared";

/** Industrial, plant and warehouse-equipment maintenance landing page. */
export const INDUSTRIAL_MAINTENANCE_LANDING: TradeLandingContent = {
  slug: "industrial-warehouse-maintenance",
  trade: "Industrial & Warehouse Maintenance",
  shortName: "Industrial Maintenance Resume Builder",
  breadcrumbName: "Industrial Maintenance",
  analyticsItem: "resume_builder_industrial_maintenance",
  ctaLocations: { header: "industrial_maintenance_header", hero: "industrial_maintenance_hero", pricing: "industrial_maintenance_pricing_card", closing: "industrial_maintenance_footer_cta" },
  seoTitle: "Industrial Maintenance Technician Resume | TRADE HUSTL3",
  seoDescription:
    "Build an industrial maintenance, millwright, or plant technician resume around your PLC, conveyor, motor, and hydraulic work. Preview free; $9.99 once to unlock.",
  ogImage: "/optimized/og-resume-v3.jpg",
  targetQueries: ["industrial maintenance technician resume", "maintenance mechanic resume", "millwright resume", "plant maintenance resume example", "plc technician resume"],
  hero: {
    kicker: "/ INDUSTRIAL MAINTENANCE RESUME BUILDER",
    heading: "WHEN THE LINE GOES DOWN,",
    headingAccent: "THEY CALL YOU.",
    lead:
      "Plants hire for the equipment on their floor. Build a resume that names the conveyors, drives, PLCs, hydraulics, and packaging lines you troubleshoot, and shows you do it locked out and documented.",
    ctaLabel: "Build my maintenance tech resume",
    proofStats: [
      { value: "$0", label: "Preview before payment" },
      { value: "Line-ready", label: "Mechanical, electrical & controls" },
      { value: "$9.99", label: "One-time unlock · no subscription" },
    ],
  },
  pricing: {
    kicker: "/ ONE STRAIGHTFORWARD PACKAGE",
    heading: "PREVIEW FIRST. PAY ONCE.",
    subhead: "One completed industrial maintenance resume, built only from the equipment and results you enter.",
    bullets: ["Electrical, mechanical and controls skills kept separate", ...PACKAGE_BULLETS],
    ctaLabel: "Build my maintenance tech resume",
  },
  valueProps: {
    kicker: "/ WHY THIS ONE",
    heading: "BUILT FOR MULTI-CRAFT TECHS",
    items: [
      { label: "Electrical and mechanical", items: ["Most plants want both. Show each side clearly so you aren't read as a parts changer or an electrician only."] },
      { label: "The level of controls work", items: ["Reading ladder logic, replacing I/O, and writing programs are different skills. Say which one you do."] },
      { label: "Downtime work", items: ["Explain how you find root cause and get a line back. Use downtime numbers only when plant records support them."] },
      { label: "Safety discipline", items: ["Lockout/tagout, arc-flash awareness, and permit work belong beside the repair, not at the bottom of the page."] },
    ],
  },
  whoItIsFor: {
    kicker: "/ WHO THIS IS FOR",
    heading: "PLANTS, DISTRIBUTION CENTERS, AND PRODUCTION LINES",
    items: [
      "Industrial and plant maintenance technicians",
      "Maintenance mechanics and millwrights",
      "Electro-mechanical and controls technicians",
      "Conveyor and automation technicians",
      "Packaging-line mechanics",
      "Ammonia refrigeration technicians",
      "Maintenance planners and shift leads",
      "Operators moving into maintenance",
    ],
  },
  skills: {
    kicker: "/ INDUSTRIAL MAINTENANCE SKILLS",
    heading: "SPLIT YOUR SKILLS BY CRAFT",
    intro: "A maintenance manager scans for gaps on the team. Make your strong side easy to see.",
    groups: [
      { label: "Mechanical", items: ["Bearing, chain & belt replacement", "Gearbox & coupling repair", "Shaft & laser alignment", "Pump & seal rebuilds", "Conveyor tracking & repair"] },
      { label: "Electrical", items: ["Three-phase motor troubleshooting", "Motor controls & starters", "VFD setup & fault diagnosis", "Sensor & photo-eye replacement", "Schematic reading"] },
      { label: "Controls & fluid power", items: ["PLC input/output troubleshooting", "HMI fault review", "Pneumatic cylinders & valves", "Hydraulic power units", "Robot recovery & basic faults"] },
      { label: "Reliability", items: ["Preventive & predictive maintenance", "Root-cause analysis", "CMMS work orders", "Spare-parts control", "Lockout/tagout (LOTO)"] },
    ],
  },
  tools: {
    kicker: "/ TOOLS & PLANT SYSTEMS",
    heading: "NAME THE TEST GEAR AND THE PLATFORM",
    intro: "List PLC brands, CMMS names, and instruments only if you have used them on the job.",
    groups: [
      { label: "Test instruments", items: ["Multimeter & clamp meter", "Insulation tester (megger)", "Infrared camera", "Vibration meter", "Laser alignment tool"] },
      { label: "Mechanical tools", items: ["Bearing puller & heater", "Torque wrench", "Dial indicator", "Rigging & chain falls", "Welder, if qualified"] },
      { label: "Software & controls", items: ["Allen-Bradley or Siemens PLCs", "HMI panels", "CMMS", "Electrical drawing software", "OEM manuals"] },
    ],
  },
  certifications: {
    kicker: "/ TRAINING & CREDENTIALS",
    heading: "SAFETY AND TECHNICAL TRAINING THAT COUNTS",
    intro: "Plants vary. List what you completed and who provided it.",
    items: [
      "Lockout/tagout (LOTO) training",
      "NFPA 70E electrical safety training",
      "OSHA 10-Hour or 30-Hour General Industry",
      "EPA Section 608, if you handle refrigerant",
      "RETA credential for ammonia refrigeration",
      "PLC or OEM equipment training",
      "CMRP, if earned",
      "Aerial lift and forklift operator training",
    ],
    note:
      "LOTO, aerial lift, and forklift training come from your employer and are not portable licenses. Write them as training, with the year.",
  },
  accomplishments: {
    kicker: "/ INDUSTRIAL MAINTENANCE EXAMPLES",
    heading: "EXAMPLE BULLETS FROM THE PLANT FLOOR",
    intro: "Name the asset, the fault, the fix, and how you know it worked. Replace every bracket with your own facts.",
    examples: [
      "Maintained [number] [conveyors / packaging lines / presses] across [area or shifts] in a [type] plant.",
      "Troubleshot [VFD / sensor / motor] faults with a multimeter and schematics, restoring production on [line].",
      "Completed [number] PM work orders per [week], recording findings and parts in [CMMS].",
      "Replaced and laser-aligned [motors / pumps / gearboxes], checking vibration and temperature after startup.",
      "Used PLC status screens to isolate failed inputs and outputs on [equipment].",
      "Led root-cause review on repeat [failure type], leading to [change on record].",
      "Entry level: [operator / apprentice] experience performing lubrication, changeovers, and minor adjustments.",
    ],
    disclaimer: EXAMPLES_DISCLAIMER("plant maintenance work"),
  },
  resumeExample: {
    kicker: "/ FILL-IN PLANT TECH RESUME",
    heading: "INDUSTRIAL MAINTENANCE RESUME EXAMPLE",
    intro: "A clean layout to follow. Bracketed text is instruction, not a real person's work history.",
    name: "[Your name]",
    contact: "[City, State] · [Phone] · [Professional email]",
    targetTitle: "INDUSTRIAL MAINTENANCE TECHNICIAN",
    sections: [
      { label: "Professional summary", body: "Multi-craft technician with [years] in [industry]. Skilled in [mechanical strength] and [electrical or controls strength] on [equipment types]." },
      { label: "Skills", items: ["Mechanical: [systems]", "Electrical and controls: [systems and level of PLC work]", "Reliability: [PM, CMMS, root cause]"] },
      { label: "Experience", items: ["[Company] — [Job title] — [Dates]", "Maintained [assets] on [shift or area].", "Diagnosed [fault type], resulting in [documented outcome]."] },
      { label: "Training", items: ["[LOTO / NFPA 70E / PLC course], [provider], [year]"] },
    ],
    guidance: [
      { label: "Mechanical-leaning tech", body: "Lead with power transmission, pumps, alignment, and rebuild work." },
      { label: "Controls-leaning tech", body: "Lead with PLC platforms, drives, sensors, and what you can change in a program." },
      { label: "Operator moving up", body: "Lead with machine knowledge, changeovers, and any maintenance tasks you were trusted to do." },
    ],
    bulletTip: "CMMS history, downtime logs, and PM compliance reports are the best sources for numbers. Skip estimates.",
  },
  howItWorks: tradeSteps("industrial maintenance", "Industrial & Warehouse Maintenance", "equipment, controls, and test tools"),
  ats: {
    heading: "PLANT KEYWORDS WITHOUT THE STUFFING",
    body: [
      "Spell out a term once before using its short form, such as “variable-frequency drive (VFD)” and “programmable logic controller (PLC).”",
      "Mirror the posting where it is true. A food plant, a distribution center, and a steel mill use different words for similar work.",
      "Keep your level of skill honest. A technical interview or bench test will check it.",
    ],
  },
  faq: {
    kicker: "/ INDUSTRIAL MAINTENANCE FAQ",
    heading: "PLANT MAINTENANCE RESUME QUESTIONS, ANSWERED",
    items: [
      { question: "What should an industrial maintenance resume include?", answer: "The equipment you maintained, mechanical and electrical skills in separate groups, your PLC level, CMMS use, safety training, and work history tied to real assets." },
      { question: "How do I describe PLC experience honestly?", answer: "Say exactly what you do: check status lights and I/O, go online to find a fault, edit logic, or write programs. Name the platform you used." },
      { question: "Is this different from a facilities maintenance resume?", answer: "Yes. Facilities work focuses on buildings and tenants. Industrial maintenance focuses on production equipment such as conveyors, drives, and packaging lines." },
      { question: "Can a machine operator use this to move into maintenance?", answer: "Yes. Lead with the machines you know, changeovers, lubrication, and minor repairs, and keep them labeled as operator duties." },
      { question: "Should I list downtime reduction?", answer: "Only with a number from plant records and a clear explanation of your part in it. Otherwise describe the failure you fixed and how you confirmed the repair." },
      COST_FAQ,
    ],
  },
  closingCta: {
    kicker: "/ READY WHEN YOU ARE",
    heading: "GET YOUR RESUME BACK ONLINE.",
    body: "Your equipment, crafts, and safety training in an order a maintenance manager can use. Build and preview free, then unlock for $9.99 once.",
    ctaLabel: "Build my maintenance tech resume",
    packageNote: PACKAGE_NOTE,
  },
};
