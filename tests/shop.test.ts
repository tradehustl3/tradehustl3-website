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

test("tool collections lead to our guides without unpaid retailer traffic or tool prices", () => {
  const tools = filterShopItems("tools");
  assert.equal(tools.length, 7);
  for (const item of tools) {
    assert.equal(item.href, "/tools#" + item.id);
    assert.equal(item.price, undefined);
    assert.match(item.delivery, /tool purchases are not available yet/);
    assert.equal(Boolean(item.affiliate), false, "no affiliate enrollment or commission assumed");
  }
});

test("external purchase links protect the opener and identify approved affiliate links", () => {
  const external = SHOP_ITEMS.find((item) => item.id === "trade-hustl3-paperback")!;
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
  assert.match(html, /Tool purchases are not available yet/);
  assert.match(html, /href="\/affiliate-disclosure"/);
  assert.doesNotMatch(html, /homedepot\.com|Browse at The Home Depot/);
  assert.doesNotMatch(html, /Add to cart|Only \d+ left|guaranteed|Affiliate link:/i);
});

test("tool-category deep links render the tool collection without book checkout buttons", async () => {
  const html = await renderShop("/shop?category=tools");
  const ids = [...html.matchAll(/data-shop-item="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(ids, filterShopItems("tools").map((item) => item.id));
  assert.doesNotMatch(html, /data-cta="shop-direct-ebook"|data-cta="shop-resume-builder"/);
});


test("tools page has usable trade checklists, matching anchors, and an upfront disclosure", async () => {
  const html = await renderShop("/tools");
  const ids = [...html.matchAll(/data-tool-guide="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(ids, filterShopItems("tools").map((item) => item.id));
  for (const id of ids) {
    assert.ok(html.includes('id="' + id + '"'), id + " has a section");
    assert.ok(html.includes('href="#' + id + '"'), id + " has a jump link");
  }
  assert.ok(html.indexOf('href="/affiliate-disclosure"') < html.indexOf('id="tool-guides"'));
  assert.match(html, /rel="canonical"[^>]+href="https:\/\/tradehustl3\.com\/tools"/);
  assert.doesNotMatch(html, /homedepot\.com|Add to cart/);
});

test("affiliate disclosure accurately distinguishes planned links and our own products", async () => {
  const html = await renderShop("/affiliate-disclosure");
  assert.match(html, /rel="canonical"[^>]+href="https:\/\/tradehustl3\.com\/affiliate-disclosure"/);
  assert.match(html, /Last updated December 7, 2026/);
  assert.match(html, /does not contain commission-earning tool shopping links/);
  assert.match(html, /may earn a commission if you click a link and make a qualifying purchase/);
  assert.match(html, /Book royalties and our direct product sales are separate/);
  assert.match(html, /href="\/tools"/);
  assert.match(html, /href="\/privacy"/);
  const home = await renderShop("/");
  const footer = home.slice(home.indexOf("<footer"), home.indexOf("</footer>"));
  assert.match(footer, /href="\/affiliate-disclosure"/);
});
