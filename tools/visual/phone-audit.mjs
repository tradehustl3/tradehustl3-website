// Phone audit for the local review server: real headless Chromium with phone
// screen sizes, touch input and phone user agents. Read-only (no form sends).
// Prints one "AUDIT {json}" line per page and width, plus small JPEG first
// screens as "SHOT <name> <part>/<parts> <base64>" lines so the evidence can be
// read from the job log as well as from the uploaded files.
// node tools/visual/phone-audit.mjs <local-url> <out-dir> [--strict]
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const [baseUrl, outDir, mode] = process.argv.slice(2);
assert.ok(["localhost", "127.0.0.1"].includes(new URL(baseUrl).hostname), "Only local review servers are permitted");
const strict = mode === "--strict";

const IPHONE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const ANDROID_UA = "Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
export const PHONES = [
  { name: "android-small", width: 320, height: 640, ua: ANDROID_UA, platform: "Android" },
  { name: "android", width: 360, height: 780, ua: ANDROID_UA, platform: "Android" },
  { name: "iphone", width: 390, height: 844, ua: IPHONE_UA, platform: "iPhone" },
  { name: "iphone-max", width: 430, height: 932, ua: IPHONE_UA, platform: "iPhone" },
];
const PAGES = ["/", "/book", "/book/sample", "/resume-builder/start", "/resume-builder/intake", "/resume-builder/hvac", "/resume-builder/automotive-diesel-fleet-maintenance", "/help", "/top-10-trades", "/tools", "/start-here", "/resources"];
const SHOT_WIDTHS = new Set([360]);

// Runs inside the page. Returns plain JSON.
const AUDIT = String.raw`(() => {
  const vw = innerWidth, vh = innerHeight;
  const visible = (el) => { const s = getComputedStyle(el); if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest('[hidden], [aria-hidden="true"], details:not([open]) > :not(summary), dialog:not([open])'); };
  const name = (el) => { const cls = [...el.classList].slice(0, 2).map(c => '.' + c.replace(/_[A-Za-z0-9]{5,}$/, '')).join(''); return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + cls; };
  const label = (el) => (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 50);
  const clipsX = (el) => { for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o !== 'visible') return true; } return false; };
  const all = [...document.body.querySelectorAll('*')];
  const overflow = [];
  for (const el of all) { const r = el.getBoundingClientRect(); if (r.width && (r.right > vw + 1 || r.left < -1) && visible(el) && !clipsX(el) && getComputedStyle(el).position !== 'fixed') overflow.push({ el: name(el), left: Math.round(r.left), right: Math.round(r.right), text: label(el) }); }
  const interactive = [...document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [tabindex="0"]')].filter(visible);
  const inlineLink = (el) => el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.parentElement && (el.parentElement.textContent || '').trim().length > (el.textContent || '').trim().length + 15;
  const targets = interactive.filter(el => !inlineLink(el) && !(el.tagName === 'INPUT' && ['checkbox', 'radio'].includes(el.type) && el.closest('label'))).map(el => { const r = el.getBoundingClientRect(); return { el: name(el), w: Math.round(r.width), h: Math.round(r.height), text: label(el) }; });
  const under44 = targets.filter(t => Math.min(t.w, t.h) < 44);
  const under24 = targets.filter(t => Math.min(t.w, t.h) < 24);
  const zoomInputs = [...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]), select, textarea')].map(el => ({ el: name(el), size: parseFloat(getComputedStyle(el).fontSize), text: label(el) })).filter(i => i.size < 16);
  const tiny = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) { const text = node.textContent.trim(); if (text.length < 3) continue; const el = node.parentElement; if (!el || el.closest('script, style, noscript, svg')) continue; const size = parseFloat(getComputedStyle(el).fontSize); if (size < 12 && visible(el)) tiny.push({ el: name(el), size, text: text.slice(0, 40) }); }
  const fixed = all.filter(el => ['fixed', 'sticky'].includes(getComputedStyle(el).position) && visible(el)).map(el => { const r = el.getBoundingClientRect(); return { el: name(el), pos: getComputedStyle(el).position, top: Math.round(r.top), h: Math.round(r.height), cover: Math.round(100 * Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)) * Math.min(r.width, vw) / (vw * vh)) }; });
  const h1 = document.querySelector('h1');
  const h1r = h1?.getBoundingClientRect();
  const main = document.querySelector('main') || document.body;
  const ctas = [...main.querySelectorAll('a[href], button')].filter(visible).filter(el => /primary|cta|start|buy/i.test(el.className + ' ' + (el.dataset.cta || '')));
  const firstCta = ctas[0]; const ctar = firstCta?.getBoundingClientRect();
  const imgs = [...document.images];
  const imgIssues = imgs.filter(visible).map(img => { const r = img.getBoundingClientRect(); return { src: (img.currentSrc || img.src).replace(location.origin, '').slice(0, 70), natural: img.naturalWidth, shown: Math.round(r.width), sized: img.hasAttribute('width') && img.hasAttribute('height'), lazy: img.loading, aboveFold: r.top < vh }; }).filter(i => !i.sized || i.natural > i.shown * 3.2 || (i.aboveFold === false && i.lazy !== 'lazy'));
  const bytes = {};
  for (const e of performance.getEntriesByType('resource')) { const k = e.initiatorType; bytes[k] = (bytes[k] || 0) + (e.encodedBodySize || e.transferSize || 0); }
  const animated = all.filter(el => { const s = getComputedStyle(el); return (s.animationName !== 'none' && parseFloat(s.animationDuration) > 0.01 && s.animationIterationCount !== '0') || parseFloat(s.transitionDuration) > 0.05 && s.transitionProperty.includes('transform'); }).map(name).slice(0, 8);
  return {
    viewportMeta: document.querySelector('meta[name=viewport]')?.content || null,
    scrollWidth: document.documentElement.scrollWidth, innerWidth: vw, screens: +(document.documentElement.scrollHeight / vh).toFixed(1),
    overflow: overflow.slice(0, 8), overflowCount: overflow.length,
    targets: targets.length, under44: under44.length, under24: under24.length, under24Samples: under24.slice(0, 8), under44Samples: under44.slice(0, 10),
    zoomInputs: zoomInputs.slice(0, 8), tinyTextCount: tiny.length, tinyText: tiny.slice(0, 8),
    fixed, h1: h1 ? { text: label(h1), top: Math.round(h1r.top), bottom: Math.round(h1r.bottom) } : null,
    firstCta: firstCta ? { text: label(firstCta), bottom: Math.round(ctar.bottom), aboveFold: ctar.bottom <= vh } : null,
    imgIssues: imgIssues.slice(0, 8), kb: Object.fromEntries(Object.entries(bytes).map(([k, v]) => [k, Math.round(v / 1024)])), animatedUnderReducedMotion: animated,
  };
})()`;

const profile = await mkdtemp(join(tmpdir(), "th3-phone-"));
const port = 9800 + Math.floor(Math.random() * 150);
const chrome = spawn(process.env.CHROME_BIN || "google-chrome", ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "about:blank"], { stdio: ["ignore", "ignore", "inherit"] });
let socket;
const results = [];
const problems = [];
// Guards fail the run whatever the mode: each one is a phone problem that was
// fixed and must not come back. Problems are the wider report, kept for review.
const guards = [];
const LAUNCHER = String.raw`(() => { const root = document.querySelector('[data-floating-help]'); const b = root?.querySelector('button'); if (!b) return null; const r = b.getBoundingClientRect(); if (!r.width) return null; return { gapBelow: Math.round(innerHeight - r.bottom), stickyShown: document.documentElement.dataset.mobileSticky === 'shown' }; })()`;
const FINGER_LINKS = String.raw`[...document.querySelectorAll('footer a[href], .policy-header nav a[href], .help-topics a[href]')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && getComputedStyle(el).visibility !== 'hidden'; }).map(el => ({ text: el.textContent.trim().slice(0, 30), h: Math.round(el.getBoundingClientRect().height) })).filter(x => x.h < 44)`;
// Link rows that were made finger-sized on phones (footers, help answers, source
// lists, book hero/schools links). Each must stay at least 44px tall.
// Hero covers on / and /book should stand as 3D books on phones (computed transform is a matrix3d).
const FLAT_COVERS = String.raw`[...document.querySelectorAll('[role="group"][aria-label^="The book and Teacher"] img')].filter(img => !getComputedStyle(img).transform.startsWith('matrix3d')).map(img => img.alt.slice(0, 30))`;
// Buttons, cards and guide rows that stand on a solid 3D edge on phones (a box-shadow
// layer with no blur that drops below the element), and product photos that stand at an
// angle. Lists anything visible that has gone flat.
const FLAT_PARTS = String.raw`(() => { const edged = el => getComputedStyle(el).boxShadow.split(/,(?![^(]*\))/).some(layer => { const [x, y, blur] = (layer.replace(/\([^)]*\)/g, '').match(/-?[\d.]+px/g) || []).map(parseFloat); return !layer.includes('inset') && blur === 0 && y >= 3; }); const seen = el => el.getBoundingClientRect().width > 0 && !(el.parentElement && el.parentElement.closest('details:not([open])')); const label = el => (el.textContent || el.getAttribute('alt') || el.className).trim().replace(/\s+/g, ' ').slice(0, 30); const flat = [...document.querySelectorAll('.thHome .btn.red, .thHome .careerHero .action .outline, .thHome .paths a, .thHome .work article, .thHome .resources a, .thHome .footrow, .home-resources-more > .home-extra, .book-hero .button-primary, .book-hero .button-secondary, .book-page .nav-cta-buy')].filter(seen).filter(el => !edged(el)).map(label); const level = [...document.querySelectorAll('.thHome .work .grid article img')].filter(seen).filter(img => !getComputedStyle(img).transform.startsWith('matrix3d')).map(label); return [...flat, ...level]; })()`;
// Start page: anything wider than the phone's screen (measured against screen.width,
// since an overflowing page widens innerWidth too, and caught even where a parent
// clips it), the verified email shown twice, and the help button covering text
// once the visitor has scrolled to the end of the card.
const START_PAGE = String.raw`(async () => {
  const label = el => (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : el.tagName.toLowerCase());
  const vw = screen.width || innerWidth; const wide = [...document.querySelectorAll('main *')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2 && (r.right > vw + 1 || r.left < -1); }).slice(0, 5).map(el => label(el) + ' ' + Math.round(el.getBoundingClientRect().right) + 'px');
  const ready = document.querySelector('.rb-account-ready');
  const email = ready ? [...ready.querySelectorAll('strong, small')].filter(el => el.getBoundingClientRect().width > 0 && el.textContent.includes('@')).length : 0;
  scrollTo(0, document.documentElement.scrollHeight);
  await new Promise(r => setTimeout(r, 450));
  const b = document.querySelector('[data-floating-help] button');
  const lr = b && b.getBoundingClientRect();
  const covered = !lr || !lr.width ? [] : [...document.querySelectorAll('.rb-start-card p, .rb-start-card li, .rb-start-card a, .rb-start-card button, .rb-start-card input, .rb-start-card strong')].filter(el => { if (el.closest('dialog')) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.right > lr.left + 2 && r.left < lr.right - 2 && r.bottom > lr.top + 2 && r.top < lr.bottom - 2; }).map(el => el.textContent.trim().replace(/\s+/g, ' ').slice(0, 30));
  scrollTo(0, 0);
  const img = document.querySelector('.rb-sample-open img');
  await img.decode();
  const box = img.getBoundingClientRect();
  const paper = { width: Math.round(box.width), height: Math.round(box.height), shadow: getComputedStyle(img).boxShadow !== 'none', left: box.left };
  return { paper, scrollWidth: document.documentElement.scrollWidth, wide, email, covered: [...new Set(covered)].slice(0, 4) };
})()`;
// A fictional signed-in visitor with a long address, served to the page by the
// browser itself: no server, account or email is touched.
const SIGNED_IN_USER = { user: { email: "marcus.reed.journeyman+hvac-field-crew@example-mechanical.com", fullName: null } };
// Guided intake: walked as a guest from the first question to the save panel, and
// shown to a fictional signed-in visitor. In each state it lists anything wider than
// the screen, tap targets under 44px (the step dots must be 44px tall and fill their
// share of the bar), a focus box drawn around the question heading, "Step N of 7"
// shown twice, cards and buttons that lost their 3D edge, and fields the sticky
// Back/Continue bar covers once they are focused (the top 44px, where the visitor
// types; a tall text box may run on under the bar).
const INTAKE = String.raw`(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const vw = screen.width || innerWidth;
  const seen = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[hidden]'); };
  const label = el => ((el.labels && el.labels[0] ? el.labels[0].textContent : '') || el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || (typeof el.className === 'string' ? el.className.split(' ')[0] : '') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 30);
  const wide = [...document.querySelectorAll('main *')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2 && (r.right > vw + 1 || r.left < -1); }).slice(0, 5).map(el => label(el) + ' ' + Math.round(el.getBoundingClientRect().right) + 'px');
  const small = [...document.querySelectorAll('.rb-header a[href], .rb-header button, .rb-wiz button, .rb-wiz input:not([type=checkbox]):not([type=radio]):not([type=file]), .rb-wiz select, .rb-wiz textarea')].filter(seen).filter(el => { const r = el.getBoundingClientRect(); return el.closest('.rb-wiz-dot') ? r.height < 44 : Math.min(r.width, r.height) < 44; }).slice(0, 6).map(el => { const r = el.getBoundingClientRect(); return label(el) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height); });
  const a = document.activeElement; const cs = a && a !== document.body ? getComputedStyle(a) : null;
  const focusBox = cs && /^H[1-3]$/.test(a.tagName) && cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 ? label(a) : null;
  const hit = el => /Step \d+ of \d+/.test(el.textContent);
  const stepText = [...document.querySelectorAll('.rb-wiz *')].filter(el => seen(el) && hit(el) && ![...el.children].some(hit)).length;
  const edged = el => getComputedStyle(el).boxShadow.split(/,(?![^(]*\))/).some(layer => { const [, y, blur] = (layer.replace(/\([^)]*\)/g, '').match(/-?[\d.]+px/g) || []).map(parseFloat); return !layer.includes('inset') && blur === 0 && y >= 3; });
  const flat = [...new Set([...document.querySelectorAll('.rb-wiz-main, .rb-wiz-progress, .rb-wiz-nav .rb-button:not(:disabled), .rb-trade-card, .rb-level-card, .rb-chip, .rb-save-progress, .rb-header .rb-exit')].filter(seen).filter(el => !edged(el)).map(el => (typeof el.className === 'string' && el.className.split(' ').find(c => c.startsWith('rb-'))) || el.tagName))];
  const nav = document.querySelector('.rb-wiz-nav');
  const fields = [...document.querySelectorAll('.rb-wiz-main input:not([type=checkbox]):not([type=radio]):not([type=file]), .rb-wiz-main textarea')].filter(seen);
  const hidden = [];
  if (nav && seen(nav) && getComputedStyle(nav).position === 'sticky') for (const f of fields) { scrollTo(0, 0); await wait(60); f.focus(); await wait(160); const n = nav.getBoundingClientRect(); const r = f.getBoundingClientRect(); if (r.top < n.bottom - 2 && Math.min(r.bottom, r.top + 44) > n.top + 2) hidden.push(label(f)); }
  if (fields.length) { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); scrollTo(0, 0); }
  return { scrollWidth: document.documentElement.scrollWidth, wide, small, focusBox, stepText, flat, hidden: hidden.slice(0, 4) };
})()`;
const FILL_TARGET_JOB = String.raw`(() => { const i = document.querySelector('.rb-wiz-step input'); if (!i) return false; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'HVAC Service Technician'); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`;
const CLEAR_STORAGE = "(localStorage.clear(), sessionStorage.clear(), true)";
const TAP_ROWS = String.raw`[...document.querySelectorAll('[data-th3-footer] nav a[href], [data-th3-footer] .rb-footer-links a[href], .help-links a[href], .book-hero-formats a[href], .book-schools-email a[href], ul[aria-label="BLS Occupational Outlook Handbook pages"] a[href]')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('details:not([open])'); }).map(el => ({ text: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 30), h: Math.round(el.getBoundingClientRect().height) })).filter(x => x.h < 44)`;
const HUB_ROW = String.raw`(() => { const links = [...document.querySelectorAll('nav[aria-label="Primary navigation"] a[href]:not([data-location="sticky_header"])')]; if (!links.length) return null; const tops = new Set(links.map(a => Math.round(a.getBoundingClientRect().top))); return { rows: tops.size, shortest: Math.min(...links.map(a => Math.round(a.getBoundingClientRect().height))) }; })()`;
try {
  let target;
  for (let attempt = 0; attempt < 300 && !target; attempt++) {
    try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((item) => item.type === "page"); } catch { /* starting */ }
    if (!target) await sleep(100);
  }
  assert.ok(target, "Chromium is available");
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let sequence = 0;
  const pending = new Map();
  const exceptions = [];
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id && pending.has(message.id)) { const item = pending.get(message.id); pending.delete(message.id); clearTimeout(item.timeout); if (message.error) item.reject(new Error(message.error.message)); else item.resolve(message.result); }
    if (message.method === "Fetch.requestPaused") send("Fetch.fulfillRequest", { requestId: message.params.requestId, responseCode: 200, responseHeaders: [{ name: "Content-Type", value: "application/json" }, { name: "Cache-Control", value: "no-store" }], body: Buffer.from(JSON.stringify(SIGNED_IN_USER)).toString("base64") }).catch(() => {});
    if (message.method === "Runtime.exceptionThrown") exceptions.push(message.params.exceptionDetails.exception?.description?.slice(0, 200) || message.params.exceptionDetails.text);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    const timeout = setTimeout(() => { pending.delete(id); reject(new Error(`${method} timed out`)); }, 30000);
    pending.set(id, { resolve, reject, timeout }); socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || "Browser evaluation failed");
    return result.result.value;
  };
  const waitFor = async (expression, tries = 80) => { for (let i = 0; i < tries; i++) { if (await evaluate(`Boolean(${expression})`)) return true; await sleep(100); } return false; };
  const navigate = async (path) => {
    await send("Page.navigate", { url: new URL(path, baseUrl).href });
    await waitFor(`document.readyState === 'complete'`, 150);
    await evaluate("document.fonts.ready.then(() => true)");
    await sleep(600);
  };
  const shot = async (name, fullPage = false) => {
    const size = await evaluate("({w: innerWidth, h: innerHeight, page: document.documentElement.scrollHeight})");
    const clip = fullPage ? { x: 0, y: 0, width: size.w, height: Math.min(size.page, 9000), scale: 0.5 } : undefined;
    const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: fullPage ? 40 : 55, captureBeyondViewport: fullPage, ...(clip ? { clip } : {}) });
    await writeFile(join(outDir, `${name}.jpg`), Buffer.from(data, "base64"));
    const parts = Math.ceil(data.length / 8000);
    for (let i = 0; i < parts; i++) console.log(`SHOT ${name} ${i + 1}/${parts} ${data.slice(i * 8000, (i + 1) * 8000)}`);
  };
  const touchSwipe = async (x1, y1, x2, y2) => {
    await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x1, y: y1 }] });
    for (let step = 1; step <= 8; step++) { await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x1 + (x2 - x1) * step / 8, y: y1 + (y2 - y1) * step / 8 }] }); await sleep(16); }
    await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await sleep(400);
  };

  await mkdir(outDir, { recursive: true });
  await send("Page.enable"); await send("Runtime.enable"); await send("Network.enable");
  await send("Network.setCacheDisabled", { cacheDisabled: true });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });

  const checkStartPage = (phone, state, result) => {
    const where = `${phone.width}px /resume-builder/start (${state})`;
    if (result.scrollWidth > phone.width + 1 || result.wide.length) guards.push(`${where} is wider than the screen: ${result.wide.join(", ") || `${result.scrollWidth}px`}`);
    const { paper } = result;
    console.log(where, paper);
    if (paper.width < Math.min(440, phone.width * (phone.width <= 720 ? 0.60 : 0.35)) || paper.height < paper.width || !paper.shadow)
      guards.push(`${where} sample too small or missing depth: ${JSON.stringify(paper)}`);
    if (phone.width > 720 && paper.left < phone.width * 0.45) guards.push(`${where} sample missing from right column`);
    if (result.email > 1) guards.push(`${where} shows the verified email ${result.email} times`);
    if (result.covered.length) guards.push(`${where} help button covers: ${result.covered.join(", ")}`);
  };

  const checkIntake = (phone, state, result) => {
    const where = `${phone.width}px /resume-builder/intake (${state})`;
    if (result.scrollWidth > phone.width + 1 || result.wide.length) guards.push(`${where} is wider than the screen: ${result.wide.join(", ") || `${result.scrollWidth}px`}`);
    if (result.small.length) guards.push(`${where} has tap targets under 44px: ${result.small.join(", ")}`);
    if (result.focusBox) guards.push(`${where} draws a focus box around the question "${result.focusBox}"`);
    if (result.stepText > 1) guards.push(`${where} shows "Step N of 7" ${result.stepText} times`);
    if (result.flat.length) guards.push(`${where} parts have no 3D edge: ${result.flat.join(", ")}`);
    if (result.hidden.length) guards.push(`${where} Back/Continue bar covers the focused field: ${result.hidden.join(", ")}`);
  };
  // Walks the intake as a guest up to the save panel (no email is entered and nothing
  // is sent), then loads it once more for a fictional signed-in visitor with no trade
  // chosen, so the builder has nothing to save.
  const auditIntake = async (phone) => {
    const shoot = phone.width === 360 || phone.width === 390;
    const run = async (state) => {
      await sleep(350);
      if (shoot) await shot(`intake-${state}-${phone.name}`);
      const result = await evaluate(INTAKE);
      console.log(`AUDIT ${JSON.stringify({ phone: phone.name, width: phone.width, path: `/resume-builder/intake#${state}`, ...result })}`);
      checkIntake(phone, state, result);
    };
    const next = async (pick, ready, state) => {
      if (pick) await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(pick)}); if (el) el.click(); return Boolean(el); })()`);
      await sleep(150);
      await evaluate("document.querySelector('.rb-wiz-nav .rb-button-primary')?.click()");
      if (await waitFor(ready)) return true;
      guards.push(`${phone.width}px /resume-builder/intake did not reach the ${state} step`);
      return false;
    };
    await evaluate(CLEAR_STORAGE);
    await navigate("/resume-builder/intake");
    if (!await waitFor("document.querySelector('.rb-trade-card')")) { guards.push(`${phone.width}px /resume-builder/intake did not load the first question`); return; }
    await run("trade");
    if (!await next(".rb-trade-card", "document.querySelector('.rb-level-card')", "experience")) return;
    await run("experience");
    if (!await next(".rb-level-card", "document.querySelector('.rb-chip')", "skills")) return;
    await run("skills");
    if (!await next(".rb-chip:not(.rb-chip-more)", "document.querySelector('.rb-wiz[data-step=\"3\"] .rb-wiz-step input')", "target job")) return;
    await run("target-job");
    await evaluate(FILL_TARGET_JOB);
    if (!await next(null, "document.querySelector('.rb-save-progress')", "save")) return;
    await run("save");
    await evaluate(CLEAR_STORAGE);
    await send("Fetch.enable", { patterns: [{ urlPattern: "*/api/resume-builder/me*", requestStage: "Request" }] });
    await navigate("/resume-builder/intake");
    if (await waitFor("document.querySelector('.rb-wiz label.rb-upload-zone')", 60)) await run("signed-in");
    else guards.push(`${phone.width}px /resume-builder/intake did not load for a signed-in visitor`);
    await send("Fetch.disable");
    await evaluate(CLEAR_STORAGE);
  };

  const auditStart = async (phone, path) => {
    assert.ok(await waitFor("document.querySelector('.rb-account-form button')?.disabled === false"), "Guest start view did not load");
    const startPage = await evaluate(START_PAGE);
    checkStartPage(phone, "signed out", startPage);
    await send("Fetch.enable", { patterns: [{ urlPattern: "*/api/resume-builder/me*", requestStage: "Request" }] });
    await navigate(path);
    assert.ok(await waitFor("document.querySelector('.rb-account-ready')", 60), "Verified start view did not load");
    const signedIn = await evaluate(START_PAGE);
    console.log(`AUDIT ${JSON.stringify({ phone: phone.name, width: phone.width, path: `${path}#signed-in`, ...signedIn })}`);
    checkStartPage(phone, "signed in", signedIn);
    await shot(`start-signed-in-${phone.name}`, true);
    await send("Fetch.disable");
  };

  for (const phone of PHONES) {
    await send("Emulation.setDeviceMetricsOverride", { width: phone.width, height: phone.height, deviceScaleFactor: 1, mobile: true, screenWidth: phone.width, screenHeight: phone.height });
    await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    await send("Emulation.setUserAgentOverride", { userAgent: phone.ua, platform: phone.platform });
    for (const path of PAGES) {
      exceptions.length = 0;
      await navigate(path);
      const audit = await evaluate(AUDIT);
      audit.exceptions = [...exceptions];
      const record = { phone: phone.name, width: phone.width, path, ...audit };
      results.push(record);
      console.log(`AUDIT ${JSON.stringify(record)}`);
      // Compare with the phone's own width: a page that overflows makes mobile Chrome
      // widen its layout viewport, so innerWidth grows with it and hides the problem.
      if (audit.scrollWidth > Math.min(audit.innerWidth, phone.width) + 1) problems.push(`${phone.width}px ${path} scrolls sideways (${audit.scrollWidth}px)`);
      if (audit.zoomInputs.length) guards.push(`${phone.width}px ${path} has input(s) under 16px that make iPhone zoom in: ${audit.zoomInputs.map((z) => z.el).join(", ")}`);
      const launcher = await evaluate(LAUNCHER);
      if (launcher && !launcher.stickyShown && launcher.gapBelow > 40) guards.push(`${phone.width}px ${path} help button floats ${launcher.gapBelow}px up over the page with no sticky button below it`);
      if (path === "/book" || path === "/help") {
        const short = await evaluate(FINGER_LINKS);
        if (short.length) guards.push(`${phone.width}px ${path} footer/menu links under 44px tall: ${short.map((x) => `${x.text} ${x.h}px`).join(", ")}`);
      }
      if (path === "/") {
        const row = await evaluate(HUB_ROW);
        if (row && (row.rows !== 1 || row.shortest < 44)) guards.push(`${phone.width}px homepage header links use ${row.rows} row(s), shortest ${row.shortest}px`);
      }
      // Under 24px fails WCAG 2.2 target size (links inside a sentence are exempt
      // and already left out of the count), so it always fails the run.
      if (audit.under24) guards.push(`${phone.width}px ${path} has ${audit.under24} tap target(s) under 24px: ${audit.under24Samples.map((t) => `${t.text} ${t.h}px`).join(", ")}`);
      const shortRows = await evaluate(TAP_ROWS);
      if (shortRows.length) guards.push(`${phone.width}px ${path} links under 44px tall: ${shortRows.map((x) => `${x.text} ${x.h}px`).join(", ")}`);
      const flatCovers = await evaluate(FLAT_COVERS);
      if (flatCovers.length) guards.push(`${phone.width}px ${path} book covers lost their 3D tilt: ${flatCovers.join(", ")}`);
      const flatParts = await evaluate(FLAT_PARTS);
      if (flatParts.length) guards.push(`${phone.width}px ${path} buttons or cards lost their 3D edge: ${flatParts.join(", ")}`);
      if (path === "/resume-builder/start") {
        await auditStart(phone, path);
        await navigate(path);
      }
      if (path === "/resume-builder/intake") { await auditIntake(phone); await navigate(path); }
      if (!audit.viewportMeta || !/width=device-width/.test(audit.viewportMeta)) problems.push(`${path} has no device-width viewport`);
      if (phone.width === 360 && SHOT_WIDTHS.has(360)) await shot(`first-${phone.name}${path.replace(/\//g, "_") || "_home"}`);
    }
  }

  // Exercise both sides of the start page breakpoint without applying phone-only rules to desktop.
  for (const width of [720, 721, 768, 1024, 1497]) {
    const device = { width, name: `start-${width}` };
    await send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width <= 720, screenWidth: width, screenHeight: 900 });
    await navigate("/resume-builder/start");
    await auditStart(device, "/resume-builder/start");
  }

  // Interaction checks on the most common phone size.
  const phone = PHONES[2];
  await send("Emulation.setDeviceMetricsOverride", { width: phone.width, height: phone.height, deviceScaleFactor: 1, mobile: true });
  await send("Emulation.setUserAgentOverride", { userAgent: phone.ua, platform: phone.platform });
  const interactions = {};
  await navigate("/");
  await shot("home-full-iphone", true);
  interactions.headerLinks = await evaluate(`[...document.querySelectorAll('header a[href], header button')].filter(el => el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== 'hidden').map(el => { const r = el.getBoundingClientRect(); return { text: (el.getAttribute('aria-label') || el.textContent).trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) }; })`);
  interactions.headerHeight = await evaluate(`Math.round(document.querySelector('header')?.getBoundingClientRect().height || 0)`);
  const menu = await evaluate(`(() => { const b = document.querySelector('header button[aria-expanded], header summary'); if (!b) return null; b.click(); return true; })()`);
  if (menu) { await sleep(400); interactions.menuOpen = await evaluate(`(() => { const links = [...document.querySelectorAll('header a[href]')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; }); return { visibleLinks: links.length, expanded: document.querySelector('header button[aria-expanded]')?.getAttribute('aria-expanded') }; })()`); await shot("home-menu-iphone"); }
  await navigate("/");
  const carousel = await evaluate(`(() => { const c = document.querySelector('[aria-roledescription="carousel"]'); if (!c) return null; const d = c.closest('details'); if (d) d.open = true; c.scrollIntoView({ block: 'center' }); return true; })()`);
  if (carousel) {
    await sleep(500);
    const box = await evaluate(`(() => { const c = document.querySelector('[aria-roledescription="carousel"]'); const v = c.querySelector('[class*=viewport], [class*=track], img')?.closest('div') || c; const r = v.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, label: c.querySelector('[aria-live]')?.textContent.trim().slice(0, 60) || '' }; })()`);
    await touchSwipe(box.x + box.w * 0.35, box.y, box.x - box.w * 0.35, box.y + 6);
    const afterSwipe = await evaluate(`document.querySelector('[aria-roledescription="carousel"] [aria-live]')?.textContent.trim().slice(0, 60) || ''`);
    const yBefore = await evaluate("scrollY");
    await send("Input.synthesizeScrollGesture", { x: Math.round(box.x), y: Math.round(box.y), yDistance: -300, gestureSourceType: "touch", speed: 1200 });
    await sleep(500);
    const yAfter = await evaluate("scrollY");
    interactions.carousel = { before: box.label, afterSwipe, swipeMoved: box.label !== afterSwipe, verticalScrollFromCarousel: yAfter - yBefore };
  }
  interactions.exceptions = [...exceptions];
  console.log(`INTERACTIONS ${JSON.stringify(interactions)}`);

  // Builder steps on a phone (guest, no server writes).
  await navigate("/resume-builder/start");
  await shot("start-iphone");
  await navigate("/resume-builder/intake");
  if (await waitFor("document.querySelector('.rb-trade-card')")) {
    await shot("intake-trade-iphone");
    await evaluate("document.querySelector('.rb-trade-card').click()"); await sleep(150);
    await evaluate("document.querySelector('.rb-wiz-nav .rb-button-primary')?.click()");
    if (await waitFor("document.querySelector('.rb-level-card')")) {
      await shot("intake-level-iphone");
      console.log(`AUDIT ${JSON.stringify({ phone: phone.name, width: phone.width, path: "/resume-builder/intake#level", ...(await evaluate(AUDIT)) })}`);
      await evaluate("document.querySelector('.rb-level-card').click()"); await sleep(150);
      await evaluate("document.querySelector('.rb-wiz-nav .rb-button-primary')?.click()");
      if (await waitFor("document.querySelector('.rb-chip')")) {
        await shot("intake-skills-iphone");
        const placement = await evaluate(`(() => { const intro = document.querySelector('.rb-wiz-intro'); const h = document.querySelector('.rb-wiz-step h1'); return { introShown: intro ? getComputedStyle(intro).display !== 'none' : false, questionTop: Math.round(h?.getBoundingClientRect().top ?? 9999) }; })()`);
        if (placement.introShown) guards.push("intake intro still repeats above the third question on a phone");
        if (placement.questionTop > phone.height * 0.45) guards.push(`intake question starts ${placement.questionTop}px down a ${phone.height}px phone screen`);
        console.log(`AUDIT ${JSON.stringify({ phone: phone.name, width: phone.width, path: "/resume-builder/intake#skills", ...(await evaluate(AUDIT)) })}`);
      }
    }
  }
  await navigate("/book");
  await shot("book-iphone");
  await navigate("/help");
  await shot("help-iphone");

  await writeFile(join(outDir, "phone-audit.json"), JSON.stringify({ results, interactions, problems, guards }, null, 2));
  console.log(`PROBLEMS ${problems.length}`);
  for (const p of problems) console.log(`PROBLEM ${p}`);
  console.log(`GUARDS ${guards.length}`);
  for (const g of guards) console.log(`GUARD ${g}`);
  assert.equal(guards.length, 0, `Phone guards failed:\n${guards.join("\n")}`);
  if (strict) assert.equal(problems.length, 0, problems.join("\n"));
} finally {
  socket?.close(); chrome.kill();
  await sleep(200);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
