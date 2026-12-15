import type { TradeLandingContent } from "./trade-landing-content";
import { COST_FAQ, EXAMPLES_DISCLAIMER, PACKAGE_BULLETS, PACKAGE_NOTE, tradeSteps } from "./trade-landing-shared";

/** Warehouse, logistics and material-handling landing page. */
export const WAREHOUSE_LOGISTICS_LANDING: TradeLandingContent = {
  slug: "warehouse-logistics-material-handling",
  trade: "Warehouse, Logistics & Material Handling",
  shortName: "Warehouse & Forklift Resume Builder",
  breadcrumbName: "Warehouse & Logistics",
  analyticsItem: "resume_builder_warehouse_logistics",
  ctaLocations: { header: "warehouse_header", hero: "warehouse_hero", pricing: "warehouse_pricing_card", closing: "warehouse_footer_cta" },
  seoTitle: "Warehouse & Forklift Resume Example & Builder | TRADE HUSTL3",
  seoDescription:
    "Build a warehouse associate, forklift operator, or shipping and receiving resume around your equipment, scanners, and accuracy. Preview free; $9.99 once to unlock.",
  ogImage: "/optimized/og-resume-v3.jpg",
  targetQueries: ["warehouse worker resume", "forklift operator resume", "warehouse associate resume example", "shipping and receiving resume", "order picker resume"],
  hero: {
    kicker: "/ WAREHOUSE & FORKLIFT RESUME BUILDER",
    heading: "NOTHING SHIPS WITHOUT YOU.",
    headingAccent: "MAKE THE RESUME SAY SO.",
    lead:
      "“Worked in a warehouse” could mean anything. Build a resume that shows where you worked on the floor, what trucks you ran, which scanner or system you used, and how much you moved.",
    ctaLabel: "Build my warehouse resume",
    proofStats: [
      { value: "$0", label: "Preview before payment" },
      { value: "Dock to stock", label: "Equipment, systems & volume" },
      { value: "$9.99", label: "One-time unlock · no subscription" },
    ],
  },
  pricing: {
    kicker: "/ ONE STRAIGHTFORWARD PACKAGE",
    heading: "PREVIEW FIRST. PAY ONCE.",
    subhead: "One completed warehouse resume, built only from the equipment, zones, and numbers you enter.",
    bullets: ["Lift equipment and scanner experience up top", ...PACKAGE_BULLETS],
    ctaLabel: "Build my warehouse resume",
  },
  valueProps: {
    kicker: "/ WHY THIS ONE",
    heading: "SHOW THE PACE, THE ACCURACY, AND THE EQUIPMENT",
    items: [
      { label: "Your part of the floor", items: ["Receiving, put-away, picking, packing, shipping, inventory, or returns. Name your zone so a supervisor can place you."] },
      { label: "Trucks you can run", items: ["Sit-down, stand-up, reach, order picker, or electric pallet jack. “Forklift” alone leaves out what you know."] },
      { label: "Systems count", items: ["RF scanning, WMS screens, cycle counts, and shipping software show you can start with less training."] },
      { label: "Numbers from the job", items: ["Lines, pallets, or accuracy rates are strong when they come from a real scorecard. Skip them when they don't."] },
    ],
  },
  whoItIsFor: {
    kicker: "/ WHO THIS IS FOR",
    heading: "FROM FIRST SHIFT TO SHIFT LEAD",
    items: [
      "Warehouse and fulfillment associates",
      "Forklift, reach truck, and order picker operators",
      "Shipping, receiving, and dock workers",
      "Inventory control and cycle-count specialists",
      "Yard drivers and material handlers",
      "Warehouse leads and supervisors",
      "First-time applicants with physical-work experience",
    ],
  },
  skills: {
    kicker: "/ WAREHOUSE RESUME SKILLS",
    heading: "SKILLS BY DEPARTMENT",
    intro: "Pick the departments you have worked in, then add the tasks you can do without help.",
    groups: [
      { label: "Inbound", items: ["Truck unloading", "Receiving against a purchase order", "Damage & shortage reporting", "Put-away & slotting", "Labeling"] },
      { label: "Outbound", items: ["Order picking — case, piece & pallet", "Packing & stretch wrapping", "Staging & load building", "Bills of lading", "Parcel & LTL shipping"] },
      { label: "Inventory", items: ["Cycle counting", "Location audits", "Returns processing", "Stock rotation", "Discrepancy research"] },
      { label: "Safety & teamwork", items: ["Pre-shift lift inspections", "Pedestrian & dock safety", "Safe lifting", "Training new hires", "Shift handoff"] },
    ],
  },
  tools: {
    kicker: "/ EQUIPMENT & SYSTEMS",
    heading: "LIST THE TRUCKS AND THE TECH",
    intro: "Name a warehouse system only if you have used it, and say what you did in it.",
    groups: [
      { label: "Lift equipment", items: ["Sit-down counterbalance forklift", "Reach truck", "Order picker", "Electric pallet jack / rider", "Manual pallet jack"] },
      { label: "Warehouse tech", items: ["RF or handheld scanner", "Warehouse management system (WMS)", "Voice picking headset", "Label printer", "Shipping software"] },
      { label: "Floor & dock", items: ["Dock leveler & locks", "Stretch wrapper", "Conveyor & sorter", "Floor scale", "Baler or compactor"] },
    ],
  },
  certifications: {
    kicker: "/ TRAINING & AUTHORIZATIONS",
    heading: "WRITE FORKLIFT TRAINING THE RIGHT WAY",
    intro: "List the truck types you were evaluated on and the year.",
    items: [
      "Powered industrial truck (forklift) operator training",
      "Reach truck or order picker authorization",
      "OSHA 10-Hour General Industry training",
      "Hazard communication training",
      "Food-safety training",
      "TWIC card for port facilities",
      "First aid / CPR",
    ],
    note:
      "There is no government forklift license. Your employer trains, evaluates, and certifies you on its equipment, with an evaluation at least every three years. A new employer will evaluate you again.",
  },
  accomplishments: {
    kicker: "/ WAREHOUSE RESUME EXAMPLES",
    heading: "EXAMPLE BULLETS FOR WAREHOUSE WORK",
    intro: "Good bullets show the task, the equipment, and the volume. Replace every bracket with your own facts.",
    examples: [
      "Operated a [truck type] to put away and retrieve [number] pallets per shift in a [type] warehouse.",
      "Picked [number] lines per [hour / shift] with an RF scanner, meeting the site's accuracy goal of [verified rate].",
      "Unloaded and received [number] trailers per [day / week], matching freight to purchase orders and reporting shortages.",
      "Completed daily cycle counts in [zone], researching and correcting location errors in [WMS].",
      "Built and wrapped outbound pallets for [LTL / parcel / store] orders and prepared shipping paperwork.",
      "Trained [number] new associates on [scanning / picking / dock safety].",
      "Entry level: [retail stocking / moving / delivery] experience with regular lifting and a steady attendance record.",
    ],
    disclaimer: EXAMPLES_DISCLAIMER("warehouse work"),
  },
  resumeExample: {
    kicker: "/ FILL-IN WAREHOUSE RESUME",
    heading: "FORKLIFT OPERATOR RESUME EXAMPLE",
    intro: "A clean layout to follow. Bracketed text is instruction, not a real person's work history.",
    name: "[Your name]",
    contact: "[City, State] · [Phone] · [Professional email]",
    targetTitle: "FORKLIFT OPERATOR / WAREHOUSE ASSOCIATE",
    sections: [
      { label: "Professional summary", body: "Warehouse associate with [years] in [receiving / picking / shipping]. Experienced on [truck types] and [scanner or WMS]." },
      { label: "Equipment and systems", items: ["Lift equipment: [types evaluated on]", "Systems: [scanner, WMS, or shipping software used]"] },
      { label: "Experience", items: ["[Company] — [Job title] — [Dates]", "Moved [verified volume] of [product type] using [equipment].", "Handled [receiving / counts / loading] for [area or shift]."] },
      { label: "Training", items: ["Forklift operator training, [truck type], [year]", "[Other safety training completed]"] },
    ],
    guidance: [
      { label: "Forklift job", body: "Lead with truck types, rack heights or product handled, and your inspection habits." },
      { label: "Picker or packer job", body: "Lead with scanning experience, pace, and accuracy from a real report." },
      { label: "Lead or supervisor job", body: "Lead with crew size, shift ownership, training, and daily reporting." },
    ],
    bulletTip: "Check scorecards, shift reports, or reviews for volume and accuracy. No record? Describe the zone and equipment instead.",
  },
  howItWorks: tradeSteps("warehouse", "Warehouse, Logistics & Material Handling", "lift equipment, scanners, and departments"),
  ats: {
    heading: "EASY TO SCAN, JUST LIKE YOUR FREIGHT",
    body: [
      "High-volume employers often sort applications by keyword. Use full terms such as “reach truck,” “RF scanner,” and “cycle counting” when they match your experience.",
      "Standard headings and one clean column keep the details readable.",
      "No resume can guarantee a callback. Specific, true details give a hiring manager less to guess about.",
    ],
  },
  faq: {
    kicker: "/ WAREHOUSE RESUME FAQ",
    heading: "WAREHOUSE RESUME QUESTIONS, ANSWERED",
    items: [
      { question: "What should I put on a warehouse resume?", answer: "The departments you worked in, lift equipment, scanners or systems, safety training, and work history with real volume or accuracy where you have it." },
      { question: "How do I list forklift certification on a resume?", answer: "Write it as training on a specific truck, such as “Forklift operator training, reach truck, 2026.” Employers certify their own operators, so it isn't a portable license." },
      { question: "How do I write a warehouse resume with no experience?", answer: "Use jobs that show lifting, pace, and reliability: retail stocking, moving, food service, or delivery. Add any safety training and the shifts you can work." },
      { question: "Should I include my pick rate?", answer: "Yes, if it came from a scorecard or a supervisor. If you are guessing, leave it out and describe the order type and equipment." },
      { question: "Can this work for shipping and receiving or inventory jobs?", answer: "Yes. The warehouse track covers receiving, shipping, inventory control, fulfillment, dock work, and lead roles." },
      COST_FAQ,
    ],
  },
  closingCta: {
    kicker: "/ READY WHEN YOU ARE",
    heading: "PUT YOUR SHIFT ON PAPER.",
    body: "Equipment, systems, and real volume, laid out clean. Build and preview free, then unlock for $9.99 once.",
    ctaLabel: "Build my warehouse resume",
    packageNote: PACKAGE_NOTE,
  },
};
