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
const contentTypes = { ".mjs": "text/javascript", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".pdf": "application/pdf" };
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
    // Fictional, local-only one-page package. No customer session or live files.
    const sample = "/api/resume-builder/resumes/layout-sample";
    if (incoming.method === "GET" && url.pathname === sample) {
      response = Response.json({ ok: true, resume: {
        resumeId: "layout-sample", title: "HVAC Supervisor", trade: "HVAC & Refrigeration",
        status: "ready", theme: "plain", generationTrack: "lead", paid: false,
        runsUsed: 1, runsTotal: 4, correctionsRemaining: 0, downloads: null,
        previewUrl: sample + "/files/preview", bulletEditor: [],
        qualityScore: { total: 92, label: "Strong", issues: [], dimensions: {} },
        coverLetter: { included: true, available: true, generated: false, previewUrl: null,
          correctionsRemaining: 0, downloads: null, companyName: "", hiringManager: "", targetJobTitle: "HVAC Supervisor" },
      } });
    } else if (incoming.method === "GET" && url.pathname === sample + "/files/preview") {
      const { PDFDocument } = await import("pdf-lib");
      const pdf = await PDFDocument.create();
      const sheet = pdf.addPage([612, 792]);
      sheet.drawText("Jordan Smith", { x: 44, y: 735, size: 24 });
      sheet.drawText("HVAC Supervisor   /   Sample preview", { x: 44, y: 710, size: 13 });
      sheet.drawText("TECHNICAL & OPERATIONS COMPETENCIES", { x: 44, y: 656, size: 14 });
      sheet.drawText("HVAC diagnostics   /   Preventive maintenance   /   Crew scheduling", { x: 44, y: 628, size: 12 });
      sheet.drawText("CERTIFICATIONS", { x: 44, y: 584, size: 14 });
      sheet.drawText("HVAC Excellence", { x: 44, y: 558, size: 12 });
      response = new Response(await pdf.save(), { headers: { "Content-Type": "application/pdf" } });
    }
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
