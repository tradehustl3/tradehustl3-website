import assert from "node:assert/strict";
import test from "node:test";
import { TRADE_TRACKS } from "../app/resume-builder/trade-content";
import {
  FILLER_PHRASES,
  careerStage,
  fillerPhrasesIn,
  scrubFillerText,
  scrubResumeFiller,
  stageGuidance,
  tradeEmphasis,
  tradeEmphasisTrades,
} from "../worker/resume-writing-guidance";
import { generateThroughRoute, modelReturns } from "./helpers/resume-generation-harness";
import { FIXTURE_TARGET_TITLE, FIXTURE_TRADE, fixtureModelDraft, fixtureUploadedIntake } from "./helpers/production-resume-fixture";

test("career stage: entry from the experience level the customer chose, or no jobs at all", () => {
  assert.equal(careerStage({ career: { yearsExperience: "No paid experience yet" } }, 1), "entry");
  assert.equal(careerStage({ career: { yearsExperience: "Less than 1 year" } }, 2), "entry");
  assert.equal(careerStage({ experienceLevel: "less than 1 year" }, 1), "entry");
  assert.equal(careerStage({ career: { yearsExperience: "3–5 years" } }, 0), "entry", "no jobs given");
  assert.equal(careerStage({ career: { yearsExperience: "3–5 years" } }, 2), "established");
  assert.equal(careerStage(null, 1), "established");
});

test("stage guidance keeps beginners honest and covers career changers", () => {
  const entry = stageGuidance("entry");
  assert.match(entry, /A helper stays a helper/);
  assert.match(entry, /never call them a technician, journeyman/i);
  assert.match(entry, /Never pad/);
  assert.match(stageGuidance("established"), /career change/i);
  assert.match(stageGuidance("established"), /keep every past title exactly as given/i);
});

test("every trade lane has emphasis guidance, and it never tells the model to add a fact", () => {
  assert.deepEqual([...tradeEmphasisTrades()].sort(), [...TRADE_TRACKS].sort());
  for (const trade of TRADE_TRACKS) {
    const text = tradeEmphasis(trade);
    assert.ok(text.length > 40, trade);
    assert.doesNotMatch(text, /\badd\b|\binclude\b|\blist all\b/i, `${trade}: emphasis is about order, not adding`);
  }
  assert.match(tradeEmphasis("Unknown lane"), /customer gave/);
});

test("filler is removed and plain verbs swapped in, without changing the facts", () => {
  assert.equal(scrubFillerText("Results-driven HVAC technician with 5 years of service work."), "HVAC technician with 5 years of service work.");
  assert.equal(scrubFillerText("A passionate electrician who utilizes meters daily."), "An electrician who uses meters daily.");
  assert.equal(scrubFillerText("Leveraged CMMS to close 40 work orders weekly."), "Used CMMS to close 40 work orders weekly.");
  assert.equal(scrubFillerText("Hard-working helper on residential crews."), "Helper on residential crews.");
  assert.equal(scrubFillerText("A results-driven union electrician."), "A union electrician.");
  assert.equal(scrubFillerText("Serviced a unit and an RTU."), "Serviced a unit and an RTU.", "clean text is untouched");
});

test("a resume draft loses filler sentences and filler skills but keeps every fact", () => {
  const cleaned = scrubResumeFiller({
    basics: { fullName: "Sam Test", targetTitle: "HVAC Technician" },
    summary: "Team player with a great attitude. Diagnosed RTUs and split systems for 3 years.",
    skills: ["Team player", "Brazing", "Hard-working"],
    certifications: [{ name: "EPA 608 Universal" }],
    experience: [{ jobTitle: "HVAC Technician", employer: "Cool Air LLC", bullets: ["Utilized gauges to verify superheat on 12 RTUs."] }],
    education: [],
    additionalInformation: ["Self-starter on call weekends."],
  });
  assert.equal(cleaned.summary, "Diagnosed RTUs and split systems for 3 years.");
  assert.deepEqual(cleaned.skills, ["Brazing"]);
  assert.deepEqual(cleaned.experience[0].bullets, ["Used gauges to verify superheat on 12 RTUs."]);
  assert.deepEqual(cleaned.certifications, [{ name: "EPA 608 Universal" }]);
  assert.equal(fillerPhrasesIn(JSON.stringify(cleaned)).length, 0);
});

test("the generate route sends stage and trade guidance, and stores a draft without filler", async () => {
  const bodies: string[] = [];
  const draft = fixtureModelDraft();
  draft.summary = `Results-driven ${draft.summary}`;
  const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
    bodies.push(String(init?.body ?? ""));
    return modelReturns(draft)(input, init);
  }) as typeof fetch;
  const generated = await generateThroughRoute(fixtureUploadedIntake(), FIXTURE_TARGET_TITLE, FIXTURE_TRADE, fetcher);
  const sent = bodies.join("\n");
  assert.match(sent, /CAREER STAGE:/);
  assert.match(sent, /TRADE EMPHASIS:/);
  assert.match(sent, /Put EPA 608 type first when they have it/);
  assert.match(sent, /Banned words and phrases: results-driven/);
  assert.doesNotMatch(generated.summary, /results-driven/i);
});

test("the banned list covers the brand's named offenders", () => {
  for (const phrase of ["synergy", "results-driven", "team player", "passionate"]) assert.ok(FILLER_PHRASES.includes(phrase), phrase);
});
