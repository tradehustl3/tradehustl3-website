import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import test from "node:test";

// Ad and privacy blockers block URLs that contain words like these. A blocked
// client chunk makes React render the root "This page couldn't load" screen,
// so no file the browser loads may carry one in its path. vite.config.ts names
// client chunks by hash only for this reason.
const TRACKER_WORDS = /analytic|pixel|track|attribution|google|campaign|funnel|marketing|beacon|advert|telemetry|gtag|fbq|(^|[/._-])ads?([/._-]|$)/i;

const clientRoot = new URL("../dist/client/", import.meta.url).pathname;

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

test("no file served to the browser has a blocker-bait name", () => {
  const offenders = files(clientRoot)
    .map((path) => `/${relative(clientRoot, path)}`)
    .filter((path) => TRACKER_WORDS.test(path));
  assert.deepEqual(offenders, [], `rename these, or they will be blocked: ${offenders.join(", ")}`);
});

test("shared client chunks are named by hash only", () => {
  const chunks = readdirSync(join(clientRoot, "_next/static/chunks")).filter((name) => name.endsWith(".js"));
  assert.ok(chunks.length > 10, "expected the client build's chunks");
  const named = chunks.filter((name) => !/^[A-Za-z0-9_-]{8}\.js$/.test(name) && !/^index-[A-Za-z0-9_-]{8}\.js$/.test(name));
  assert.deepEqual(named, [], "chunks should be <hash>.js; check the neutral-client-chunk-names plugin in vite.config.ts");
});
