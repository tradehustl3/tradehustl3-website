// Regenerates public/llms.txt from the help knowledge base.
// Run with: npm run llms:generate
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildLlmsTxt } from "../app/help/llms-text";

const target = fileURLToPath(new URL("../public/llms.txt", import.meta.url));
writeFileSync(target, buildLlmsTxt());
console.log(`Wrote ${target}`);
