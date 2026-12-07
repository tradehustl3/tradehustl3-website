import assert from "node:assert/strict";
import test from "node:test";
import { filterShopItems, SHOP_ITEMS, shopCategory, shopLinkRel } from "../app/shop/catalog";

test("store search combines category and search words across real offerings", () => {
  assert.deepEqual(filterShopItems("tools", "  HVAC  ").map((item) => item.id), ["hvac-tools"]);
  assert.deepEqual(filterShopItems("books", "workforce classroom").map((item) => item.id), ["teachers-guide"]);
  assert.deepEqual(filterShopItems("career", "cover letter").map((item) => item.id), ["resume-builder"]);
  assert.deepEqual(filterShopItems("books", "pliers"), []);
  assert.deepEqual(filterShopItems("all", "no-such-product-1234"), []);
  assert.equal(filterShopItems("all", "  ").length, SHOP_ITEMS.length);
});

test("unknown category URLs fall back to the complete store", () => {
  assert.equal(shopCategory("tools"), "tools");
  assert.equal(shopCategory("missing"), "all");
  assert.equal(shopCategory(undefined), "all");
});

test("retailer collections never invent inventory or tool prices", () => {
  const tools = filterShopItems("tools");
  assert.equal(tools.length, 7);
  for (const item of tools) {
    assert.equal(new URL(item.href).hostname, "www.homedepot.com");
    assert.equal(item.price, undefined);
    assert.match(item.delivery, /retailer fulfills/);
    assert.equal(Boolean(item.affiliate), false, "no affiliate enrollment or commission assumed");
  }
});

test("external purchase links protect the opener and identify approved affiliate links", () => {
  const external = SHOP_ITEMS.find((item) => item.category === "tools")!;
  assert.equal(shopLinkRel(external), "noopener noreferrer");
  assert.equal(shopLinkRel({ ...external, affiliate: true }), "noopener noreferrer sponsored");
  const resume = SHOP_ITEMS.find((item) => item.id === "resume-builder")!;
  assert.equal(resume.href, "/resume-builder/start");
  assert.equal(shopLinkRel(resume), undefined);
});

async function renderShop(path = "/shop") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", String(process.pid) + "-" + Date.now() + "-" + Math.random());
  const worker = (await import(workerUrl.href)).default;
  const response = await worker.fetch(new Request("https://tradehustl3.com" + path, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } }, { waitUntil() {}, passThroughOnException() {} });
  assert.equal(response.status, 200);
  return (await response.text()).replace(/<!-- -->/g, "");
}

test("public storefront renders real purchase paths, seller disclosures, and canonical metadata", async () => {
  const html = await renderShop();
  assert.match(html, /<link[^>]+rel="canonical"[^>]+href="https:\/\/tradehustl3\.com\/shop"/);
  for (const item of SHOP_ITEMS) {
    assert.ok(html.includes('data-shop-item="' + item.id + '"'), item.id + " is server rendered");
    assert.ok(html.includes('href="' + item.href.replaceAll("&", "&amp;") + '"'), item.id + " has its real destination");
  }
  assert.match(html, /The retailer sets prices, availability, shipping, and returns/);
  assert.doesNotMatch(html, /Add to cart|Only \d+ left|guaranteed|Affiliate link:/i);
});

test("tool-category deep links render the tool collection without book checkout buttons", async () => {
  const html = await renderShop("/shop?category=tools");
  const ids = [...html.matchAll(/data-shop-item="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(ids, filterShopItems("tools").map((item) => item.id));
  assert.doesNotMatch(html, /data-cta="shop-direct-ebook"|data-cta="shop-resume-builder"/);
});
