/**
 * Resume model benchmark.
 *
 *   npm run eval:resume                      free estimate, no AI call
 *   npm run eval:resume -- --check           free, tests the keys and model access
 *   npm run eval:resume -- --budget 15       paid run, stops before $15
 *
 * Options: --runs 1  --profile <id>  --models anthropic:claude-sonnet-5-6,openai:gpt-6.2-sol
 *
 * Keys come from the environment (see docs/resume-benchmark.md). Results and the
 * finished documents go to outputs/resume-benchmark/, which git ignores.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { costMicroUsd } from "../../worker/ai/model-prices";
import { AI_PROVIDERS, providerConfigured, type AiProvider } from "../../worker/ai/model-router";
import {
  Budget, candidateName, comparisonGap, DEFAULT_CANDIDATES, DEFAULT_JUDGES, formatReport, judgePackage, runPackage, summarize,
  type Candidate, type Judgement, type ProviderKeys, type Scored,
} from "./benchmark-core";
import { checkKey } from "./check-keys";
import { PROFILES } from "./profiles";
import { scriptedFetch } from "./scripted-models";

const USAGE = "usage:";
const MAX_BUDGET_USD = 50;
const CONCURRENCY = 4;

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  if (index < 0) return undefined;
  const value = process.argv[index + 1];
  if (!value || value.startsWith("--")) throw new Error(`${USAGE}${name} needs a value.`);
  return value;
}

function candidates(value: string | undefined): readonly Candidate[] {
  if (!value) return DEFAULT_CANDIDATES;
  return value.split(",").map((item) => {
    const [provider, model] = item.trim().split(":");
    if (!AI_PROVIDERS.includes(provider as AiProvider) || !model || costMicroUsd(provider as AiProvider, model, { inputTokens: 1, cachedInputTokens: 0, outputTokens: 1 }) === null) {
      throw new Error(`${USAGE}Unknown model or no list price: ${item}. Use provider:model as listed in worker/ai/model-prices.ts.`);
    }
    return { provider: provider as AiProvider, model };
  });
}

async function pool<T>(items: readonly T[], work: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items];
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) await work(item);
  }));
}

async function main(): Promise<number> {
  const runs = Number(argument("--runs") ?? "1");
  if (!Number.isInteger(runs) || runs < 1 || runs > 5) throw new Error(`${USAGE}--runs must be a whole number from 1 to 5.`);
  const only = argument("--profile");
  const profiles = only ? PROFILES.filter(({ id }) => id === only) : PROFILES;
  if (!profiles.length) throw new Error(`${USAGE}Profiles: ${PROFILES.map(({ id }) => id).join(", ")}`);
  const requested = candidates(argument("--models"));
  const budgetText = argument("--budget");
  const check = process.argv.includes("--check");
  const paid = budgetText !== undefined;
  if (check && paid) throw new Error(`${USAGE}Use --check or --budget, not both.`);
  const cap = Number(budgetText ?? "1000");
  if (paid && !(cap > 0 && cap <= MAX_BUDGET_USD)) throw new Error(`${USAGE}--budget must be a dollar amount up to ${MAX_BUDGET_USD}.`);

  const { RESUME_AI_BRIDGE_URL, RESUME_AI_BRIDGE_SECRET, ANTHROPIC_API_KEY, OPENAI_API_KEY } = process.env;
  const keys: ProviderKeys = paid || check
    ? { RESUME_AI_BRIDGE_URL, RESUME_AI_BRIDGE_SECRET, ANTHROPIC_API_KEY, OPENAI_API_KEY }
    : { RESUME_AI_BRIDGE_URL: "https://estimate.invalid", RESUME_AI_BRIDGE_SECRET: "estimate", ANTHROPIC_API_KEY: "estimate", OPENAI_API_KEY: "estimate" };
  const ready = ({ provider }: Candidate) => providerConfigured(keys, provider);
  const models = requested.filter(ready), judges = DEFAULT_JUDGES.filter(ready);
  for (const skipped of requested.filter((item) => !ready(item))) console.error(`Skipping ${candidateName(skipped)}: no key set.`);
  if (check) {
    const wanted = [...models, ...judges].filter((item, index, all) => all.findIndex((other) => candidateName(other) === candidateName(item)) === index);
    if (!wanted.length) throw new Error(`${USAGE}No usable keys. See docs/resume-benchmark.md.`);
    const results = await Promise.all(wanted.map((item) => checkKey(keys, item)));
    console.log(results.map(({ message }) => message).join("\n"));
    return results.every(({ ok }) => ok) ? 0 : 1;
  }
  if (!models.length || !judges.length) throw new Error(`${USAGE}No usable keys. See docs/resume-benchmark.md.`);
  if (judges.length < DEFAULT_JUDGES.length) console.error("Only one judge has a key. Its scores may favor its own maker's models.");

  // The route logs codes for each failed call; the report counts them instead.
  console.warn = () => undefined;
  const routeErrors = console.error;
  console.error = () => undefined;

  const budget = new Budget(Math.floor(cap * 1e6));
  const send = paid ? fetch : scriptedFetch(PROFILES);
  const scored = new Map<string, Scored[]>(models.map((model) => [candidateName(model), []]));
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const folder = new URL(`../../outputs/resume-benchmark/${stamp}/`, import.meta.url);
  const jobs = Array.from({ length: runs }, (_, run) => profiles.flatMap((profile) => models.map((model) => ({ run, profile, model })))).flat();
  await pool(jobs, async ({ run, profile, model }) => {
    if (budget.stopped) return;
    const result = await runPackage(keys, model, profile, run, budget, send);
    const judged = await Promise.all(judges.map((judge) => judgePackage(keys, judge, profile, result, budget, send)));
    // A package the cap cut short says nothing about the model.
    if (budget.stopped && (!result.completed || judged.includes(null))) return;
    const judgements = judged.filter((item): item is Judgement => item !== null);
    scored.get(candidateName(model))!.push({ result, judgements });
    if (paid) {
      const place = new URL(`${candidateName(model).replace(":", "_")}/${profile.id}-${run + 1}/`, folder);
      mkdirSync(place, { recursive: true });
      const { files, ...record } = result;
      writeFileSync(new URL("result.json", place), JSON.stringify({ ...record, judgements: judged.map((judgement, index) => ({ judge: candidateName(judges[index]), judgement })) }, null, 2));
      if (files) {
        writeFileSync(new URL("resume.pdf", place), files.resumePdf);
        writeFileSync(new URL("resume.docx", place), files.resumeDocx);
        writeFileSync(new URL("cover-letter.pdf", place), files.coverPdf);
        writeFileSync(new URL("cover-letter.docx", place), files.coverDocx);
      }
      process.stderr.write(".");
    }
  });
  console.error = routeErrors;

  const summaries = [...scored].map(([candidate, items]) => summarize(candidate, items));
  if (!paid) {
    const total = budget.spent / 1e6;
    const failed = summaries.filter(({ completed, packages }) => completed < packages);
    console.log([
      `FREE ESTIMATE. No AI was called and no quality was measured. ${jobs.length} packages, ${judges.length} judges.`,
      ...summaries.map(({ candidate, usdPerCompleted }) => `${candidate}: about $${usdPerCompleted?.toFixed(3) ?? "?"} per package`),
      `Expected total including judging: about $${total.toFixed(2)}. If every draft needs its one correction: about $${(total * 2).toFixed(2)}.`,
      "Token counts for replies are assumptions. The cap you set with --budget is enforced before every call.",
    ].join("\n"));
    return failed.length ? 1 : 0;
  }
  process.stderr.write("\n");
  const report = formatReport(summaries, { complete: !budget.stopped, spentUsd: budget.spent / 1e6, gap: comparisonGap(models, judges) });
  mkdirSync(folder, { recursive: true });
  writeFileSync(new URL("report.md", folder), `${report}\n`);
  writeFileSync(new URL("summary.json", folder), JSON.stringify(summaries, null, 2));
  console.log(`${report}\nSaved to outputs/resume-benchmark/${stamp}/`);
  return budget.stopped ? 1 : 0;
}

main().then((code) => process.exit(code), (error: unknown) => {
  // Only our own usage messages are printed; any other error could carry a URL or secret.
  const message = error instanceof Error && error.message.startsWith(USAGE) ? error.message.slice(USAGE.length) : "The benchmark stopped with an error.";
  process.stderr.write(`${message}\n`);
  process.exit(2);
});
