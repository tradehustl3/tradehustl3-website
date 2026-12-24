import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { BOOK_CHAPTER_COUNT, BOOK_CHAPTERS, BOOK_PARTS } from "../app/book/chapters";
import { PROGRAM_FORMATS } from "../app/book/program-inquiry-options";
import { CHAPTER_PAIRINGS, chapterRows } from "../app/educators/chapter-pairings";
import { HUB_STAGES } from "../app/home-hub-stages-data";
import { trackLaneFinderEvent, trackProgramInquiry } from "../app/meta-pixel";
import { PATHWAY_STAGES, PATHWAYS } from "../app/pathways/pathway-data";
import { credentialsForTrade } from "../app/resources/credential-library";
import { HANDBOOK_OCCUPATIONS, OCCUPATION_WAGES, OEWS_PERIOD, OOH_PAY_PERIOD } from "../app/resources/labor-market";
import {
  LANE_FAMILY_ORDER,
  LANE_QUESTIONS,
  encodeLaneAnswers,
  hasAnyAnswer,
  parseLaneAnswers,
  suggestLanes,
  unansweredQuestions,
} from "../app/start-here/lane-finder/lane-finder-data";
import { START_PATHS, startPathForHub } from "../app/start-here/start-here-data";
import { TRADE_CAREER_FAMILIES } from "../app/resume-examples/trade-career-catalog";

const STAGES = new Set(["enter", "earn", "elevate"]);
// Paid destinations may appear only as the plan's single closing offer.
const PAID_PATHS = ["/book", "/resume-builder/start", "/resume-builder"];

test("every homepage path choice has its own Start Here plan", () => {
  assert.equal(START_PATHS.length, 5);
  assert.deepEqual(
    START_PATHS.map((path) => path.label),
    ["In School", "New to the Trades", "Already in the Field", "Ready to Lead", "Changing Careers"],
  );
  for (const hub of HUB_STAGES) {
    const path = startPathForHub(hub.id);
    assert.ok(path, `no plan for hub ${hub.id}`);
    assert.equal(hub.planHref, `/start-here/${path.slug}`);
  }
});

test("plans list free steps tagged ENTER / EARN / ELEVATE, then one paid offer", () => {
  for (const path of START_PATHS) {
    assert.ok(path.steps.length >= 4, `${path.slug} has too few steps`);
    for (const step of path.steps) {
      assert.ok(STAGES.has(step.stage), `${path.slug}: ${step.title} has no stage`);
      assert.ok(step.href.startsWith("/"), `${path.slug}: ${step.href} is not internal`);
      const bare = step.href.split("#")[0];
      assert.ok(!PAID_PATHS.includes(bare), `${path.slug}: step ${step.title} links to a paid page`);
      assert.ok(step.body.length >= 20, `${path.slug}: ${step.title} has no real description`);
    }
    assert.ok(["book", "resume_builder"].includes(path.offer.product));
    assert.ok(PAID_PATHS.includes(path.offer.href), `${path.slug}: offer goes to ${path.offer.href}`);
    assert.ok(path.metaDescription.length <= 160, `${path.slug} description is ${path.metaDescription.length} chars`);
  }
});

test("lane finder has 10 questions whose weights name real trade families", () => {
  assert.equal(LANE_QUESTIONS.length, 10);
  const families = new Set(TRADE_CAREER_FAMILIES.map((family) => family.slug));
  assert.equal(LANE_FAMILY_ORDER.length, families.size);
  for (const slug of LANE_FAMILY_ORDER) assert.ok(families.has(slug), slug);
  const ids = new Set<string>();
  for (const question of LANE_QUESTIONS) {
    assert.ok(!ids.has(question.id));
    ids.add(question.id);
    assert.ok(question.options.length >= 2 && question.options.length <= 8, question.id);
    for (const option of question.options) {
      assert.match(option.id, /^[a-h]$/, "answers encode as one letter each");
      for (const family of Object.keys(option.weights)) assert.ok(families.has(family), `${question.id}${option.id}: ${family}`);
    }
  }
});

test("lane answers round-trip through the short share code and long form fields", () => {
  const answers = LANE_QUESTIONS.map((question, index) => question.options[index % question.options.length].id);
  const code = encodeLaneAnswers(answers);
  assert.equal(code.length, 10);
  assert.deepEqual(parseLaneAnswers({ a: code }), answers);
  const long = Object.fromEntries(LANE_QUESTIONS.map((question, index) => [question.id, answers[index]]));
  assert.deepEqual(parseLaneAnswers(long), answers);

  const partial = parseLaneAnswers({ q1: "a", q2: "b" });
  assert.ok(hasAnyAnswer(partial));
  assert.equal(unansweredQuestions(partial).length, 8);

  // Invalid or foreign values are dropped, never trusted.
  for (const bad of [{ a: "zzzzzzzzzz" }, { a: "<script>" }, { q1: "z" }, { a: ["a", "b"] }, {}]) {
    const parsed = parseLaneAnswers(bad as Record<string, string | string[]>);
    assert.equal(unansweredQuestions(parsed).length, parsed.filter((answer) => answer === null).length);
    assert.ok(parsed.every((answer, index) => answer === null || LANE_QUESTIONS[index].options.some((option) => option.id === answer)));
  }
  assert.equal(hasAnyAnswer(parseLaneAnswers({})), false);
});

test("every complete answer set yields 2 or 3 families, each explained by the person's own answers", () => {
  // Deterministic sample across the answer space.
  let seed = 7;
  const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648);
  for (let run = 0; run < 3000; run += 1) {
    const answers = LANE_QUESTIONS.map((question) => question.options[next() % question.options.length].id);
    const suggestions = suggestLanes(answers);
    assert.ok(suggestions.length === 2 || suggestions.length === 3, `got ${suggestions.length} for ${encodeLaneAnswers(answers)}`);
    assert.equal(new Set(suggestions.map((suggestion) => suggestion.family)).size, suggestions.length);
    for (const suggestion of suggestions) {
      assert.ok(suggestion.reasons.length >= 1 && suggestion.reasons.length <= 3);
      for (const reason of suggestion.reasons) {
        const index = LANE_QUESTIONS.findIndex((question) => question.prompt === reason.question);
        assert.ok(index >= 0, reason.question);
        const chosen = LANE_QUESTIONS[index].options.find((option) => option.id === answers[index]);
        assert.equal(reason.answer, chosen?.label, "a reason must quote the answer the person gave");
        assert.ok(reason.points > 0);
      }
    }
  }
});

test("pathway maps cover all six stages with BLS pay and Credential Center credentials", () => {
  assert.deepEqual(PATHWAY_STAGES.map((stage) => stage.id), ["explore", "train", "enter", "earn", "elevate", "own"]);
  assert.deepEqual(PATHWAY_STAGES.map((stage) => stage.brandStage), ["enter", "enter", "enter", "earn", "elevate", "elevate"]);
  assert.deepEqual(PATHWAYS.map((pathway) => pathway.slug), ["hvac", "facilities-maintenance", "electrical", "plumbing", "welding", "construction"]);
  assert.equal(OEWS_PERIOD, "May 2025");
  assert.equal(OOH_PAY_PERIOD, "May 2025");
  assert.equal(new Set(PATHWAYS.map((pathway) => pathway.family.slug)).size, PATHWAYS.length, "one map per trade family");
  for (const pathway of PATHWAYS) {
    assert.equal(pathway.stages.length, 6);
    assert.ok(pathway.metaDescription.length <= 160, pathway.slug);
    const { pay } = pathway;
    assert.match(pay.soc, /^\d{2}-\d{4}$/);
    assert.ok(pay.medianAnnual > 0 && pay.medianHourly > 0 && pay.count.value > 0);
    // National range only, quoted from the occupation's BLS Handbook page.
    assert.ok(pay.range.lowest10Annual < pay.medianAnnual && pay.medianAnnual < pay.range.highest10Annual, `${pathway.slug} range brackets the median`);
    assert.match(pay.range.url, /^https:\/\/www\.bls\.gov\/ooh\//);
    assert.equal(pay.range.period, "May 2025");
    // OEWS employment and the OOH number of jobs are different measures: each keeps its own label and source page.
    if (pay.source === "oews") {
      assert.match(pay.sourceUrl, /^https:\/\/www\.bls\.gov\/oes\//);
      assert.match(pay.count.label, /^People employed, May 2025$/);
    } else {
      assert.match(pay.sourceUrl, /^https:\/\/www\.bls\.gov\/ooh\//);
      assert.equal(pay.count.label, "Jobs, 2025");
      assert.ok(pay.growth, `${pathway.slug} shows OOH growth`);
    }
    const mapped = new Set(credentialsForTrade(pathway.family.slug).map((record) => record.slug));
    for (const stage of pathway.stages) {
      assert.ok(stage.advice.length > 20, `${pathway.slug}/${stage.id} needs labeled advice`);
      for (const credential of stage.credentials) assert.ok(mapped.has(credential.slug), `${credential.slug} not mapped to ${pathway.slug}`);
    }
    assert.ok(pathway.stages.find((stage) => stage.id === "own")?.variesByState, `${pathway.slug}: Own must flag state rules`);
  }
  assert.deepEqual(OCCUPATION_WAGES.hvac.soc, "49-9021");
  assert.deepEqual(OCCUPATION_WAGES.maintenance.soc, "49-9071");
  assert.deepEqual(
    Object.fromEntries(Object.entries(HANDBOOK_OCCUPATIONS).map(([id, fact]) => [id, fact.soc])),
    { electricians: "47-2111", plumbers: "47-2152", welders: "51-4121", carpenters: "47-2031" },
  );
});

test("educator table pairs all 21 printed chapters with a free page", () => {
  assert.equal(BOOK_CHAPTER_COUNT, 21);
  assert.equal(BOOK_PARTS.length, 4);
  const rows = chapterRows().flatMap((part) => part.rows);
  assert.equal(rows.length, 21);
  assert.deepEqual(rows.map((row) => row.number), Array.from({ length: 21 }, (_, index) => index + 1));
  assert.deepEqual(rows.map((row) => row.title), [...BOOK_CHAPTERS]);
  assert.deepEqual(Object.keys(CHAPTER_PAIRINGS).sort(), [...BOOK_CHAPTERS].sort(), "no stale pairings");
  for (const row of rows) assert.ok(row.pairing.href.startsWith("/"), row.title);
  for (const row of rows) if (row.pairing.also) assert.ok(row.pairing.also.href.startsWith("/"), row.title);
  const mechanical = rows.find((row) => row.title.startsWith("Mechanical Trades"));
  assert.deepEqual([mechanical?.pairing.href, mechanical?.pairing.also?.href], ["/pathways/hvac", "/pathways/plumbing"]);
});

test("program request form offers the Teacher's Guide", () => {
  assert.ok(PROGRAM_FORMATS.includes("Teacher's Guide"));
  assert.ok(PROGRAM_FORMATS.includes("Book + Teacher's Guide"));
});

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
afterEach(() => {
  if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
  else Reflect.deleteProperty(globalThis, "window");
});

function installSpy() {
  const calls: unknown[][] = [];
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { location: { hostname: "tradehustl3.com", search: "" }, localStorage: { getItem: () => null }, gtag: (...args: unknown[]) => calls.push(args), fbq: (...args: unknown[]) => calls.push(args) },
  });
  return calls;
}

test("lane finder analytics carry suggested families only, never answers", () => {
  const calls = installSpy();
  assert.equal(trackLaneFinderEvent("lane_finder_start"), true);
  assert.equal(trackLaneFinderEvent("lane_finder_complete", { families: ["hvac-refrigeration", "electrical-low-voltage"] }), true);
  assert.equal(trackLaneFinderEvent("lane_finder_share", { families: ["welding-fabrication"] }), true);
  const allowed = new Set(["content_name", "families", "suggestion_count"]);
  for (const call of calls) {
    const parameters = call[2] as Record<string, string>;
    for (const key of Object.keys(parameters)) assert.ok(allowed.has(key), `unexpected analytics field ${key}`);
    const serialized = JSON.stringify(parameters);
    for (const question of LANE_QUESTIONS) for (const option of question.options) assert.ok(!serialized.includes(option.label));
  }
  const ga = calls.filter((call) => call[0] === "event");
  assert.equal(ga.length, 3);
  assert.deepEqual(ga[1], ["event", "lane_finder_complete", { content_name: "lane_finder", families: "hvac-refrigeration,electrical-low-voltage", suggestion_count: "2" }]);
});

test("educator program requests are counted separately from /book, with no form fields", () => {
  const calls = installSpy();
  assert.equal(trackProgramInquiry("educators"), true);
  // generate_lead goes to GA only; Meta's Lead is reserved for confirmed email signups.
  assert.deepEqual(calls, [["event", "generate_lead", { content_name: "school_program_inquiry", placement: "educators" }]]);
});
