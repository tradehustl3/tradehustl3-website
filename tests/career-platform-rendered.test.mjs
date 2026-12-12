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

const HUBS = ["in-school", "new-to-the-trades", "already-in-the-field", "ready-to-lead", "changing-careers"];

function assertCleanPage(html, path) {
  assert.match(html, new RegExp(`<link rel="canonical" href="https://tradehustl3\\.com${path.replace(/[/-]/g, "\\$&")}"`), `${path} canonical`);
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1, `${path}: one h1`);
  assert.doesNotMatch(html, />undefined<|>null<|>NaN</, `${path}: no empty values`);
  assert.match(html, /ENTER • EARN • ELEVATE/, `${path}: brand lockup`);
}

test("/start-here lists every path, the educator page, the lane finder, and the pathway maps", async () => {
  const html = await render("/start-here");
  assertCleanPage(html, "/start-here");
  for (const slug of HUBS) assert.match(html, new RegExp(`href="/start-here/${slug}"`), slug);
  assert.match(html, /href="\/educators"/);
  assert.match(html, /href="\/start-here\/lane-finder"/);
  assert.match(html, /href="\/pathways\/hvac-refrigeration"/);
  assert.match(html, /href="\/pathways\/facilities-maintenance"/);
  assert.match(html, /id="pathways"/);
});

test("each Start Here hub renders its steps with stage badges and one offer per product", async () => {
  for (const slug of HUBS) {
    const path = `/start-here/${slug}`;
    const html = await render(path);
    assertCleanPage(html, path);
    assert.match(html, /(ENTER|EARN|ELEVATE) · Stage \d · /, `${slug}: stage badge`);
    // Offer buttons are the primary CTAs; the header's Resume Builder link is not one.
    assert.ok((html.match(/data-item="book" data-primary-cta="true"/g) ?? []).length <= 1, `${slug}: book offered at most once`);
    assert.ok((html.match(/data-item="resume_builder" data-primary-cta="true"/g) ?? []).length <= 1, `${slug}: builder offered at most once`);
    assert.doesNotMatch(html, /guarantee|get hired/i);
  }
});

test("the lane finder works without JavaScript: a GET form with every question", async () => {
  const html = await render("/start-here/lane-finder");
  assertCleanPage(html, "/start-here/lane-finder");
  // React writes a form's action before its method, whatever the prop order.
  const form = html.match(/<form\b[^>]*>/)?.[0] ?? "";
  assert.match(form, /\bmethod="get"/);
  assert.match(form, /\baction="\/start-here\/lane-finder"/);
  assert.equal((html.match(/<fieldset/g) ?? []).length, 10, "all ten questions server-rendered");
  assert.match(html, /name="q0"/);
  assert.match(html, /name="q9"/);
});

test("lane finder results render on the server from the form fields or a shared ?a= link", async () => {
  const fromForm = await render("/start-here/lane-finder?q0=0&q1=0&q2=1&q3=1&q4=0&q5=0&q6=0&q7=2&q8=1&q9=0&done=1");
  assert.match(fromForm, /Your lanes/);
  assert.match(fromForm, /Why it came up:/);
  assert.match(fromForm, /href="\/resources\/certifications#trade-/);
  assert.match(fromForm, /https:\/\/tradehustl3\.com\/start-here\/lane-finder\?a=0011000210/);

  const shared = await render("/start-here/lane-finder?a=0011000210");
  assert.match(shared, /Your lanes/);
  assert.match(shared, /<link rel="canonical" href="https:\/\/tradehustl3\.com\/start-here\/lane-finder"/, "results point search engines at the quiz");

  const tooFew = await render("/start-here/lane-finder?a=00xxxxxxxx");
  assert.match(tooFew, /Answer at least 6 questions/);
  const junk = await render("/start-here/lane-finder?a=%3Cscript%3E");
  assert.doesNotMatch(junk, /<script>alert|Your lanes/);
});

test("pathway maps render all six stages with sources and the state-rules flag", async () => {
  for (const slug of ["hvac-refrigeration", "facilities-maintenance"]) {
    const path = `/pathways/${slug}`;
    const html = await render(path);
    assertCleanPage(html, path);
    for (const stage of ["awareness", "exploration", "training", "job-readiness", "employment", "advancement"]) {
      assert.match(html, new RegExp(`id="stage-${stage}"`), `${slug}: ${stage}`);
    }
    assert.match(html, /https:\/\/www\.bls\.gov\/ooh\//);
    assert.match(html, /May 2025/);
    assert.match(html, /State rules differ\./);
    assert.match(html, /href="https:\/\/www\.careeronestop\.org\/Toolkit\/Training\/find-licenses\.aspx"/);
    assert.match(html, /TRADE HUSTL3 advice, not an official requirement/);
  }
});

test("the educator page maps all 21 chapters and links the Teacher's Guide and program form", async () => {
  const html = await render("/educators");
  assertCleanPage(html, "/educators");
  for (let chapter = 1; chapter <= 21; chapter += 1) assert.match(html, new RegExp(`Chapter ${chapter}: `), `chapter ${chapter}`);
  assert.match(html, /href="https:\/\/www\.amazon\.com\/dp\/B0HT7LZHTP"/);
  assert.match(html, /href="\/book#schools"/);
});

test("the homepage path selector links the open stage to its Start Here hub", async () => {
  const html = await render("/");
  assert.match(html, /href="\/start-here\/in-school"[^>]*data-item="full_path"/);
  assert.match(html, /href="\/start-here"/);
});
