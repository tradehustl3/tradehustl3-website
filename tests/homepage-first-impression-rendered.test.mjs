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

test("the hub homepage does not open on the resume hero", async () => {
  const hub = await renderHome();
  assert.doesNotMatch(hub, /RESUME BUILDER FOR THE SKILLED TRADES/);
  assert.doesNotMatch(hub, /data-hero-cta/);
});

test("older ?trade= links redirect to that trade's own page and keep campaign parameters", async () => {
  const worker = await loadWorker();
  const locationOf = async (path) => {
    const response = await worker.fetch(
      new Request(`https://tradehustl3.com${path}`, { headers: { accept: "text/html" } }),
      { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
      { waitUntil() {}, passThroughOnException() {} },
    );
    assert.ok([302, 303, 307, 308].includes(response.status), `${path} status ${response.status}`);
    const url = new URL(response.headers.get("location"), "https://tradehustl3.com");
    return `${url.pathname}${url.search}`;
  };
  for (const [slug, page] of [
    ["hvac", "hvac"],
    ["electrical", "electrician"],
    ["heavy-equipment", "heavy-equipment-operator"],
    ["diesel-mechanic", "automotive-diesel-fleet-maintenance"],
    ["automotive-diesel-fleet-maintenance", "automotive-diesel-fleet-maintenance"],
  ]) assert.equal(await locationOf(`/?trade=${slug}`), `/resume-builder/${page}`);
  assert.equal(
    await locationOf("/?utm_source=facebook&trade=roofing&utm_campaign=dec"),
    "/resume-builder/roofing-exterior-trades?utm_source=facebook&utm_campaign=dec",
  );
  // An unknown trade stays on the homepage.
  await renderHome("/?trade=not-a-trade");
});

test("homepage header promotes the book preview ", async () => {
  const header = between(await renderHome(), "<header", "</header>");
  assert.match(header, /aria-label="TRADE HUSTL3 home"/);
  assert.match(header, /optimized\/th3-logo-header\.webp/);
  assert.match(header, /href="\/book"[^>]*>The Book</);
  assert.match(header, /href="#trade-guides"[^>]*>Find Your Lane</);
  assert.match(header, /href="\/resources"[^>]*>Resources</);
  assert.match(header, /href="#book-preview"[^>]*data-item="book_sample"[^>]*>Free book sample/);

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
  // The two catch-all folds, the duplicate quick start, book benefits and stage picker are gone.
  // The tool-store card itself is live since the owner published picks Dec 22, 2026.
  assert.match(html, /id="home-tools-title"/);
  assert.doesNotMatch(html, /id="start-here"|id="lane-title"|Choose Your Path|data-location="hub_stage_picker"|id="resume-quick-start"|id="book-next-move"/);
  assert.doesNotMatch(html, /id="divisions-title"|Tools for your next career move|START WHERE YOU ARE/);
  // Schools, programs and employers keep a path through the footer.
  const footer = between(html, "<footer", "</footer>");
  for (const href of ["/start-here", "/educators", "/contact"]) assert.match(footer, new RegExp(`href="${href}"`));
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
