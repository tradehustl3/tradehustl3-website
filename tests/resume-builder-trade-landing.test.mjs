import assert from "node:assert/strict";
import test from "node:test";

async function loadWorker() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-${Math.random()}`);
  return (await import(workerUrl.href)).default;
}

const env = { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } };
const ctx = { waitUntil() {}, passThroughOnException() {} };

async function renderPath(pathname) {
  const worker = await loadWorker();
  return worker.fetch(new Request(`https://tradehustl3.com${pathname}`, { headers: { accept: "text/html" } }), env, ctx);
}

/** One row per trade landing page. `title` is the exact <title>; `descPrefix` is a
 *  stable, attribute-safe start of the meta description; `terms` are genuinely
 *  trade-specific strings that must be server-rendered (crawlable without JS). */
const PAGES = [
  {
    slug: "hvac",
    title: "HVAC Technician Resume Builder | TRADE HUSTL3",
    descPrefix: "TRADE HUSTL3's HVAC Resume Builder turns your EPA 608, tools, and field experience into an ATS-ready HVAC technician resume.",
    breadcrumb: "HVAC",
    heroLocation: "hvac_hero",
    analyticsItem: "resume_builder_hvac",
    terms: [
      "EPA Section 608",
      "Refrigerant charging",
      "Superheat / subcooling",
      "Rooftop units (RTUs)",
      "contactors",
      "capacitors",
      "Brazing",
      "Electronic leak detection",
      "preventive maintenance",
      "multimeter",
    ],
  },
  {
    slug: "facilities-maintenance",
    title: "Maintenance Worker Resume Example: Facility & Building | TRADE HUSTL3",
    descPrefix: "See a full maintenance worker resume example with CMMS, preventive maintenance, and work-order bullets for building jobs.",
    breadcrumb: "Facilities Maintenance",
    heroLocation: "facilities_hero",
    analyticsItem: "resume_builder_facilities_maintenance",
    terms: [
      "Preventive maintenance (PM) routes",
      "Corrective / demand maintenance",
      "Work-order intake, prioritization &amp; close-out",
      "Make-ready / unit turnovers",
      "Breakers, receptacles &amp; basic electrical troubleshooting",
      "Pumps, motors, bearings, belts &amp; couplings",
      "Doors, closers, locks &amp; hardware",
      "CMMS / work-order software",
      "Lockout/tagout",
      "Vendor and contractor coordination",
    ],
  },
  {
    slug: "electrician",
    title: "Journeyman & Apprentice Electrician Resume Builder | TRADE HUSTL3",
    descPrefix: "Build a journeyman, apprentice, or industrial electrician resume from your real wiring, conduit, and panel work.",
    breadcrumb: "Electrician",
    heroLocation: "electrician_hero",
    analyticsItem: "resume_builder_electrician",
    terms: [
      "EMT, rigid &amp; PVC conduit bending",
      "Terminations &amp; torque-to-spec",
      "Grounding &amp; bonding",
      "Motor controls, starters &amp; VFDs",
      "NEC familiarity &amp; code compliance",
      "Lockout/tagout (LOTO)",
      "insulation resistance (megger)",
      "clamp-meter diagnostics",
      "Journeyman electrician license",
      "State electrical apprentice registration",
    ],
  },
  {
    slug: "plumbing",
    title: "Plumber & Apprentice Plumber Resume Example | TRADE HUSTL3",
    descPrefix: "See a full apprentice plumber resume example, the plumbing skills employers scan for, and honest ways to show hours.",
    breadcrumb: "Plumbing",
    heroLocation: "plumbing_hero",
    analyticsItem: "resume_builder_plumbing",
    terms: [
      "DWV (drain, waste, vent) rough-in",
      "Water distribution — copper, PEX, CPVC, PVC",
      "Soldering, brazing, press &amp; solvent-weld joints",
      "Water heater &amp; tankless install and repair",
      "Drain cleaning, augering &amp; hydro-jetting",
      "Backflow preventers &amp; testing",
      "Sewer camera &amp; line locating",
      "Journeyman plumber license (state or municipal)",
      "Registered plumbing apprentice",
      "Pipe wrenches &amp; basin wrench",
    ],
  },
  {
    slug: "welding-fabrication",
    title: "Welding Resume Builder | Welder & Fabricator Resume | TRADE HUSTL3",
    descPrefix: "Turn your processes, positions, materials, and fit-up into an ATS-ready welder and fabricator resume.",
    breadcrumb: "Welding & Fabrication",
    heroLocation: "welding_hero",
    analyticsItem: "resume_builder_welding_fabrication",
    terms: [
      "GMAW / MIG (short-circuit, spray, pulse)",
      "FCAW (gas-shielded &amp; self-shielded)",
      "GTAW / TIG (steel, stainless, aluminum)",
      "Pipe positions 2G, 5G, 6G",
      "Blueprint &amp; weld-symbol reading",
      "Fit-up, tacking &amp; clamping",
      "Plasma &amp; track-torch cutting",
      "AWS D1.1 structural (process / position)",
      "ASME Section IX (process / position / thickness)",
      "6G pipe qualification",
    ],
  },
  {
    slug: "construction-carpentry",
    title: "Carpenter Resume Builder | Construction & Framing | TRADE HUSTL3",
    descPrefix: "Build a carpenter resume from your real framing, forms, finish, and layout work, with example bullets to follow.",
    breadcrumb: "Construction & Carpentry",
    heroLocation: "construction_hero",
    analyticsItem: "resume_builder_construction_carpentry",
    terms: [
      "Wall, floor &amp; roof framing",
      "Layout from plans — lines, grade, elevations",
      "Door hanging &amp; hardware",
      "Base, casing, crown &amp; build-ups",
      "Formwork — footings, walls, flatwork",
      "Blueprint &amp; spec reading",
      "Punch lists, QC &amp; cleanup",
      "Carpentry apprenticeship (union or non-union)",
      "Framing &amp; finish nailers",
      "Laser level &amp; transit / builder’s level",
    ],
  },
  {
    slug: "heavy-equipment-operator",
    preselectSlug: "roadwork-paving-concrete-heavy-equipment",
    title: "Heavy Equipment Operator Resume Example & Builder | TRADE HUSTL3",
    descPrefix: "See heavy equipment operator resume examples, excavator and dozer skills, safety credentials, and jobsite bullet tips.",
    breadcrumb: "Heavy Equipment Operator",
    heroLocation: "heavy_equipment_hero",
    analyticsItem: "resume_builder_heavy_equipment_operator",
    terms: [
      "Tracked or wheeled excavator",
      "Bulldozer / crawler tractor",
      "Wheel loader",
      "Motor grader",
      "Skid steer / compact track loader",
      "Rough grading and finish grading",
      "Daily walkaround and pre-use inspections",
      "NCCER Heavy Equipment Operations credential",
      "school or apprenticeship training",
      "GPS/GNSS machine guidance",
    ],
  },
  {
    slug: "general-labor",
    title: "General Labor Resume Builder | Laborer & Maintenance | TRADE HUSTL3",
    descPrefix: "Turn your material handling, basic repairs, and work-order support into an ATS-ready general labor and maintenance resume.",
    breadcrumb: "General Labor / Maintenance",
    heroLocation: "general_labor_hero",
    analyticsItem: "resume_builder_general_labor",
    terms: [
      "Preventive maintenance — filters, belts, lubrication",
      "Light electrical — outlets, switches, lamps, breaker resets",
      "Light plumbing — faucets, flush valves, supply lines, clogs",
      "Work-order intake, updates &amp; close-out",
      "CMMS / mobile work-order apps",
      "Loading, unloading &amp; staging material",
      "Forklift / powered-industrial-truck operator",
      "Grounds — mowing, trimming, snow, salt",
      "Lockout/tagout (basic)",
      "Pallet jack &amp; hand truck",
    ],
  },
  {
    slug: "automotive-diesel-fleet-maintenance",
    title: "Diesel Mechanic Resume Example & Builder | TRADE HUSTL3",
    descPrefix: "Build a diesel mechanic, fleet, or automotive technician resume around your ASE areas",
    breadcrumb: "Diesel & Automotive",
    heroLocation: "automotive_diesel_hero",
    analyticsItem: "resume_builder_automotive_diesel",
    terms: ["DPF, DEF &amp; SCR aftertreatment diagnostics", "Air brake inspection &amp; adjustment", "Cummins INSITE", "EPA Section 609 for motor vehicle A/C", "ASE medium/heavy truck (T-series)", "DOT annual inspections"],
  },
  {
    slug: "commercial-driving-transportation",
    title: "CDL Truck Driver Resume Example & Builder | TRADE HUSTL3",
    descPrefix: "Build a CDL truck, bus, or delivery driver resume",
    breadcrumb: "Commercial Driving",
    heroLocation: "commercial_driving_hero",
    analyticsItem: "resume_builder_commercial_driving",
    terms: ["Pre-trip &amp; post-trip inspections", "Hours-of-service &amp; ELD logs", "Wheelchair securement", "Passenger (P) and School Bus (S) endorsements", "Drop-and-hook"],
  },
  {
    slug: "warehouse-logistics-material-handling",
    title: "Warehouse & Forklift Resume Example & Builder | TRADE HUSTL3",
    descPrefix: "Build a warehouse associate, forklift operator, or shipping and receiving resume",
    breadcrumb: "Warehouse & Logistics",
    heroLocation: "warehouse_hero",
    analyticsItem: "resume_builder_warehouse_logistics",
    terms: ["Reach truck", "RF or handheld scanner", "Cycle counting", "There is no government forklift license"],
  },
  {
    slug: "industrial-warehouse-maintenance",
    title: "Industrial Maintenance Technician Resume | TRADE HUSTL3",
    descPrefix: "Build an industrial maintenance, millwright, or plant technician resume",
    breadcrumb: "Industrial Maintenance",
    heroLocation: "industrial_maintenance_hero",
    analyticsItem: "resume_builder_industrial_maintenance",
    terms: ["PLC input/output troubleshooting", "Shaft &amp; laser alignment", "NFPA 70E electrical safety training", "Conveyor tracking &amp; repair"],
  },
  {
    slug: "landscaping-grounds-maintenance",
    title: "Landscaping & Groundskeeper Resume Example | TRADE HUSTL3",
    descPrefix: "Build a landscaper, groundskeeper, or irrigation technician resume",
    breadcrumb: "Landscaping & Grounds",
    heroLocation: "landscaping_hero",
    analyticsItem: "resume_builder_landscaping",
    terms: ["State pesticide applicator license", "Sprinkler head &amp; valve repair", "ISA Certified Arborist", "Snow plowing &amp; de-icing"],
  },
  {
    slug: "roofing-exterior-trades",
    title: "Roofer Resume Example & Builder | TRADE HUSTL3",
    descPrefix: "Build a residential or commercial roofer resume",
    breadcrumb: "Roofing & Exteriors",
    heroLocation: "roofing_hero",
    analyticsItem: "resume_builder_roofing",
    terms: ["TPO &amp; PVC heat welding", "Modified bitumen", "Step, counter &amp; chimney flashing", "Seamless gutters &amp; downspouts"],
  },
];

for (const page of PAGES) {
  const path = `/resume-builder/${page.slug}`;

  test(`${page.slug}: 200 + genuinely trade-specific content on the shared RB shell`, async () => {
    const res = await renderPath(path);
    assert.equal(res.status, 200);
    const html = await res.text();

    for (const term of page.terms) {
      assert.ok(html.includes(term), `${page.slug} missing server-rendered term: ${term}`);
    }

    // Native Resume Builder shell — not a bespoke SEO template.
    for (const cls of ["rb-page", "rb-header", "rb-entry", "rb-package-price"]) {
      assert.match(html, new RegExp(`class="[^"]*\\b${cls}\\b`), `${page.slug} missing ${cls}`);
    }

    assert.match(html, /<footer data-th3-footer=""[^>]*>[\s\S]*?aria-label="Footer resources"/);

    // TH3 brand lockup with the Resume Builder product label (approved Oct 21 2026).
    const header = html.slice(html.indexOf('<header class="rb-header'), html.indexOf("</header>"));
    assert.match(header, /\/optimized\/th3-logo-header\.webp/, `${page.slug} TH3 logo`);
    assert.match(header, /ENTER • EARN • ELEVATE/, `${page.slug} brand message`);
    assert.match(header, /class="rb-product-label">Resume Builder</, `${page.slug} product label`);
    assert.doesNotMatch(html, /src="[^"]*\/trade-hustl3-logo\.png/, `${page.slug} standalone logo leaked`);

    // No unsupported guarantees; example bullets clearly labelled.
    assert.doesNotMatch(html, /guarantee[ds]?\s+(an?\s+)?(interview|job|hire|placement)/i);
    assert.doesNotMatch(html, /(beat|game|trick|hack)\s+the\s+(ats|bots?|system)/i);
    assert.match(html, /these are examples of how/i, `${page.slug} accomplishment disclaimer`);
    assert.match(
      html,
      /it does not invent (experience|processes|hours)/i,
      `${page.slug} "does not invent" disclaimer`,
    );
  });

  test(`${page.slug}: exact SEO title/description, production canonical, OG + Twitter`, async () => {
    const html = await (await renderPath(path)).text();

    // Titles/descriptions are HTML-attribute-escaped in the rendered markup.
    const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");

    assert.ok(html.includes(`<title>${esc(page.title)}</title>`), `${page.slug} <title>`);
    assert.ok(
      html.includes(`<meta name="description" content="${esc(page.descPrefix)}`),
      `${page.slug} meta description prefix`,
    );
    assert.match(
      html,
      new RegExp(`<link rel="canonical" href="https://tradehustl3\\.com${path}"`),
      `${page.slug} canonical`,
    );
    assert.match(html, new RegExp(`property="og:url" content="https://tradehustl3\\.com${path}"`));
    assert.ok(html.includes(`property="og:title" content="${esc(page.title)}"`), `${page.slug} og:title`);
    assert.match(html, /name="twitter:card" content="summary_large_image"/);
    // Canonical must never point at a Cloudflare preview host.
    assert.doesNotMatch(html, /rel="canonical"[^>]*workers\.dev/);
  });

  test(`${page.slug}: WebPage + BreadcrumbList + FAQPage structured data`, async () => {
    const html = await (await renderPath(path)).text();
    assert.match(html, /"@type":"WebPage"/);
    assert.match(html, /"@type":"BreadcrumbList"/);
    assert.match(html, /"@type":"FAQPage"/);
    assert.match(html, /"@type":"Question"/);
    assert.match(html, /"item":"https:\/\/tradehustl3\.com\/#resume-start"/, `${page.slug} breadcrumb homepage Resume Builder crumb`);
    assert.ok(html.includes(`"name":"${page.breadcrumb}"`), `${page.slug} breadcrumb leaf "${page.breadcrumb}"`);
  });

  test(`${page.slug}: every CTA enters the existing intake with the trade preselected`, async () => {
    const html = await (await renderPath(path)).text();
    const hrefs = html.match(new RegExp(`href="/resume-builder/intake\\?trade=${page.preselectSlug ?? page.slug}"`, "g")) ?? [];
    assert.ok(hrefs.length >= 4, `${page.slug} expected >=4 preselect CTAs, found ${hrefs.length}`);
    assert.match(html, /data-analytics-event="cta_click"/);
    assert.ok(html.includes(`data-location="${page.heroLocation}"`), `${page.slug} hero CTA location`);
    assert.ok(html.includes(`data-item="${page.analyticsItem}"`), `${page.slug} CTA data-item`);
    assert.equal((html.match(/id="resume-start"/g) ?? []).length, 1, `${page.slug} start card`);
    assert.match(html, /href="\/resume-builder\/refund-policy"[^>]*>Refund policy</, `${page.slug} refund policy by the price`);
  });

  test(`${page.slug}: covers its own trade only`, async () => {
    const html = await (await renderPath(path)).text();
    for (const other of PAGES) {
      if (other.slug === page.slug) continue;
      assert.doesNotMatch(html, new RegExp(`href="/resume-builder/${other.slug}"`), `${page.slug} lists ${other.slug}`);
      assert.doesNotMatch(html, new RegExp(`intake\\?trade=${other.preselectSlug ?? other.slug}"`), `${page.slug} starts ${other.slug}`);
    }
    // One plain link to the full list, for people on the wrong page.
    assert.match(html, /href="\/resume-examples#career-catalog"[^>]*>All trades</);
    // Unpaid previews lock most bullets, so the page must not promise the whole resume.
    assert.doesNotMatch(html, /See the whole thing before you pay|Your full resume is built before you pay|You see the resume before checkout/);
  });

  test(`${page.slug}: appears in /sitemap.xml`, async () => {
    const worker = await loadWorker();
    const xml = await (await worker.fetch(new Request("https://tradehustl3.com/sitemap.xml"), env, ctx)).text();
    assert.match(xml, new RegExp(`<loc>https://tradehustl3\\.com${path}</loc>`));
  });
}

test("the homepage Find Your Lane cards carry the eight-trade discovery links", async () => {
  const html = await (await renderPath("/")).text();
  assert.equal(PAGES.length, 14, "expected one page per trade family");
  for (const slug of ["hvac", "facilities-maintenance", "electrician", "plumbing", "welding-fabrication", "construction-carpentry", "general-labor", "heavy-equipment-operator"]) {
    assert.match(html, new RegExp(`href="/resume-builder/${slug}"`), `homepage missing link to ${slug}`);
  }
  for (const label of [
    "HVAC &amp; Refrigeration",
    "Facilities Maintenance",
    "Electrical",
    "Plumbing",
    "Welding &amp; Fabrication",
    "Construction",
    "General Labor",
    "Heavy Equipment",
  ]) {
    assert.ok(html.includes(label), `homepage missing trade label: ${label}`);
  }
});

test("the catalog links to all fourteen trade pages", async () => {
  const html = await (await renderPath("/resume-examples")).text();
  for (const page of PAGES) assert.ok(html.includes(`href="/resume-builder/${page.slug}"`), `catalog missing ${page.slug}`);
});

test("each jobsite truth and its photo appear on that trade's page and no other", async () => {
  const truths = [
    ["hvac", "/optimized/hvac-manifold-worksite.webp", "Fixed orifice? Charge by superheat. TXV? Charge by subcooling."],
    ["electrician", "/trade-landings/electrician-worksite.webp", "The white wire is the grounded conductor. It is not the ground."],
    ["plumbing", "/trade-landings/plumbing-worksite.webp", "Small horizontal drains want a quarter inch of fall per foot."],
    ["welding-fabrication", "/trade-landings/welding-fabrication-worksite.webp", "Once the can is open, 7018 lives in the rod oven."],
    ["facilities-maintenance", "/trade-landings/facilities-maintenance-worksite.webp", "One lock, one key, one person."],
    ["construction-carpentry", "/trade-landings/construction-carpentry-worksite.webp", "Crown up. Every joist, every time."],
  ];
  for (const page of PAGES) {
    const html = await (await renderPath(`/resume-builder/${page.slug}`)).text();
    for (const [slug, image, fact] of truths) {
      assert.equal(html.includes(`>${fact}</p>`), slug === page.slug, `${page.slug}: ${fact}`);
      if (slug === page.slug) assert.ok(html.includes(image), `${page.slug} photo ${image}`);
    }
  }
});

test("regression: trade SEO pages keep the shared Resume Builder header", async () => {
  const p = "/resume-builder/hvac";
  const res = await renderPath(p);
  assert.equal(res.status, 200, `${p} status`);
  const html = await res.text();
  assert.match(html, /\/optimized\/th3-logo-header\.webp/, `${p} TH3 logo`);
  assert.match(html, /class="rb-product-label">Resume Builder</, `${p} product label`);
  assert.doesNotMatch(html, /src="[^"]*\/trade-hustl3-logo\.png/, `${p} standalone logo leaked`);
});

test("facilities example is crawlable, clearly illustrative, and enters the correct builder track", async () => {
  const html = await (await renderPath("/resume-builder/facilities-maintenance")).text();
  assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1);
  assert.match(html, /FACILITY MAINTENANCE RESUME/);
  assert.match(html, /aria-label="Fill-in resume example"/);
  assert.match(html, /Replace every bracket with your own verified details/);
  assert.match(html, /these are not customer results/);
  for (const heading of ["Professional summary", "Skills", "Experience", "Earlier experience", "Education and training", "Credentials"]) {
    assert.ok(html.includes(`<h4>${heading}</h4>`), `missing resume section: ${heading}`);
  }
  assert.match(html, /Closed \[X\] work orders per week across \[N\] buildings/);
  assert.match(html, /Apartment and multifamily maintenance/);
  assert.match(html, /Commercial and institutional facilities/);
  assert.match(html, /Warehouse building maintenance/);
  assert.match(html, /\[PM tasks finished on time\] ÷ \[PM tasks due\] × 100/);

  const cta = html.match(/<a\b[^>]*data-location="facilities_hero_resume_example"[^>]*>/)?.[0];
  assert.ok(cta, "example has its own measurable CTA");
  assert.match(cta, /href="\/resume-builder\/intake\?trade=facilities-maintenance"/);
  assert.match(cta, /data-analytics-event="cta_click"/);
  assert.match(cta, /data-item="resume_builder_facilities_maintenance"/);
  assert.match(html, /href="\/resume-examples\/skilled-trades"/);
  assert.match(html, /href="\/resume-examples"/);
  assert.match(html, /\$9\.99 once to unlock your resume and matching cover letter as PDF \+ DOCX/);

  const graphs = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)]
    .flatMap((match) => JSON.parse(match[1])["@graph"] ?? []);
  const faq = graphs.find((item) => item["@type"] === "FAQPage");
  const pmQuestion = faq.mainEntity.find((item) => item.name === "How do I quantify preventive maintenance on my resume?");
  assert.ok(pmQuestion, "PM guidance is present in structured data");
  assert.ok(html.includes(pmQuestion.acceptedAnswer.text), "schema answer matches the visible FAQ");
});

test("complete examples remain opt-in and keep existing sitemap URLs", async () => {
  const html = await (await renderPath("/resume-builder/hvac")).text();
  assert.doesNotMatch(html, /aria-label="Fill-in resume example"/);
  const xml = await (await renderPath("/sitemap.xml")).text();
  assert.equal((xml.match(/<loc>https:\/\/tradehustl3\.com\/resume-builder\/facilities-maintenance<\/loc>/g) ?? []).length, 1);
  assert.match(xml, /facilities-maintenance<\/loc>\s*<lastmod>\d{4}-\d{2}-\d{2}T00:00:00\.000Z<\/lastmod>/);
  assert.equal((xml.match(/<loc>https:\/\/tradehustl3\.com\/resume-builder\/plumbing<\/loc>/g) ?? []).length, 1);
  assert.match(xml, /plumbing<\/loc>\s*<lastmod>\d{4}-\d{2}-\d{2}T00:00:00\.000Z<\/lastmod>/);
});

test("plumbing example preserves supervised scope, visible FAQ/schema agreement, and the builder handoff", async () => {
  const html = await (await renderPath("/resume-builder/plumbing")).text();
  assert.match(html, /aria-label="Fill-in resume example"/);
  assert.match(html, /these are not customer results or a claim that you hold a license/);
  assert.match(html, /\[verified on-the-job hours\]/);
  assert.match(html, /classroom or lab hours, listed separately/);
  assert.match(html, /Helper or apprentice/);
  assert.match(html, /Service and repair plumber/);
  assert.match(html, /Construction plumber or crew lead/);

  const cta = html.match(/<a\b[^>]*data-location="plumbing_hero_resume_example"[^>]*>/)?.[0];
  assert.ok(cta, "example has its own measurable CTA");
  assert.match(cta, /href="\/resume-builder\/intake\?trade=plumbing"/);
  assert.match(cta, /data-item="resume_builder_plumbing"/);
  assert.match(html, /href="\/resume-examples\/skilled-trades"/);
  assert.match(html, /href="\/resume-examples"/);

  const graphs = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)]
    .flatMap((match) => JSON.parse(match[1])["@graph"] ?? []);
  const faq = graphs.find((item) => item["@type"] === "FAQPage");
  const question = faq.mainEntity.find((item) => item.name === "How can I quantify plumbing work without inventing a success rate?");
  assert.ok(question, "records-based guidance is present in structured data");
  assert.ok(html.includes(question.acceptedAnswer.text), "schema answer matches the visible FAQ");
});

test("plumbing apprentice bullet advice extends the existing guide without duplicating it", async () => {
  const html = await (await renderPath("/resume-builder/plumbing")).text();
  assert.match(html, /Write apprentice bullets/);
  assert.match(html, /installed under supervision/);
  assert.match(html, /Job-site cleanup, tool care &amp; material staging/);
  // One page, one fill-in example, one Top 10 Trades link, and the plumbing-specific builder handoff.
  assert.equal((html.match(/aria-label="Fill-in resume example"/g) ?? []).length, 1);
  assert.equal((html.match(/href="\/top-10-trades"/g) ?? []).length, 1);
  assert.doesNotMatch(html, /href="\/#resume-start"/);
  assert.match(html, /href="\/resume-builder\/intake\?trade=plumbing"/);
  // Corrections are described only as the Terms do; the retired A03 wording never reaches the page.
  assert.doesNotMatch(html, /corrections beyond the initial build/i);
});

test("plumbing page uses the approved corrections and licensing wording only", async () => {
  const html = await (await renderPath("/resume-builder/plumbing")).text();
  const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&");
  assert.match(text, /You get up to three AI-assisted correction runs within seven days\./);
  assert.match(text, /PDF \+ DOCX downloads, and up to three AI-assisted correction runs within seven days\./);
  assert.match(text, /editable DOCX\. Includes up to three AI-assisted correction runs within seven days\. No subscription/);
  assert.match(text, /Plumbing licensing and apprentice registration requirements vary by state and locality\. Check with your state licensing board or local building department before applying\./);
  assert.doesNotMatch(text, /up to 3 corrections|Corrections included|state- and city-specific/i);
  // The structured-data FAQ carries the same corrections answer as the visible FAQ.
  const graphs = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)]
    .flatMap((match) => JSON.parse(match[1])["@graph"] ?? []);
  const cost = graphs.find((item) => item["@type"] === "FAQPage").mainEntity.find((item) => item.name === "What do I get, and what does it cost?");
  assert.match(cost.acceptedAnswer.text, /up to three AI-assisted correction runs within seven days\./);

  // Other trades keep the shared closing line until their own copy is reviewed.
  const other = await (await renderPath("/resume-builder/electrician")).text();
  assert.match(other, /PDF \+ DOCX downloads, and up to 3 corrections\./);
  assert.match(other, /editable DOCX\. Up to 3 corrections\. No subscription/);
});
