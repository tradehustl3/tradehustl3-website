import { sites } from "@openai/sites-vite-plugin";
import vinext from "vinext";
import { defineConfig } from "vite";
import hostingConfig from "./.openai/hosting.json" with { type: "json" };

const D1_DATABASE_NAME = "tradehustl3-db";
const D1_DATABASE_ID = "a8f61038-9a87-49b2-b708-b14400422d1b";
const R2_BUCKET_NAME = "tradehustl3books";

const { d1, r2 } = hostingConfig;

// Work around a vinext production client-chunk cycle that can leave SSR pages
// visible but completely inert (no hydration, navigation, or event handlers).
// Keep vinext shims together in one client chunk until the upstream fix is
// included in the pinned vinext version.
const vinextShimsSingleChunk = {
  name: "vinext-shims-single-chunk",
  configEnvironment(name: string) {
    if (name !== "client") return;

    return {
      build: {
        rolldownOptions: {
          output: {
            codeSplitting: {
              groups: [
                {
                  name: "vinext-shims",
                  test: /[\\/]node_modules[\\/]vinext[\\/]dist[\\/]shims[\\/]/,
                },
              ],
            },
          },
        },
      },
    };
  },
};

// vinext names client chunks "[name]-[hash].js", so a chunk takes its source
// file's name: google-analytics-*.js, meta-pixel-*.js, cta-analytics-*.js.
// Ad and privacy blockers match URLs on words like those, and a blocked client
// chunk is a failed client-reference load, which React reports to the root
// error boundary: the whole page becomes "This page couldn't load". meta-pixel
// is also shared by forms and the lane finder. Hash-only chunk names give
// blockers nothing to match; entry files (index-*.js) keep vinext's naming.
// tests/client-chunk-names.test.mjs keeps tracker words out of every client file.
const NEUTRAL_CHUNK_FILE_NAMES = "_next/static/chunks/[hash].js";
const neutralClientChunkNames = {
  name: "neutral-client-chunk-names",
  configEnvironment(name: string) {
    if (name !== "client") return;
    return { build: { rolldownOptions: { output: { chunkFileNames: NEUTRAL_CHUNK_FILE_NAMES } } } };
  },
};

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";

const localBindingConfig = {
  main: "./worker/index.ts",
  compatibility_flags: ["nodejs_compat"],
  keep_vars: true,
  routes: [
    {
      pattern: "tradehustl3.com",
      custom_domain: true,
    },
  ],
  triggers: {
    crons: ["*/5 * * * *"],
  },
  vars: {
    // Zoho Campaigns mailing-list sign-ups (worker/zoho-campaigns.ts) are not
    // set here on purpose: ZOHO_CAMPAIGNS_MODE defaults to "off" (sign-ups are
    // held in D1) and is switched to "test" or "live" in the Cloudflare
    // dashboard, with the CLIENT_ID / CLIENT_SECRET / REFRESH_TOKEN / LIST_KEY
    // secrets, once the Campaigns list has double opt-in turned on.
  },
  d1_databases: d1
    ? [
        {
          binding: d1,
          database_name: D1_DATABASE_NAME,
          database_id: D1_DATABASE_ID,
        },
      ]
    : [],
  r2_buckets: r2
    ? [
        {
          binding: r2,
          bucket_name: R2_BUCKET_NAME,
        },
      ]
    : [],
};

export default defineConfig(async () => {
  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files.
  process.env.WRANGLER_WRITE_LOGS ??= "false";
  process.env.WRANGLER_LOG_PATH ??= ".wrangler/logs";
  process.env.MINIFLARE_REGISTRY_PATH ??= ".wrangler/registry";

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    server: {
      host: "0.0.0.0",
      allowedHosts: ["terminal.local"],
      ...(isCodexSeatbeltSandbox
        ? { watch: { useFsEvents: false, usePolling: true } }
        : {}),
    },
    plugins: [
      vinext(),
      vinextShimsSingleChunk,
      neutralClientChunkNames,
      sites(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        config: localBindingConfig,
      }),
    ],
  };
});
