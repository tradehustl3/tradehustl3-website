import type { TradeLandingContent } from "./trade-landing-content";
import { COST_FAQ, EXAMPLES_DISCLAIMER, PACKAGE_BULLETS, PACKAGE_NOTE, tradeSteps } from "./trade-landing-shared";

/** Automotive, diesel and fleet landing page. Example bullets are fill-ins, never customer results. */
export const AUTOMOTIVE_DIESEL_LANDING: TradeLandingContent = {
  slug: "automotive-diesel-fleet-maintenance",
  trade: "Automotive, Diesel & Fleet Maintenance",
  shortName: "Diesel & Automotive Technician Resume Builder",
  breadcrumbName: "Diesel & Automotive",
  analyticsItem: "resume_builder_automotive_diesel",
  ctaLocations: { header: "automotive_diesel_header", hero: "automotive_diesel_hero", pricing: "automotive_diesel_pricing_card", closing: "automotive_diesel_footer_cta" },
  seoTitle: "Diesel Mechanic Resume Example & Builder | TRADE HUSTL3",
  seoDescription:
    "Build a diesel mechanic, fleet, or automotive technician resume around your ASE areas, diagnostics, air brakes, and PM work. Preview free; $9.99 to unlock.",
  ogImage: "/optimized/og-resume-v3.jpg",
  targetQueries: ["diesel mechanic resume", "diesel technician resume", "fleet maintenance technician resume", "automotive technician resume", "truck mechanic resume skills"],
  hero: {
    kicker: "/ DIESEL, FLEET & AUTOMOTIVE RESUME BUILDER",
    heading: "YOU KEEP THE FLEET ROLLING.",
    headingAccent: "PUT THAT ON PAPER.",
    lead:
      "“Fixed trucks” tells a shop foreman nothing. Build a diesel or automotive technician resume that names the vehicle classes, engines, brake systems, and diagnostic tools you really work with, and the ASE areas you hold.",
    ctaLabel: "Build my diesel & auto resume",
    proofStats: [
      { value: "$0", label: "Preview before payment" },
      { value: "Bay-level", label: "Systems, units & diagnostics" },
      { value: "$9.99", label: "One-time unlock · no subscription" },
    ],
  },
  pricing: {
    kicker: "/ ONE STRAIGHTFORWARD PACKAGE",
    heading: "PREVIEW FIRST. PAY ONCE.",
    subhead: "One completed technician resume, built only from the units, systems, and credentials you enter.",
    bullets: ["ASE, EPA 609, CDL and inspection credentials up top", ...PACKAGE_BULLETS],
    ctaLabel: "Build my diesel & auto resume",
  },
  valueProps: {
    kicker: "/ WHY THIS ONE",
    heading: "A TECHNICIAN RESUME THAT READS LIKE A REPAIR ORDER",
    items: [
      { label: "Units, not “vehicles”", items: ["Say whether you work on light-duty cars, medium-duty box trucks, Class 8 tractors, trailers, buses, or off-road equipment. Shops hire for the units in their yard."] },
      { label: "Complaint, cause, correction", items: ["Show how you find the fault, not just the part you replaced: code retrieval, wiring checks, pressure tests, and verified repairs."] },
      { label: "ASE areas by name", items: ["List each ASE test you have passed. “ASE certified” alone leaves the employer guessing which systems you cover."] },
      { label: "Uptime and PM work", items: ["PM services, inspections, and units kept in service matter to fleets. Add figures only when a record backs them up."] },
    ],
  },
  whoItIsFor: {
    kicker: "/ WHO THIS IS FOR",
    heading: "FROM THE LUBE BAY TO THE SHOP FOREMAN'S DESK",
    items: [
      "Diesel technicians and truck-and-trailer mechanics",
      "Fleet maintenance technicians at carriers, cities, and utilities",
      "Automotive technicians at dealers and independent shops",
      "Bus and transit mechanics",
      "Mobile and road-service mechanics",
      "Tire, lube, and PM technicians moving up to diagnostics",
      "Diesel-program graduates looking for a first shop job",
    ],
  },
  skills: {
    kicker: "/ DIESEL & AUTO RESUME SKILLS",
    heading: "SKILLS GROUPED THE WAY A SHOP ASSIGNS WORK",
    intro: "Pick only the systems you can diagnose or repair and explain in an interview.",
    groups: [
      { label: "Engine & aftertreatment", items: ["Diesel and gasoline engine repair", "Fuel, cooling & charge-air systems", "DPF, DEF & SCR aftertreatment diagnostics", "Forced regeneration", "Cylinder leak-down & compression testing"] },
      { label: "Chassis & brakes", items: ["Air brake inspection & adjustment", "Hydraulic & ABS brake repair", "Steering, suspension & alignment", "Wheel-end, hub & bearing service", "Clutch, driveline & transmission work"] },
      { label: "Electrical & diagnostics", items: ["Wiring-diagram reading", "Voltage-drop testing", "Starting & charging systems", "CAN bus & module diagnostics", "Mobile A/C service"] },
      { label: "Fleet & shop work", items: ["PM services (A, B & C level)", "DOT annual inspections, if qualified", "Repair-order documentation", "Parts lookup & core returns", "Road calls & after-hours service"] },
    ],
  },
  tools: {
    kicker: "/ TOOLS & DIAGNOSTIC PLATFORMS",
    heading: "NAME THE SCAN TOOL, NOT JUST “COMPUTERS”",
    intro: "Employers search for platforms they already own. List software only if you have used it yourself.",
    groups: [
      { label: "Diagnostics", items: ["Cummins INSITE", "Detroit Diesel DiagnosticLink", "OBD-II scan tool", "Digital multimeter", "Oscilloscope", "Battery & charging tester"] },
      { label: "Mechanical", items: ["Torque wrench", "Dial indicator", "Brake lathe", "Hydraulic pressure kit", "Compression tester"] },
      { label: "Shop equipment", items: ["Vehicle lift & jack stands", "A/C recovery machine", "Tire changer & balancer", "Overhead crane or hoist", "Fleet maintenance software"] },
    ],
  },
  certifications: {
    kicker: "/ CREDENTIALS",
    heading: "ASE, EPA 609 & CDL GO NEAR THE TOP",
    intro: "List only what you hold, written the way the issuer writes it.",
    items: [
      "ASE medium/heavy truck (T-series), each test by name",
      "ASE automobile (A-series), each test by name",
      "EPA Section 609 for motor vehicle A/C",
      "CDL class and endorsements",
      "DOT annual inspector or brake inspector qualification",
      "State inspection or emissions license",
      "Manufacturer training (Cummins, Detroit, Caterpillar and others)",
      "OSHA 10-Hour or 30-Hour training",
    ],
    note:
      "ASE is voluntary and its professional certifications are renewed every five years. EPA 609 covers motor vehicle A/C and is separate from EPA 608. Only claim ASE Master status if you hold every required test.",
  },
  accomplishments: {
    kicker: "/ DIESEL RESUME EXAMPLES",
    heading: "EXAMPLE BULLETS FOR DIESEL & AUTO TECHS",
    intro: "Strong bullets name the unit, the system, and the result. Replace every bracket with a fact from your own work and delete what does not apply.",
    examples: [
      "Completed [PM level] services on a fleet of [number] [tractors / box trucks / buses], logging defects and follow-up repairs in [system].",
      "Diagnosed [aftertreatment / electrical / no-start] faults on [engine make] using [scan tool], confirming each repair with [test or road test].",
      "Inspected and repaired air brake systems, including [chambers / slack adjusters / valves / lines], on [Class 7–8 units].",
      "Rebuilt or replaced [component] on [unit type], following torque specs and service information.",
      "Handled [number] road calls per [week / month] across [area], returning units to service or arranging a tow.",
      "Closed [number] repair orders per [week], recording complaint, cause, and correction on each one.",
      "Entry level: completed [hours] of shop training at [school], including [brakes / electrical / engine] lab work.",
    ],
    disclaimer: EXAMPLES_DISCLAIMER("shop and fleet work"),
  },
  resumeExample: {
    kicker: "/ FILL-IN TECHNICIAN RESUME",
    heading: "DIESEL MECHANIC RESUME EXAMPLE",
    intro: "A clean layout to follow. Bracketed text is instruction, not a real person's work history.",
    name: "John Doe",
    contact: "Example City, USA · john.doe@example.com · 202-555-0101",
    targetTitle: "DIESEL / FLEET MAINTENANCE TECHNICIAN",
    sections: [
      { label: "Professional summary", body: "Diesel technician with [years] maintaining [unit types] for [fleet, dealer, or shop]. Experienced in [systems] and [diagnostic platform]. Holds [ASE areas] and [CDL class]." },
      { label: "Credentials", items: ["ASE [test number and name], [expiration]", "EPA Section 609 ([program])", "[CDL class and endorsements]"] },
      { label: "Skills", items: ["Systems: [engine / aftertreatment / brakes / electrical]", "Diagnostics: [platforms actually used]"] },
      { label: "Experience", items: ["[Employer] — [Job title] — [Dates]", "Maintained [number and type of units], completing [PM or repair work].", "Diagnosed [fault type] with [tool], resulting in [outcome on record]."] },
    ],
    guidance: [
      { label: "Fleet job", body: "Lead with PM work, inspections, unit count, and how you documented defects." },
      { label: "Dealer job", body: "Lead with brand training, diagnostic platforms, and warranty repair-order experience." },
      { label: "First shop job", body: "Keep school lab hours separate from paid work, and name the systems you practiced on." },
    ],
    bulletTip: "Pull numbers from repair orders, PM schedules, or fleet software. If you can't verify a figure, describe the unit and the repair without one.",
  },
  howItWorks: tradeSteps("diesel & automotive", "Automotive, Diesel & Fleet Maintenance", "units, systems, and scan tools"),
  ats: {
    heading: "KEYWORDS A FLEET MANAGER SEARCHES",
    body: [
      "Use plain headings and write credentials in full at least once, such as “ASE T4 Brakes” or “EPA Section 609,” so both software and people can find them.",
      "Match the job posting only where it is true. If it asks for aftertreatment, air brakes, or a certain engine make and you have done that work, use the same words.",
      "No resume tool can promise an interview. A clear, accurate resume makes it easier to see that you fit the bay.",
    ],
  },
  faq: {
    kicker: "/ DIESEL & AUTO RESUME FAQ",
    heading: "TECHNICIAN RESUME QUESTIONS, ANSWERED",
    items: [
      { question: "What should a diesel mechanic put on a resume?", answer: "Your ASE areas and CDL, the unit classes and engine makes you work on, the systems you can diagnose, your scan tools, and work history that shows PMs, repairs, and inspections. Add fleet size or repair-order counts if you can verify them." },
      { question: "How should I list ASE certifications?", answer: "Name each test area and its expiration date, for example “ASE T4 Brakes.” ASE professional certifications are renewed every five years, so leave off expired tests or label them clearly." },
      { question: "Do I need ASE certification to get hired as a diesel tech?", answer: "ASE is voluntary, but many employers ask for it. If you don't hold it yet, lead with hands-on experience and diesel-program training, and say you are scheduled to test only if you really are." },
      { question: "Is EPA 608 the same as EPA 609?", answer: "No. Section 609 covers motor vehicle air conditioning. Section 608 covers stationary refrigeration and air-conditioning equipment. List the one you hold." },
      { question: "Can I use this for an automotive technician resume?", answer: "Yes. The same track covers cars, light trucks, diesel, buses, trailers, and mobile repair. You choose your own systems and target job." },
      { question: "How do I show fleet experience without exact numbers?", answer: "Describe the unit types, the PM levels you performed, and who you reported defects to. A truthful description is better than a guessed percentage." },
      COST_FAQ,
    ],
  },
  closingCta: {
    kicker: "/ READY WHEN YOU ARE",
    heading: "YOUR NEXT SHOP IS HIRING FOR WHAT YOU KNOW.",
    body: "Put your units, systems, and credentials in order. Build and preview free, then unlock for $9.99 once.",
    ctaLabel: "Build my diesel & auto resume",
    packageNote: PACKAGE_NOTE,
  },
};
