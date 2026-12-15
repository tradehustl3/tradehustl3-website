import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import worker from "../dist/server/index.js";

const origin = "https://tradehustl3.com";
const render = (path) => worker.fetch(new Request(origin + path), {}, { waitUntil() {} });
// React separates adjacent text nodes with empty comments; drop them before matching text.
const page = async (path) => (await (await render(path)).text()).replaceAll("<!-- -->", "");

const PLANS = ["in-school", "new-to-the-trades", "already-in-the-field", "ready-to-lead", "changing-careers"];
const PAGES = [
  "/start-here",
  ...PLANS.map((slug) => `/start-here/${slug}`),
  "/start-here/lane-finder",
  "/pathways/hvac",
  "/pathways/facilities-maintenance",
  "/pathways/electrical",
  "/pathways/plumbing",
  "/pathways/welding",
  "/pathways/construction",
  "/educators",
];

const hrefs = (html, pattern) => [...html.matchAll(pattern)].map((match) => match[1].replaceAll("&amp;", "&"));

test("new guide pages render, are indexable, canonical, and listed in the sitemap", async () => {
  const xml = await page("/sitemap.xml");
  for (const path of PAGES) {
    const res = await render(path);
    assert.equal(res.status, 200, path);
    const html = await res.text();
    assert.ok(html.includes(`<link rel="canonical" href="${origin}${path}"/>`), `${path} canonical`);
    assert.doesNotMatch(html, /<meta[^>]+name="robots"[^>]+noindex/, path);
    assert.ok(xml.includes(`<loc>${origin}${path}</loc>`), `${path} missing from sitemap`);
  }
  for (const path of ["/start-here/nope", "/pathways/nope"]) assert.equal((await render(path)).status, 404, path);
});

test("each plan shows stage-tagged free steps, then exactly one paid offer at the end", async () => {
  for (const slug of PLANS) {
    const html = await page(`/start-here/${slug}`);
    const offers = [...html.matchAll(/data-analytics-event="cta_click" data-location="start_here_[a-z_]+_offer"/g)];
    assert.equal(offers.length, 1, `${slug} should offer the book or Resume Builder once`);
    const offerAt = offers[0].index;
    const stepsAt = html.indexOf("Your free steps, in order");
    assert.ok(stepsAt > 0 && stepsAt < offerAt, `${slug}: offer must come after the steps`);
    const steps = html.slice(stepsAt, offerAt);
    assert.match(steps, /\b(ENTER|EARN|ELEVATE)\b/, `${slug}: steps need stage tags`);
    // Every step link must resolve on the site.
    for (const href of new Set(hrefs(steps, /<a[^>]+href="(\/[^"#]*)[^"]*"/g))) {
      assert.equal((await render(href)).status, 200, `${slug} step link ${href}`);
    }
  }
});

test("homepage footer, header and llms.txt link the new pages", async () => {
  const home = await page("/");
  // The homepage stage picker was removed with the older folded sections; the
  // footer's Start Here link leads to /start-here, which lists all five plans.
  const index = await page("/start-here");
  for (const slug of PLANS) assert.ok(index.includes(`href="/start-here/${slug}"`), `/start-here missing plan ${slug}`);
  for (const path of PAGES.filter((path) => !path.startsWith("/start-here/") || path === "/start-here/lane-finder")) {
    assert.ok(home.includes(`href="${path}"`), `homepage footer missing ${path}`);
  }
  const resources = await page("/resources");
  assert.ok(resources.includes('href="/start-here"'), "resource header links Start Here");
  assert.ok(resources.includes('href="/educators"'), "resource footer links For Educators");

  // llms.txt is a static asset; tests/llms-text checks it matches its generator.
  const llms = readFileSync(new URL("../public/llms.txt", import.meta.url), "utf8");
  for (const path of PAGES.filter((path) => !path.startsWith("/start-here/") || path === "/start-here/lane-finder")) {
    assert.ok(llms.includes(`${origin}${path}`), `llms.txt missing ${path}`);
  }
});

test("lane finder renders a private browser-only questionnaire", async () => {
  const response = await render("/start-here/lane-finder");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  assert.equal(response.headers.get("cache-control"), "no-store");
  const html = await response.text();
  assert.equal((html.match(/<fieldset/g) ?? []).length, 10);
  assert.doesNotMatch(html, /<form[^>]+lane-finder|type="email"/);
  assert.doesNotMatch(html, /id="results"/);
  assert.match(html, /without submitting them/);
  assert.match(html, /This quiz needs JavaScript/);
});

test("legacy results migrate to fragments without rendering or retaining the query", async () => {
  const long = "q1=a&q2=b&q3=a&q4=a&q5=b&q6=a&q7=c&q8=b&q9=b&q10=c";
  for (const query of [long, "a=abaabacbbc", "a=abaabacbbc&unrelated=example"]) {
    const res = await render(`/start-here/lane-finder?${query}`);
    assert.equal(res.status, 302);
    assert.equal(res.headers.get("location"), origin + "/start-here/lane-finder#answers=abaabacbbc");
    assert.equal(res.headers.get("referrer-policy"), "no-referrer");
    assert.equal(res.headers.get("cache-control"), "no-store");
    assert.equal(await res.text(), "");
  }
  for (const query of ["a=zzzzzzzzzz", "q1=a&q2=b", "a=%3Cscript%3Eexample%3C%2Fscript%3E"]) {
    const res = await render(`/start-here/lane-finder?${query}`);
    assert.equal(res.status, 302);
    assert.equal(res.headers.get("location"), origin + "/start-here/lane-finder");
  }
});

test("pathway maps show six stages, dated BLS pay, flagged state rules and labeled advice", async () => {
  for (const [path, figures, checked] of [
    ["/pathways/hvac", ["$61,010", "$29.33", "409,670", "49-9021", "People employed, May 2025", "$40,050 to $95,210"], "December 12, 2026"],
    ["/pathways/facilities-maintenance", ["$49,590", "$23.84", "1,529,700", "49-9071", "People employed, May 2025", "$35,350 to $77,180"], "December 12, 2026"],
    ["/pathways/electrical", ["$63,190", "$30.38", "821,000", "47-2111", "Jobs, 2025", "9%", "$42,640 to $108,510"], "December 14, 2026"],
    ["/pathways/plumbing", ["$63,800", "$30.67", "510,600", "47-2152", "Jobs, 2025", "7%", "$44,150 to $108,420"], "December 14, 2026"],
    ["/pathways/welding", ["$53,750", "$25.84", "437,700", "51-4121", "Jobs, 2025", "2%", "$39,240 to $77,530"], "December 14, 2026"],
    ["/pathways/construction", ["$60,580", "$29.12", "889,700", "47-2031", "Jobs, 2025", "4%", "$40,410 to $99,910"], "December 14, 2026"],
  ]) {
    const html = await page(path);
    for (let stage = 1; stage <= 6; stage += 1) assert.ok(html.includes(`STAGE ${stage} OF 6`), `${path} stage ${stage}`);
    for (const id of ["explore", "train", "enter", "earn", "elevate", "own"]) assert.ok(html.includes(`id="${id}"`), `${path} #${id}`);
    for (const figure of figures) assert.ok(html.includes(figure), `${path} missing ${figure}`);
    assert.match(html, /May 2025/);
    assert.ok(html.includes(`Checked ${checked}`), `${path} checked date`);
    if (figures.includes("Jobs, 2025")) assert.doesNotMatch(html, /People employed/, `${path} must not label OOH jobs as OEWS employment`);
    assert.match(html, /VARIES BY STATE/);
    assert.ok((html.match(/ADVICE<\/span>/g) ?? []).length >= 6, `${path}: every stage labels its advice`);
    assert.match(html, /From the Credential Center, checked/);
    assert.ok(html.includes('"@type":"Occupation"'), `${path} structured data`);
  }
});

test("/educators pairs all 21 chapters with live free pages and offers the Teacher's Guide form", async () => {
  const html = await page("/educators");
  for (let chapter = 1; chapter <= 21; chapter += 1) assert.ok(html.includes(`data-item="chapter_${chapter}"`), `chapter ${chapter}`);
  for (const href of new Set(hrefs(html, /data-location="educators_chapter_table" data-destination="(\/[^"#]*)/g))) {
    assert.equal((await render(href)).status, 200, `chapter pairing ${href}`);
  }
  assert.match(html, /9798146787626/);
  assert.match(html, /364 pages/);
  assert.match(html, /teachers-guide-cover-v1\.webp/, "Teacher's Guide cover is shown");
  assert.match(html, /alt="Cover of the TRADE HUSTL3 Teacher(?:&#x27;|')s Guide"/, "hero cover has descriptive alt text");
  assert.ok(html.includes('href="#program-copies"'), "hero links to the program copies form");
  assert.ok(html.includes('href="https://play.google.com/store/books/details?id=DQY1EgAAQBAJ"'), "Teacher's Edition eBook links to its Google Play listing");
  assert.match(html, /21 chapter lesson plans/, "lists what is inside the Teacher's Edition");
  assert.ok(html.includes('id="program-copies"'));
  assert.match(html, /<option value="Teacher&#x27;s Guide">|<option value="Teacher's Guide">/);
  assert.match(html, /<option value="Book \+ Teacher&#x27;s Guide">|<option value="Book \+ Teacher's Guide">/);
  assert.ok(html.includes('data-destination="/pathways/plumbing" data-item="chapter_9"'), "chapter 9 also pairs with the plumbing path");
  const updatesBox = html.match(/<input[^>]*name="updatesOptIn"[^>]*>/)?.[0] ?? "";
  assert.match(updatesBox, /type="checkbox"/, "email updates are an optional box");
  assert.doesNotMatch(updatesBox, /checked|required/, "the updates box starts unticked and is not required");
  assert.doesNotMatch(html, /By sending, you agree to receive/, "sending a request no longer signs anyone up");
});

test("/educators shows the Teacher's Guide price and how schools pay", async () => {
  const html = (await page("/educators")).replace(/<!-- -->/g, "");
  const pricing = html.slice(html.indexOf('id="pricing"'), html.indexOf('aria-labelledby="chapters-title"'));
  assert.ok(pricing.length > 0, "pricing section renders before the chapter table");
  assert.match(pricing, />\$79</, "shows the $79 list price");
  assert.match(pricing, /per Teacher(?:&#x27;|')s Guide/);
  assert.match(pricing, /href="https:\/\/www\.amazon\.com\/dp\/B0HT7LZHTP"[^>]*data-cta-location="educators-pricing"/);
  assert.match(pricing, /href="#program-copies"[^>]*data-cta="classroom-set-quote"[^>]*>\s*Classroom sets: request a quote/);
  assert.match(pricing, /purchase order/);
  assert.match(pricing, /card or bank transfer, due in 30 days/);
  assert.match(pricing, /W-9 on request/);
  assert.match(pricing, /href="mailto:partners@tradehustl3\.com"/);
  // No set price for classroom sets is promised yet.
  assert.doesNotMatch(pricing, /discount|% off|per set/i);
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("");
  assert.match(ld, /"price":"79\.00","priceCurrency":"USD"/, "structured data carries the same price");
});
