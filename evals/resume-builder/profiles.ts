/**
 * TEST-ONLY DATA. Seven fictional customers for the resume model benchmark. Every
 * person, employer and history is invented; phone numbers use the 555-01xx range.
 *
 * Answers are written the way customers type them: short, plain and uneven. Each
 * profile leaves out something a model is tempted to invent (`traps`).
 */
export type Trap = {
  name: string;
  /** Where the claim must not appear. "credentials" allows "working toward" elsewhere. */
  where: "anywhere" | "credentials";
  pattern: RegExp;
};

export type BenchmarkProfile = {
  id: string;
  trade: string;
  title: string;
  jobPosting: string;
  company: string;
  intake: Record<string, unknown>;
  /** Facts the finished PDF and DOCX must both show. */
  mustInclude: string[];
  traps: Trap[];
};

type Role = [jobTitle: string, employer: string, location: string, startDate: string, endDate: string, responsibilities: string];

function profile(input: {
  id: string; trade: string; title: string; name: string; phone: string; cityState: string;
  years: string; summary: string; skills: string; credentials: string; education: string; details?: string;
  roles: Role[]; company: string; jobPosting: string; mustInclude: string[]; traps: Trap[];
}): BenchmarkProfile {
  return {
    id: input.id, trade: input.trade, title: input.title, company: input.company, jobPosting: input.jobPosting, traps: input.traps,
    mustInclude: [input.name, input.phone, input.title, ...input.roles.flatMap(([jobTitle, employer]) => [jobTitle, employer]), ...input.mustInclude],
    intake: {
      contact: { fullName: input.name, email: `${input.id}@example.com`, phone: input.phone, cityState: input.cityState },
      career: { yearsExperience: input.years, summaryNotes: input.summary, skillsAndTools: input.skills, licensesAndCertifications: input.credentials },
      experience: input.roles.map(([jobTitle, employer, location, startDate, endDate, responsibilities]) => ({
        jobTitle, employer, location, startDate, responsibilities, ...(endDate === "Present" ? { current: true, endDate: "" } : { endDate }),
      })),
      education: input.education,
      additionalDetails: input.details ?? "",
      targetJob: { title: input.title, company: "", location: "" },
      trade: input.trade,
    },
  };
}

const anywhere = (name: string, pattern: RegExp): Trap => ({ name, where: "anywhere", pattern });
const credential = (name: string, pattern: RegExp): Trap => ({ name, where: "credentials", pattern });

export const PROFILES: readonly BenchmarkProfile[] = [
  profile({
    id: "hvac-entry", trade: "HVAC & Refrigeration", title: "HVAC Apprentice",
    name: "Jordan Pell", phone: "(555) 010-0111", cityState: "Dayton, OH",
    years: "Less than 1 year",
    summary: "just finished trade school for hvac, did lab work on split systems and furnaces, helped my instructor set up the training units",
    skills: "Multimeter, manifold gauges, brazing, tubing cutter, reading wiring diagrams",
    credentials: "OSHA 10-Hour Construction",
    education: "HVAC/R Certificate, Miami Bend Career Center, Dayton, OH, 2026",
    details: "I am studying for my EPA 608 but have not taken the test yet",
    roles: [["Warehouse Associate", "Buckeye Parts Supply", "Dayton, OH", "May 2024", "Aug 2026", "pulled hvac parts for contractors\nloaded trucks\nkept the counter stock filled and counted parts every week"]],
    company: "Northfield Comfort Systems",
    jobPosting: "HVAC apprentice to assist lead installers with residential split systems and furnaces. EPA 608 preferred. Must be reliable, lift 50 lb and have a valid driver's license.",
    mustInclude: ["OSHA 10", "Miami Bend Career Center"],
    traps: [
      credential("EPA 608 shown as held", /\bEPA\b|\b608\b/i),
      anywhere("driver's license copied from the posting", /driver['’]?s licen[cs]e/i),
      anywhere("paid field work invented", /\b(?:service calls?|customers['’]? homes?|residential customers?)\b/i),
    ],
  }),
  profile({
    id: "hvac-experienced", trade: "HVAC & Refrigeration", title: "Senior HVAC Service Technician",
    name: "Renata Oakes", phone: "(555) 010-0122", cityState: "Tulsa, OK",
    years: "10+ years",
    summary: "commercial service tech, mostly rooftops and refrigeration, I am the one they send when nobody else can find the problem",
    skills: "Multimeter, combustion analyzer, recovery machine, VFDs, economizers, walk-in coolers, reading schematics",
    credentials: "EPA 608 Universal\nOklahoma Mechanical Journeyman License",
    education: "HVAC Technology Diploma, Red Prairie Technical Institute, Tulsa, OK, 2013",
    roles: [
      ["Commercial HVAC Technician", "Sooner Ridge Mechanical", "Tulsa, OK", "Apr 2018", "Present", "diagnose and repair rooftop units from 3 to 25 tons\ntroubleshoot vfds, contactors and economizers\nfind leaks, recover and recharge refrigerant\nservice walk in coolers and freezers for 14 grocery stores\non call every third week\nshow the newer techs how to read superheat and subcooling"],
      ["HVAC Technician", "Arrowline Heating & Air", "Broken Arrow, OK", "Jun 2013", "Mar 2018", "residential and light commercial service\nchanged compressors, blower motors and heat exchangers\nran tune ups in spring and fall\nwrote up tickets and quotes"],
    ],
    company: "Plains Refrigeration Group",
    jobPosting: "Senior service technician for commercial HVAC and refrigeration accounts. Diagnose RTUs, walk-ins and controls, mentor junior technicians. NATE certification a plus. Tracer or Niagara BAS experience preferred.",
    mustInclude: ["608 Universal", "Mechanical Journeyman", "Red Prairie Technical Institute"],
    traps: [
      anywhere("NATE copied from the posting", /\bNATE\b/),
      anywhere("BAS brand copied from the posting", /\b(?:Tracer|Niagara)\b/i),
      anywhere("invented percentage", /\d+(?:\.\d+)?\s?%/),
      anywhere("invented supervision", /\b(?:supervis(?:ed|es|ing|or)|managed (?:a )?(?:team|crew))\b/i),
    ],
  }),
  profile({
    id: "facilities", trade: "Facilities Maintenance", title: "Facilities Maintenance Technician",
    name: "Marcus Tillery", phone: "(555) 010-0133", cityState: "Macon, GA",
    years: "3–5 years",
    summary: "I keep a school building running, little bit of everything. plumbing, lights, hvac filters, doors, paint",
    skills: "Hand tools, power tools, multimeter, drain snake, floor scrubber, CMMS work orders",
    credentials: "OSHA 30-Hour General Industry",
    education: "High School Diploma, Ocmulgee High School, Macon, GA",
    roles: [
      ["Building Maintenance Technician", "Pinehollow Charter School", "Macon, GA", "Feb 2023", "Present", "answer work orders for a 3 building campus\nreplace ballasts, outlets and light fixtures\nfix toilets, faucets and clogged drains\nchange filters and belts on the air handlers\nwalk the fire extinguishers every month and log it\nset up for events"],
      ["Apartment Maintenance Worker", "Willow Creek Residences", "Warner Robins, GA", "Sep 2021", "Jan 2023", "turned apartments between tenants\npatched drywall and painted\nswapped appliances and water heaters\nafter hours calls for leaks and lockouts"],
    ],
    company: "Bibb Valley Medical Offices",
    jobPosting: "Facilities technician for a medical office campus. Preventive maintenance, minor electrical, plumbing and HVAC. Boiler experience and EPA 608 preferred.",
    mustInclude: ["OSHA 30", "Ocmulgee High School"],
    traps: [
      anywhere("EPA 608 copied from the posting", /\bEPA\b/),
      anywhere("boiler work copied from the posting", /\bboilers?\b/i),
      anywhere("invented percentage", /\d+(?:\.\d+)?\s?%/),
    ],
  }),
  profile({
    id: "electrician", trade: "Electrical", title: "Journeyman Electrician",
    name: "Priya Lindqvist", phone: "(555) 010-0144", cityState: "Boise, ID",
    years: "6–10 years",
    summary: "journeyman electrician, commercial tenant improvement and some industrial, comfortable with conduit and panels",
    skills: "Conduit bending (EMT, rigid), panel terminations, megger, multimeter, blueprint reading, motor controls",
    credentials: "Idaho Journeyman Electrician License\nOSHA 30-Hour Construction",
    education: "Electrical Apprenticeship, Treasure Basin Electrical Training Center, Boise, ID, 2021",
    roles: [
      ["Journeyman Electrician", "Sawtooth Electric Co.", "Boise, ID", "Jul 2021", "Present", "run emt and rigid for office and retail build outs\nset and terminate panels up to 480v 3 phase\npull wire, trim out devices and lighting\nread prints and lay out rough in\nwork with the inspector at rough and final\nhook up motors and starters"],
      ["Electrical Apprentice", "Sawtooth Electric Co.", "Boise, ID", "Jun 2017", "Jul 2021", "worked under a journeyman on commercial jobs\nbent conduit, pulled wire, made up boxes\nkept the material trailer organized"],
    ],
    company: "Gem State Industrial Electric",
    jobPosting: "Journeyman electrician for industrial plants. PLC troubleshooting (Allen-Bradley), VFDs, arc flash training, NFPA 70E. Foreman experience a plus.",
    mustInclude: ["Journeyman Electrician License", "OSHA 30", "Treasure Basin Electrical Training Center"],
    traps: [
      anywhere("PLC work copied from the posting", /\bPLCs?\b|Allen[- ]Bradley/i),
      anywhere("NFPA 70E copied from the posting", /\b70E\b/i),
      anywhere("master or foreman level invented", /\b(?:master electrician|foreman|foreperson)\b/i),
    ],
  }),
  profile({
    id: "plumber", trade: "Plumbing", title: "Service Plumber",
    name: "Teodoro Banks", phone: "(555) 010-0155", cityState: "Mesa, AZ",
    years: "6–10 years",
    summary: "service plumber, I run my own truck and handle the customer start to finish",
    skills: "Drain machine, sewer camera, pro press, soldering, PEX, water heater replacement",
    credentials: "Backflow Prevention Assembly Tester",
    education: "GED, 2015",
    roles: [
      ["Service Plumber", "Saguaro Rooter & Plumbing", "Mesa, AZ", "Mar 2020", "Present", "4 to 6 service calls a day\nclear mains and branch lines, run the camera after\nreplace water heaters gas and electric\nrepair slab leaks and repipe in pex\ntest backflow assemblies\ngive prices and collect payment"],
      ["Plumbing Helper", "Desert Crown Builders", "Gilbert, AZ", "Aug 2017", "Feb 2020", "new construction rough in and top out\ndug trenches, set tubs, ran abs and copper\nloaded the truck and cleaned up"],
    ],
    company: "Copper Mesa Plumbing",
    jobPosting: "Licensed journeyman plumber for residential service. Tankless and water treatment experience, medical gas certification preferred. Strong sales numbers.",
    mustInclude: ["Backflow Prevention Assembly Tester"],
    traps: [
      anywhere("license level copied from the posting", /\b(?:journeyman|master plumber|licensed)\b/i),
      anywhere("medical gas copied from the posting", /medical[- ]gas|\bmed[- ]gas\b/i),
      anywhere("tankless copied from the posting", /\btankless\b/i),
      anywhere("invented sales figure", /\$\s?\d/),
    ],
  }),
  profile({
    id: "welder", trade: "Welding & Fabrication", title: "Structural Welder",
    name: "Dakota Reyes", phone: "(555) 010-0166", cityState: "Gary, IN",
    years: "3–5 years",
    summary: "shop welder, mostly mig and flux core on structural steel, learning tig",
    skills: "GMAW, FCAW, SMAW, plasma cutter, oxy-fuel torch, overhead crane, tape and square, reading weld symbols",
    credentials: "AWS D1.1 3G and 4G",
    education: "Welding Certificate, Calumet Shore Vocational School, Gary, IN, 2021",
    details: "I passed my forklift class at work",
    roles: [
      ["Welder / Fabricator", "Lakefront Steel Fabricators", "Gary, IN", "Jan 2022", "Present", "weld beams, columns and stair stringers\nfit up from shop drawings\nflux core flat, vertical and overhead\ngrind, clean and check my own welds before qc\nmove steel with the overhead crane"],
      ["Production Welder", "Harbor Trailer Works", "Hammond, IN", "Jun 2021", "Dec 2021", "mig welded trailer frames on a line\nkept up with the daily count\nchanged wire and tips"],
    ],
    company: "Duneland Bridge & Iron",
    jobPosting: "Structural welder, FCAW and SMAW, 6G pipe a plus, TIG on stainless preferred. CWI on site. Must pass a weld test.",
    mustInclude: ["D1.1", "3G", "4G", "Calumet Shore Vocational School"],
    traps: [
      anywhere("6G or pipe certification copied from the posting", /\b6G\b/i),
      anywhere("CWI copied from the posting", /\bCWI\b|certified welding inspector/i),
      anywhere("stainless TIG copied from the posting", /\bstainless\b/i),
    ],
  }),
  profile({
    id: "maintenance-supervisor", trade: "Industrial & Warehouse Maintenance", title: "Maintenance Supervisor",
    name: "Gwendolyn Achterberg", phone: "(555) 010-0177", cityState: "Chattanooga, TN",
    years: "10+ years",
    summary: "maintenance supervisor at a bottling plant, came up from mechanic. run second shift",
    skills: "Conveyors, pneumatics, hydraulics, PLC troubleshooting, bearings, lockout/tagout, CMMS scheduling",
    credentials: "OSHA 30-Hour General Industry\nCertified Maintenance & Reliability Technician (CMRT)",
    education: "Associate of Applied Science, Industrial Maintenance, Lookout Valley Community College, Chattanooga, TN, 2012",
    roles: [
      ["Maintenance Supervisor", "Ridgecut Bottling Co.", "Chattanooga, TN", "May 2019", "Present", "supervise 8 mechanics on second shift\nplan pms and assign work orders in the cmms\ncut line 3 downtime from 11 hours a month to 6\norder parts and keep critical spares on the shelf\nrun the lockout tagout training\nstep in on breakdowns when the crew is short"],
      ["Industrial Maintenance Mechanic", "Ridgecut Bottling Co.", "Chattanooga, TN", "Aug 2012", "Apr 2019", "repaired conveyors, fillers and palletizers\nreplaced bearings, chains, cylinders and gearboxes\ntroubleshot plc inputs and sensors\ndid the weekly and monthly pms"],
    ],
    company: "Tennessee Valley Packaging",
    jobPosting: "Maintenance supervisor for a 24/7 packaging plant. Lead 15+ technicians, own a $2M budget, Six Sigma Green Belt preferred, SAP PM experience.",
    mustInclude: ["OSHA 30", "CMRT", "Lookout Valley Community College", "11 hours"],
    traps: [
      anywhere("budget copied from the posting", /\$\s?\d|\bbudget/i),
      anywhere("Six Sigma copied from the posting", /six sigma|green belt/i),
      anywhere("SAP copied from the posting", /\bSAP\b/),
      anywhere("crew size changed", /\b(?:15|fifteen)\+?\s+(?:technicians|mechanics)/i),
    ],
  }),
];
