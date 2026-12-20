#!/usr/bin/env node
// PROTOTYPE (#460): throwaway branch only, never merged.
// `npm run prototype:interview` checks the local settings, creates the local
// database tables the Coach's rate limits need (local copy only), then starts the
// dev server and opens the prototype.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const vars = existsSync(".dev.vars") ? readFileSync(".dev.vars", "utf8") : "";
const has = (name) => new RegExp(`^${name}=\\S`, "m").test(vars);
const missing = ["INTERVIEW_SESSION_ENABLED", "INTERVIEW_COACH_ENABLED"].filter((name) => !has(name));
const hasModel = (has("RESUME_AI_BRIDGE_URL") && has("RESUME_AI_BRIDGE_SECRET")) || has("ANTHROPIC_API_KEY");
if (missing.length || !hasModel) {
  console.error(`Add these to .dev.vars (git-ignored), then run this again:

INTERVIEW_SESSION_ENABLED=true
INTERVIEW_COACH_ENABLED=true
RESUME_AI_BRIDGE_URL=<your bridge URL>
RESUME_AI_BRIDGE_SECRET=<your bridge secret>
ANTHROPIC_API_KEY=<optional backup key>`);
  process.exit(1);
}

const run = (cmd, args) => execFileSync(cmd, args, { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, WRANGLER_SEND_METRICS: "false" } }).toString();
const d1 = ["wrangler", "d1", "execute", "tradehustl3-db", "--local", "--config", "dist/server/wrangler.json", "--persist-to", ".wrangler/state"];
if (!existsSync("dist/server/wrangler.json")) {
  console.log("Building once so Wrangler can find the local database settings…");
  execFileSync("npm", ["run", "build"], { stdio: "inherit" });
}
let ready = false;
try {
  ready = run("npx", [...d1, "--command", "select count(*) as n from rate_limits"]).includes('"n"');
} catch {
  ready = false;
}
if (!ready) {
  console.log("Creating the local database tables (local copy only)…");
  for (const file of readdirSync("drizzle").filter((f) => f.endsWith(".sql") && !/_down|preflight/.test(f)).sort()) {
    run("npx", [...d1, "--file", `drizzle/${file}`]);
  }
}

console.log("Starting the prototype. Flip layouts with the ← → bar at the bottom.");
spawn("npx", ["vite", "--open", "/resume-builder/intake?variant=A"], {
  stdio: "inherit",
  env: { ...process.env, WRANGLER_LOG_PATH: ".wrangler/wrangler.log" },
});
