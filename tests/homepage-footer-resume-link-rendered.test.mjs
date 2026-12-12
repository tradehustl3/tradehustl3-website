import assert from "node:assert/strict";
import test from "node:test";

async function renderHome(pathname = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-${Math.random()}`);
  const worker = (await import(workerUrl.href)).default;
  const response = await worker.fetch(
    new Request(`http://localhost${pathname}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
  assert.equal(response.status, 200);
  return (await response.text()).replace(/<!-- -->/g, "");
}

const footerNav = (html) => {
  const match = html.match(/<nav aria-label="Footer links">([\s\S]*?)<\/nav>/);
  assert.ok(match, "footer links render");
  return match[1];
};

test("hub footer Resume Builder link goes to the builder start page", async () => {
  const nav = footerNav(await renderHome("/"));
  assert.match(nav, /<a[^>]*href="\/resume-builder\/start"[^>]*>Resume Builder<\/a>/);
  assert.doesNotMatch(nav, /href="#resume-start"/);
});

test("campaign footer Resume Builder link keeps the visible on-page start point", async () => {
  const html = await renderHome("/?trade=hvac");
  assert.match(footerNav(html), /<a[^>]*href="#resume-start"[^>]*>Resume Builder<\/a>/);
  assert.match(html, /id="resume-start"/);
});
