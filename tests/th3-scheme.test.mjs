import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../app/th3-scheme.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

// Top-level selector lists, with @media/@supports wrappers looked through.
function selectors(source) {
  const found = [];
  let depth = 0;
  let buffer = "";
  for (const char of source) {
    if (char === "{") {
      const head = buffer.trim();
      if (!head.startsWith("@")) found.push(head);
      buffer = "";
      depth += 1;
    } else if (char === "}") {
      buffer = "";
      depth -= 1;
    } else if (char === ";") {
      buffer = "";
    } else {
      buffer += char;
    }
  }
  assert.equal(depth, 0, "braces balance");
  return found;
}

// Split a selector list on commas that are not inside :is(...) or similar.
function splitTopLevel(group) {
  const parts = [];
  let depth = 0;
  let current = "";
  for (const char of group) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  parts.push(current.trim());
  return parts;
}

test("TH3-Scheme starter scopes every rule under .th3, so loading it cannot restyle other pages", () => {
  const list = selectors(css);
  assert.ok(list.length > 20, "starter has rules");
  for (const group of list) {
    for (const selector of splitTopLevel(group)) {
      assert.match(selector, /^\.th3(?=$|[\s.:[>+~])/, `unscoped selector: ${selector}`);
    }
  }
});

test("TH3-Scheme starter carries the scaffold's tokens and component classes", () => {
  for (const color of ["#071f40", "#0a2443", "#df2228", "#ffc756", "#f1f6fb", "#fb3b3e", "#cd101c", "#850819", "#c1202d", "#1157a8", "#08675e", "#8c4800"]) {
    assert.ok(css.toLowerCase().includes(color), `color ${color}`);
  }
  for (const value of ["1140px", "92%", "14px", "12px", "240ms", "320ms", "900px"]) assert.ok(css.includes(value), `layout value ${value}`);
  assert.match(css, /var\(--font-home-display\)/, "Barlow Condensed display font");
  assert.match(css, /var\(--home-manrope\)/, "Manrope UI font");
  for (const name of ["container", "banner", "headline", "button", "primary", "choices", "card", "hire", "learn", "certify", "tools"]) {
    assert.match(css, new RegExp(`\\.th3[^{]*\\.${name}\\b`), `.${name}`);
  }
  assert.match(css, /prefers-reduced-motion/, "motion respects reduced-motion settings");
});

test("the homepage footer uses Manrope in normal case over the global monospace footer", () => {
  const polish = readFileSync(new URL("../app/home-footer-polish.module.css", import.meta.url), "utf8");
  const rule = polish.slice(polish.indexOf(".footerPolish.footerPolish {"));
  assert.match(rule, /font-family:\s*var\(--home-manrope\)/);
  assert.match(rule, /text-transform:\s*none/);
});
