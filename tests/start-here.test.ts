import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { FIRST_STEP_SOURCES } from "../app/home-first-steps-sources";
import { HUB_STAGES } from "../app/home-hub-stages-data";
import { TRADE_CAREER_FAMILIES } from "../app/resume-examples/trade-career-catalog";
import {
  CAREER_STAGES,
  JOURNEYS,
  LANE_FINDER_PATH,
  PAID_PRODUCTS,
  START_HERE_PATH,
  careerStage,
  journeyForHubStage,
  journeyPath,
} from "../app/start-here/journeys";
import {
  LANE_FINDER_QUESTIONS,
  MIN_ANSWERED,
  SKIPPED,
  answeredCount,
  encodeLaneAnswers,
  laneFinderResults,
  parseLaneAnswers,
} from "../app/start-here/lane-finder-data";
import { RESUME_BUILDER_PRICE } from "../app/site";

const pageExists = (href: string) => {
  const path = href.split("#")[0].split("?")[0].replace(/^\//, "");
  return existsSync(path ? `app/${path}/page.tsx` : "app/page.tsx");
};
const OFFICIAL_FINDERS = new Set<string>([FIRST_STEP_SOURCES.apprenticeshipFinder.url, FIRST_STEP_SOURCES.licenseFinder.url]);
const NO_PROMISES = /guarantee|get hired|you will earn|\$\d+k|per hour|salary|income|placement rate/i;

test("the six career stages follow ENTER • EARN • ELEVATE in order", () => {
  assert.deepEqual(CAREER_STAGES.map((stage) => stage.number), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(CAREER_STAGES.map((stage) => stage.word), ["ENTER", "ENTER", "EARN", "EARN", "ELEVATE", "ELEVATE"]);
  for (const stage of CAREER_STAGES) assert.ok(stage.question.endsWith("?"), stage.id);
});

test("there is one Start Here hub per homepage path-selector choice, with a page for each", () => {
  assert.equal(JOURNEYS.length, HUB_STAGES.length);
  for (const stage of HUB_STAGES) {
    const journey = journeyForHubStage(stage.id);
    assert.ok(journey, `no hub for ${stage.id}`);
    assert.equal(journey.label, stage.label, "label comes from the selector");
    assert.equal(journey.headline, stage.headline, "headline comes from the selector");
    assert.ok(pageExists(journeyPath(journey.slug)), `missing page for ${journey.slug}`);
  }
  assert.ok(pageExists(START_HERE_PATH));
  assert.ok(pageExists(LANE_FINDER_PATH));
});

test("every hub step goes to a live page or an official government finder, and names its stage", () => {
  for (const journey of JOURNEYS) {
    assert.ok(journey.steps.length >= 4 && journey.steps.length <= 7, `${journey.slug}: 4–7 steps`);
    for (const step of journey.steps) {
      careerStage(step.stage);
      if (/^https?:/.test(step.href)) assert.ok(OFFICIAL_FINDERS.has(step.href), `${journey.slug}: unexpected external link ${step.href}`);
      else assert.ok(pageExists(step.href), `${journey.slug}: ${step.href} is not a live page`);
      assert.match(step.item, /^[a-z0-9_]+$/, "analytics item ids are snake_case with no personal data");
    }
    const items = journey.steps.map((step) => step.item);
    assert.equal(new Set(items).size, items.length, `${journey.slug}: duplicate step`);
  }
});

test("each hub offers each paid product once, and only products that exist", () => {
  for (const journey of JOURNEYS) {
    assert.ok(journey.products.length >= 1 && journey.products.length <= 2, journey.slug);
    assert.equal(new Set(journey.products).size, journey.products.length, `${journey.slug}: product repeated`);
    for (const product of journey.products) assert.ok(pageExists(PAID_PRODUCTS[product].href), product);
  }
  assert.match(PAID_PRODUCTS.resume_builder.text, new RegExp(`\\$${RESUME_BUILDER_PRICE.replace(".", "\\.")}`), "price comes from site.ts");
});

test("hub copy makes no pay, job, or placement promises", () => {
  const copy = JOURNEYS.flatMap((journey) => [journey.audience, journey.helperNote ?? "", ...journey.steps.map((step) => `${step.title} ${step.text}`)]).join(" ");
  assert.doesNotMatch(copy, NO_PROMISES);
});

test("lane finder questions are well formed and phone-sized", () => {
  assert.ok(LANE_FINDER_QUESTIONS.length >= 8 && LANE_FINDER_QUESTIONS.length <= 10, "about 8 to 10 questions");
  const families = new Set(TRADE_CAREER_FAMILIES.map((family) => family.slug));
  for (const question of LANE_FINDER_QUESTIONS) {
    assert.ok(question.prompt.endsWith("?"), question.id);
    assert.ok(question.options.length >= 2 && question.options.length <= 4, `${question.id}: 2–4 options`);
    for (const option of question.options) {
      for (const [slug, points] of Object.entries(option.weights)) {
        assert.ok(families.has(slug), `${question.id}: unknown family ${slug}`);
        assert.ok(typeof points === "number" && Number.isInteger(points) && points > 0 && points <= 3, `${question.id}: weight ${points}`);
      }
      if (Object.keys(option.weights).length > 0) assert.ok(option.reason.length > 0, `${question.id}: "${option.label}" needs a reason`);
    }
  }
  const copy = LANE_FINDER_QUESTIONS.flatMap((question) => [question.prompt, ...question.options.flatMap((option) => [option.label, option.reason])]).join(" ");
  assert.doesNotMatch(copy, NO_PROMISES);
  assert.doesNotMatch(copy, /aptitude|personality|iq|smart enough|good enough/i, "the quiz is about preferences, never ability");
});

test("every trade family can come up as a suggestion", () => {
  const reachable = new Set(LANE_FINDER_QUESTIONS.flatMap((question) => question.options.flatMap((option) => Object.keys(option.weights))));
  for (const family of TRADE_CAREER_FAMILIES) assert.ok(reachable.has(family.slug), `${family.slug} can never be suggested`);
});

test("answers round-trip through the shareable ?a= value, and bad values are rejected", () => {
  const answers = LANE_FINDER_QUESTIONS.map((_, index) => (index % 3 === 0 ? null : 0));
  const encoded = encodeLaneAnswers(answers);
  assert.equal(encoded.length, LANE_FINDER_QUESTIONS.length);
  assert.deepEqual(parseLaneAnswers(encoded), answers);
  assert.equal(parseLaneAnswers(undefined), null);
  assert.equal(parseLaneAnswers(""), null);
  assert.equal(parseLaneAnswers("0".repeat(LANE_FINDER_QUESTIONS.length - 1)), null, "too short");
  assert.equal(parseLaneAnswers("9".repeat(LANE_FINDER_QUESTIONS.length)), null, "option out of range");
  assert.equal(parseLaneAnswers("<script>".padEnd(LANE_FINDER_QUESTIONS.length, "0")), null, "junk");
});

test("results: two or three families, deterministic, with reasons from the visitor's own answers", () => {
  const allFirst = LANE_FINDER_QUESTIONS.map(() => 0);
  const results = laneFinderResults(allFirst);
  assert.ok(results.length === 2 || results.length === 3);
  assert.deepEqual(laneFinderResults(allFirst), results, "same answers, same result");
  const scores = results.map((result) => result.score);
  assert.deepEqual([...scores].sort((a, b) => b - a), scores, "strongest first");
  const allReasons = new Set(LANE_FINDER_QUESTIONS.flatMap((question) => question.options.map((option) => option.reason)));
  for (const result of results) {
    assert.ok(result.reasons.length >= 1 && result.reasons.length <= 3);
    for (const reason of result.reasons) assert.ok(allReasons.has(reason), "a reason is one of the visitor's answers");
  }
});

test("results need enough answers, and never come from an empty quiz", () => {
  const empty = LANE_FINDER_QUESTIONS.map(() => null);
  assert.deepEqual(laneFinderResults(empty), []);
  const few = LANE_FINDER_QUESTIONS.map((_, index) => (index < MIN_ANSWERED - 1 ? 0 : null));
  assert.equal(answeredCount(few), MIN_ANSWERED - 1);
  assert.deepEqual(laneFinderResults(few), []);
  const enough = LANE_FINDER_QUESTIONS.map((_, index) => (index < MIN_ANSWERED ? 0 : null));
  assert.ok(laneFinderResults(enough).length >= 2);
  assert.equal(SKIPPED.length, 1);
});

test("every possible single-answer profile still gives two or three suggestions", () => {
  for (const [questionIndex, question] of LANE_FINDER_QUESTIONS.entries()) {
    for (let option = 0; option < question.options.length; option += 1) {
      const answers = LANE_FINDER_QUESTIONS.map((q, index) => (index === questionIndex ? option : 0));
      const count = laneFinderResults(answers).length;
      assert.ok(count === 2 || count === 3, `${question.id}=${option}: ${count} results`);
    }
  }
});

test("the lane finder page keeps answers out of storage on our side and out of analytics", () => {
  const quiz = readFileSync("app/start-here/lane-finder/lane-finder-quiz.tsx", "utf8");
  assert.doesNotMatch(quiz, /fetch\(|sendBeacon|XMLHttpRequest/, "answers are never posted");
  for (const call of quiz.match(/trackJourneyEvent\([^)]*\)/g) ?? []) {
    assert.doesNotMatch(call, /answers|encoded|label|prompt/, "analytics carry ids only");
  }
});
