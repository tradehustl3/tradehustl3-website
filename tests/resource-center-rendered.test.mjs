import assert from "node:assert/strict";
import test from "node:test";

async function loadWorker() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-${Math.random()}`);
  return (await import(workerUrl.href)).default;
}

async function render(pathname) {
  const worker = await loadWorker();
  const response = await worker.fetch(
    new Request(`http://localhost${pathname}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
  assert.equal(response.status, 200, pathname);
  return (await response.text()).replace(/<!-- -->/g, "");
}

test("homepage server-renders Know Your Trade with HVAC selected and real buttons", async () => {
  const html = await render("/");
  const start = html.indexOf('id="know-your-trade"');
  assert.ok(start > 0, "section present");
  assert.ok(start > html.indexOf('id="first-steps"'), "follows Your First Steps");
  assert.ok(start > html.indexOf('id="resume-start"'), "career discovery follows the Resume Builder");
  const section = html.slice(start, html.indexOf("</section>", start));
  for (const label of ["HVAC", "Electrical", "Plumbing", "Facilities", "Welding", "Driving", "Construction"]) {
    assert.match(section, new RegExp(`<button[^>]*aria-pressed="(true|false)"[^>]*>${label}</button>`), `${label} chip`);
  }
  assert.match(section, /<button[^>]*aria-pressed="true"[^>]*data-item="hvac-refrigeration"/);
  assert.match(section, /EPA Section 608 Technician Certification/);
  assert.match(section, /href="\/resources\/certifications\/epa-608"/);
  assert.match(section, /OSHA 10 is a certification\./);
  assert.match(section, /href="\/resources"/);
});

test("/resources renders the hub with trades, credentials, and sourced BLS data", async () => {
  const html = await render("/resources");
  assert.match(html, /<title>Skilled-Trades Resource Center/);
  assert.match(html, /<link rel="canonical" href="https:\/\/tradehustl3\.com\/resources"/);
  assert.match(html, /href="\/resume-examples#hvac-refrigeration"/);
  assert.match(html, /href="\/resume-examples#automotive-diesel-fleet-maintenance"/);
  assert.equal((html.match(/role="img" aria-label="Key credential: /g) ?? []).length, 14, "one key-credential badge per trade");
  assert.match(html, /aria-label="Key credential: EPA Section 608 Technician Certification \(Certification, Federal rule\)"/);
  const gallery = html.slice(html.indexOf('id="trades-title"'), html.indexOf('id="cred-title"'));
  assert.equal((gallery.match(/<img\b/g) ?? []).length, 14);
  const pairs = [
    ["hvac-refrigeration", "/credentials/epa-608.webp", "EPA 608 Universal card example", "EPA 608"],
    ["electrical-low-voltage", "/trade-landings/electrician-worksite.webp", "Commercial electrical panel", "State electrical license"],
    ["plumbing-pipefitting", "/credentials/georgia-plumbing.webp", "Georgia plumbing license example", "State plumbing license"],
    ["construction-carpentry", "/trade-landings/construction-carpenter-framing-worksite.webp", "Residential framing tools", "OSHA 10 / 30"],
    ["facilities-property-apartment-maintenance", "/trade-landings/facilities-maintenance-worksite.webp", "Facilities maintenance equipment", "EPA 608"],
    ["welding-fabrication-machining", "/trade-landings/welding-female-pink-helmet-worksite.webp", "Steel fabrication in a welding shop", "AWS Certified Welder"],
    ["general-labor-trade-helpers", "/trade-landings/general-labor-traffic-control-worksite.webp", "Work zone traffic control", "OSHA 10"],
    ["commercial-driving-transportation", "/credentials/cdl.webp", "Class A commercial license example", "CDL Class A / B"],
    ["warehouse-logistics-material-handling", "/credentials/forklift-th3-preview.webp", "Forklift training card · AI-assisted example", "Forklift operator"],
    ["industrial-warehouse-maintenance", "/credentials/loto-th3-preview.webp", "Lockout/Tagout training · AI-assisted example", "Lockout / Tagout"],
    ["landscaping-grounds-maintenance", "/credentials/isa-arborist-th3-preview.webp", "ISA Certified Arborist · AI-assisted example", "ISA Certified Arborist"],
    ["roadwork-paving-concrete-heavy-equipment", "/trade-landings/heavy-equipment-crane-hvac-hero.webp", "Heavy equipment crane lift", "CDL Class A / B"],
    ["roofing-exterior-trades", "/credentials/osha-construction-th3-preview.webp", "OSHA 10 Construction · AI-assisted example", "OSHA 10 / 30"],
    ["automotive-diesel-fleet-maintenance", "/credentials/ase-th3-preview.webp", "ASE Master Technician · AI-assisted example", "ASE Certified"],
  ];
  const cards = gallery.match(/<a\b[^>]*data-item="[^"]+"[^>]*>[\s\S]*?<\/a>/g) ?? [];
  assert.equal(cards.length, pairs.length);
  for (const [slug, image, caption, credential] of pairs) {
    const card = cards.find((item) => item.includes(`data-item="${slug}"`));
    assert.ok(card?.includes(`href="/resume-examples#${slug}"`), slug);
    assert.ok(card.includes(image), `${slug} image`);
    assert.ok(card.includes(caption), `${slug} caption`);
    assert.ok(card.includes(`>${credential}<`), `${slug} credential`);
  }
  assert.match(html, /587,000/);
  assert.match(html, /https:\/\/www\.bls\.gov\/ooh\/construction-and-extraction\//);
  assert.match(html, /should not be added together/);
});

test("/resources/certifications renders every guide with sources, dates, and the reviewer", async () => {
  const html = await render("/resources/certifications");
  for (const slug of ["epa-608", "epa-609", "osha-outreach-10-30", "forklift-operator", "cdl", "nate", "aws-cwi", "isa-certified-arborist"]) {
    assert.match(html, new RegExp(`<article[^>]*id="${slug}"`), slug);
  }
  assert.match(html, /OSHA states the card is not a certification or license/);
  assert.match(html, /Last checked October 21, 2026/);
  assert.match(html, /Last checked December 14, 2026/, "rechecked NATE and ISA entries");
  assert.match(html, /Reviewed by <a href="\/book#author">Zachary Ellis<\/a>/);
  assert.match(html, /TRADE <i class(?:Name)?="brand-hustl3">HUSTL3<\/i> CAREER ADVICE/);
  assert.match(html, /href="https:\/\/www\.epa\.gov\/section608\/section-608-technician-certification-requirements"/);
});

test("/resources/certifications uses the design scaffold and answers the audit points", async () => {
  const html = await render("/resources/certifications");
  const markup = html.replace(/<script[\s\S]*?<\/script>/g, "");
  const count = (pattern) => (markup.match(pattern) ?? []).length;
  const entries = count(/<article[^>]*class="[^"]*"[^>]*id="[^"]+" aria-label=/g);
  assert.equal(entries, 23, "every credential renders once");

  // Scaffold: .th3 wrapper, navy banner with headline and buttons, accent cards for browsing.
  assert.match(html, /<main[^>]*class="th3 /);
  assert.match(html, /<section class="banner [^"]+" aria-labelledby="page-title">/);
  assert.match(html, /<h1 id="page-title" class="headline /);
  assert.match(html, /class="button primary" href="#browse-credentials"/);
  for (const [accent, anchor] of [["certify", "certification"], ["hire", "license"], ["tools", "training-card"], ["learn", "qualification"]]) {
    assert.match(html, new RegExp(`class="card ${accent}" href="#credentials-${anchor}"`), anchor);
  }
  assert.match(html, /href="#by-trade-title"/, "by-trade anchor kept");
  assert.match(html, /Proof you completed a course\. Not a certification\./, "each group says what its kind means");

  // Every entry: a cost line, visible source links naming their site, and a resume link.
  assert.equal(count(/<dt>Cost \(where published\)<\/dt>/g), entries);
  assert.equal(count(/Not listed here\. Check the issuer or your training provider for current fees\./g), 19, "only four entries publish a cost");
  assert.match(html, /\$86\.50 for new applicants[^<]*<a[^>]*href="https:\/\/www\.tsa\.gov\/for-industry\/hazmat-endorsement"[^>]*>Source: tsa\.gov<\/a>/);
  assert.match(html, /<small>epa\.gov <span aria-hidden="true">↗<\/span><\/small>/);
  assert.equal(count(/data-location="certifications_resume_tip"/g), entries, "a Resume Builder link in each resume tip");

  // Disclosure and reviewer.
  assert.match(html, /The Resume Builder linked in each resume tip is TRADE <i class="brand-hustl3">HUSTL3<\/i>’s own paid product\./);
  assert.match(html, /founder of TRADE <i class="brand-hustl3">HUSTL3<\/i> and an HVAC and facilities maintenance professional/);

  // Dec 14: the homepage header, and the five records written from official pages that day.
  assert.match(markup, /<nav data-site-nav="" class="[^"]*" aria-label="Primary navigation">/, "homepage header");
  assert.match(markup, /href="\/#tools"/, "homepage shortcuts point back at the homepage");
  assert.match(markup, /href="\/#book-preview"/);
  assert.doesNotMatch(markup, /aria-label="Resource Center navigation"/, "the old Resource Center header is gone");
  for (const slug of ["aerial-lift-operator", "confined-space-entry", "first-aid-cpr", "cco-rigger", "georgia-trade-licenses"]) {
    assert.match(markup, new RegExp(`id="${slug}"`), slug);
  }
  assert.match(markup, /The Board does not license electricians|says it does not license electricians/);
  assert.match(markup, /href="https:\/\/sos\.ga\.gov\/page\/division-master-and-journeyman-plumbers-faq"/);
});

test("the sitemap lists the Resource Center pages", async () => {
  const worker = await loadWorker();
  const response = await worker.fetch(
    new Request("http://localhost/sitemap.xml"),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
  const xml = await response.text();
  assert.match(xml, /<loc>https:\/\/tradehustl3\.com\/resources<\/loc>/);
  assert.match(xml, /<loc>https:\/\/tradehustl3\.com\/resources\/certifications<\/loc>/);
});

test("December career guides render sourced advice and book-first next steps", async () => {
  for (const [path, headingId, label, source] of [
    ["/top-10-trades", "find-your-lane-heading", "how to find your lane", "https://www.bls.gov/ooh/construction-and-extraction/electricians.htm"],
    ["/resources/certifications", "credential-planning-heading", "what exams and coursework do you need?", "https://www.osha.gov/training/outreach"],
  ]) {
    const html = await render(path);
    const start = html.indexOf('aria-labelledby="' + headingId + '"');
    assert.ok(start > 0, path + " editorial section present");
    const article = html.slice(start, html.indexOf("</section>", start));
    assert.ok(article.includes(label));
    assert.ok(article.includes('href="' + source + '"'));
    assert.match(article, /href="\/book"/);
    assert.match(article, /data-cta="buy-the-book"/);
    assert.match(article, /href="\/resume-builder\/start"/);
    assert.doesNotMatch(article, /href="\/#resume-start"/);
    assert.match(article, /href="\/join"/);
    assert.ok(article.indexOf('href="/book"') < article.indexOf('href="/resume-builder/start"'));
    assert.ok(html.includes('rel="canonical" href="https://tradehustl3.com' + path + '"'));
    if (path === "/top-10-trades") {
      assert.match(html, /FREE • 6 PAGES • EMAIL DELIVERY/);
      assert.match(html, /Get the free guide preview/);
    }
  }
});

const GUIDE_SLUGS = ["epa-608", "epa-609", "osha-outreach-10-30", "forklift-operator", "cdl", "nate", "aws-certified-welder", "camt", "nccer", "aerial-lift-operator", "confined-space-entry", "first-aid-cpr", "cco-rigger", "georgia-trade-licenses"];

async function fetchPath(pathname) {
  const worker = await loadWorker();
  return worker.fetch(
    new Request(`http://localhost${pathname}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("each credential guide page renders on its own, indexable, sourced, and reviewed", async () => {
  for (const slug of GUIDE_SLUGS) {
    const html = await render(`/resources/certifications/${slug}`);
    assert.match(html, new RegExp(`<link rel="canonical" href="https://tradehustl3\\.com/resources/certifications/${slug}"`), slug);
    assert.match(html, /<title>[^<]+: Requirements &amp; How to Earn It \| TRADE HUSTL3<\/title>/, slug);
    assert.match(html, /<h1 id="page-title"/, slug);
    assert.doesNotMatch(html, /<meta[^>]+name="robots"[^>]+noindex/, slug);
    for (const id of ["who-needs-it", "how-to-earn", "renewal", "on-your-resume", "trades", "sources"]) {
      assert.match(html, new RegExp(`<section id="${id}"`), `${slug}: ${id}`);
    }
    const checkedDec14 = ["nate", "aerial-lift-operator", "confined-space-entry", "first-aid-cpr", "cco-rigger", "georgia-trade-licenses"];
    assert.match(html, checkedDec14.includes(slug) ? /Last checked December 14, 2026/ : /Last checked October 21, 2026/, slug);
    assert.match(html, /Reviewed by Zachary Ellis/, slug);
    assert.match(html, /CAREER ADVICE/, slug);
    assert.match(html, /href="\/resources\/certifications"/, `${slug}: links back to the index`);

    // The layout adds site-wide structured data; find this page's own block.
    const ld = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)]
      .map((match) => JSON.parse(match[1]))
      .find((block) => block["@graph"]?.some((node) => node["@id"]?.endsWith(`/resources/certifications/${slug}#webpage`)));
    assert.ok(ld, `${slug}: page structured data`);
    const types = ld["@graph"].map((node) => node["@type"]);
    assert.deepEqual(types, ["WebPage", "EducationalOccupationalCredential", "BreadcrumbList"], slug);
    assert.equal(ld["@graph"][2].itemListElement.at(-1).item, `https://tradehustl3.com/resources/certifications/${slug}`);
  }
});

test("the EPA 608 guide carries its types, myth check, trade links, and official source", async () => {
  const html = await render("/resources/certifications/epa-608");
  for (const label of ["Type I", "Type II", "Type III", "Universal"]) assert.match(html, new RegExp(`<dt>${label}</dt>`));
  assert.match(html, /Does not expire\./);
  assert.match(html, /<section id="myth-check"[\s\S]*?FALSE<\/b> EPA 608 certification expires\./);
  assert.match(html, /href="\/resume-builder\/hvac"/, "HVAC trade link goes to its trade page");
  assert.match(html, /href="https:\/\/www\.epa\.gov\/section608\/section-608-technician-certification-requirements"/);
});

test("credentials without a full record have no standalone page", async () => {
  const response = await fetchPath("/resources/certifications/dot-medical-card");
  assert.equal(response.status, 404);
});

test("the credential index links each section to its full guide", async () => {
  const html = await render("/resources/certifications");
  for (const slug of GUIDE_SLUGS) assert.match(html, new RegExp(`href="/resources/certifications/${slug}"`), slug);
  assert.match(html, /<article[^>]*id="dot-medical-card"/, "thin records keep their index section");
  assert.doesNotMatch(html, /href="\/resources\/certifications\/dot-medical-card"/);
});

test("the sitemap lists every credential guide page and no thin ones", async () => {
  const xml = await (await fetchPath("/sitemap.xml")).text();
  for (const slug of GUIDE_SLUGS) assert.match(xml, new RegExp(`<loc>https://tradehustl3\\.com/resources/certifications/${slug}</loc>`), slug);
  assert.doesNotMatch(xml, /resources\/certifications\/dot-medical-card/);
});
