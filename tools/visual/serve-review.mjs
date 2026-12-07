// Local-only review server for the built app. Uses an ephemeral SQLite D1;
// never loads production credentials, sends email, calls AI or creates checkout.
// Usage: node --import tsx tools/visual/serve-review.mjs [port]
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { sqliteD1 } from "../../tests/helpers/sqlite-d1.ts";

const worker = (await import(pathToFileURL(resolve("dist/server/index.js")).href)).default;
const { DB } = sqliteD1();
const contentTypes = { ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".pdf": "application/pdf" };
async function asset(request) {
  const pathname = decodeURIComponent(new URL(request.url).pathname);
  for (const directory of ["dist/client", "public"]) {
    const root = resolve(directory);
    const file = resolve(root, `.${pathname}`);
    if (!file.startsWith(root + sep)) continue;
    try { return new Response(await readFile(file), { headers: { "Content-Type": contentTypes[extname(file)] || "application/octet-stream" } }); } catch { /* not an asset */ }
  }
  return new Response("Not found", { status: 404 });
}
const server = createServer(async (incoming, outgoing) => {
  try {
    const chunks = [];
    for await (const chunk of incoming) chunks.push(chunk);
    const url = new URL(incoming.url, `http://127.0.0.1:${server.address().port}`);
    const request = new Request(url, { method: incoming.method, headers: incoming.headers, ...(chunks.length ? { body: Buffer.concat(chunks) } : {}) });
    // Cloudflare serves built static assets before invoking the Worker. Mirror
    // that order here; the SSR fetch handler alone does not serve /_next files.
    let response = incoming.method === "GET" ? await asset(request) : null;
    if (response?.status === 404) response = null;
    // The review browser can test guest reads and telemetry locally. All other
    // writes are blocked so even an accidental real email cannot leave here.
    if (!response && url.pathname.startsWith("/api/") && incoming.method !== "GET" && url.pathname !== "/api/resume-builder/funnel-events") {
      response = Response.json({ ok: false, message: "Local review: external actions disabled." }, { status: 401 });
    } else if (!response) {
      const pending = [];
      response = await worker.fetch(request, { DB, ASSETS: { fetch: asset } }, { waitUntil(promise) { pending.push(promise); }, passThroughOnException() {} });
      await Promise.allSettled(pending);
    }
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    outgoing.writeHead(500).end("Local review error");
  }
});
server.listen(Number(process.argv[2] || 5173), "127.0.0.1", () => console.log(`Local review: http://127.0.0.1:${server.address().port}`));
