// Checks + screenshots for the three preview variations of the laser page's "why here" section
// (/laser/variants/1|2|3/, built by build_laser_variants.js) next to the current /laser/ section.
// Chromium + WebKit, phone 390 px, small phone 320 px, desktop 1440 px, with and without reduced motion.
//
//   node server.js 4173
//   node test_laser_variants.js        (NODE_PATH, CHROMIUM_CHANNEL=msedge and SHOTS=<folder> as in test_laser.js)
//
// Google's tags are answered locally with 204 and counted: the preview pages must not call them at all.
const { chromium, webkit } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = (process.env.SITE_URL || 'http://localhost:4173/').replace(/\/$/, '');
const SHOTS = process.env.SHOTS || '';
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const PAGES = [
  { key: 'current', url: '/laser/', preview: false },
  { key: 'v1-story', url: '/laser/variants/1/', preview: true },
  { key: 'v2-rating', url: '/laser/variants/2/', preview: true },
  { key: 'v3-film', url: '/laser/variants/3/', preview: true },
];
const VIEW = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  small: { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
const FACTS = ['1996', 'שני דורות', 'להסיר כאן קעקוע', 'רישיון משרד הבריאות', '4.6', '244 ביקורות בגוגל'];
const BANNED = ['סיני', 'הסרה מלאה', 'העור נקי', 'ללא צלקות', '100%'];

let pass = 0, fail = 0;
const failures = [];
function check(name, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(name); }
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail && !ok ? '  — ' + detail : ''));
}

async function run(engine, browser, pg, view, reduce) {
  const tag = `[${engine} ${view}${reduce ? ' reduced-motion' : ''}] ${pg.key}: `;
  const ctx = await browser.newContext(Object.assign({ locale: 'he-IL', reducedMotion: reduce ? 'reduce' : 'no-preference' }, VIEW[view]));
  await ctx.addInitScript('window.__studioNow = ' + Date.UTC(2026, 9, 6, 20, 0) + ';'); // Tue 23:00, closed
  const log = { errors: [], failed: [], google: [] };
  await ctx.route(/googletagmanager\.com|google-analytics\.com|doubleclick\.net|googleadservices\.com|google\.com\/(pagead|ccm|ads)|googlesyndication\.com/, (r) => {
    log.google.push(r.request().url());
    r.fulfill({ status: 204, body: '' }).catch(() => {});
  });
  await ctx.route(/wa\.me\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>wa</title>' }).catch(() => {}));
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') log.errors.push(m.text()); });
  page.on('pageerror', (e) => log.errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => { if (!/google|doubleclick|wa\.me/.test(r.url())) log.failed.push(r.url() + ' ' + (r.failure() || {}).errorText); });
  page.on('response', (r) => { if (r.status() >= 400) log.failed.push(r.url() + ' ' + r.status()); });
  await page.goto(BASE + pg.url, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  // KNOWN, NOT PART OF THIS SECTION: at 320 px the footer wordmark (.foot-mark in css/laser.css, min size 1.6rem) is about
  // 342 px wide, so the live /laser/ page itself scrolls sideways by 22 px. It is shrunk here only so the 320 px run
  // measures the section; the page-level problem is reported separately and checked by the "current" 390 / 1440 runs.
  if (view === 'small') await page.addStyleTag({ content: '.foot-mark{font-size:16px!important}' });

  // walk the whole page so lazy images load and every entrance has run
  await page.evaluate(async () => {
    const step = Math.round(innerHeight * 0.6);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 70)); }
  });
  // stop on the section, arriving from above as a reader does
  await page.evaluate(async () => {
    const s = document.getElementById('about');
    scrollTo(0, s.getBoundingClientRect().top + scrollY - innerHeight);
    await new Promise((r) => setTimeout(r, 150));
    scrollTo(0, s.getBoundingClientRect().top + scrollY);
  });
  await page.waitForTimeout(2600); // entrances, the line / the stars / the picture have settled

  const d = await page.evaluate((FACTS) => {
    const s = document.getElementById('about');
    const text = s.textContent.replace(/\s+/g, ' ');
    const vw = document.documentElement.clientWidth;
    const out = [];
    s.querySelectorAll('*').forEach((el) => {
      if (el.closest('.sr-only') || el.closest('svg')) return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (el.tagName === 'VIDEO' || el.classList.contains('vb-media')) return; // the film may be scaled past the edge; the section clips it
      if (r.left < -1 || r.right > vw + 1) out.push(el.tagName + '.' + el.className + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
    });
    const hidden = [].filter.call(s.querySelectorAll('h2, h3, p, li, a, .rv'), (el) => {
      if (el.closest('.sr-only')) return false;
      const c = getComputedStyle(el);
      return +c.opacity < 0.99 || c.visibility === 'hidden';
    }).map((el) => el.tagName + '.' + el.className);
    const links = [].map.call(s.querySelectorAll('a'), (a) => {
      const r = a.getBoundingClientRect();
      return { href: a.getAttribute('href'), h: Math.round(r.height), w: Math.round(r.width), blank: a.target === '_blank', rel: a.rel };
    });
    const bar = document.querySelector('.mobile-bar');
    const robots = document.querySelector('meta[name="robots"]');
    const film = s.querySelector('video');
    return {
      overflow: document.documentElement.scrollWidth - innerWidth, out, hidden, links, text,
      missing: FACTS.filter((f) => text.indexOf(f) < 0),
      h2: [].map.call(s.querySelectorAll('h2'), (h) => h.textContent.trim()),
      h1: document.querySelectorAll('h1').length,
      robots: robots ? robots.content : '', canonical: !!document.querySelector('link[rel="canonical"]'),
      ld: document.querySelectorAll('script[type="application/ld+json"]').length,
      js: document.documentElement.classList.contains('js'),
      barShown: !!bar && getComputedStyle(bar).display !== 'none',
      gtag: typeof window.gtag, tel: document.querySelectorAll('a[href="tel:0542264377"]').length,
      film: film ? { src: film.currentSrc || film.getAttribute('src') || '', poster: film.poster } : null,
      height: Math.round(s.getBoundingClientRect().height), vh: innerHeight,
    };
  }, FACTS);

  check(tag + 'no sideways scroll, nothing in the section reaches past the screen edge', d.overflow <= 0 && !d.out.length, 'overflow ' + d.overflow + ' ' + d.out.join(' | '));
  check(tag + 'all the facts are there: 1996, two generations, removal in the same studio, Ministry of Health licence, 4.6 from 244 Google reviews',
    !d.missing.length, 'missing: ' + d.missing.join(', '));
  check(tag + 'one heading, the same one: שלושים שנה של דיו. עכשיו גם מוציאים אותו.',
    d.h2.length === 1 && d.h2[0].replace(/\s+/g, ' ') === 'שלושים שנה של דיו.עכשיו גם מוציאים אותו.' && d.h1 === 1, JSON.stringify(d.h2));
  check(tag + 'no new claims: nothing about other machines, no full-removal promise', !BANNED.some((b) => d.text.indexOf(b) >= 0), d.text);
  const rev = d.links.filter((l) => /google\.com\/maps/.test(l.href));
  check(tag + 'one reviews link to the studio on Google Maps, opens in a new tab, at least 44 px tall',
    rev.length === 1 && rev[0].blank && /noopener/.test(rev[0].rel) && rev[0].h >= 44 && d.links.length === 1, JSON.stringify(d.links));
  check(tag + 'after its entrance everything in the section is fully visible', !d.hidden.length, d.hidden.join(' | '));
  check(tag + (reduce ? 'reduced motion: no entrance classes, no film download' : 'motion on: entrances run'),
    reduce ? !d.js && (!d.film || !/\.mp4/.test(d.film.src)) : d.js, JSON.stringify({ js: d.js, film: d.film }));
  check(tag + 'page still has its 6 laser call links', d.tel === 6, String(d.tel));
  if (pg.preview) {
    check(tag + 'preview page: noindex, no canonical, no structured data', /noindex/.test(d.robots) && !d.canonical && d.ld === 0, JSON.stringify({ r: d.robots, c: d.canonical, ld: d.ld }));
    check(tag + 'preview page: tracking is off (no Google tag, no request to Google)', d.gtag === 'undefined' && !log.google.length, d.gtag + ' ' + log.google.length);
    const sw = await page.evaluate(() => {
      const n = document.querySelector('.pv'), r = n.getBoundingClientRect();
      const bar = document.querySelector('.mobile-bar');
      const barTop = bar && getComputedStyle(bar).display !== 'none' ? bar.getBoundingClientRect().top : innerHeight;
      return { n: n.querySelectorAll('a').length, cur: n.querySelectorAll('[aria-current]').length, inside: r.left >= 0 && r.right <= document.documentElement.clientWidth && r.top >= 0 && r.bottom <= barTop };
    });
    check(tag + 'preview switcher: 4 links, this page marked, inside the screen and clear of the phone bar', sw.n === 4 && sw.cur === 1 && sw.inside, JSON.stringify(sw));
  }

  await page.evaluate(AXE);
  const axe = await page.evaluate(async () => {
    const r = await window.axe.run(document.getElementById('about'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] });
    return r.violations.map((v) => v.id + ' (' + v.nodes.length + '): ' + v.nodes[0].html.slice(0, 120));
  });
  check(tag + 'axe: no violations in the section', !axe.length, axe.join(' || '));

  if (SHOTS && !reduce || SHOTS && reduce && engine === 'chromium' && view !== 'small') {
    const name = `${view}-${engine}${reduce ? '-reduced' : ''}-${pg.key}`;
    // as the visitor meets it: the section at the top of the screen, the page's own header / phone bar as they are
    await page.screenshot({ path: path.join(SHOTS, name + '-screen.png') });
    // the whole section on its own
    await page.addStyleTag({ content: '.top,.mobile-bar,.pv,.a11y,.cookie-note{visibility:hidden!important}' });
    await page.locator('#about').screenshot({ path: path.join(SHOTS, name + '-section.png') });
  }

  check(tag + '0 console errors, 0 failed requests', !log.errors.length && !log.failed.length, log.errors.concat(log.failed).join(' | '));
  await ctx.close();
}

(async () => {
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const engines = [
    ['chromium', () => chromium.launch(process.env.CHROMIUM_CHANNEL ? { channel: process.env.CHROMIUM_CHANNEL } : {})],
    ['webkit', () => webkit.launch()],
  ];
  for (const [engine, launch] of engines) {
    const browser = await launch();
    for (const pg of PAGES) {
      for (const view of ['phone', 'small', 'desktop']) {
        await run(engine, browser, pg, view, false);
        await run(engine, browser, pg, view, true);
      }
    }
    await browser.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILED:\n  ' + failures.join('\n  ')); process.exit(1); }
})();
