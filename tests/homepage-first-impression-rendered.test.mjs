import assert from "node:assert/strict";
import test from "node:test";

async function loadWorker() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-${Math.random()}`);
  return (await import(workerUrl.href)).default;
}

async function renderHome(pathname = "/") {
  const worker = await loadWorker();
  const response = await worker.fetch(
    new Request(`http://localhost${pathname}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
  assert.equal(response.status, 200);
  return (await response.text()).replace(/<!-- -->/g, "");
}

const between = (html, start, end) => {
  const from = html.indexOf(start);
  const to = html.indexOf(end, from);
  assert.ok(from >= 0 && to > from, `expected ${start} before ${end}`);
  return html.slice(from, to);
};

test("the hub homepage no longer opens on the resume hero; ?trade=hvac still renders the HVAC hero", async () => {
  const hub = await renderHome();
  assert.doesNotMatch(hub, /RESUME BUILDER FOR THE SKILLED TRADES/);
  assert.doesNotMatch(hub, /data-hero-cta/);

  const html = await renderHome("/?trade=hvac");
  assert.match(html, /RESUME BUILDER FOR THE SKILLED TRADES/);
  assert.match(html, /<h1 id="hero-title"[^>]*>Build an <span[^>]*>HVAC tech<\/span> resume that looks ready for the job\./);
  const cta = html.match(/<a\b[^>]*data-hero-cta[^>]*>/)?.[0] ?? "";
  assert.match(cta, /href="\/\?trade=hvac#resume-start"/);
  assert.match(cta, /data-location="hero"/);
  assert.match(html, /Build my free HVAC preview/);
  assert.match(html, /What&#x27;s your trade\?/);
  for (const label of ["HVAC", "Electrical", "Plumbing", "Facilities", "Welding", "Construction"]) {
    assert.match(html, new RegExp(`<button[^>]*aria-pressed="(true|false)"[^>]*>${label}</button>`), `${label} chip`);
  }
  assert.match(html, /<button[^>]*aria-pressed="true"[^>]*data-item="hvac"/);
  assert.match(html, /\$0<\/b> to preview/);
  assert.match(html, /\$9\.99<\/b> once to unlock/);
  assert.match(html, /No credit card to start/);
  assert.match(html, /Fictional example\. Your resume uses only the facts you enter\./);
});

test("a ?trade= landing server-renders that trade, so nothing swaps after hydration", async () => {
  const html = await renderHome("/?trade=plumbing");
  assert.match(html, /Build a <span[^>]*>plumber<\/span> resume that looks ready for the job\./);
  assert.match(html.match(/<a\b[^>]*data-hero-cta[^>]*>/)?.[0] ?? "", /href="\/\?trade=plumbing#resume-start"/);
  assert.match(html, /Build my free plumber preview/);
  assert.match(html, /<button[^>]*aria-pressed="true"[^>]*data-item="plumbing"/);
  assert.match(html, /data-example-trade="plumbing" data-active="true"/);

  // A trade without a hero chip names that trade and keeps it in the CTA
  // (Oct 21 audit): it no longer falls back to the HVAC headline and a bare #resume-start.
  const other = await renderHome("/?trade=general-labor");
  assert.doesNotMatch(other, /Build an <span[^>]*>HVAC tech<\/span> resume/);
  assert.match(other, /Build a <span[^>]*>general labor<\/span> resume/);
  assert.match(other.match(/<a\b[^>]*data-hero-cta[^>]*>/)?.[0] ?? "", /href="\/\?trade=general-labor#resume-start"/);
});

test("homepage header promotes the book preview while campaign navigation stays resume-first", async () => {
  const header = between(await renderHome(), "<header", "</header>");
  assert.match(header, /aria-label="TRADE HUSTL3 home"/);
  assert.match(header, /optimized\/th3-logo-header\.webp/);
  assert.match(header, /href="\/book"[^>]*>The Book</);
  assert.match(header, /href="#trade-guides"[^>]*>Find Your Lane</);
  assert.match(header, /href="\/resources"[^>]*>Resources</);
  assert.match(header, /href="#book-preview"[^>]*data-item="book_sample"[^>]*>Free book sample/);

  const campaign = between(await renderHome("/?trade=hvac"), "<header", "</header>");
  assert.match(campaign, /href="#resume-start"[^>]*>Build my free preview/);
});

test("the homepage leads with resume styles, tools and books while preserving the resource sections", async () => {
  const html = await renderHome();
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  assert.match(html, /<h1>Build your future<br\s*\/>in the <span>skilled trades<\/span><\/h1>/);
  assert.match(html, /aria-roledescription="carousel"/);
  assert.match(html, /id="homepage-help"/);
  assert.match(html, /<h2[^>]*id="storefront-heading"[^>]*>TRADE <i class="brand-hustl3">HUSTL3<\/i><\/h2>/);
  // The scaffold's eight sections come first; the expandable guides and signup
  // forms that make up the rest of section 07 (Resources) follow them.
  const order = ["homepage-help", "tools", "book", "resources", "storefront-heading", "opportunity-title", "trade-guides", "trade-training", "free-guides-title", "movement-title"]
    .map((id) => html.indexOf(`id="${id}"`));
  order.forEach((index, i) => assert.ok(index > (order[i - 1] ?? -1), `hub section ${i + 1} out of order`));
  // Other pages link to #resume-start, #trade-guides, #join-the-movement and #book-preview.
  for (const id of ["top", "hub-mission", "trade-guides", "trade-training", "first-steps", "know-your-trade", "free-guides", "opportunity", "resume-start", "book-preview", "join-the-movement", "built-by-a-tradesman"]) {
    assert.equal((html.match(new RegExp(`id="${id}"`, "g")) ?? []).length, 1, `preserve #${id}`);
  }
  assert.doesNotMatch(html, /id="hub-title"|id="resume-hero"|READY WHEN YOU ARE/);
});

test("Find Your Lane renders eight trade cards that each answer what, how, and which credentials", async () => {
  const html = await renderHome();
  const section = between(html, 'id="trade-guides"', 'id="outlook-title"');
  assert.match(section, /EXPLORE YOUR FUTURE/);
  assert.match(section, /<h2 id="find-your-lane-title"[^>]*>Find your lane\.\s*<span[^>]*>Explore the trades\.<\/span><\/h2>/);
  assert.match(section, /Every skill starts somewhere\./);
  assert.match(section, /You don&#x27;t need to have it all figured out\./);
  const titles = ["HVAC &amp; Refrigeration", "Electrical", "Plumbing", "Welding &amp; Fabrication", "Construction", "Facilities Maintenance", "Heavy Equipment", "General Labor"];
  const cards = section.split('<li class="').filter((chunk) => chunk.includes("data-lane="));
  assert.equal(cards.length, 8, "eight trade cards");
  cards.forEach((card, index) => {
    assert.ok(card.includes(`>${titles[index]}</h3>`), `card ${index} is ${titles[index]}`);
    for (const label of ["The work", "How to start", "Credentials to know"]) assert.ok(card.includes(`>${label}</dt>`), `${titles[index]}: ${label}`);
    assert.match(card, /href="\/resources\/certifications(?:\/|#)[a-z0-9-]+"/, `${titles[index]}: credential guide link`);
    assert.match(card, /Source: <a href="https:\/\/www\.bls\.gov\/ooh\//, `${titles[index]}: BLS source`);
    assert.match(card, /href="\/resources\/certifications#trade-[a-z0-9-]+"/, `${titles[index]}: explore link`);
    assert.match(card, /href="\/resume-builder\/[a-z-]+"/, `${titles[index]}: existing trade page`);
    assert.match(card, /<img\b[^>]*alt="[^"]{20,}"/, `${titles[index]}: photo alt text`);
  });
  assert.match(section, /href="\/resume-examples"[^>]*data-item="explore_all_trades"/);
  assert.match(section, /href="\/resources"[^>]*>Start with our free career resources/);
  assert.doesNotMatch(section, /guarantee|get hired|\$\d|per hour|salary/i, "no pay figures or outcome promises in trade discovery");
});

test("the guide accurately describes the asset and the resume shows a labeled sample and entitlements", async () => {
  const html = await renderHome();
  const steps = between(html, 'id="first-steps"', 'id="know-your-trade"');
  assert.match(steps, /href="https:\/\/www\.apprenticeship\.gov\/apprenticeship-job-finder"/);
  assert.match(steps, /href="https:\/\/www\.careeronestop\.org\/Toolkit\/Training\/find-licenses\.aspx"/);
  // These four have standalone guide pages, so links go there instead of index anchors.
  for (const slug of ["osha-outreach-10-30", "epa-608", "forklift-operator", "cdl"]) assert.match(steps, new RegExp(`href="/resources/certifications/${slug}"`));

  const guide = between(html, 'id="free-guides"', 'id="join-the-movement"');
  assert.equal((guide.match(/<form\b/g) ?? []).length, 1);
  assert.match(guide, /six-page preview features two profiles, power-line work and HVAC/);
  assert.match(guide, /data-cta-location="homepage_top_10_guide"/);
  assert.match(guide, /This request delivers the resource only/);

  const resume = between(html, 'id="opportunity"', 'id="trade-guides"');
  assert.match(resume, /resume-builder-logo-header\.webp/);
  assert.match(resume, /href="\/resume-builder\/start"[^>]*data-location="homepage_resume_builder"/);
  assert.match(resume, /See your preview before you pay · \$9\.99 one-time to unlock/);
  assert.doesNotMatch(resume, /<form\b|Account · stage|SKILLED-TRADES RESUME BUILDER|Your Skills Deserve|Start My Free Resume Preview/);
  assert.match(resume, /Your Experience Matters\./);
  assert.match(resume, /Make Sure It Shows\./);
  assert.match(resume, /aria-roledescription="carousel"[^>]*aria-label="Resume style examples"/);
  assert.doesNotMatch(resume, /Example output|sample-hvac-resume\.webp/);
  const headline = resume.indexOf('Your Experience Matters.');
  const logo = resume.indexOf('id="opportunity-title"');
  const audience = resume.indexOf('Your First Job. Your Next Opportunity. Your Move Into Leadership.');
  const description = resume.indexOf('Whatever stage you’re in, your skills deserve to be represented.');
  const example = resume.indexOf('<figure');
  assert.ok(headline >= 0 && headline < logo && logo < audience && audience < description && description < example,
    'headline, existing logo, audience statement, supporting description, and examples stay in order');

  assert.doesNotMatch(resume, /aria-label="Examples of trade credentials for a resume"/);

  const previewEnd = resume.indexOf('</figure>');
  const cta = resume.indexOf('Start Your Free Resume Preview');
  assert.ok(previewEnd > 0 && cta > previewEnd && resume.indexOf('See your preview before you pay') > cta);
  const carousel = between(resume, '<figure', '</figure>');
  const slides = ["plain", "blueprint", "premier", "sidebar", "technical"];
  slides.forEach((key) => assert.match(carousel, new RegExp(`src="/resume-templates/${key}\\.png"`), `${key} slide`));
  const coverLetter = carousel.indexOf('src="/sample-hvac-cover-letter.webp"');
  assert.ok(coverLetter > carousel.indexOf('src="/resume-templates/technical.png"'), "matching cover letter is the last slide");
  assert.match(carousel, /aria-label="6 of 6: Matching Cover Letter"/);
  assert.equal((carousel.match(/aria-roledescription="slide"/g) ?? []).length, slides.length + 1);
  assert.match(carousel, /aria-label="Previous example"[^>]*disabled/);
  assert.match(carousel, /1<!-- --> of <!-- -->6|1 of 6/);
  assert.doesNotMatch(carousel, /\/resume-templates\/(navy|lead)\.png/, "retired looks are not advertised");
  for (const label of ["Illustrative candidates", "$9.99", "PDF and editable DOCX", "Matching cover letter", "three AI-assisted corrections within seven days"]) {
    assert.ok(resume.includes(label), label);
  }
});

test("the closing mission and subscription preserve community links", async () => {
  const html = await renderHome();
  assert.doesNotMatch(html, /id="founder-title"|author-portrait-v2/);
  assert.match(html, /We’re building a stronger future/);
  const newsletter = between(html, 'id="join-the-movement"', "<footer");
  assert.equal((newsletter.match(/<form\b/g) ?? []).length, 1);
  assert.match(newsletter, /data-cta-location="homepage_newsletter"/);
  for (const label of ["Facebook", "Instagram", "TikTok", "YouTube", "LinkedIn"]) {
    assert.ok(newsletter.includes(`aria-label="${label}"`), `${label} link`);
  }
  for (const label of ["X", "GitHub"]) {
    assert.ok(!newsletter.includes(`aria-label="${label}"`), `${label} link removed`);
  }
});

test("the hub drops the older folded sections and groups guides and signups under Resources", async () => {
  const html = await renderHome();
  // Scaffold section 07: "Stack links, then expandable guides and signup forms."
  const more = between(html, 'class="home-resources-more"', "<footer");
  assert.ok(html.indexOf('id="resources"') < html.indexOf('class="home-resources-more"'), "expanders follow the Resources links");
  const summaries = [...more.matchAll(/<summary\b[^>]*>([\s\S]*?)<\/summary>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));
  assert.deepEqual(summaries.slice(0, 6), [
    "Free 7-page book sample",
    "How the Resume Builder works: preview, price and protection",
    "Explore eight skilled trades",
    "Find training, apprenticeships &amp; credentials",
    "Free guide: Top 10 Trades 2026–2027",
    "Join the HUSTL3 email list",
  ]);
  // No expander is open by default; a link to an id inside one opens it.
  assert.doesNotMatch(more.slice(0, more.indexOf("<summary")), /\sopen=""/);
  // All three signup forms stay: book sample, Top 10 guide, newsletter.
  for (const location of ["homepage_top_10_guide", "homepage_newsletter"]) assert.match(more, new RegExp(`data-cta-location="${location}"`));
  assert.match(more, /id="book-preview"/);
  // The two catch-all folds, the duplicate quick start, book benefits, second tools grid and stage picker are gone.
  assert.doesNotMatch(html, /id="start-here"|id="lane-title"|Choose Your Path|data-location="hub_stage_picker"|id="resume-quick-start"|id="book-next-move"|id="home-tools-title"/);
  assert.doesNotMatch(html, /id="divisions-title"|Tools for your next career move|START WHERE YOU ARE/);
  // Schools, programs and employers keep a path through the footer.
  const footer = between(html, "<footer", "</footer>");
  for (const href of ["/start-here", "/educators", "/contact"]) assert.match(footer, new RegExp(`href="${href}"`));
});

test("campaign visits (?trade=) keep the resume-first layout without the hub sections", async () => {
  const html = await renderHome("/?trade=plumbing");
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  assert.match(html, /<h1 id="hero-title"/);
  assert.doesNotMatch(html, /id="storefront-heading"|id="movement-title"/);
  assert.doesNotMatch(html, /id="start-here"/);
  assert.match(html, /id="resume-start"/);
});

test("on campaign visits the promise band, steps and jobsite truths follow the hero in order", async () => {
  const html = await renderHome("/?trade=hvac");
  const order = [
    'id="top"',
    "See it first",
    "Built by a tradesman",
    "Three steps. Preview before you pay.",
    "Jobsite truths. If you know, you know.",
    'aria-label="What the Resume Builder promises"',
    'id="trade-guides"',
    'id="resume-start"',
  ].map((marker) => html.indexOf(marker));
  order.forEach((index, i) => assert.ok(index > (order[i - 1] ?? -1), `section ${i} out of order`));
  for (const step of ["Bring your experience", "Review the free preview", "Unlock for $9.99"]) assert.ok(html.includes(step), step);
  assert.doesNotMatch(html, /Three steps\. One stronger resume\./, "the duplicate process section is gone");
});

const JOBSITE_TRUTHS = [
  ["HVAC", "/optimized/hvac-manifold-worksite.webp", "Digital refrigerant manifold gauge with blue, yellow and red hoses connected to a rooftop unit on a commercial job site", "Fixed orifice? Charge by superheat. TXV? Charge by subcooling.", "Get that backwards and the gauges will lie to you all afternoon."],
  ["Electrical", "/trade-landings/electrician-worksite.webp", "Open electrical panel with breakers and color-coded wiring, a multimeter and hand tools on a construction site", "The white wire is the grounded conductor. It is not the ground.", "Neutral and ground bond once, at the service. Bond them in a subpanel and you have built a problem."],
  ["Plumbing", "/trade-landings/plumbing-worksite.webp", "Mechanical room with copper piping and water heaters, and a press tool, copper fittings, tubing cutter and pipe wrench on a workbench", "Small horizontal drains want a quarter inch of fall per foot.", "Too flat and it clogs. The first rule still applies: water runs downhill."],
  ["Welding", "/trade-landings/welding-fabrication-worksite.webp", "Welding helmet, MIG gun and a welded steel plate on a fabrication shop table", "Once the can is open, 7018 lives in the rod oven.", "Low-hydrogen rods soak up moisture, and wet rods mean porosity and cracking."],
  ["Facilities", "/trade-landings/facilities-maintenance-worksite.webp", "Air handling unit and circulation pumps in a building mechanical room, with a multimeter, drill and hand tools on a workbench", "One lock, one key, one person.", "If your lock is not on the hasp, you are not locked out. Verify zero energy before you touch it."],
  ["Construction", "/trade-landings/construction-carpentry-worksite.webp", "Wood-framed house under construction with a circular saw, framing nailer, speed square and tape measure on a work table", "Crown up. Every joist, every time.", "Set the bow up and the load flattens it. Set it down and the floor sags for good."],
];

const escapeHtml = (text) => text.replace(/&/g, "&amp;").replace(/'/g, "&#x27;").replace(/"/g, "&quot;");

test("jobsite truths render six cards with the exact copy, photos and alt text on campaign visits", async () => {
  const html = await renderHome("/?trade=hvac");
  const section = between(html, 'aria-labelledby="jobsite-truths-title"', "</section>");
  assert.match(section, /BUILT FOR PEOPLE WHO KNOW THE WORK/);
  assert.match(section, /Jobsite truths\. If you know, you know\./);
  const cards = section.split("<li").slice(1);
  assert.equal(cards.length, 6, "six cards");
  JOBSITE_TRUTHS.forEach(([trade, image, alt, fact, line], index) => {
    const card = cards[index];
    const img = card.match(/<img\b[^>]*>/)?.[0] ?? "";
    assert.ok(img.includes(`alt="${escapeHtml(alt)}"`), `${trade} alt text`);
    assert.ok(img.includes(image), `${trade} photo ${image}`);
    assert.ok(card.includes(`>${trade}</p>`), `${trade} label`);
    assert.ok(card.includes(`>${escapeHtml(fact)}</p>`), `${trade} fact`);
    assert.ok(card.includes(`>${escapeHtml(line)}</p>`), `${trade} supporting line`);
  });
  assert.match(section, /You know the work\. Let&#x27;s put it on paper the right way\./);
  assert.match(section, /<a[^>]*href="#resume-start"[^>]*data-location="jobsite_truths"[^>]*>Build my free preview<\/a>/);
});

test("with no approved reviews the reviews section is absent, not an empty box", async () => {
  const html = await renderHome();
  assert.doesNotMatch(html, /Reviews from verified buyers/);
  assert.doesNotMatch(html, /customer-reviews-title/);
  assert.doesNotMatch(html, /Only customers with a completed purchase can leave a review here/);
  assert.doesNotMatch(html, /data-reviews-empty/);
  assert.doesNotMatch(html, /Real People\. Real Results\./);
});

test("duplicate promises and the purchase strip are gone; the refund promise stays", async () => {
  const html = await renderHome();
  const promises = between(html, 'id="opportunity"', 'id="trade-guides"');
  assert.doesNotMatch(promises, /See it first|Nothing made up|Your facts only/);
  assert.match(promises, /Delivered or refunded/);
  assert.match(promises, /href="\/resume-builder\/refund-policy"/);
  assert.doesNotMatch(html, /Resume Builder purchase protections|SEE IT BEFORE YOU BUY IT\./);
});

test("no hard-coded testimonial names or portraits reach the homepage", async () => {
  const html = await renderHome();
  for (const name of ["Jessica M.", "David R.", "Taylor S.", "Michael T.", "Marcus K.", "Chris L."]) {
    assert.equal(html.includes(name), false, `${name} rendered`);
  }
  assert.doesNotMatch(html, /\/testimonials\//);
  assert.doesNotMatch(html, /CUSTOMER STORY/i);
});

test("correction entitlement appears with the builder offer", async () => {
  const html = await renderHome();
  const bookAndGuide = between(html, 'id="top"', 'id="opportunity"');
  const builder = between(html, 'id="opportunity"', 'id="trade-guides"');
  assert.doesNotMatch(bookAndGuide, /correction/i);
  assert.match(builder, /Up to three AI-assisted corrections within seven days/);
});

test("homepage fonts are self-hosted, with no runtime Google Fonts request", async () => {
  const html = await renderHome();
  assert.match(html, /_vinext_fonts\/barlow-condensed-/);
  assert.match(html, /_vinext_fonts\/barlow-/);
  assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
});

test("campaign visits for trades without a quick-pick card keep the resume-first layout and the trade", async () => {
  for (const [slug, word] of [["commercial-driving-transportation", "commercial driver"], ["heavy-equipment-operator", "heavy equipment"], ["general-labor", "general labor"]]) {
    const html = await renderHome(`/?trade=${slug}`);
    assert.doesNotMatch(html, /id="storefront-heading"/, `${slug}: hub hidden on campaign visit`);
    assert.match(html, new RegExp(`<h1 id="hero-title"[^>]*>Build a <span[^>]*>${word}</span> resume`), `${slug}: headline names the trade`);
    const cta = html.match(/<a\b[^>]*data-hero-cta[^>]*>/)?.[0] ?? "";
    assert.match(cta, /href="\/\?trade=[a-z0-9-]+#resume-start"/, `${slug}: CTA keeps the trade`);
    assert.doesNotMatch(html, /<button[^>]*aria-pressed="true"[^>]*data-location="hero_trade_picker"/, `${slug}: no unrelated chip preselected`);
  }
});

test("the book hero features both products, preview and format selection", async () => {
  const html = await renderHome();
  const storefront = between(html, 'id="top"', 'id="opportunity"');
  assert.match(storefront, /optimized\/book-cover-v4\.webp/);
  assert.match(storefront, /optimized\/teachers-guide-cover-v1\.webp/);
  const teacherLink = storefront.match(/<a\b[^>]*data-cta="amazon-teachers-guide"[^>]*>/)?.[0] ?? "";
  assert.match(teacherLink, /href="https:\/\/www\.amazon\.com\/dp\/B0HT7LZHTP"/);
  assert.ok(storefront.indexOf('optimized/teachers-guide-cover-v1.webp') < storefront.indexOf('Find Your Trade'), "both covers appear before the career headline in reading order");
  assert.match(storefront, /THE BOOK/);
  assert.match(storefront, /By Zachary Ellis/);
  assert.match(storefront.replace(/<[^>]*>/g, ""), /Find Your Trade Plan Your First Move/);
  assert.match(storefront, /Read the Free Book Sample/);
  assert.match(storefront, /id="homepage-book-email"[^>]*hidden/);
  assert.doesNotMatch(storefront, /Read 7 Pages FREE|Explore the Book|More Than a Book/);
  for (const cta of ["amazon-paperback", "amazon-kindle", "direct-ebook", "google-play-ebook"]) assert.match(storefront, new RegExp(`data-cta="${cta}"`));
  assert.match(storefront, /data-cta-location="homepage_book_preview"/);
  assert.equal((storefront.match(/<form\b/g) ?? []).length, 1);
  assert.doesNotMatch(storefront, /name="firstName"|name="careerInterest"|pre-order|coming soon/i);
});

test("the dedicated builder entry retains the existing email-verification controls", async () => {
  const html = await renderHome('/resume-builder/start');
  assert.match(html, /Start your free resume preview/);
  assert.match(html, /aria-label="Resume Builder progress"/);
  assert.match(html, /<form\b[^>]*class="rb-account-form"/);
  assert.match(html, /name="email"/);
  assert.match(html, /Continue with email/);
  assert.match(html, /noindex/);
});
