import type { TradeLandingContent } from "./trade-landing-content";
import { COST_FAQ, EXAMPLES_DISCLAIMER, PACKAGE_BULLETS, PACKAGE_NOTE, tradeSteps } from "./trade-landing-shared";

/** Commercial driving landing page: freight, passenger and local routes. */
export const COMMERCIAL_DRIVING_LANDING: TradeLandingContent = {
  slug: "commercial-driving-transportation",
  trade: "Commercial Driving & Transportation",
  shortName: "CDL & Commercial Driver Resume Builder",
  breadcrumbName: "Commercial Driving",
  analyticsItem: "resume_builder_commercial_driving",
  ctaLocations: { header: "commercial_driving_header", hero: "commercial_driving_hero", pricing: "commercial_driving_pricing_card", closing: "commercial_driving_footer_cta" },
  seoTitle: "CDL Truck Driver Resume Example & Builder | TRADE HUSTL3",
  seoDescription:
    "Build a CDL truck, bus, or delivery driver resume around your license class, endorsements, equipment, routes, and safety record. Preview free; $9.99 once to unlock.",
  ogImage: "/optimized/og-resume-v3.jpg",
  targetQueries: ["truck driver resume", "cdl driver resume", "class a driver resume example", "school bus driver resume", "delivery driver resume"],
  hero: {
    kicker: "/ CDL & COMMERCIAL DRIVER RESUME BUILDER",
    heading: "YOUR LICENSE GETS YOU IN THE DOOR.",
    headingAccent: "YOUR RECORD GETS YOU THE ROUTE.",
    lead:
      "Dispatchers want to see class, endorsements, equipment, and miles right away. Build a driver resume that puts those first, whether you haul freight, drive a bus, or run local deliveries.",
    ctaLabel: "Build my driver resume",
    proofStats: [
      { value: "$0", label: "Preview before payment" },
      { value: "Class first", label: "License & endorsements up top" },
      { value: "$9.99", label: "One-time unlock · no subscription" },
    ],
  },
  pricing: {
    kicker: "/ ONE STRAIGHTFORWARD PACKAGE",
    heading: "PREVIEW FIRST. PAY ONCE.",
    subhead: "One completed driver resume, built only from the license, routes, and record you enter.",
    bullets: ["CDL class, endorsements and medical card up top", ...PACKAGE_BULLETS],
    ctaLabel: "Build my driver resume",
  },
  valueProps: {
    kicker: "/ WHY THIS ONE",
    heading: "BUILT FOR HOW DRIVERS GET SCREENED",
    items: [
      { label: "Class and endorsements", items: ["Exact CDL class, endorsements, and restrictions sit where a recruiter looks first. Employers check your driving record, so accuracy matters."] },
      { label: "Equipment you've pulled", items: ["Dry van, reefer, flatbed, tanker, dump, school bus, or motor coach. Each one tells an employer how soon you can run."] },
      { label: "Routes and schedule", items: ["OTR, regional, dedicated, local, or passenger service. Make it clear what kind of work you know."] },
      { label: "Safety you can back up", items: ["Inspections, securement, and hours-of-service habits. Claim incident-free miles only if your record shows it."] },
    ],
  },
  whoItIsFor: {
    kicker: "/ WHO THIS IS FOR",
    heading: "FREIGHT, PASSENGERS, AND EVERY LOCAL ROUTE",
    items: [
      "Class A and Class B CDL drivers",
      "OTR, regional, and dedicated-route drivers",
      "Dump truck, ready-mix, tanker, and flatbed drivers",
      "School bus, transit, and motor coach drivers",
      "Shuttle, paratransit, and medical transport drivers",
      "Box truck and local delivery drivers without a CDL",
      "New CDL graduates applying for a first seat",
    ],
  },
  skills: {
    kicker: "/ DRIVER RESUME SKILLS",
    heading: "SKILLS A SAFETY MANAGER LOOKS FOR",
    intro: "Choose the skills that match the seat you want. Freight and passenger jobs screen for different things.",
    groups: [
      { label: "Safety & compliance", items: ["Pre-trip & post-trip inspections", "Hours-of-service & ELD logs", "Air-brake checks", "Defensive driving", "Accident & breakdown procedures"] },
      { label: "Freight handling", items: ["Cargo securement — straps, chains & binders", "Drop-and-hook", "Live load & unload", "Dock backing", "Bills of lading & proof of delivery"] },
      { label: "Passenger service", items: ["Student & passenger loading", "Wheelchair securement", "Route & schedule adherence", "Calm rider communication", "Evacuation procedures"] },
      { label: "Route work", items: ["Trip planning", "Multi-stop delivery", "Dispatch communication", "Customer sign-off", "Winter & mountain driving, if experienced"] },
    ],
  },
  tools: {
    kicker: "/ EQUIPMENT & ROUTE TOOLS",
    heading: "SHOW WHAT YOU'VE DRIVEN",
    intro: "List equipment you have actually operated, including transmission type if the job asks.",
    groups: [
      { label: "Freight equipment", items: ["Tractor with dry van or reefer", "Flatbed or step deck", "Tanker", "Dump truck", "Straight or box truck"] },
      { label: "Passenger vehicles", items: ["School bus", "Transit bus", "Motor coach", "Shuttle or paratransit van", "Sedan or black car"] },
      { label: "On the job", items: ["Electronic logging device (ELD)", "Route & dispatch apps", "Load straps, chains & binders", "Pallet jack & liftgate", "Two-way radio"] },
    ],
  },
  certifications: {
    kicker: "/ LICENSE & CREDENTIALS",
    heading: "THE FIRST THING A RECRUITER CHECKS",
    intro: "Write your class and endorsements exactly as they appear on your license.",
    items: [
      "CDL Class A or Class B",
      "Passenger (P) and School Bus (S) endorsements",
      "Tank (N) and Hazardous Materials (H) endorsements",
      "Doubles/triples (T) endorsement",
      "DOT Medical Examiner's Certificate",
      "TWIC card for port work",
      "Defensive driving course",
      "First aid / CPR",
    ],
    note:
      "A DOT medical certificate is valid for up to 24 months, and an examiner can issue it for less. Never put your license number, date of birth, or medical details on a resume.",
  },
  accomplishments: {
    kicker: "/ DRIVER RESUME EXAMPLES",
    heading: "EXAMPLE BULLETS FOR COMMERCIAL DRIVERS",
    intro: "Name the equipment, the route, and the responsibility. Replace every bracket with a fact you can prove.",
    examples: [
      "Drove a [tractor-trailer type] on [regional / OTR / dedicated] routes averaging [verified miles] per week.",
      "Completed and logged pre-trip and post-trip inspections, reporting [defect types] before dispatch.",
      "Secured [freight type] with [straps / chains / load bars] and rechecked loads during each trip.",
      "Delivered to [number] stops per day, collecting signatures and resolving [shortage or damage] issues with dispatch.",
      "Transported [number] students on [number] daily routes, following loading and railroad-crossing procedures.",
      "Maintained accurate ELD logs and planned stops within hours-of-service limits.",
      "Entry level: completed [hours] of CDL training at [school], including [range / road / inspection] instruction.",
    ],
    disclaimer: EXAMPLES_DISCLAIMER("driving work"),
  },
  resumeExample: {
    kicker: "/ FILL-IN DRIVER RESUME",
    heading: "CDL DRIVER RESUME EXAMPLE",
    intro: "A clean layout to follow. Bracketed text is instruction, not a real person's driving history.",
    name: "[Your name]",
    contact: "[City, State] · [Phone] · [Professional email]",
    targetTitle: "CLASS A CDL DRIVER",
    sections: [
      { label: "Professional summary", body: "[Class] CDL driver with [years or miles] on [route type] routes. Experienced with [equipment] and [freight or passengers]. [Endorsements] current." },
      { label: "License and credentials", items: ["CDL [class] — [state], endorsements: [list]", "DOT Medical Examiner's Certificate, current"] },
      { label: "Equipment and skills", items: ["Equipment: [trailers or vehicles driven]", "Skills: [inspections / securement / ELD / customer delivery]"] },
      { label: "Experience", items: ["[Carrier or employer] — [Job title] — [Dates]", "Ran [route type] with [equipment], covering [verified miles or stops].", "Handled [inspections / securement / paperwork] on every trip."] },
    ],
    guidance: [
      { label: "Freight driver", body: "Lead with class, endorsements, trailer types, and route type." },
      { label: "Bus or passenger driver", body: "Lead with P and S endorsements, rider safety, and schedule responsibility." },
      { label: "New CDL holder", body: "List your school, training hours, and any related work such as warehouse, delivery, or equipment jobs." },
    ],
    bulletTip: "Use logbooks, settlement sheets, or your driving record for miles and stops. Leave out any figure you can't support.",
  },
  howItWorks: tradeSteps("commercial driver", "Commercial Driving & Transportation", "equipment, routes, and endorsements"),
  ats: {
    heading: "CLEAR ENOUGH FOR SOFTWARE AND DISPATCH",
    body: [
      "Write “Class A CDL” and spell out endorsements instead of listing letters alone. Recruiters search for both.",
      "Use the posting's own words when they are true for you: reefer, flatbed, no-touch freight, paratransit, home daily.",
      "Driver applications usually ask for a detailed work history as well. Keep employers and dates on the resume consistent with the application.",
    ],
  },
  faq: {
    kicker: "/ DRIVER RESUME FAQ",
    heading: "CDL RESUME QUESTIONS, ANSWERED",
    items: [
      { question: "What should a truck driver put on a resume?", answer: "License class, endorsements, medical certificate status, equipment, route type, verified miles or stops, inspection and securement duties, and each carrier with accurate dates." },
      { question: "How do I list my CDL on a resume?", answer: "Write the class, state, and endorsements, for example “CDL Class A, Tank and Doubles/Triples.” Do not include your license number." },
      { question: "How do I write a driver resume with no experience?", answer: "Lead with your CDL, the school you attended, and your training hours. Then add jobs that show reliability, such as warehouse, delivery, or equipment work." },
      { question: "Should I mention accidents or tickets on my resume?", answer: "A resume doesn't need to list them, but don't claim a clean record if you don't have one. Answer application questions truthfully, because employers check." },
      { question: "Does this work for bus and delivery drivers?", answer: "Yes. The track covers school, transit, and charter buses, paratransit, box trucks, and local delivery, with or without a CDL." },
      COST_FAQ,
    ],
  },
  closingCta: {
    kicker: "/ READY WHEN YOU ARE",
    heading: "SHOW THEM YOU'RE READY TO ROLL.",
    body: "Class, endorsements, equipment, and routes in one clean page. Build and preview free, then unlock for $9.99 once.",
    ctaLabel: "Build my driver resume",
    packageNote: PACKAGE_NOTE,
  },
};
