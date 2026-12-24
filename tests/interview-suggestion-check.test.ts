/**
 * Seam S3 (spec #454, ticket #456, ADR-0004): the Coach may suggest wording, but a
 * Suggestion that adds a Resume fact the Customer didn't give is rejected.
 *
 * TEST-ONLY DATA: every Customer answer and Suggestion below is synthetic, written
 * for these tests. None of it is model output or customer data.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { checkSuggestion } from "../worker/interview-suggestion-check";

// A Customer who said "I fixed stuff on rooftop units" and then tapped two HVAC duty types.
const HVAC_HELPER = [
  "HVAC & Refrigeration",
  "I fixed stuff on rooftop units",
  "Compressor service",
  "Motors / blowers",
];

test("accepts a rewording built only from the Customer's words and tapped duty types", () => {
  assert.deepEqual(checkSuggestion(HVAC_HELPER, "Serviced compressors and repaired blower motors on rooftop units"), { ok: true });
});

test("rejects a Suggestion that adds a number the Customer never gave", () => {
  assert.deepEqual(
    checkSuggestion(HVAC_HELPER, "Serviced 40 compressors on rooftop units"),
    { ok: false, reason: "added_number", term: "40" },
  );
});

test("rejects a Suggestion that adds a date, even one with no digits", () => {
  assert.deepEqual(
    checkSuggestion(HVAC_HELPER, "Serviced compressors on rooftop units since 2021"),
    { ok: false, reason: "added_date", term: "2021" },
  );
  assert.deepEqual(
    checkSuggestion(HVAC_HELPER, "Serviced compressors on rooftop units every March"),
    { ok: false, reason: "added_date", term: "march" },
  );
});

test("rejects a Suggestion that adds a certification or license", () => {
  assert.deepEqual(
    checkSuggestion(HVAC_HELPER, "EPA 608 Universal technician servicing compressors"),
    { ok: false, reason: "added_credential", term: "epa 608 universal" },
  );
  assert.deepEqual(
    checkSuggestion(HVAC_HELPER, "Licensed to service compressors on rooftop units"),
    { ok: false, reason: "added_credential", term: "licensed" },
  );
});

test("accepts a credential the Customer stated they hold", () => {
  assert.deepEqual(checkSuggestion([...HVAC_HELPER, "EPA 608 Universal"], "Serviced compressors on rooftop units with EPA 608 Universal"), { ok: true });
});

test("rejects a Suggestion that adds a tool or piece of equipment", () => {
  assert.deepEqual(
    checkSuggestion(HVAC_HELPER, "Serviced compressors with a recovery machine on rooftop units"),
    { ok: false, reason: "added_tool", term: "recovery machine" },
  );
  assert.deepEqual(
    checkSuggestion(HVAC_HELPER, "Serviced compressors and VFDs on rooftop units"),
    { ok: false, reason: "added_tool", term: "vfds" },
  );
});

test("rejects a Suggestion that adds a job title", () => {
  assert.deepEqual(
    checkSuggestion(HVAC_HELPER, "Technician servicing compressors on rooftop units"),
    { ok: false, reason: "added_job_title", term: "technician" },
  );
});

test("accepts a job title the Customer gave", () => {
  assert.deepEqual(checkSuggestion([...HVAC_HELPER, "HVAC Technician"], "HVAC technician servicing compressors on rooftop units"), { ok: true });
});

test("rejects a Suggestion that adds education or training", () => {
  assert.deepEqual(
    checkSuggestion(HVAC_HELPER, "Trade school graduate who serviced compressors on rooftop units"),
    { ok: false, reason: "added_education", term: "trade school" },
  );
});

test("rejects a Suggestion that adds an employer", () => {
  assert.deepEqual(
    checkSuggestion(HVAC_HELPER, "Serviced compressors on rooftop units for Polar Air Services LLC"),
    { ok: false, reason: "added_employer", term: "Polar Air Services LLC" },
  );
});

test("accepts an employer the Customer gave", () => {
  assert.deepEqual(checkSuggestion([...HVAC_HELPER, "Polar Air Services LLC"], "Serviced compressors on rooftop units for Polar Air Services LLC"), { ok: true });
});

test("rejects any other claim word the Customer didn't give", () => {
  assert.deepEqual(
    checkSuggestion(HVAC_HELPER, "Serviced compressors and repaired ductwork on rooftop units"),
    { ok: false, reason: "unsupported_word", term: "ductwork" },
  );
});

test("allows generic action verbs and joining words that state no fact", () => {
  assert.deepEqual(checkSuggestion(HVAC_HELPER, "Helped repair and service compressors and blower motors on rooftop units"), { ok: true });
});

test("treats a specific duty verb as a claim: rejected unless the Customer gave or tapped it", () => {
  assert.deepEqual(
    checkSuggestion(HVAC_HELPER, "Diagnosed compressors on rooftop units"),
    { ok: false, reason: "unsupported_word", term: "diagnosed" },
  );
  assert.deepEqual(checkSuggestion([...HVAC_HELPER, "Diagnostics"], "Diagnosed compressors on rooftop units"), { ok: true });
});

// Cases found in code review (#456): words must match as whole words, not by their first letters.
test("rejects a word that only shares its first letters with something the Customer said", () => {
  assert.deepEqual(
    checkSuggestion(HVAC_HELPER, "Handled refrigerant on rooftop units"),
    { ok: false, reason: "unsupported_word", term: "refrigerant" },
  );
  assert.deepEqual(
    checkSuggestion(HVAC_HELPER, "Completed compressor service on complex rooftop units"),
    { ok: false, reason: "unsupported_word", term: "complex" },
  );
  assert.deepEqual(
    checkSuggestion(HVAC_HELPER, "Comprehensively serviced compressors"),
    { ok: false, reason: "unsupported_word", term: "comprehensively" },
  );
});

test("does not mistake ordinary words or the Customer's own words for facts", () => {
  assert.deepEqual(checkSuggestion(HVAC_HELPER, "Serviced a compressor on rooftop units"), { ok: true });
  assert.deepEqual(checkSuggestion(HVAC_HELPER, "Serviced Compressors and Blower Motors on rooftop units"), { ok: true });
  assert.deepEqual(checkSuggestion(HVAC_HELPER, "Serviced compressors on rooftop units so they work"), { ok: true });
});

test("rejects a name that only looks like a Customer word once its ending is removed", () => {
  assert.deepEqual(
    checkSuggestion(HVAC_HELPER, "Serviced rooftop units for United"),
    { ok: false, reason: "added_employer", term: "United" },
  );
});
