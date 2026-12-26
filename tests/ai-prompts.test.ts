import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { coverLetterPrompt, resumeImportPrompt, resumePrompt, reviewPrompt } from "../worker/ai/resume-prompts";

// The version stored with each AI call must identify the wording that produced it.
// Changing a prompt? Raise its version in worker/ai/resume-prompts.ts, then update the hash here.
const EXPECTED: Record<string, string> = {
  "resume-1": "0ac649f973e55a04",
  "resume-1+strict": "2b76f1f5cac4d416",
  "import-1": "7d5bfaa1fa46841e",
  "import-1+reconcile": "28b5b3d58d9f030e",
  "cover-1": "53ddf8451787b794",
  "resume-review-2": "f6bc99bf1d2c4236",
  "cover-review-2": "22c7bdc01d74df13",
};

test("each prompt version pins one exact wording", () => {
  const rules = { preserveUpload: true };
  const prompts = [resumePrompt(rules), resumePrompt({ ...rules, strictNumbers: true }), resumeImportPrompt(rules), resumeImportPrompt({ ...rules, reconcileImport: true }), coverLetterPrompt(), reviewPrompt("resume"), reviewPrompt("cover_letter")];
  const actual = Object.fromEntries(prompts.map((prompt) => [prompt.version, createHash("sha256").update(prompt.system).digest("hex").slice(0, 16)]));
  assert.deepEqual(actual, EXPECTED);
});
