import assert from "node:assert/strict";
import test from "node:test";
import { handleResumeBuilderRoute } from "../worker/resume-builder";
import { sqliteD1, seedSession, TEST_SESSION } from "./helpers/sqlite-d1";

const routes: Array<[string, string]> = [
  ["POST", "resumes"], ["PUT", "resumes/private-resume"], ["GET", "resumes/private-resume"],
  ["POST", "resume-import"], ["POST", "resumes/private-resume/generate"],
  ["POST", "resumes/private-resume/checkout"], ["GET", "resumes/private-resume/files/pdf"],
  ["GET", "resumes/private-resume/files/docx"], ["GET", "resumes/private-resume/files/preview"],
];
for (const session of ["guest", "expired", "forged"]) test(`${session} cannot persist, upload, generate, checkout or access private files`, async () => {
  const { DB, sqlite } = sqliteD1();
  if (session === "expired") {
    seedSession(sqlite);
    sqlite.prepare("UPDATE sessions SET expires_at = ?").run(Math.floor(Date.now() / 1000) - 1);
  }
  for (const [method, path] of routes) {
    const request = new Request(`https://tradehustl3.com/api/resume-builder/${path}`, {
      method, headers: { "Content-Type": "application/json", ...(session !== "guest" ? { Cookie: `tradehustl3_resume_session=${session === "expired" ? TEST_SESSION : "forged-session"}` } : {}) },
      ...(method !== "GET" ? { body: JSON.stringify({ trade: "HVAC & Refrigeration", intake: { contact: { email: "unverified@example.com" } } }) } : {}),
    });
    const response = await handleResumeBuilderRoute(request, { DB });
    assert.equal(response?.status, 401, `${method} ${path}`);
  }
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM resumes").get() as { n: number }).n, 0);
  assert.equal((sqlite.prepare("SELECT COUNT(*) AS n FROM resume_orders").get() as { n: number }).n, 0);
});
