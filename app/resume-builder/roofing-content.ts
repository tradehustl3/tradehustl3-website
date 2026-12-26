import type { TradeLandingContent } from "./trade-landing-content";
import { COST_FAQ, EXAMPLES_DISCLAIMER, PACKAGE_BULLETS, PACKAGE_NOTE, tradeSteps } from "./trade-landing-shared";

/** Roofing, siding, gutters and waterproofing landing page. */
export const ROOFING_LANDING: TradeLandingContent = {
  slug: "roofing-exterior-trades",
  trade: "Roofing & Exterior Trades",
  shortName: "Roofer & Exterior Trades Resume Builder",
  breadcrumbName: "Roofing & Exteriors",
  analyticsItem: "resume_builder_roofing",
  ctaLocations: { header: "roofing_header", hero: "roofing_hero", pricing: "roofing_pricing_card", closing: "roofing_footer_cta" },
  seoTitle: "Roofer Resume Example & Builder | TRADE HUSTL3",
  seoDescription:
    "Build a residential or commercial roofer resume around your roof systems, flashing, tear-off, and fall-protection training. Preview free; $9.99 once to unlock.",
  ogImage: "/optimized/og-resume-v3.jpg",
  targetQueries: ["roofer resume", "roofing resume example", "commercial roofer resume", "roofing foreman resume", "siding installer resume"],
  hero: {
    kicker: "/ ROOFING & EXTERIOR RESUME BUILDER",
    heading: "ANYONE CAN SAY “ROOFER.”",
    headingAccent: "SHOW THE SYSTEMS YOU KNOW.",
    lead:
      "Shingle, TPO, EPDM, modified, and standing seam are different jobs. Build a roofing resume that names the systems, details, and crew roles you have actually handled.",
    ctaLabel: "Build my roofing resume",
    proofStats: [
      { value: "$0", label: "Preview before payment" },
      { value: "System-specific", label: "Steep, low-slope, metal & siding" },
      { value: "$9.99", label: "One-time unlock · no subscription" },
    ],
  },
  pricing: {
    kicker: "/ ONE STRAIGHTFORWARD PACKAGE",
    heading: "PREVIEW FIRST. PAY ONCE.",
    subhead: "One completed roofing or exterior resume, built only from the systems, projects, and training you enter.",
    bullets: ["Roof systems and fall-protection training up top", ...PACKAGE_BULLETS],
    ctaLabel: "Build my roofing resume",
  },
  valueProps: {
    kicker: "/ WHY THIS ONE",
    heading: "A RESUME THAT HOLDS UP TO A FOREMAN'S QUESTIONS",
    items: [
      { label: "Roof system", items: ["Steep-slope and low-slope crews hire differently. Name the materials you install and the ones you only repair."] },
      { label: "Detail work", items: ["Flashing, penetrations, curbs, and edge metal show skill. Anyone can carry bundles."] },
      { label: "Job size", items: ["Squares, building type, and crew size give scale. Use figures from bids or job sheets, not guesses."] },
      { label: "Safety habits", items: ["Fall protection, ladder setup, and hot-work precautions belong in your experience, not just a list."] },
    ],
  },
  whoItIsFor: {
    kicker: "/ WHO THIS IS FOR",
    heading: "TEAR-OFF CREWS TO FOREMEN",
    items: [
      "Residential shingle roofers",
      "Commercial single-ply and built-up roofers",
      "Metal roofing installers",
      "Roof service and leak-repair technicians",
      "Siding and gutter installers",
      "Waterproofing and building-envelope workers",
      "Roofing foremen and roof inspectors",
      "Laborers ready to move onto an install crew",
    ],
  },
  skills: {
    kicker: "/ ROOFING RESUME SKILLS",
    heading: "SKILLS BY ROOF AND EXTERIOR SYSTEM",
    intro: "Choose the systems you can install without someone standing over you, and label the rest as helper experience.",
    groups: [
      { label: "Steep-slope", items: ["Tear-off & deck repair", "Underlayment & ice barrier", "Architectural & 3-tab shingles", "Ridge, hip & valley work", "Ventilation"] },
      { label: "Low-slope", items: ["TPO & PVC heat welding", "EPDM seaming", "Modified bitumen", "Insulation & cover board", "Roof coatings"] },
      { label: "Metal & flashing", items: ["Standing-seam panels", "Step, counter & chimney flashing", "Coping & edge metal", "Pipe boots, curbs & skylights", "Sheet-metal bending"] },
      { label: "Exterior & service", items: ["Vinyl & fiber-cement siding", "Seamless gutters & downspouts", "Leak investigation", "Below-grade waterproofing", "Photo reports & inspections"] },
    ],
  },
  tools: {
    kicker: "/ TOOLS & EQUIPMENT",
    heading: "TOOLS THAT MATCH THE SYSTEM",
    intro: "A hot-air welder tells a commercial foreman more than “power tools” does.",
    groups: [
      { label: "Installation", items: ["Coil roofing nailer", "Hot-air welder & seam probe", "Automatic seam welder", "Shingle cutter", "Chalk line & layout tools"] },
      { label: "Metal & repair", items: ["Sheet-metal brake", "Hand seamers & snips", "Core cutter", "Moisture meter", "Caulk & sealant tools"] },
      { label: "Access & safety", items: ["Harness, lanyard & anchors", "Extension ladders & jacks", "Material hoist", "Boom or scissor lift, if trained", "Warning-line system"] },
    ],
  },
  certifications: {
    kicker: "/ TRAINING & LICENSES",
    heading: "SAFETY TRAINING AND SYSTEM APPROVALS",
    intro: "Put the manufacturer, issuer, or state next to each one.",
    items: [
      "Fall-protection training",
      "OSHA 10-Hour or 30-Hour Construction",
      "Manufacturer installer training, by system",
      "State or local roofing license",
      "Hot-work or torch safety training",
      "Aerial lift or telehandler training",
      "First aid / CPR",
    ],
    note:
      "Roofing license rules vary by state and city, and a company's license is not yours personally. Aerial lift training comes from your employer, and there is no OSHA lift license.",
  },
  accomplishments: {
    kicker: "/ ROOFING RESUME EXAMPLES",
    heading: "EXAMPLE BULLETS FOR ROOFERS",
    intro: "Strong bullets name the system, the building, and your role. Replace every bracket with your own facts.",
    examples: [
      "Installed [system] on [residential / commercial] projects up to [verified number] squares.",
      "Tore off existing roofing to the deck, replaced damaged sheathing, and dried in each section the same day.",
      "Heat-welded TPO seams and probed each one, repairing voids before inspection.",
      "Fabricated and installed [step / counter / edge] flashing at [walls / chimneys / curbs].",
      "Traced leaks on [roof type] with [moisture meter / water test] and documented repairs with photos.",
      "Led a crew of [number], handling layout, material staging, and daily safety setup.",
      "Entry level: supported a [number]-person crew with tear-off, loading, and cleanup while training on [task].",
    ],
    disclaimer: EXAMPLES_DISCLAIMER("roofing and exterior work"),
  },
  resumeExample: {
    kicker: "/ FILL-IN ROOFER RESUME",
    heading: "ROOFER RESUME EXAMPLE",
    intro: "A clean layout to follow. Bracketed text is instruction, not a real person's work history.",
    name: "John Doe",
    contact: "Example City, USA · john.doe@example.com · 202-555-0101",
    targetTitle: "COMMERCIAL / RESIDENTIAL ROOFER",
    sections: [
      { label: "Professional summary", body: "Roofer with [years] installing and repairing [systems] on [building types]. Experienced in [detail work] and daily fall-protection setup." },
      { label: "Systems and skills", items: ["Roof systems: [installed independently]", "Helper experience: [systems assisted with]", "Details: [flashing, penetrations, edge metal]"] },
      { label: "Experience", items: ["[Company] — [Job title] — [Dates]", "Installed [system] on [project type], [verified squares].", "Handled [details / service / crew lead] work."] },
      { label: "Training", items: ["[Fall-protection or OSHA training], [year]", "[Manufacturer] installer training, [system]"] },
    ],
    guidance: [
      { label: "Commercial roofer", body: "Lead with membrane systems, welding, insulation, and building types." },
      { label: "Residential roofer", body: "Lead with shingle systems, flashing, ventilation, and customer-site cleanup." },
      { label: "Foreman", body: "Lead with crew size, layout, inspections, and closeout." },
    ],
    bulletTip: "Use job sheets, material orders, or contracts to confirm squares. If you can't, name the building type and system instead.",
  },
  howItWorks: tradeSteps("roofing", "Roofing & Exterior Trades", "roof systems, details, and safety training"),
  ats: {
    heading: "SYSTEM NAMES DO THE WORK",
    body: [
      "Write “TPO,” “EPDM,” “standing seam,” or “architectural shingles” when you have installed them. Those are the terms contractors search for.",
      "Keep one line per project type instead of a long list of addresses.",
      "Don't imply manufacturer approval or a license that belongs to your employer.",
    ],
  },
  faq: {
    kicker: "/ ROOFING RESUME FAQ",
    heading: "ROOFER RESUME QUESTIONS, ANSWERED",
    items: [
      { question: "What should a roofer put on a resume?", answer: "The roof systems you install, detail and flashing skills, project types, crew role, safety training, and any license or manufacturer training that is in your name." },
      { question: "How do I show roofing experience if I worked as a laborer?", answer: "Say what you did: tear-off, loading, deck prep, or cleanup. Then list the install tasks you were trained on, marked as helper work." },
      { question: "Should I list squares installed?", answer: "Yes, when a job sheet or contract backs it up. Say whether the number is for the crew or for you." },
      { question: "Do roofers need a license?", answer: "It depends on the state and sometimes the city, and many rules apply to the contractor rather than each worker. Check your state licensing board and list only a license issued to you." },
      { question: "Can siding and gutter installers use this?", answer: "Yes. The track covers siding, gutters, waterproofing, sheet metal, and building-envelope work as well as roofing." },
      COST_FAQ,
    ],
  },
  closingCta: {
    kicker: "/ READY WHEN YOU ARE",
    heading: "TOP OUT YOUR NEXT APPLICATION.",
    body: "Your systems, details, and safety training on one clean resume. Build and preview free, then unlock for $9.99 once.",
    ctaLabel: "Build my roofing resume",
    packageNote: PACKAGE_NOTE,
  },
};
