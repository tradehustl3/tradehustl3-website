import assert from "node:assert/strict";
import test from "node:test";
import { HVAC_SCHOOL_READY_KIT, kitAllocationTotal, studentKitForReview } from "../app/tools/student-school-ready-kits";

test("HVAC proposed school-ready kit has a safety-first 200 USD planning envelope", () => {
  const kit = HVAC_SCHOOL_READY_KIT;
  assert.equal(kit.trade, "hvac");
  assert.equal(kit.stage, "enter");
  assert.equal(kit.audience, "Trade school student");
  assert.equal(kit.items.length, 9);
  assert.equal(kit.items[0].id, "3m-sf401af");
  assert.equal(kitAllocationTotal(kit), 172);
  assert.equal(kit.budgetUSD - kitAllocationTotal(kit), 28);
  assert.equal(new Set(kit.items.map((item) => item.id)).size, 9);
  for (const item of kit.items) {
    assert.ok(item.model);
    assert.ok(Number.isInteger(item.allocation) && item.allocation > 0);
    assert.ok(item.proposedGrade === "G1" || item.proposedGrade === "G2");
    assert.match(item.source, /^https:\/\//);
    assert.ok(!("asin" in item) && !("image" in item) && !("affiliateUrl" in item));
  }
  assert.equal(kit.items.find((item) => item.id === "klein-32500")?.catalogId, "klein-32500");
  assert.equal(kit.status, "proposed");
  assert.equal(kit.editorial, "pending");
  assert.equal(kit.affiliate, "pending");
  assert.equal(kit.photography, "pending");
});

test("pending kits are visible only in HVAC catalog review mode", () => {
  assert.equal(studentKitForReview("hvac", "enter", false), undefined);
  assert.equal(studentKitForReview("electrical", "enter", true), undefined);
  assert.equal(studentKitForReview("hvac", "earn", true), undefined);
  assert.equal(studentKitForReview("hvac", "elevate", true), undefined);
  assert.equal(studentKitForReview("hvac", "enter", true), HVAC_SCHOOL_READY_KIT);
});
