import assert from "node:assert/strict";
import test from "node:test";
import { SAFETY_CHECKLIST, STUDENT_PILOT_GUIDES, studentPilotGuide } from "../app/tools/student-pilot-guides";

test("student pilot uses four trade-specific checklists, eight program sources, and optional advanced upgrades", () => {
  assert.equal(Object.keys(STUDENT_PILOT_GUIDES).length, 4);
  for (const trade of ["hvac", "electrical", "plumbing", "facilities-maintenance"] as const) {
    const guide = studentPilotGuide(trade);
    assert.ok(guide);
    assert.equal(guide.sections.length, 3);
    assert.equal(guide.sources.length, 2);
    assert.match(guide.sections[2].title, /optional upgrades/);
    for (const section of guide.sections) assert.ok(section.items.length >= 2);
    for (const source of guide.sources) assert.match(source.url, /^https:\/\//);
  }
  assert.equal(studentPilotGuide("landscaping"), undefined);
  assert.ok(SAFETY_CHECKLIST.some((item) => /High-visibility/.test(item.name)));
  assert.ok(SAFETY_CHECKLIST.some((item) => /head protection/.test(item.name)));
});
