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

test("homepage path selector, footer, header and llms.txt link the new pages", async () => {
  const home = await page("/");
  // The selector is tabbed: the open choice's plan link is in the HTML, and the
  // others are switched in by the picker. /start-here lists all five for crawlers
  // and no-JS visitors.
  assert.ok(home.includes('href="/start-here/in-school"') && home.includes('data-item="full_plan"'), "selector links its plan");
  for (const slug of PLANS) assert.ok(home.includes(`"planHref":"/start-here/${slug}"`) || home.includes(`\\"planHref\\":\\"/start-here/${slug}\\"`), `selector data missing ${slug}`);
  const index = await page("/start-here");
  for (const slug of PLANS) assert.ok(index.includes(`href="/start-here/${slug}"`), `/start-here missing plan ${slug}`);
  for (const path of ["/start-here", "/start-here/lane-finder", "/pathways/hvac", "/pathways/facilities-maintenance", "/educators"]) {
    assert.ok(home.includes(`href="${path}"`), `homepage footer missing ${path}`);
  }
  const resources = await page("/resources");
  assert.ok(resources.includes('href="/start-here"'), "resource header links Start Here");
  assert.ok(resources.includes('href="/educators"'), "resource footer links For Educators");

  // llms.txt is a static asset; tests/llms-text checks it matches its generator.
  const llms = readFileSync(new URL("../public/llms.txt", import.meta.url), "utf8");
  for (const path of ["/start-here", "/start-here/lane-finder", "/pathways/hvac", "/pathways/facilities-maintenance", "/educators"]) {
    assert.ok(llms.includes(`${origin}${path}`), `llms.txt missing ${path}`);
  }
});

test("lane finder works without JavaScript: GET answers render results and a shareable link", async () => {
  const blank = await page("/start-here/lane-finder");
  assert.match(blank, /<form[^>]+id="lane-finder-form"[^>]+method="get"/);
  assert.equal((blank.match(/<fieldset/g) ?? []).length, 10);
  assert.doesNotMatch(blank, /type="email"/, "no email field");
  assert.doesNotMatch(blank, /id="results"/);

  const long = "q1=a&q2=b&q3=a&q4=a&q5=b&q6=a&q7=c&q8=b&q9=b&q10=c";
  const html = await page(`/start-here/lane-finder?${long}`);
  assert.match(html, /id="results"/);
  const suggestions = (html.match(/SUGGESTION \d/g) ?? []).length;
  assert.ok(suggestions === 2 || suggestions === 3, `got ${suggestions} suggestions`);
  assert.match(html, /You answered “Inside buildings, like homes, offices, and apartments” to “Where would you most like to work\?”/);
  assert.ok(html.includes(`${origin}/start-here/lane-finder?a=abaabacbbc#results`), "share link uses the short code");
  // The radios come back checked so the person can change one answer and resubmit.
  assert.match(html, /<input type="radio"[^>]*name="q1"[^>]*checked=""[^>]*value="a"/);

  const shared = await page("/start-here/lane-finder?a=abaabacbbc");
  assert.equal((shared.match(/SUGGESTION \d/g) ?? []).length, suggestions, "short link shows the same results");
});

test("lane finder handles partial and malformed answers without results", async () => {
  const partial = await page("/start-here/lane-finder?q1=a&q2=b");
  assert.doesNotMatch(partial, /id="results"/);
  assert.match(partial, /Answer 8 more questions/);
  assert.equal((partial.match(/data-missing="true"/g) ?? []).length, 8);

  for (const query of ["a=zzzzzzzzzz", "a=%3Cscript%3Elanexss1%3C%2Fscript%3E", "q1=%22%3E%3Cimg%20src%3Dx%20onerror%3Dlanexss2%3E"]) {
    const res = await render(`/start-here/lane-finder?${query}`);
    assert.equal(res.status, 200, query);
    const html = await res.text();
    assert.doesNotMatch(html, /id="results"/, query);
    // The framework may echo the query inside its JSON bootstrap, escaped (\u003c); never as live markup.
    assert.doesNotMatch(html, /<script>lanexss1|<img src=x onerror=lanexss2/, `${query} is reflected unescaped`);
  }
});

test("pathway maps show six stages, dated BLS pay, flagged state rules and labeled advice", async () => {
  for (const [path, figures] of [
    ["/pathways/hvac", ["$61,010", "$29.33", "409,670", "49-9021"]],
    ["/pathways/facilities-maintenance", ["$49,590", "$23.84", "1,529,700", "49-9071"]],
  ]) {
    const html = await page(path);
    for (let stage = 1; stage <= 6; stage += 1) assert.ok(html.includes(`STAGE ${stage} OF 6`), `${path} stage ${stage}`);
    for (const id of ["explore", "train", "enter", "earn", "elevate", "own"]) assert.ok(html.includes(`id="${id}"`), `${path} #${id}`);
    for (const figure of figures) assert.ok(html.includes(figure), `${path} missing ${figure}`);
    assert.match(html, /May 2025/);
    assert.match(html, /Checked December 12, 2026/);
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
  assert.ok(html.includes('id="program-copies"'));
  assert.match(html, /<option value="Teacher&#x27;s Guide">|<option value="Teacher's Guide">/);
  assert.match(html, /<option value="Book \+ Teacher&#x27;s Guide">|<option value="Book \+ Teacher's Guide">/);
});
