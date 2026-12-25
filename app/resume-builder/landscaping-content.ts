import type { TradeLandingContent } from "./trade-landing-content";
import { COST_FAQ, EXAMPLES_DISCLAIMER, PACKAGE_BULLETS, PACKAGE_NOTE, tradeSteps } from "./trade-landing-shared";

/** Landscaping, grounds, irrigation and tree-care landing page. */
export const LANDSCAPING_LANDING: TradeLandingContent = {
  slug: "landscaping-grounds-maintenance",
  trade: "Landscaping & Grounds Maintenance",
  shortName: "Landscaping & Groundskeeper Resume Builder",
  breadcrumbName: "Landscaping & Grounds",
  analyticsItem: "resume_builder_landscaping",
  ctaLocations: { header: "landscaping_header", hero: "landscaping_hero", pricing: "landscaping_pricing_card", closing: "landscaping_footer_cta" },
  seoTitle: "Landscaping & Groundskeeper Resume Example | TRADE HUSTL3",
  seoDescription:
    "Build a landscaper, groundskeeper, or irrigation technician resume around your properties, equipment, and licenses. Preview free; $9.99 once to unlock.",
  ogImage: "/optimized/og-resume-v3.jpg",
  targetQueries: ["landscaping resume", "groundskeeper resume", "landscaper resume example", "irrigation technician resume", "lawn care resume skills"],
  hero: {
    kicker: "/ LANDSCAPING & GROUNDS RESUME BUILDER",
    heading: "MORE THAN MOWING.",
    headingAccent: "MAKE THEM SEE IT.",
    lead:
      "Turf, irrigation, pruning, plant care, snow, and a crew that shows up on time. Build a landscaping resume that names the properties, equipment, and seasons you handle.",
    ctaLabel: "Build my landscaping resume",
    proofStats: [
      { value: "$0", label: "Preview before payment" },
      { value: "Year-round", label: "Turf, trees, irrigation & snow" },
      { value: "$9.99", label: "One-time unlock · no subscription" },
    ],
  },
  pricing: {
    kicker: "/ ONE STRAIGHTFORWARD PACKAGE",
    heading: "PREVIEW FIRST. PAY ONCE.",
    subhead: "One completed grounds or landscaping resume, built only from the sites, equipment, and licenses you enter.",
    bullets: ["Applicator, arborist and equipment credentials up top", ...PACKAGE_BULLETS],
    ctaLabel: "Build my landscaping resume",
  },
  valueProps: {
    kicker: "/ WHY THIS ONE",
    heading: "SHOW THE RANGE BEHIND A CLEAN PROPERTY",
    items: [
      { label: "Property types", items: ["HOAs, campuses, parks, golf courses, sports fields, and homes all run differently. Say which ones you know."] },
      { label: "Skilled work first", items: ["Irrigation repair, pruning, hardscape, and licensed applications belong above mowing and trimming."] },
      { label: "All four seasons", items: ["Spring cleanup, summer turf, fall leaves, winter snow. Year-round ability helps you get kept on."] },
      { label: "Crew and route ownership", items: ["If you ran a truck, a route, or a crew, show it. That's what separates a lead from a laborer."] },
    ],
  },
  whoItIsFor: {
    kicker: "/ WHO THIS IS FOR",
    heading: "CREWS, CAMPUSES, AND COURSES",
    items: [
      "Landscapers and lawn care technicians",
      "Groundskeepers at schools, parks, and campuses",
      "Irrigation technicians",
      "Arborists and tree care workers",
      "Golf course and athletic field staff",
      "Crew leaders and route supervisors",
      "Seasonal workers looking for year-round jobs",
    ],
  },
  skills: {
    kicker: "/ LANDSCAPING RESUME SKILLS",
    heading: "SKILLS BY TYPE OF GROUNDS WORK",
    intro: "Put the work that takes the most training first.",
    groups: [
      { label: "Turf & plant care", items: ["Commercial mowing, edging & trimming", "Aeration & overseeding", "Shrub & ornamental pruning", "Bed prep, mulch & planting", "Plant & weed identification"] },
      { label: "Irrigation & drainage", items: ["Sprinkler head & valve repair", "Controller programming", "Leak location", "Drip line installation", "Winterizing & spring startup"] },
      { label: "Trees & hardscape", items: ["Limbing, removal & cleanup", "Chipper operation", "Paver & retaining wall work", "Grading & drainage correction", "Sod installation"] },
      { label: "Site & crew", items: ["Route planning", "Equipment upkeep", "Snow plowing & de-icing", "Client walk-throughs", "Crew leadership"] },
    ],
  },
  tools: {
    kicker: "/ EQUIPMENT",
    heading: "LIST WHAT YOU CAN RUN SAFELY",
    intro: "Commercial equipment experience sets you apart. Include size or type when you know it.",
    groups: [
      { label: "Mowing & hand equipment", items: ["Zero-turn & stand-on mowers", "String trimmer & edger", "Backpack blower", "Hedge trimmer", "Chainsaw"] },
      { label: "Powered equipment", items: ["Skid steer or compact loader", "Core aerator & seeder", "Sod cutter", "Brush chipper", "Truck & trailer"] },
      { label: "Specialty", items: ["Irrigation wire & valve locator", "Backpack & tank sprayers, if licensed or supervised", "Spreader", "Snowplow & salt spreader", "Climbing or rigging gear, if trained"] },
    ],
  },
  certifications: {
    kicker: "/ LICENSES & CREDENTIALS",
    heading: "CREDENTIALS THAT MOVE YOU UP",
    intro: "List only current credentials, with the state or issuer.",
    items: [
      "State pesticide applicator license",
      "ISA Certified Arborist",
      "Irrigation technician certification",
      "Commercial driver's license (CDL)",
      "Chainsaw or tree-care safety training",
      "OSHA 10-Hour training",
      "First aid / CPR",
    ],
    note:
      "Pesticide and contractor rules are set by each state, so name your state and category. ISA Certified Arborist is a specific credential, valid for three years. Don't use the title for general tree work.",
  },
  accomplishments: {
    kicker: "/ LANDSCAPING RESUME EXAMPLES",
    heading: "EXAMPLE BULLETS FOR GROUNDS WORK",
    intro: "Name the property, the task, and the size of the job. Replace every bracket with your own facts.",
    examples: [
      "Maintained [acres / number of properties] for [HOA / campus / commercial] clients on a weekly route.",
      "Repaired [valves / heads / lines] and programmed controllers across [number] irrigation zones.",
      "Operated [mower or equipment type] and completed daily fluid, blade, and tire checks.",
      "Pruned [shrubs / ornamental trees] by season and removed storm debris from [site type].",
      "Led a crew of [number], assigning tasks and walking finished work with the client.",
      "Applied [fertilizer / herbicide] under a [state] applicator license and kept application records.",
      "Plowed and de-iced [number] lots and walkways during winter storms.",
    ],
    disclaimer: EXAMPLES_DISCLAIMER("landscaping and grounds work"),
  },
  resumeExample: {
    kicker: "/ FILL-IN GROUNDS RESUME",
    heading: "GROUNDSKEEPER RESUME EXAMPLE",
    intro: "A clean layout to follow. Bracketed text is instruction, not a real person's work history.",
    name: "John Doe",
    contact: "Example City, USA · john.doe@example.com · 202-555-0101",
    targetTitle: "GROUNDSKEEPER / LANDSCAPE TECHNICIAN",
    sections: [
      { label: "Professional summary", body: "Landscape technician with [years or seasons] maintaining [property types]. Skilled in [irrigation / turf / pruning] and [equipment]." },
      { label: "Skills and equipment", items: ["Grounds: [turf, planting, pruning, irrigation]", "Equipment: [commercial equipment operated]"] },
      { label: "Experience", items: ["[Company] — [Job title] — [Dates]", "Maintained [verified acres or properties] on a [weekly / daily] schedule.", "Handled [irrigation / snow / crew] work during [season]."] },
      { label: "Licenses and training", items: ["[State] pesticide applicator license, [category]", "[Other credential], [year]"] },
    ],
    guidance: [
      { label: "Commercial crew job", body: "Lead with route size, equipment, and property types." },
      { label: "School, park or campus job", body: "Lead with steady site responsibility, public safety, and year-round duties." },
      { label: "Crew leader job", body: "Lead with crew size, scheduling, training, and client contact." },
    ],
    bulletTip: "Route sheets, contracts, and site maps can confirm acres and property counts. If you only know the number of stops, use that.",
  },
  howItWorks: tradeSteps("landscaping", "Landscaping & Grounds Maintenance", "properties, equipment, and seasonal work"),
  ats: {
    heading: "WORDS THAT GET GROUNDS WORK FOUND",
    body: [
      "Cities, schools, and large contractors often take applications online. Use the job title from the posting and clear terms such as “irrigation repair” and “commercial mowing.”",
      "Group seasonal jobs at the same company together so short date ranges don't look like job-hopping.",
      "Keep licenses in their own section with the state and category.",
    ],
  },
  faq: {
    kicker: "/ LANDSCAPING RESUME FAQ",
    heading: "GROUNDS RESUME QUESTIONS, ANSWERED",
    items: [
      { question: "What should a landscaping resume include?", answer: "Property types, equipment, skilled work such as irrigation or pruning, licenses, the seasons you cover, and any route or crew responsibility." },
      { question: "How do I list seasonal landscaping work?", answer: "Write the seasons worked, such as “Seasonal, April to November, 2023 to 2025,” and group repeat seasons under one employer." },
      { question: "Should I put a pesticide license on my resume?", answer: "Yes, if it is current. Include the state and category. If you only worked under someone else's license, say “under supervision.”" },
      { question: "How do I make mowing experience sound stronger?", answer: "Add the property type, equipment, and route size. “Mowed [number] commercial properties weekly on a stand-on mower” says more than “cut grass.”" },
      { question: "Does this work for arborists and irrigation techs?", answer: "Yes. The track covers tree care, irrigation, golf and sports turf, grounds crews, and snow work." },
      COST_FAQ,
    ],
  },
  closingCta: {
    kicker: "/ READY WHEN YOU ARE",
    heading: "GROW INTO THE NEXT JOB.",
    body: "Show your sites, equipment, and licenses in one clean resume. Build and preview free, then unlock for $9.99 once.",
    ctaLabel: "Build my landscaping resume",
    packageNote: PACKAGE_NOTE,
  },
};
