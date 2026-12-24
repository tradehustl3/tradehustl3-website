// Real Chromium tests against the local review server only. No production writes.
// node tools/visual/resume-conversion-check.mjs <local-url> <out-dir> [--before]
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const [baseUrl, outDir, mode] = process.argv.slice(2);
assert.ok(["localhost", "127.0.0.1"].includes(new URL(baseUrl).hostname), "Only local review servers are permitted");
const before = mode === "--before";
const profile = await mkdtemp(join(tmpdir(), "th3-conversion-"));
const port = 9400 + Math.floor(Math.random() * 400);
const chrome = spawn(process.env.CHROME_BIN || "google-chrome", ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "about:blank"], { stdio: ["ignore", "ignore", "inherit"] });
let socket;
let captureFailure;
const checks = [];
try {
  let target;
  for (let attempt = 0; attempt < 300; attempt++) {
    try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((item) => item.type === "page"); } catch { /* starting */ }
    if (target) break;
    if (chrome.exitCode !== null) throw new Error("Chromium did not start");
    await sleep(100);
  }
  assert.ok(target, "Chromium is available");
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let sequence = 0;
  const pending = new Map();
  const writes = [];
  const exceptions = [];
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id && pending.has(message.id)) {
      const item = pending.get(message.id); pending.delete(message.id); clearTimeout(item.timeout);
      if (message.error) item.reject(new Error(message.error.message)); else item.resolve(message.result);
    }
    if (message.method === "Network.responseReceived" && /pdf|layout-sample/.test(message.params.response.url)) {
      const { url, status, mimeType } = message.params.response;
      console.log("Local preview asset", new URL(url).pathname, status, mimeType);
    }
    if (message.method === "Network.requestWillBeSent") {
      const request = message.params.request;
      if (request.url.startsWith(baseUrl) && request.url.includes("/api/") && request.method !== "GET") writes.push(request);
    }
    if (message.method === "Runtime.exceptionThrown") exceptions.push(message.params.exceptionDetails.text);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    const timeout = setTimeout(() => { pending.delete(id); reject(new Error(`${method} timed out`)); }, 20000);
    pending.set(id, { resolve, reject, timeout }); socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || "Browser evaluation failed");
    return result.result.value;
  };
  const waitFor = async (expression) => {
    for (let attempt = 0; attempt < 120; attempt++) { if (await evaluate(`Boolean(${expression})`)) return; await sleep(100); }
    throw new Error(`UI did not become ready: ${expression}`);
  };
  const navigate = async (path) => {
    await send("Page.navigate", { url: new URL(path, baseUrl).href });
    await waitFor(`location.pathname === ${JSON.stringify(new URL(path, baseUrl).pathname)} && document.readyState === 'complete'`);
    await evaluate("document.fonts.ready.then(() => true)");
    await sleep(500);
  };
  const screenshot = async (name, fullPage = false) => {
    const viewport = await evaluate("({width: innerWidth, height: innerHeight, pageHeight: document.documentElement.scrollHeight})");
    const { data } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: fullPage, ...(fullPage ? { clip: { x: 0, y: 0, width: viewport.width, height: Math.min(viewport.pageHeight, 16000), scale: 1 } } : {}) });
    await writeFile(join(outDir, `${name}.png`), Buffer.from(data, "base64"));
  };
  const check = (name, value) => { assert.ok(value, name); checks.push(name); console.log(`PASS ${name}`); };
  captureFailure = async () => {
    await screenshot("failure");
    await writeFile(join(outDir, "failure.json"), JSON.stringify({ url: await evaluate("location.href"), text: await evaluate("document.body.innerText"), exceptions, checks }, null, 2));
  };
  await mkdir(outDir, { recursive: true });
  await send("Page.enable"); await send("Runtime.enable"); await send("Network.enable");
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });

  if (!before) {
    for (const width of [320, 390, 412, 1440]) {
      await send("Emulation.setDeviceMetricsOverride", { width, height: width > 720 ? 900 : 844, deviceScaleFactor: 1, mobile: width <= 720 });
      await navigate("/resume-builder/review?resume_id=layout-sample");
      await waitFor(`document.querySelector('.rb-preview-panel canvas[data-drawn="true"]')`);
      await screenshot(`resume-review-${width}`);
      const bounds = await evaluate(`document.querySelector('.rb-preview-panel canvas').getBoundingClientRect().toJSON()`);
      console.log("Review sheet", width, bounds);
      check(`${width}px first resume sheet visible and fitted`, bounds.top >= 0 && bounds.top < 690 && bounds.width > 0 && bounds.left >= 0 && bounds.right <= width + 1);
      check(`${width}px review fits viewport`, await evaluate("document.documentElement.scrollWidth <= innerWidth + 1"));
      check(`${width}px single page keeps zoom without redundant page arrows`, await evaluate(`document.querySelectorAll('.rb-pdf-controls button').length === 3`));
      await evaluate(`document.querySelector('.rb-review-jumps a').click()`);
      await waitFor(`location.hash === '#review-settings'`);
      await evaluate(`document.querySelector('.rb-adjust summary').click()`);
      check(`${width}px customization opens without overflow`, await evaluate("document.querySelector('.rb-adjust').open && document.documentElement.scrollWidth <= innerWidth + 1"));
    }
  }

  for (const width of [320, 360, 390, 430, 1440]) {
    await send("Emulation.setDeviceMetricsOverride", { width, height: width > 720 ? 900 : 844, deviceScaleFactor: 1, mobile: width <= 720 });
    await navigate("/");
    await screenshot(`home-${width}`);
    if (width === 390) await screenshot("home-mobile-full", true);
    if (!before) {
      check(`${width}px homepage has no horizontal overflow`, await evaluate("document.documentElement.scrollWidth <= innerWidth + 1"));
      // Both sit in closed Resources expanders, so compare page order, not position.
      check(`${width}px book and Teacher's Guide precede the resume offer`, await evaluate(`(() => { const covers = document.querySelector('[aria-label="The book and Teacher’s Guide"]'); const offer = document.querySelector('#opportunity'); return !!covers && !!offer && covers.querySelectorAll('img').length === 2 && !!(covers.compareDocumentPosition(offer) & Node.DOCUMENT_POSITION_FOLLOWING); })()`));
      check(`${width}px Resume Builder navigation is visible`, await evaluate(`(() => { const link = document.querySelector('header a[href="/resume-builder/start"]'); const r = link?.getBoundingClientRect(); return r && r.width > 0 && r.left >= 0 && r.right <= innerWidth; })()`));
      if (width <= 720) {
        check(`${width}px sticky starts hidden and unfocusable`, await evaluate(`(() => { const el = document.querySelector('[data-location="mobile_sticky"]'); return getComputedStyle(el).display === 'none' && el.tabIndex === -1; })()`));
        let shown = 0;
        const max = await evaluate("document.documentElement.scrollHeight - innerHeight");
        for (let y = 0; y <= max; y += 160) {
          await evaluate(`scrollTo(0, ${y})`); await sleep(45);
          const state = await evaluate(`(() => { const sticky = document.querySelector('[data-location="mobile_sticky"]'); if (getComputedStyle(sticky).display === 'none') return {shown: false, overlap: false}; const a = sticky.getBoundingClientRect(); const overlap = [...document.querySelectorAll('a[href], button, input, textarea, select, summary')].some(el => { if (el === sticky || el.closest('[aria-hidden="true"], [hidden]')) return false; const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; }); return {shown: true, overlap}; })()`);
          check(`${width}px sticky does not cover a control at scroll ${y}`, !state.overlap);
          if (state.shown) shown++;
        }
        check(`${width}px sticky appears for organic visitors`, shown > 0);
        await evaluate("scrollTo(0,0)"); await sleep(100);
        check(`${width}px sticky hides after jumping back to top`, await evaluate("getComputedStyle(document.querySelector('[data-location=mobile_sticky]')).display === 'none'"));
      }
      if (width === 1440) {
        // Both header targets sit inside closed Resources expanders; the click
        // must open the expander and land on the content, not a dead jump.
        await evaluate(`document.querySelector('header a[href="#trade-guides"]').click()`);
        await waitFor(`document.getElementById('trade-guides')?.closest('details')?.open`);
        await sleep(300);
        check("header Find Your Lane opens the trades section on screen", await evaluate(`(() => { const r = document.getElementById('find-your-lane-title').getBoundingClientRect(); return r.height > 0 && r.top >= -2 && r.top < innerHeight; })()`));
        await navigate("/");
        await evaluate(`document.querySelector('header a[href="#book-preview"]').click()`);
        await waitFor(`document.activeElement?.matches('#book-preview input[type=email]')`);
        check("header Free book sample opens the sample and focuses its email box", await evaluate(`document.getElementById('book-preview').closest('details').open && document.activeElement.getBoundingClientRect().height > 0`));
      }
    }
    await navigate("/resume-builder/start");
    // Require both styles and hydration, including completion of the account
    // lookup, so an unstyled SSR page can never masquerade as visual evidence.
    const layout = width <= 720 ? ".rb-start-value-row" : ".rb-start-card";
    await waitFor(`getComputedStyle(document.querySelector('${layout}')).display === 'grid'`);
    await waitFor("document.querySelector('.rb-account-form button')?.disabled === false");
    await screenshot(`start-${width}`);
    if (!before) {
      check(`${width}px start page has no horizontal overflow`, await evaluate("document.documentElement.scrollWidth <= innerWidth + 1"));
      check(`${width}px guest CTA precedes sample and email in keyboard order`, await evaluate(`(() => { const guest = document.querySelector('[data-cta="resume-builder-guest-start"]'); const sample = document.querySelector('.rb-sample-open'); const email = document.querySelector('input[type=email]'); return !!(guest.compareDocumentPosition(sample) & Node.DOCUMENT_POSITION_FOLLOWING) && !!(sample.compareDocumentPosition(email) & Node.DOCUMENT_POSITION_FOLLOWING); })()`));
      if (width <= 720) check(`${width}px guest start is above the fold`, await evaluate("document.querySelector('.rb-guest-start a').getBoundingClientRect().bottom < innerHeight"));
      await evaluate("document.querySelector('.rb-sample-open').focus(); document.querySelector('.rb-sample-open').click()");
      await waitFor("document.querySelector('dialog').open");
      check(`${width}px sample text is readable and contained`, await evaluate("getComputedStyle(document.querySelector('.rb-sample-readable p')).fontSize === '16px' && document.querySelector('dialog').scrollWidth <= document.querySelector('dialog').clientWidth + 1"));
      if (width === 390) await screenshot("sample-expanded-mobile");
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
      await waitFor("!document.querySelector('dialog').open");
      check(`${width}px sample closes with Escape and restores focus`, await evaluate("document.activeElement.matches('.rb-sample-open')"));
    }
  }
  if (!before) {
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await navigate("/resume-builder/intake");
    await waitFor("document.querySelector('.rb-start-upload button')");
    await screenshot("guest-intake-mobile");
    await evaluate("document.querySelector('.rb-start-upload .rb-sample-open').focus(); document.activeElement.click()");
    await waitFor("document.querySelector('.rb-sample-dialog').open");
    check("intake sample fits the phone", await evaluate("document.documentElement.scrollWidth <= innerWidth + 1 && document.querySelector('.rb-sample-dialog').scrollWidth <= document.querySelector('.rb-sample-dialog').clientWidth + 1"));
    await evaluate("document.querySelector('.rb-sample-dialog-heading button').click()");
    await waitFor("!document.querySelector('.rb-sample-dialog').open");
    check("closing the intake sample restores focus", await evaluate("document.activeElement.matches('.rb-sample-open')"));
    check("guest Account never shows completed", await evaluate("document.querySelector('.rb-steps li').classList.contains('rb-step-pending')"));
    check("guest has scratch before upload and no file/contact controls", await evaluate(`(() => { const buttons = [...document.querySelectorAll('.rb-start-upload button')].map(el => el.textContent.trim()); return buttons[0] === 'Start from scratch' && buttons[1] === 'Save and upload resume' && !document.querySelector('input[type=file], input[autocomplete=name]'); })()`));
    await evaluate("document.querySelector('.rb-trade-card').click()"); await sleep(100);
    await evaluate("document.querySelector('.rb-wiz-nav .rb-button-primary').click()");
    await waitFor("document.querySelector('.rb-level-card')");
    await evaluate("document.querySelector('.rb-level-card').click()"); await sleep(100);
    await evaluate("document.querySelector('.rb-wiz-nav .rb-button-primary').click()");
    await waitFor("document.querySelector('.rb-chip')");
    check("phones show one progress bar, labelled with the stage", await evaluate("getComputedStyle(document.querySelector('.rb-steps-bar')).display === 'none' && document.querySelector('.rb-wiz-progress-head').textContent.includes('Experience · ') && document.querySelector('.rb-wiz-progress-head').textContent.includes('Step 3 of 7')"));
    check("question comes before tips and What you get", await evaluate("document.querySelector('.rb-wiz-side').getBoundingClientRect().top > document.querySelector('.rb-wiz-step h1').getBoundingClientRect().top && getComputedStyle(document.querySelector('.rb-value-rail ul')).display === 'none'"));
    check("skills step opens with 10-15 chips and no duplicates", await evaluate("(() => { const chips = [...document.querySelectorAll('.rb-chip:not(.rb-chip-more)')].map(el => el.textContent.trim().toLowerCase()); return chips.length >= 10 && chips.length <= 15 && new Set(chips).size === chips.length; })()"));
    await evaluate(`(() => { const input = document.querySelector('.rb-skill-search input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'forklift'); input.dispatchEvent(new Event('input',{bubbles:true})); })()`);
    await sleep(150);
    check("skill search finds Forklift once", await evaluate("[...document.querySelectorAll('.rb-chip')].filter(el => /forklift/i.test(el.textContent)).length === 1"));
    await evaluate(`(() => { const input = document.querySelector('.rb-skill-search input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,''); input.dispatchEvent(new Event('input',{bubbles:true})); })()`);
    await sleep(150);
    await screenshot("guest-skills-mobile");
    await evaluate("document.querySelector('.rb-chip').click()"); await sleep(100);
    await evaluate("document.querySelector('.rb-wiz-nav .rb-button-primary').click()");
    await waitFor("document.querySelector('h1[tabindex]')?.textContent.includes('What job')");
    await evaluate(`(() => { const input = document.querySelector('.rb-field-grid input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'HVAC Apprentice'); input.dispatchEvent(new Event('input',{bubbles:true})); })()`);
    await sleep(100);
    await screenshot("guest-target-mobile");
    await evaluate("document.querySelector('.rb-wiz-nav .rb-button-primary').click()");
    await waitFor("document.querySelector('#save-progress-title')");
    check("verification is requested after target position, before work history", await evaluate("!!document.querySelector('input[type=email]') && !document.querySelector('input[autocomplete=name]')"));
    await sleep(800);
    const savePanel = await evaluate("(() => { const r = document.querySelector('.rb-save-progress').getBoundingClientRect(); return { hidden: document.querySelector('.rb-wiz-step').hidden, top: Math.round(r.top), height: Math.round(r.height), innerHeight, scrollY: Math.round(scrollY), pageHeight: document.documentElement.scrollHeight }; })()");
    console.log(`SAVE_PANEL ${JSON.stringify(savePanel)}`);
    check("save panel replaces the questions and is in view", savePanel.hidden && savePanel.top >= 0 && savePanel.top < savePanel.innerHeight * 0.5);
    check("no Continue while the save panel is open", await evaluate("!document.querySelector('.rb-wiz-nav .rb-button-primary')"));
    check("guest intake makes no server draft, upload, AI or checkout writes", writes.every(request => request.url.includes("/funnel-events")));
    await screenshot("guest-verification-mobile");
    await evaluate("document.querySelector('.rb-wiz-nav .rb-button-ghost').click()"); await sleep(150);
    check("Back closes the save panel and keeps the answers", await evaluate("!document.querySelector('#save-progress-title') && document.querySelector('.rb-field-grid input').value === 'HVAC Apprentice' && !!document.querySelector('.rb-wiz-nav .rb-button-primary')"));
    // Older /?trade= links land on the trade's own page with that trade kept.
    await send("Page.navigate", { url: new URL("/?trade=diesel-mechanic&utm_source=review#resume-start", baseUrl).href });
    await waitFor("location.pathname === '/resume-builder/automotive-diesel-fleet-maintenance' && document.readyState === 'complete'");
    check("an older trade link opens that trade's page and keeps campaign parameters", await evaluate("location.search === '?utm_source=review' && document.querySelectorAll('#resume-start').length === 1"));
    for (const width of [390, 1440]) {
      await send("Emulation.setDeviceMetricsOverride", { width, height: width > 720 ? 900 : 844, deviceScaleFactor: 1, mobile: width <= 720 });
      for (const trade of ["automotive-diesel-fleet-maintenance", "hvac", "plumbing", "electrician"]) {
        await navigate(`/resume-builder/${trade}`);
        check(`${width}px ${trade} page has no horizontal overflow`, await evaluate("document.documentElement.scrollWidth <= innerWidth + 1"));
        await screenshot(`trade-${trade}-${width}`, true);
      }
    }
    await navigate("/resume-builder/automotive-diesel-fleet-maintenance");
    await evaluate("document.querySelector('[data-location=automotive_diesel_hero]').click()");
    await waitFor("location.pathname === '/resume-builder/intake' && document.querySelector('[role=radio][aria-checked=true], input[type=radio]:checked')");
    check("the diesel page opens the builder with diesel chosen, even with saved HVAC answers", await evaluate("/Automotive, Diesel/.test((document.querySelector('[role=radio][aria-checked=true]') || document.querySelector('input[type=radio]:checked').closest('label')).textContent)"));
    check("no uncaught browser exceptions", exceptions.length === 0);
  } else {
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await navigate("/resume-builder/intake");
    await waitFor("document.querySelector('.rb-start-upload button')");
    await screenshot("guest-intake-mobile");
  }
  await writeFile(join(outDir, "results.json"), JSON.stringify({ before, checks: checks.length, passed: true, writes: writes.map(request => new URL(request.url).pathname), exceptions }, null, 2));
} catch (error) {
  await captureFailure?.().catch(() => {});
  throw error;
} finally {
  socket?.close(); chrome.kill();
  await sleep(200);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
