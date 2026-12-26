// Local browser check of the Interview session (#462). TEST-ONLY data throughout.
//
// Runs against the LOCAL dev server only, never production. Two modes:
//   flag on  (default): INTERVIEW_SESSION_ENABLED and INTERVIEW_COACH_ENABLED set
//            in .dev.vars, no model keys, so every Coach call takes the
//            "Coach unavailable, retry." path. Needs SECRET_FILE: a file holding
//            the local SMOKE_TEST_LOGIN_SECRET, for the signed-in flow.
//   --flag-off: no interview flags; checks the Guided wizard is unchanged.
// Setup and run steps: docs/interview-coach.md, "Local browser check".
// Extend it with each interview ticket (#463, #464).
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

// Playwright is installed globally in cloud sessions (NODE_PATH), which only require() can see.
const { chromium, devices } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE || "http://localhost:5199";
if (!["localhost", "127.0.0.1"].includes(new URL(BASE).hostname)) throw new Error("Only a local dev server is permitted");
const FLAG_OFF = process.argv.includes("--flag-off");
const OUT = process.env.OUT || path.join(os.tmpdir(), "interview-check-shots");
const SECRET = FLAG_OFF ? "" : fs.readFileSync(process.env.SECRET_FILE, "utf8").trim();
fs.mkdirSync(OUT, { recursive: true });

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` :: ${detail}` : ""}`);
}

async function newPhone(browser) {
  const context = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await context.newPage();
  const errors = [];
  const coachBodies = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => { if (message.type() === "error" && !/Content Security Policy|eval|status of 401/.test(message.text())) errors.push(message.text()); });
  page.on("request", (request) => {
    if (request.url().includes("/api/resume-builder/interview/coach") && request.method() === "POST") coachBodies.push(request.postData() || "");
  });
  return { context, page, errors, coachBodies };
}

async function start(page) {
  await page.goto(`${BASE}/resume-builder/intake`, { waitUntil: "load", timeout: 120000 });
  await page.getByRole("heading", { name: "Before we start" }).waitFor({ timeout: 120000 });
}

async function guestFlow(browser) {
  const { context, page, errors, coachBodies } = await newPhone(browser);
  await start(page);
  await page.screenshot({ path: path.join(OUT, "01-consent.png"), fullPage: true });
  check("guest: no coach call before the 18+ tap", coachBodies.length === 0);
  await page.getByRole("button", { name: "I'm 18 or older. Start" }).click();

  await page.getByRole("heading", { name: "What trade is this resume for?" }).waitFor();
  check("trade: heading takes focus", await page.evaluate(() => document.activeElement?.tagName === "H2"));
  check("trade: coach is off until a trade is picked", await page.getByRole("button", { name: "Get a coach tip" }).isDisabled());
  await page.getByRole("button", { name: /Continue/ }).click();
  check("trade: Continue without an answer explains what is missing", await page.getByRole("alert").filter({ hasText: "Choose the trade this resume is for." }).isVisible());
  await page.getByRole("radio", { name: "HVAC & Refrigeration" }).click();
  await page.getByRole("button", { name: "Get a coach tip" }).click();
  await page.getByText("Coach unavailable, retry.").waitFor();
  check("trade: a failed Coach call shows 'Coach unavailable, retry.' and a Retry button", await page.getByRole("button", { name: "Retry" }).isVisible());
  await page.screenshot({ path: path.join(OUT, "02-trade-coach-unavailable.png"), fullPage: true });
  await page.getByRole("button", { name: /Continue/ }).click();

  await page.getByRole("heading", { name: "How much paid experience do you have in this trade?" }).waitFor();
  await page.getByRole("radio", { name: "1–2 years" }).click();
  await page.getByRole("button", { name: /Continue/ }).click();

  await page.getByRole("heading", { name: "What have you actually worked with?" }).waitFor();
  const epa = page.getByRole("button", { name: /^EPA 608 Universal/ });
  await epa.click();
  check("skills: one tap = I hold it", (await epa.getAttribute("aria-pressed")) === "true");
  await epa.click();
  check("skills: second tap = not sure", (await epa.getAttribute("aria-pressed")) === "mixed" && /not sure/.test(await epa.innerText()));
  await page.getByRole("group", { name: "Which of these have you actually performed?" }).getByRole("button", { name: "Diagnostics", exact: true }).click();
  await page.getByLabel(/In your own words/).fill("TEST-ONLY I helped fix rooftop units");
  await page.getByRole("button", { name: "Ask the coach" }).click();
  await page.getByText("Coach unavailable, retry.").waitFor();
  await page.screenshot({ path: path.join(OUT, "03-skills.png"), fullPage: true });
  const skillsBody = coachBodies.at(-1) || "";
  check("skills: the not-sure certification is never sent to the Coach", skillsBody && !skillsBody.includes("EPA 608"), skillsBody.slice(0, 160));
  check("skills: the 18+ tap and the typed answer are sent", /"adult":true/.test(skillsBody) && skillsBody.includes("rooftop units"));
  await page.getByRole("button", { name: /Continue/ }).click();

  await page.getByRole("heading", { name: "What job do you want next?" }).waitFor();
  await page.getByLabel("Job title you want").fill("HVAC Service Technician");
  await page.screenshot({ path: path.join(OUT, "04-target-job.png"), fullPage: true });
  await page.getByRole("button", { name: /Continue/ }).click();

  await page.getByRole("heading", { name: "Save your progress" }).waitFor({ timeout: 15000 });
  await page.screenshot({ path: path.join(OUT, "05-save-prompt.png"), fullPage: true });
  check("hand-off: a guest lands on the existing 'Save your progress' step", true);
  const stored = await page.evaluate(() => ({
    guest: JSON.parse(localStorage.getItem("tradehustl3_guest_intake_v1") || "null"),
    interview: JSON.parse(localStorage.getItem("tradehustl3_interview_v1") || "null"),
  }));
  check("hand-off: wizard answers hold the stated facts", stored.guest?.trade === "HVAC & Refrigeration" && stored.guest?.experienceLevel === "1–2 years"
    && JSON.stringify(stored.guest?.fieldValue?.technicalSkills) === '["Diagnostics"]' && stored.guest?.targetJob?.title === "HVAC Service Technician", JSON.stringify(stored.guest).slice(0, 200));
  check("hand-off: the not-sure certification is not in the wizard answers", JSON.stringify(stored.guest?.fieldValue?.certifications) === "[]");
  check("hand-off: the interview record keeps it as To-confirm, marked handed off",
    stored.interview?.handedOff === true && stored.interview?.state?.facts?.some((f) => f.value === "EPA 608 Universal" && f.provenance === "to_confirm"));
  check("privacy: no contact details are kept by the interview", JSON.stringify(stored.interview?.state?.contact) === "{}");

  await page.reload({ waitUntil: "load", timeout: 120000 });
  await page.waitForSelector(".rb-wiz", { timeout: 120000 });
  check("reload: a guest with wizard answers stays in the wizard", (await page.getByRole("heading", { name: "Before we start" }).count()) === 0);
  check("guest: no page errors", errors.length === 0, errors.join(" | "));
  await context.close();
}

async function otherTradeFlow(browser) {
  const { context, page, errors } = await newPhone(browser);
  await start(page);
  await page.getByRole("button", { name: "I'm 18 or older. Start" }).click();
  await page.getByRole("radio", { name: "Electrical" }).click();
  check("other trade: says the step-by-step form takes over", await page.getByText(/The interview covers HVAC & Refrigeration for now/).isVisible());
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByRole("heading", { name: "How much field experience are we working with?" }).waitFor({ timeout: 15000 });
  const guest = await page.evaluate(() => JSON.parse(localStorage.getItem("tradehustl3_guest_intake_v1") || "null"));
  check("other trade: the wizard opens at experience with the trade picked", guest?.trade === "Electrical", JSON.stringify(guest).slice(0, 120));
  check("other trade: no page errors", errors.length === 0, errors.join(" | "));
  await context.close();
}

async function switchToFormFlow(browser) {
  const { context, page, errors } = await newPhone(browser);
  await start(page);
  await page.getByRole("button", { name: "I'm 18 or older. Start" }).click();
  await page.getByRole("radio", { name: "HVAC & Refrigeration" }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByRole("radio", { name: "No paid experience yet" }).click();
  await page.getByRole("button", { name: "Prefer a regular form? Switch to it" }).click();
  await page.getByRole("heading", { name: "How much field experience are we working with?" }).waitFor({ timeout: 15000 });
  const checked = await page.getByRole("radio", { name: "No paid experience yet" }).getAttribute("aria-checked");
  check("switch to form: the wizard opens on the same step with the answers", checked === "true");
  check("switch to form: no page errors", errors.length === 0, errors.join(" | "));
  await context.close();
}

async function urlsKeepWizard(browser) {
  const { context, page } = await newPhone(browser);
  await page.goto(`${BASE}/resume-builder/intake?trade=plumbing`, { waitUntil: "load", timeout: 120000 });
  await page.waitForSelector(".rb-wiz", { timeout: 120000 });
  check("?trade=plumbing: the wizard, no interview", (await page.getByRole("heading", { name: "Before we start" }).count()) === 0);
  await context.close();
}

async function uploadAndSeedFlow(browser) {
  {
    const { context, page, errors } = await newPhone(browser);
    await start(page);
    await page.getByRole("button", { name: "Already have a resume? Upload it instead" }).click();
    await page.getByRole("heading", { name: "How do you want to start?" }).waitFor({ timeout: 60000 });
    check("upload instead: the wizard's start screen with the upload option", await page.getByRole("button", { name: "Save and upload resume" }).isVisible());
    check("upload instead: no page errors", errors.length === 0, errors.join(" | "));
    await context.close();
  }
  {
    const { context, page } = await newPhone(browser);
    await page.goto(`${BASE}/resume-builder/intake?trade=hvac`, { waitUntil: "load", timeout: 120000 });
    await page.getByRole("heading", { name: "Before we start" }).waitFor({ timeout: 120000 });
    await page.getByRole("button", { name: "I'm 18 or older. Start" }).click();
    await page.getByRole("heading", { name: "What trade is this resume for?" }).waitFor();
    const checked = await page.getByRole("radio", { name: "HVAC & Refrigeration" }).getAttribute("aria-checked");
    check("?trade=hvac: HVAC starts picked", checked === "true", String(checked));
    check("?trade=hvac: the trade card offers upload too", await page.getByRole("button", { name: "Already have a resume? Upload it instead" }).isVisible());
    check("progress list has an accessible name", (await page.getByRole("list", { name: "Interview progress" }).count()) === 1);
    await context.close();
  }
}

async function signedInFlow(browser) {
  const { context, page, errors, coachBodies } = await newPhone(browser);
  const login = await context.request.post(`${BASE}/api/resume-builder/internal/smoke/session`, { headers: { Authorization: `Bearer ${SECRET}` } });
  check("signed in: local test sign-in", login.ok(), String(login.status()));
  const saves = [];
  page.on("request", (request) => {
    if (/\/api\/resume-builder\/resumes(\/[^/]+)?$/.test(new URL(request.url()).pathname) && ["POST", "PUT"].includes(request.method())) saves.push({ method: request.method(), body: request.postData() || "" });
  });
  await start(page);
  await page.getByRole("button", { name: "I'm 18 or older. Start" }).click();
  check("signed in: no 'Not saved to an account yet'", (await page.getByText("Not saved to an account yet").count()) === 0);
  await page.getByRole("radio", { name: "HVAC & Refrigeration" }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByRole("heading", { name: "How much paid experience do you have in this trade?" }).waitFor();
  check("signed in: the first Continue creates the draft through the existing save (POST)", saves.length === 1 && saves[0].method === "POST");
  await page.getByRole("radio", { name: "3–5 years" }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByRole("heading", { name: "What have you actually worked with?" }).waitFor();
  await page.getByRole("button", { name: /^NATE/ }).click();
  await page.getByRole("button", { name: /^NATE/ }).click();
  await page.getByRole("group", { name: "Which of these have you actually performed?" }).getByRole("button", { name: "Diagnostics", exact: true }).click();
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByRole("heading", { name: "What job do you want next?" }).waitFor();
  check("signed in: later saves update the same draft (PUT)", saves.slice(1).every((save) => save.method === "PUT") && saves.length === 3, saves.map((s) => s.method).join(","));
  check("signed in: the not-sure certification is never saved to the draft", saves.every((save) => !save.body.includes("NATE")));
  await page.getByLabel("Job title you want").fill("Lead HVAC Technician");
  await page.getByRole("button", { name: /Continue/ }).click();

  // Work history (#463): stays in the interview for a signed-in Customer.
  await page.getByRole("heading", { name: "Where have you worked?" }).waitFor({ timeout: 20000 });
  const job1 = page.getByRole("group", { name: /^Job 1/ });
  await job1.getByLabel(/^Company/).fill("TEST-ONLY Cool Air LLC");
  await job1.getByLabel(/^Your job title there/).fill("HVAC Helper");
  await job1.getByLabel(/How long were you there/).fill("about 2 years, still there");
  await job1.getByRole("button", { name: "Work out the years" }).click();
  await job1.getByRole("button", { name: /Started: \d{4}/ }).click();
  await job1.getByRole("button", { name: "Left: Present" }).click();
  check("work history: years from a length of time are confirmed with a tap", await job1.getByText("I still work here").isVisible());
  await job1.getByRole("group", { name: "What did you do at this job?" }).getByRole("button", { name: "Diagnostics", exact: true }).click();
  await job1.getByLabel(/Tell the coach what you did/).fill("I fixed stuff on rooftop units");
  const before = coachBodies.length;
  await job1.getByRole("button", { name: "Help me say it better" }).click();
  await job1.getByText("Coach unavailable, retry.").waitFor();
  const dutyBody = coachBodies.slice(before).at(-1) || "";
  check("work history: the Coach gets this job's duties and the typed words", dutyBody.includes('"step":"work-history"') && dutyBody.includes("Diagnostics") && dutyBody.includes("rooftop units"), dutyBody.slice(0, 300));
  // Only the facts and the answer carry the Customer's words (the session ID is random hex).
  const sent = (() => { try { const b = JSON.parse(dutyBody); return JSON.stringify([b.facts, b.answer]); } catch { return dutyBody; } })();
  check("work history: a job's first coach request has not used up its follow-up question", !dutyBody.includes("followUpAsked"));
  check("work history: the Coach never gets the employer, job title or dates", !/Cool Air|HVAC Helper|Present|\b(19|20)\d\d\b/.test(sent), sent.slice(0, 300));
  await job1.getByRole("button", { name: "Add it as I wrote it" }).click();
  await page.getByRole("button", { name: "+ Add another job" }).click();
  const job2 = page.getByRole("group", { name: /^Job 2/ });
  await job2.getByLabel(/^Your job title there/).fill("Installer");
  await job2.getByLabel(/^Started/).fill("spring 2019");
  await job2.getByLabel(/^Your job title there/).click();
  // Fields in order: company, job title, started, left.
  check("work history: an unreadable date is not guessed; it is kept as 'not sure'", await job2.getByText(/Kept as "not sure"/).isVisible()
    && await job2.locator(".rb-iv-job-field").nth(2).getByLabel("Not sure yet (stays off your resume)").isChecked());
  await page.screenshot({ path: path.join(OUT, "06-signed-in-work-history.png"), fullPage: true });
  await page.getByRole("button", { name: /Continue/ }).click();

  // Education (#477): the Customer's own words, never sent to the Coach.
  await page.getByRole("heading", { name: "Any school or training to list?" }).waitFor({ timeout: 20000 });
  const coachBeforeEducation = coachBodies.length;
  await page.getByLabel(/^School or training/).fill("TEST-ONLY Testville High School diploma");
  await page.getByRole("button", { name: "Add it" }).click();
  await page.getByLabel(/^School or training/).fill("TEST-ONLY HVAC night class");
  await page.getByLabel(/Not sure of the details/).check();
  await page.getByRole("button", { name: "Add it" }).click();
  check("education: added items are listed, the unsure one marked", await page.getByText("TEST-ONLY Testville High School diploma").isVisible()
    && await page.getByText(/not sure: stays off until you confirm it/).isVisible());
  const educationInput = page.getByLabel(/^School or training/);
  check("education: focus returns to the input after Add", await educationInput.evaluate((el) => el === document.activeElement));
  await educationInput.fill("test-only hvac NIGHT class");
  await page.getByRole("button", { name: "Add it" }).click();
  check("education: a repeat is not added and says why, keeping the draft", await page.getByText("Already listed as not sure. You can confirm it on the last card.").isVisible()
    && (await educationInput.inputValue()) === "test-only hvac NIGHT class"
    && (await page.locator(".rb-iv-education-list li").count()) === 2);
  await educationInput.fill("");
  await page.screenshot({ path: path.join(OUT, "06b-signed-in-education.png"), fullPage: true });
  await page.getByRole("button", { name: /Continue/ }).click();
  check("education: nothing is sent to the Coach", coachBodies.length === coachBeforeEducation && coachBodies.every((b) => !/Testville|night class/.test(b)));

  // Contact: a plain form, never sent to the Coach.
  await page.getByRole("heading", { name: "How can employers reach you?" }).waitFor({ timeout: 20000 });
  check("contact: the account name starts filled in", (await page.getByLabel("Full name").inputValue()) === "Smoke Test");
  await page.getByLabel("Full name").fill("TEST-ONLY Pat Example");
  await page.getByRole("button", { name: /Continue/ }).click();
  check("contact: phone and city are asked for", await page.getByRole("alert").filter({ hasText: "Add a phone number" }).isVisible());
  check("contact: each missing field says why, linked to its box", (await page.getByLabel("Phone").getAttribute("aria-describedby")) !== null);
  await page.getByLabel("Phone").fill("555-0100");
  await page.getByLabel(/^City and state/).fill("Austin, TX");
  check("contact: spaces can be typed", (await page.getByLabel(/^City and state/).inputValue()) === "Austin, TX");
  await page.screenshot({ path: path.join(OUT, "07-signed-in-contact.png"), fullPage: true });
  const coachCount = coachBodies.length;
  await page.getByRole("button", { name: /Continue/ }).click();

  // To-confirm checklist (#464): each "not sure" item is settled or left off.
  await page.getByRole("heading", { name: "Anything you weren't sure about?" }).waitFor({ timeout: 20000 });
  const items = page.locator(".rb-iv-checklist-item");
  check("checklist: counted as a step only because there is something to check", await page.getByText("8 of 8 · Check").isVisible());
  check("checklist: the switch link says how many not-sure items stay behind", await page.getByText(/You have 3 items marked "not sure"/).isVisible());
  check("checklist: lists the not-sure certification, the unreadable date and the unsure class", (await items.count()) === 3
    && await items.filter({ hasText: "NATE" }).isVisible() && await items.filter({ hasText: "spring 2019" }).isVisible());
  const dateItem = items.filter({ hasText: "spring 2019" });
  check("checklist: the date item says which job it belongs to", await dateItem.getByText(/^Job 2 · Start date/).isVisible());
  await dateItem.getByRole("button", { name: "Yes, add it" }).click();
  check("checklist: a date it cannot read is refused, not guessed", await dateItem.getByText(/Type a year like 2021/).isVisible());
  await dateItem.getByLabel("Year, or month and year").fill("2019");
  await dateItem.getByRole("button", { name: "Yes, add it" }).click();
  await items.filter({ hasText: "NATE" }).getByRole("button", { name: "Leave it off" }).click();
  await items.filter({ hasText: "night class" }).getByRole("button", { name: "Leave it off" }).click();
  check("checklist: settled and left-off items leave the list", await page.getByText("Nothing left to check.").isVisible());
  await page.screenshot({ path: path.join(OUT, "07b-signed-in-checklist.png"), fullPage: true });
  await page.getByRole("button", { name: /Continue/ }).click();
  await page.waitForFunction(() => new URLSearchParams(location.search).has("resume_id"), null, { timeout: 20000 }).catch(() => {});
  await page.waitForSelector(".rb-wiz", { timeout: 20000 }).catch(() => {});
  const url = new URL(page.url());
  await page.screenshot({ path: path.join(OUT, "08-signed-in-review.png"), fullPage: true });
  check("hand-off: the finished interview opens the wizard on the same draft", url.searchParams.has("resume_id") && (await page.locator(".rb-iv").count()) === 0, url.search);
  const wizardName = await page.getByLabel("Full name").first().inputValue().catch(() => "");
  check("hand-off: the wizard keeps the name typed on the contact card", wizardName === "TEST-ONLY Pat Example", wizardName);
  check("privacy: no contact detail was ever sent to the Coach", coachBodies.length === coachCount && coachBodies.every((b) => !/555-0100|Austin|Smoke Test|Pat Example|smoke-test@/.test(b)));
  const last = saves.at(-1)?.body || "";
  check("signed in: the saved draft holds the answers", /"yearsExperience":"3–5 years"/.test(last) && last.includes("Diagnostics") && last.includes("Lead HVAC Technician"), last.slice(0, 200));
  check("signed in: the saved draft holds the job and contact", last.includes("TEST-ONLY Cool Air LLC") && last.includes("I fixed stuff on rooftop units") && last.includes("555-0100") && last.includes("Austin, TX"), last.slice(0, 300));
  check("signed in: unsure dates and certifications are never saved", saves.every((save) => !save.body.includes("NATE") && !save.body.includes("spring 2019")));
  check("checklist: the settled start year is saved for job 2", /"jobTitle":"Installer"[^}]*"startDate":"2019"|"startDate":"2019"[^}]*"jobTitle":"Installer"/.test(last), last.slice(0, 400));
  check("checklist: the draft is marked as from an Interview session", last.includes('"intakeMode":"interview"'));
  check("education: the settled item is saved, the unsure one is not", last.includes("TEST-ONLY Testville High School diploma") && !saves.some((save) => save.body.includes("night class")));
  check("signed in: no page errors", errors.length === 0, errors.join(" | "));
  await context.close();
}

async function flagOff(browser) {
  const { context, page, coachBodies } = await newPhone(browser);
  await page.goto(`${BASE}/resume-builder/intake`, { waitUntil: "load", timeout: 120000 });
  await page.waitForSelector(".rb-wiz", { timeout: 120000 });
  check("flag off: no interview screen", (await page.locator(".rb-iv").count()) === 0);
  check("flag off: no consent card", (await page.getByRole("heading", { name: "Before we start" }).count()) === 0);
  check("flag off: no interview record", (await page.evaluate(() => localStorage.getItem("tradehustl3_interview_v1"))) === null);
  check("flag off: no Coach call", coachBodies.length === 0);
  const response = await context.request.get(`${BASE}/api/resume-builder/interview/coach`);
  check("flag off: the Coach route answers 404", response.status() === 404, String(response.status()));
  await context.close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    const flows = FLAG_OFF ? [flagOff] : [guestFlow, otherTradeFlow, switchToFormFlow, urlsKeepWizard, uploadAndSeedFlow, signedInFlow];
    for (const flow of flows) {
      try { await flow(browser); } catch (error) { check(`${flow.name} completed`, false, String(error).slice(0, 300)); }
    }
  } finally {
    await browser.close();
  }
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})();
