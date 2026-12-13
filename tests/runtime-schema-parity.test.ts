import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { REVIEW_SCHEMA_STATEMENTS } from "../worker/resume-builder-base";
import { PROGRAM_INQUIRY_SCHEMA_STATEMENTS } from "../worker/book-program-inquiry";

/**
 * API audit gap 14: two features create their tables at runtime as a safety
 * net for a Worker that deploys before an operator runs the migration (see
 * README). The migration stays the single source of truth; this test fails
 * if the runtime copy ever differs from it in any table, column, constraint
 * or index.
 */
function schemaOf(statements: string[]): Map<string, string> {
  const db = new DatabaseSync(":memory:");
  for (const statement of statements) db.exec(statement);
  const rows = db.prepare("SELECT name, sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY name").all() as Array<{ name: string; sql: string }>;
  return new Map(rows.map((row) => [row.name, row.sql.replace(/\s+/g, " ").replace(/IF NOT EXISTS /gi, "").trim()]));
}

function migrationCreates(file: string): string[] {
  const sql = readFileSync(new URL(`../drizzle/${file}`, import.meta.url), "utf8")
    .replace(/-->\s*statement-breakpoint/g, "")
    .replace(/--.*$/gm, "");
  return sql.split(";").map((part) => part.trim()).filter((part) => /^CREATE\s+(TABLE|INDEX|UNIQUE INDEX)/i.test(part));
}

for (const [name, runtime, migration] of [
  ["verified customer reviews", REVIEW_SCHEMA_STATEMENTS, "0006_verified_customer_reviews.sql"],
  ["book program inquiries", PROGRAM_INQUIRY_SCHEMA_STATEMENTS, "0013_book_program_inquiries.sql"],
] as const) {
  test(`${name}: the runtime schema bootstrap matches migration ${migration}`, () => {
    const fromMigration = schemaOf(migrationCreates(migration));
    assert.ok(fromMigration.size > 0);
    assert.deepEqual(schemaOf([...runtime]), fromMigration);
  });
}
