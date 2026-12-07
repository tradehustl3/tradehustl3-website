import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { TRADE_TRACKS } from "../app/resume-builder/trade-content";
import { matchSuggestions, mergeSuggestions, skillGroupsFor, skillKey } from "../app/resume-builder/intake/skill-suggestions";

// Skills & Certs step (Dec 7 2026): each choice appears once, in one group, and
// the step opens with about 14 of the trade's first-listed choices.

test("near-duplicate names merge and the trade's own wording wins", () => {
  assert.deepEqual(mergeSuggestions(["Forklift", "Forklift operator", "OSHA 10"]), ["Forklift", "OSHA 10"]);
  assert.deepEqual(mergeSuggestions(["Forklift / telehandler", "Forklift operator"]), ["Forklift / telehandler"]);
  assert.deepEqual(mergeSuggestions(["Confined space entry", "Confined space"]), ["Confined space entry"]);
  assert.deepEqual(mergeSuggestions(["OSHA LOTO", "Lockout/tagout (LOTO)"]), ["OSHA LOTO"]);
  assert.deepEqual(mergeSuggestions(["NFPA 70E arc flash", "Arc flash / NFPA 70E"]), ["NFPA 70E arc flash"]);
  assert.equal(skillKey("  Hot-work   training "), skillKey("Hot work / fire watch"));
});

test("different credentials are not merged", () => {
  assert.deepEqual(mergeSuggestions(["EPA 608 Universal", "EPA 608 Type II"]), ["EPA 608 Universal", "EPA 608 Type II"]);
  assert.deepEqual(mergeSuggestions(["CDL Class A", "CDL Class B"]), ["CDL Class A", "CDL Class B"]);
  assert.deepEqual(
    mergeSuggestions(["Trenching & excavation competent person", "Trenching & excavation"]),
    ["Trenching & excavation competent person", "Trenching & excavation"],
  );
});

test("a generic CDL chip is dropped only when a specific CDL is listed", () => {
  assert.deepEqual(mergeSuggestions(["CDL Class A", "CDL (any class)"]), ["CDL Class A"]);
  assert.deepEqual(mergeSuggestions(["OSHA 10", "CDL (any class)"]), ["OSHA 10", "CDL (any class)"]);
});

for (const trade of TRADE_TRACKS) {
  test(`${trade}: every suggestion appears once across all groups`, () => {
    const groups = skillGroupsFor(trade);
    const keys = groups.flatMap((group) => group.suggestions.map(skillKey));
    assert.equal(new Set(keys).size, keys.length, `duplicate chip in ${trade}`);
    for (const group of groups) assert.ok(group.suggestions.length > 0 || group.key !== "certifications", `${group.key} is empty`);
  });

  test(`${trade}: safety training owns LOTO, confined space and arc flash`, () => {
    const groups = new Map(skillGroupsFor(trade).map((group) => [group.key, group.suggestions.map(skillKey)]));
    for (const family of ["loto", "confined-space", "nfpa-70e", "hot-work"]) {
      assert.ok(!groups.get("certifications")!.includes(family), `${family} also listed under certifications`);
      assert.ok(groups.get("safety")!.includes(family), `${family} missing from safety training`);
    }
  });

  test(`${trade}: the step opens with 10 to 15 choices`, () => {
    const open = skillGroupsFor(trade)
      .filter((group) => !group.collapsed)
      .reduce((sum, group) => sum + Math.min(group.suggestions.length, group.visibleCount ?? Infinity), 0);
    assert.ok(open >= 10 && open <= 15, `${trade} opens with ${open} chips`);
  });
}

test("HVAC keeps its first-listed certifications in order", () => {
  const certs = skillGroupsFor("HVAC & Refrigeration").find((group) => group.key === "certifications")!.suggestions;
  assert.deepEqual(certs.slice(0, 6), ["EPA 608 Universal", "EPA 608 Type II", "NATE", "OSHA 10", "OSHA 30", "HVAC Excellence"]);
  assert.ok(!certs.includes("Forklift operator"), "Forklift operator duplicates Forklift");
});

test("search matches any part of a name, ignoring case", () => {
  assert.deepEqual(matchSuggestions(["Brazing", "Brazing torch", "OSHA 10"], "BRAZ"), ["Brazing", "Brazing torch"]);
  assert.deepEqual(matchSuggestions(["OSHA 10"], "  "), ["OSHA 10"]);
});

test("ChipField never hides a selected value", () => {
  const source = readFileSync(new URL("../app/resume-builder/intake/chip-field.tsx", import.meta.url), "utf8");
  assert.match(source, /index < limit \|\| selected\.has\(option\.toLowerCase\(\)\)/);
  assert.match(source, /if \(searching && matching\.length === 0 && values\.length === 0\) return null;/);
  assert.match(source, /useState\(\(\) => !collapsible \|\| values\.length > 0\)/);
});

test("guest save panel replaces the step and the bar offers no Continue while it is open", () => {
  const source = readFileSync(new URL("../app/resume-builder/intake/wizard.tsx", import.meta.url), "utf8");
  const panel = source.indexOf("{savePrompt ? renderSavePrompt() : null}");
  const stepBody = source.indexOf('<div className="rb-wiz-step" key={activeStep.key} hidden={Boolean(savePrompt)}>');
  assert.ok(panel > 0 && stepBody > panel, "save panel renders before, and in place of, the step's questions");
  assert.equal(source.split("{savePrompt ? renderSavePrompt() : null}").length - 1, 1, "the panel renders in one place only");
  assert.match(source, /step < STEP\.review && !savePrompt \? \(/);
  assert.match(source, /function goBack\(\) \{\n\s+\/\/[^\n]*\n\s+if \(savePrompt\) \{\n\s+setSavePrompt\(null\);/);
});

test("phones show one intake progress bar labelled with the stage", () => {
  const css = readFileSync(new URL("../app/resume-builder/resume-builder.css", import.meta.url), "utf8");
  const phone = css.slice(css.indexOf("@media (max-width: 640px)"));
  assert.match(phone, /\.rb-wiz-page \.rb-steps-bar \{ display: none; \}/);
  assert.match(phone, /\.rb-wiz-stage \{ display: inline; \}/);
  const tablet = css.slice(css.indexOf("@media (max-width: 1040px)"));
  assert.match(tablet, /\.rb-wiz-side \{ position: static; order: 1;/, "tips and value boxes follow the question");
});
