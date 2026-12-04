import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { brandText } from "../app/brand-text";

test("brand copy colors the full HUSTL3 word while preserving other text", () => {
  assert.equal(renderToStaticMarkup(brandText("TRADE HUSTL3 · Join the HUSTL3.")),
    'TRADE <i class="brand-hustl3">HUSTL3</i> · Join the <i class="brand-hustl3">HUSTL3</i>.');
  assert.equal(renderToStaticMarkup(brandText("support@tradehustl3.com")), "support@tradehustl3.com");
  assert.equal(renderToStaticMarkup(brandText("Start your free preview")), "Start your free preview");
});
