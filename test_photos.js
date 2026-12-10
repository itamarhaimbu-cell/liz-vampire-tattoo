// Checks for the photos and the maps on every page except /laser/ (which has its own suite, test_laser.js).
// Chromium + WebKit at 320 / 390 / 768 / 1024 / 1440 / 2560 px.
//
//   node server.js 4173            (in another terminal)
//   node test_photos.js            (SITE_URL=http://localhost:PORT/ for another port)
//
// Needs Playwright and axe-core (see test_laser.js for NODE_PATH). Google's tags are answered locally with 204, so no
// real analytics hit or Ads conversion is ever sent. CHROMIUM_CHANNEL=msedge runs the Chromium pass in the installed
// Edge. BROWSERS=chromium or webkit runs one engine. PAGES=/,/tattoos/ runs some pages. ONLY=pages, sharp or speed runs
// one part. VERBOSE=1 prints the passing checks too.
const { chromium, webkit } = require('playwright');
const fs = require('fs');

const BASE = (process.env.SITE_URL || 'http://localhost:4173/').replace(/\/$/, '');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const GOOGLE = /googletagmanager\.com|google-analytics\.com|doubleclick\.net|googleadservices\.com|google\.com\/(pagead|ccm|ads)|googlesyndication\.com/;
const PAGES = process.env.PAGES ? process.env.PAGES.split(',') : ['/', '/tattoos/', '/realism/', '/black-and-white/', '/color/', '/cover-up/', '/prices/', '/aftercare/', '/piercing/', '/accessibility.html', '/privacy.html', '/terms.html'];
const WITH_MAP = { '/': '.map-wrap img', '/tattoos/': '.lp-map img' };
const WIDTHS = [
  { w: 320, h: 568, phone: true }, { w: 390, h: 844, phone: true }, { w: 768, h: 1024, phone: true },
  { w: 1024, h: 768 }, { w: 1440, h: 900 }, { w: 2560, h: 1440 },
];
const SHARP = [WIDTHS[1], WIDTHS[4], WIDTHS[5]];   // 390, 1440 and 2560 px, each at 1x, 2x and 3x
const SPEED = ['/', '/tattoos/', '/realism/'];

let pass = 0, fail = 0;
const failures = [];
function check(name, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(name + (detail ? '  — ' + detail : '')); }
  if (!ok || process.env.VERBOSE) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail && !ok ? '  — ' + detail : ''));
}

async function open(browser, url, size, dpr) {
  const ctx = await browser.newContext({
    locale: 'he-IL', viewport: { width: size.w, height: size.h }, deviceScaleFactor: dpr || 1,
    isMobile: !!size.phone && browser.browserType().name() === 'chromium', hasTouch: !!size.phone,
  });
  await ctx.addInitScript('window.__studioNow = ' + Date.UTC(2026, 9, 6, 20, 0) + ';');   // Tue 23:00, closed
  await ctx.addInitScript(() => { try { localStorage.setItem('lv-cookies-ok', '1'); } catch (e) {} });
  const log = { errors: [], failed: [], other: [] };
  await ctx.route(GOOGLE, (r) => r.fulfill({ status: 204, body: '' }).catch(() => {}));
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') log.errors.push(m.text()); });
  page.on('pageerror', (e) => log.errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => { if (!GOOGLE.test(r.url()) && !/\.mp4/.test(r.url())) log.failed.push(r.url() + ' ' + (r.failure() || {}).errorText); });
  page.on('response', (r) => { if (r.status() >= 400) log.failed.push(r.url() + ' ' + r.status()); });
  // anything that is not this site, its fonts or the stubbed Google tags
  page.on('request', (r) => { const u = r.url(); if (u.indexOf(BASE) !== 0 && !/^(data|blob):|fonts\.(googleapis|gstatic)\.com/.test(u) && !GOOGLE.test(u)) log.other.push(u); });
  await page.goto(BASE + url, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  return { ctx, page, log };
}

// Scroll the whole page so lazy pictures load, then return to the top.
async function walk(page) {
  await page.evaluate(async () => {
    const more = document.querySelector('.gallery-more'); if (more && more.offsetParent) more.click();
    const step = Math.round(innerHeight * 0.7);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 90)); }
    scrollTo(0, document.documentElement.scrollHeight); await new Promise((r) => setTimeout(r, 300));
    // the studio strip scrolls sideways on phones: bring each frame in so its lazy photo loads
    const track = document.querySelector('.strip-track');
    if (track && track.scrollWidth > track.clientWidth + 4) { for (const f of track.querySelectorAll('.sframe')) { f.scrollIntoView({ inline: 'center', block: 'nearest' }); await new Promise((r) => setTimeout(r, 200)); } }
    await Promise.all([...document.images].filter((i) => i.getBoundingClientRect().width > 2 && !i.complete).map((i) => new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 4000); })));
    scrollTo(0, 0); await new Promise((r) => setTimeout(r, 250));
  });
}

// every visible photo: loaded, never stretched, and how many file pixels it has per screen pixel
function photoFacts() {
  return (async () => {
    const out = [];
    for (const i of document.images) {
      const b = i.getBoundingClientRect();
      if (b.width < 2 || b.height < 2 || i.id === 'lbImg') continue;
      const src = i.currentSrc || i.src;
      if (/\.svg$|logo-nav|black\.png/.test(src)) { out.push({ name: src.split('/').pop(), ok: i.complete && i.naturalWidth > 0, vector: true }); continue; }
      const real = await new Promise((res) => { const im = new Image(); im.onload = () => res([im.naturalWidth, im.naturalHeight]); im.onerror = () => res([0, 0]); im.src = src; });
      const cs = getComputedStyle(i);
      const m = new DOMMatrixReadOnly(cs.transform === 'none' ? undefined : cs.transform);
      const bw = b.width / (m.a || 1), bh = b.height / (m.d || 1);      // the frame, without the hover/settle zoom
      const fit = cs.objectFit;
      const scale = fit === 'cover' ? Math.max(bw / real[0], bh / real[1]) : fit === 'contain' ? Math.min(bw / real[0], bh / real[1]) : bw / real[0];
      const stretched = fit !== 'cover' && fit !== 'contain' && Math.abs(bw / bh - real[0] / real[1]) > 0.02;
      out.push({ name: src.split('/').pop(), ok: i.complete && real[0] > 0, real, box: [Math.round(bw), Math.round(bh)], have: 1 / (scale * devicePixelRatio), stretched, attrs: !!(i.getAttribute('width') && i.getAttribute('height')), inPicture: !!i.closest('picture') });
    }
    return out;
  })();
}

async function pageChecks(browser, name) {
  for (const url of PAGES) for (const size of WIDTHS) {
    const T = name + ' ' + url + ' ' + size.w + ' px: ';
    const { ctx, page, log } = await open(browser, url, size);
    await walk(page);
    const d = await page.evaluate(() => ({
      side: document.documentElement.scrollWidth - innerWidth,
      frames: document.querySelectorAll('iframe').length,
    }));
    const photos = await page.evaluate(photoFacts);
    check(T + 'no console errors, nothing fails to load', log.errors.length === 0 && log.failed.length === 0, log.errors.concat(log.failed).slice(0, 3).join(' | '));
    check(T + 'no sideways scroll', d.side <= 1, d.side + ' px');
    check(T + 'nothing embedded, no outside requests beyond the fonts and the Google tags', d.frames === 0 && log.other.length === 0, d.frames + ' frames; ' + log.other.slice(0, 2).join(' | '));
    check(T + 'every picture loads', photos.every((p) => p.ok), photos.filter((p) => !p.ok).map((p) => p.name).join(', '));
    check(T + 'no photo is stretched; each has width and height and a modern format', photos.filter((p) => !p.vector).every((p) => !p.stretched && p.attrs && p.inPicture),
      photos.filter((p) => !p.vector && (p.stretched || !p.attrs || !p.inPicture)).map((p) => p.name).slice(0, 4).join(', '));
    if (name === 'chromium') check(T + 'photos arrive as AVIF', photos.filter((p) => !p.vector).every((p) => /\.avif$/.test(p.name)), photos.filter((p) => !p.vector && !/\.avif$/.test(p.name)).map((p) => p.name).slice(0, 4).join(', '));
    if (WITH_MAP[url]) {
      const m = await page.evaluate((sel) => {
        const i = document.querySelector(sel); if (!i) return null;
        const sec = i.closest('section');
        const hrefs = [...sec.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'));
        const b = i.getBoundingClientRect();
        return { src: (i.currentSrc || i.src).split('/').pop(), ok: i.complete && i.naturalWidth > 0, alt: i.alt, w: Math.round(b.width),
          google: hrefs.some((h) => /google\.com\/maps/.test(h)), waze: hrefs.some((h) => /waze\.com\/ul\?ll=31\.96/.test(h)), osm: hrefs.some((h) => /openstreetmap\.org\/copyright/.test(h)), credit: /OpenStreetMap/.test(sec.textContent) };
      }, WITH_MAP[url]);
      check(T + 'the map is a vector drawing of Herzl 91, with links to Google Maps and Waze and the OpenStreetMap credit',
        !!m && /herzl91.*\.svg$/.test(m.src) && m.ok && /הרצל 91/.test(m.alt) && m.w > 200 && m.google && m.waze && m.osm && m.credit, JSON.stringify(m));
    }
    // the homepage text rises / fades in on a clock (once): audit the settled page, not a half-faded button
    await page.evaluate(async () => {
      document.querySelectorAll('.reveal').forEach((e) => e.classList.add('visible'));
      const pending = () => [...document.querySelectorAll('[data-fade], [data-split], [data-rise-group] > *')].filter((e) => e.offsetParent !== null && parseFloat(getComputedStyle(e).opacity) < 0.99).length;
      for (let i = 0; i < 40 && pending(); i++) await new Promise((r) => setTimeout(r, 150));
    });
    await page.waitForTimeout(600);
    await page.addScriptTag({ content: AXE });
    const axe = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] })).violations.map((v) => v.id + ': ' + v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')));
    check(T + 'axe: 0 violations', axe.length === 0, axe.join(' | '));
    await ctx.close();
  }
}

/* ---------- every photo is sharp enough for the screen it is on (the file the browser chose against the frame it fills) ---------- */
async function sharpChecks(browser, name) {
  for (const url of PAGES) for (const size of SHARP) for (const dpr of [1, 2, 3]) {
    const { ctx, page } = await open(browser, url, size, dpr);
    await walk(page);
    const photos = (await page.evaluate(photoFacts)).filter((p) => !p.vector);
    const soft = photos.filter((p) => p.have < 0.9).map((p) => p.name + ' ' + p.real.join('x') + ' in ' + p.box.join('x') + ' = ' + p.have.toFixed(2) + 'x');
    if (photos.length) check(name + ' ' + url + ' ' + size.w + ' px @' + dpr + 'x: every photo has at least 0.9 file pixels per screen pixel (' + photos.length + ' photos)', soft.length === 0, soft.slice(0, 4).join(' | '));
    await ctx.close();
  }
}

/* ---------- speed on a slow phone (Chromium only: 4× slower CPU, 1.6 Mbps, 150 ms latency, cache off) ---------- */
async function speedChecks(browser) {
  for (const url of SPEED) {
    const runs = [];
    for (let i = 0; i < 3; i++) {
      const ctx = await browser.newContext({ locale: 'he-IL', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
      await ctx.addInitScript('window.__studioNow = ' + Date.UTC(2026, 9, 6, 20, 0) + ';');
      await ctx.addInitScript(() => {
        window.__lcp = 0; window.__cls = 0; window.__lcpEl = '';
        new PerformanceObserver((l) => { l.getEntries().forEach((e) => { window.__lcp = e.startTime; window.__lcpEl = (e.element && (e.element.currentSrc || e.element.className || e.element.tagName)) || ''; }); }).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver((l) => { l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__cls += e.value; }); }).observe({ type: 'layout-shift', buffered: true });
      });
      await ctx.route(GOOGLE, (r) => r.fulfill({ status: 204, body: '' }).catch(() => {}));
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      let bytes = 0, imgBytes = 0;
      cdp.on('Network.responseReceived', (e) => { if (e.type === 'Image') page.__img = (page.__img || new Set()).add(e.requestId); });
      cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; if (page.__img && page.__img.has(e.requestId)) imgBytes += e.encodedDataLength; });
      await page.goto(BASE + url, { waitUntil: 'load' });
      await page.waitForTimeout(3000);
      const first = await page.evaluate(() => ({ lcp: window.__lcp, el: String(window.__lcpEl).split('/').pop() }));
      const firstKb = Math.round(bytes / 1024);
      // read on: the whole page, slowly, the way a visitor scrolls
      await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 400) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } });
      await page.waitForTimeout(2500);
      const cls = await page.evaluate(() => window.__cls);
      runs.push({ lcp: first.lcp, cls, el: first.el, firstKb, imgKb: Math.round(imgBytes / 1024) });
      await ctx.close();
    }
    runs.sort((a, b) => a.lcp - b.lcp);
    const m = runs[1];
    console.log('SPEED  ' + url + ' slow phone, median of 3: LCP ' + (m.lcp / 1000).toFixed(2) + ' s (' + m.el + '), CLS ' + m.cls.toFixed(3) + ', first screen ' + m.firstKb + ' kB, pictures over the whole page ' + m.imgKb + ' kB   [' + runs.map((r) => (r.lcp / 1000).toFixed(2) + '/' + r.cls.toFixed(3)).join(', ') + ']');
    check('slow phone ' + url + ': LCP under 2.5 s (median of 3)', m.lcp > 0 && m.lcp < 2500, (m.lcp / 1000).toFixed(2) + ' s');
    check('slow phone ' + url + ': CLS under 0.1 over the whole page (worst of 3)', Math.max.apply(null, runs.map((r) => r.cls)) < 0.1, runs.map((r) => r.cls.toFixed(3)).join(','));
  }
}

(async () => {
  const which = (process.env.BROWSERS || 'chromium,webkit').split(',');
  for (const name of which) {
    const browser = name === 'webkit' ? await webkit.launch() : await chromium.launch(process.env.CHROMIUM_CHANNEL ? { channel: process.env.CHROMIUM_CHANNEL } : {});
    if (!process.env.ONLY || process.env.ONLY === 'pages') await pageChecks(browser, name);
    if (!process.env.ONLY || process.env.ONLY === 'sharp') await sharpChecks(browser, name);
    if (name === 'chromium' && (!process.env.ONLY || process.env.ONLY === 'speed')) await speedChecks(browser);
    await browser.close();
  }
  console.log('\n' + (fail ? fail + ' FAILED of ' + (pass + fail) : 'ALL ' + pass + ' CHECKS PASSED'));
  if (fail) { console.log(failures.map((f) => '  - ' + f).join('\n')); process.exit(1); }
})();
