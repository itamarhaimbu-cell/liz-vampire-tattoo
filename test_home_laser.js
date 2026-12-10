// Checks for the homepage's laser section (#laser) and the menu link to /laser/.
// Chromium + WebKit, phone (390 px) + desktop (1440 px), with and without reduced motion, plus light mode (?lowgpu),
// a small phone (320 px) and small laptops (821–1280 px) for the menu.
//
//   node server.js 4173            (in another terminal)
//   node test_home_laser.js        (SITE_URL=https://lizvampiretattoo.com/ to run against the live site)
//
// Needs Playwright (see test_laser.js for NODE_PATH) and axe-core. Google's tags are answered locally with 204, so no
// real analytics hit or Ads conversion is ever sent. SHOTS=<folder> saves screenshots. CHROMIUM_CHANNEL=msedge runs
// the Chromium pass in the installed Edge.
const { chromium, webkit } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = (process.env.SITE_URL || 'http://localhost:4173/').replace(/\/$/, '');
const SHOTS = process.env.SHOTS || '';
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const SERVICE = ['realism', 'black-and-white', 'color', 'cover-up', 'prices', 'aftercare', 'piercing'];
const LABEL = 'הסרת קעקועים';
const VIEW = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  small: { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};

let pass = 0, fail = 0;
const failures = [];
function check(name, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(name); }
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail && !ok ? '  — ' + detail : ''));
}
const shot = (page, name, opts) => SHOTS ? page.screenshot(Object.assign({ path: path.join(SHOTS, name + '.png') }, opts || {})) : null;

async function open(browser, view, opts) {
  opts = opts || {};
  const v = typeof view === 'string' ? VIEW[view] : view;
  const ctx = await browser.newContext(Object.assign({ locale: 'he-IL', reducedMotion: opts.reduce ? 'reduce' : 'no-preference' }, v));
  await ctx.addInitScript('window.__studioNow = ' + Date.UTC(2026, 9, 6, 20, 0) + ';'); // Tue 23:00: closed, WhatsApp leads
  const log = { errors: [], failed: [] };
  await ctx.route(/googletagmanager\.com|google-analytics\.com|doubleclick\.net|googleadservices\.com|google\.com\/(pagead|ccm|ads)|googlesyndication\.com/,
    (r) => r.fulfill({ status: 204, body: '' }).catch(() => {}));
  await ctx.route(/google\.com\/maps/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>map</title>' }).catch(() => {}));
  await ctx.route(/wa\.me\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>wa</title>' }).catch(() => {}));
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') log.errors.push(m.text()); });
  page.on('pageerror', (e) => log.errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => { if (!/google|doubleclick|wa\.me|\.mp4/.test(r.url())) log.failed.push(r.url() + ' ' + (r.failure() || {}).errorText); });
  page.on('response', (r) => { if (r.status() >= 400) log.failed.push(r.url() + ' ' + r.status()); });
  await page.goto(BASE + (opts.path || '/'), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  return { ctx, page, log };
}

// scroll the way a reader does (steps, not a jump), until the element sits at `at` of the screen
async function scrollTo(page, sel, at) {
  await page.evaluate(async ([sel, at]) => {
    const target = () => Math.max(0, Math.round(document.querySelector(sel).getBoundingClientRect().top + pageYOffset - innerHeight * at));
    for (let i = 0; i < 400 && pageYOffset < target() - 4; i++) {
      scrollTo(0, Math.min(target(), pageYOffset + Math.round(innerHeight * 0.5)));
      await new Promise((r) => setTimeout(r, 60));
    }
    scrollTo(0, target());
  }, [sel, at]);
}
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

/* ---------- plain fetches: the words, the place, the links ---------- */
async function staticChecks() {
  const get = async (p) => { const r = await fetch(BASE + p); return { status: r.status, html: await r.text() }; };
  const home = (await get('/')).html;
  const sec = (home.match(/<section id="laser"[\s\S]*?<\/section>/) || [''])[0];
  const text = sec.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  check('homepage has one #laser section, after #styles and before #gallery',
    (home.match(/id="laser"/g) || []).length === 1 && home.indexOf('id="styles"') < home.indexOf('id="laser"') && home.indexOf('id="laser"') < home.indexOf('id="gallery"'), '');
  check('section heading is an h2 named "הסרת קעקועים בלייזר"', /<h2[^>]*aria-label="הסרת קעקועים בלייזר"/.test(sec), '');
  check('section states the machine, the from-price and the free first consultation',
    text.includes('פיקו 4 מבית לומניס') && /החל מ־\s*₪\s*200 לטיפול/.test(text) && text.includes('ייעוץ ראשון חינם'), text);
  check('section has a button to /laser/', /<a class="btn[^"]*"[^>]*href="\/laser\/"/.test(sec), '');
  check('section links the removal Instagram @liz_vampire_removal (new tab, noopener); the studio\'s own Instagram links are still on the page and all three are in the structured data',
    /<a href="https:\/\/www\.instagram\.com\/liz_vampire_removal\/" target="_blank" rel="noopener">[^<]*<span dir="ltr">@liz_vampire_removal<\/span>/.test(sec) &&
    (home.match(/href="https:\/\/www\.instagram\.com\/liz_vampire_tattoo_1"/g) || []).length === 2 && (home.match(/href="https:\/\/www\.instagram\.com\/dr_i_n_k_"/g) || []).length === 1 &&
    /"https:\/\/www\.instagram\.com\/liz_vampire_tattoo_1",\s*"https:\/\/www\.instagram\.com\/dr_i_n_k_",\s*"https:\/\/www\.instagram\.com\/liz_vampire_removal"/.test(home), '');
  check('section: no photo, no video, no before/after, no Chinese-machine line, no full-removal promise',
    !/<img|<video|<picture/.test(sec) && !/לפני ואחרי|סיני|הסרה מלאה|העור נקי|נעלם|לגמרי|100%|מובטח/.test(text), text);
  check('chapters run 01–13 in order, laser is 06',
    (home.match(/data-chapter="(\d\d)/g) || []).map((m) => m.slice(-2)).join(',') === '01,02,03,04,05,06,07,08,09,10,11,12,13' && sec.includes('data-chapter="06 · לייזר"'), '');
  check('homepage: the desktop menu and the phone menu each link to /laser/ as "' + LABEL + '"',
    (home.match(new RegExp('<a href="/laser/">' + LABEL + '</a>', 'g')) || []).length === 2, '');
  const missing = [];
  for (const p of SERVICE) {
    const h = (await get('/' + p + '/')).html;
    const head = (h.match(/<header class="page-top">[\s\S]*?<\/header>/) || [''])[0];
    if (!new RegExp('<a class="top-laser" href="/laser/">' + LABEL + '</a>').test(head)) missing.push(p);
  }
  check('the 7 service pages have the laser link in their header', missing.length === 0, missing.join(','));
  // every internal link / asset the homepage names resolves
  const refs = [...new Set([...home.matchAll(/(?:href|src)="([^"#]+)"/g)].map((m) => m[1]).filter((u) => !/^(https?:|tel:|mailto:|data:)/.test(u)))];
  const broken = [];
  for (const u of refs) { const r = await fetch(new URL(u, BASE + '/')); if (r.status !== 200) broken.push(u + ' ' + r.status); }
  check('homepage: all ' + refs.length + ' internal links and files resolve', broken.length === 0, broken.join(' | '));
  check('/laser/ answers 200', (await get('/laser/')).status === 200, '');
}

/* ---------- the section, in a browser ---------- */
async function sectionChecks(engine, browser, view, mode) {
  const tag = engine + ' ' + view + (mode ? ' ' + mode : '') + ': ';
  const { ctx, page, log } = await open(browser, view, { reduce: mode === 'reduced', path: mode === 'light' ? '/?lowgpu' : '/' });
  const lowgpu = await page.evaluate(() => document.documentElement.classList.contains('lowgpu'));
  if (mode === 'light') check(tag + 'light mode is on', lowgpu, '');
  await page.waitForFunction(() => !!window.__ink, null, { timeout: 15000 }).catch(() => {});
  const before = await page.evaluate(() => {
    const s = document.getElementById('laser');
    return { ready: s.classList.contains('lz-ready'), lit: s.classList.contains('lz-lit') };
  });
  await scrollTo(page, '#laser', 0.12);
  await page.waitForTimeout(3600); // rises (1 s + delays) and the letter fade (about 2.4 s)
  // on a phone the section is a little taller than the screen: read on to the button, as a reader would
  await page.evaluate(() => document.querySelector('#laser .laser-btn').scrollIntoView({ block: 'center' }));
  // the button rises last; on a slow engine that can take longer than a fixed pause, so wait for it (up to 8 s)
  await page.waitForFunction(() => [...document.querySelectorAll('#laser .laser-btn, #laser .laser-facts li, #laser .kicker, #laser .laser-lede, #laser h2')].every((el) => parseFloat(getComputedStyle(el).opacity) > 0.98), null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  const s = await page.evaluate(() => {
    const sec = document.getElementById('laser');
    const vis = (el) => { const r = el.getBoundingClientRect(), c = getComputedStyle(el); return r.width > 0 && r.height > 0 && parseFloat(c.opacity) > 0.98 && c.visibility === 'visible'; };
    const h2 = sec.querySelector('h2'), btn = sec.querySelector('.laser-btn'), facts = [...sec.querySelectorAll('.laser-facts li')];
    const letters = [...sec.querySelectorAll('.lz-fade i')].map((i) => +parseFloat(getComputedStyle(i).opacity).toFixed(2));
    btn.scrollIntoView({ block: 'center' });
    const b = btn.getBoundingClientRect(), hr = h2.getBoundingClientRect();
    const lines = (el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
    const cover = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return {
      shown: vis(h2) && vis(btn) && facts.every(vis) && vis(sec.querySelector('.kicker')) && vis(sec.querySelector('.laser-lede')),
      letters, ready: sec.classList.contains('lz-ready'), lit: sec.classList.contains('lz-lit'),
      beam: getComputedStyle(sec.querySelector('.lz-beam')).display,
      solid: getComputedStyle(sec).backgroundColor,
      h2In: hr.left >= 0 && hr.right <= innerWidth + 0.5, h2Lines: lines(h2),
      btnIn: b.left >= 0 && b.right <= innerWidth + 0.5, btnH: Math.round(b.height), btnOnTop: !!cover && (cover === btn || btn.contains(cover)),
      btnOneLine: b.height < parseFloat(getComputedStyle(btn).fontSize) * 4,
      cols: new Set(facts.map((f) => Math.round(f.getBoundingClientRect().top))).size,
      secH: Math.round(sec.getBoundingClientRect().height), vh: innerHeight,
      chapter: (document.querySelector('.ink-chapter-t') || {}).textContent,
      cur: getComputedStyle(sec.querySelector('.cur')).fontFamily,
    };
  });
  check(tag + 'kicker, heading, text, three facts and the button are all shown', s.shown, JSON.stringify(s));
  check(tag + 'section sits on solid black', /rgb\(6, 6, 6\)|rgb\(0, 0, 0\)/.test(s.solid), s.solid);
  check(tag + 'heading fits the screen (' + (view === 'desktop' ? 'one line' : 'two lines') + ')', s.h2In && s.h2Lines === (view === 'desktop' ? 1 : 2), JSON.stringify([s.h2In, s.h2Lines]));
  const faded = s.letters.length === 7 && s.letters[0] === 1 && s.letters[6] < 0.3 && s.letters.every((o, i) => i === 0 || o < s.letters[i - 1]);
  if (mode === 'reduced') {
    check(tag + 'reduced motion: the word rests faded, nothing animates (no beam, no script state)', faded && !before.ready && !s.ready && s.beam === 'none', JSON.stringify([s.letters, before, s.beam]));
  } else {
    check(tag + 'the word starts whole and fades letter by letter once on screen', before.ready && !before.lit && s.lit && faded, JSON.stringify([before, s.letters]));
  }
  check(tag + 'button is on screen, on one line, at least 44 px tall and not covered', s.btnIn && s.btnOneLine && s.btnH >= 44 && s.btnOnTop, JSON.stringify([s.btnIn, s.btnOneLine, s.btnH, s.btnOnTop]));
  check(tag + 'facts: ' + (view === 'desktop' ? 'three across' : 'stacked'), s.cols === (view === 'desktop' ? 1 : 3), String(s.cols));
  check(tag + 'the shekel sign is set in the body font', /Assistant/.test(s.cur), s.cur);
  check(tag + 'section is short (under 1.4 screens)', s.secH < s.vh * 1.4, s.secH + ' / ' + s.vh);
  if (view === 'desktop' && mode !== 'reduced') check(tag + 'chapter mark reads "06 · לייזר"', s.chapter === '06 · לייזר', String(s.chapter));
  check(tag + 'no sideways scroll', await noSideScroll(page), '');
  await scrollTo(page, '#laser', view === 'desktop' ? 0.06 : 0.1);
  await page.waitForTimeout(400);
  await shot(page, 'home-laser-' + view + '-' + engine + (mode ? '-' + mode : ''));
  if (engine === 'chromium' && !mode) {
    // how it arrives: the black section sliding over the styles film
    await scrollTo(page, '#laser', 0.55); await page.waitForTimeout(500);
    await shot(page, 'home-laser-' + view + '-' + engine + '-arriving');
    await scrollTo(page, '#laser', 0.1); await page.waitForTimeout(300);
  }
  // axe on the section (WCAG 2.1 A/AA). The fading letters are decoration over a labelled heading: the heading's
  // contrast is checked by hand below (the first letter is full bone on black), so the faded letters are left out.
  await page.addScriptTag({ content: AXE });
  const axe = await page.evaluate(async () => {
    const r = await window.axe.run({ include: ['#laser'], exclude: ['#laser .lz-fade'] }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
    return r.violations.map((v) => v.id + ': ' + v.nodes.map((n) => n.target.join(' ')).join(', '));
  });
  check(tag + 'axe: no violations in the section', axe.length === 0, axe.join(' | '));
  // the button goes to the laser page
  await Promise.all([page.waitForURL(/\/laser\/$/, { timeout: 15000 }), page.click('#laser .laser-btn')]);
  check(tag + 'the button opens /laser/ (its H1 is there)', (await page.locator('h1').getAttribute('aria-label')) === 'הסרת קעקועים בלייזר בראשון לציון', page.url());
  check(tag + 'no console errors, no failed requests', log.errors.length === 0 && log.failed.length === 0, JSON.stringify(log));
  await ctx.close();
  return lowgpu;
}

/* ---------- the menu ---------- */
async function desktopMenuChecks(engine, browser) {
  for (const width of [1440, 1280, 1024, 900, 821]) {
    const tag = engine + ' menu ' + width + ' px: ';
    for (const clock of ['closed', 'open']) {
      const { ctx, page, log } = await open(browser, { viewport: { width, height: 800 }, deviceScaleFactor: 1 });
      if (clock === 'open') await page.evaluate(() => { document.documentElement.classList.remove('studio-closed'); document.documentElement.classList.add('studio-open'); });
      const m = await page.evaluate((LABEL) => {
        const links = [...document.querySelectorAll('.topbar nav a')];
        const a = links.find((x) => x.textContent === LABEL);
        const box = (el) => el.getBoundingClientRect();
        const pill = [...document.querySelectorAll('.nav-cta')].find((x) => getComputedStyle(x).display !== 'none');
        const brand = box(document.querySelector('.topbar .brand')), p = box(pill), n = box(document.querySelector('.topbar nav'));
        return {
          count: links.length, href: a && a.getAttribute('href'), order: links.map((x) => x.textContent).join('|'),
          oneLine: links.every((x) => box(x).height < parseFloat(getComputedStyle(x).fontSize) * 2) && new Set(links.map((x) => Math.round(box(x).top))).size === 1,
          clearOfPill: n.left >= p.right + 12, clearOfBrand: n.right <= brand.left - 12,
          pillIn: p.left >= 0 && p.height < 60, gap: Math.round(n.left - p.right) + '/' + Math.round(brand.left - n.right),
          side: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
        };
      }, LABEL);
      check(tag + clock + ': 7 links on one line, clear of the logo and of the contact pill', m.count === 7 && m.href === '/laser/' && m.oneLine && m.clearOfPill && m.clearOfBrand && m.pillIn && m.side, JSON.stringify(m));
      if (clock === 'closed' && width === 1440) {
        check(tag + 'order ends …|' + LABEL + '|צרו קשר', /לקוחות מספרים\|הסרת קעקועים\|צרו קשר$/.test(m.order), m.order);
        await shot(page, 'menu-desktop-' + engine, { clip: { x: 0, y: 0, width, height: 120 } });
        await Promise.all([page.waitForURL(/\/laser\/$/, { timeout: 15000 }), page.click('.topbar nav a[href="/laser/"]')]);
        check(tag + 'the link opens /laser/', /\/laser\/$/.test(page.url()), page.url());
        check(tag + 'no console errors', log.errors.length === 0 && log.failed.length === 0, JSON.stringify(log));
      }
      await ctx.close();
    }
  }
}

async function phoneMenuChecks(engine, browser) {
  for (const view of ['phone', 'small']) {
    const w = VIEW[view].viewport.width, tag = engine + ' phone menu ' + w + ' px: ';
    for (const clock of ['closed', 'open']) {
      const { ctx, page, log } = await open(browser, view);
      if (clock === 'open') await page.evaluate(() => { document.documentElement.classList.remove('studio-closed'); document.documentElement.classList.add('studio-open'); });
      await page.tap('#menuBtn');
      // the links fade in one after another; wait for the last one instead of a fixed pause (a slow engine needs longer)
      await page.waitForFunction(() => { const l = [...document.querySelectorAll('#mobileMenu nav a')].filter((x) => getComputedStyle(x).display !== 'none'); return l.length > 0 && l.every((x) => parseFloat(getComputedStyle(x).opacity) > 0.98); }, null, { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(300);
      const m = await page.evaluate((LABEL) => {
        const box = (el) => el.getBoundingClientRect();
        const links = [...document.querySelectorAll('#mobileMenu nav a')].filter((x) => getComputedStyle(x).display !== 'none');
        const a = links.find((x) => x.textContent === LABEL), close = box(document.getElementById('menuClose'));
        const r = links.map(box);
        // the words themselves (a row is as wide as the widest link, its text is centred in it)
        const words = links.map((x) => { const g = document.createRange(); g.selectNodeContents(x); return g.getBoundingClientRect(); });
        return {
          n: links.length, has: !!a, href: a && a.getAttribute('href'), shown: a && parseFloat(getComputedStyle(a).opacity) > 0.98,
          oneLine: links.every((x) => { const g = document.createRange(); g.selectNodeContents(x); return new Set([...g.getClientRects()].filter((q) => q.width > 1).map((q) => Math.round(q.top / 12))).size <= 1 || x.classList.contains('menu-cta'); }) && box(links.find((x) => x.classList.contains('menu-cta'))).height < 64,
          inside: r.every((b) => b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth),
          noOverlap: r.every((b, i) => i === 0 || b.top >= r[i - 1].bottom - 0.5),
          clearOfClose: words.every((b) => b.top >= close.bottom + 4 || b.left >= close.right + 12),
          tap: Math.round(Math.min.apply(null, r.map((b, i) => (i + 1 < r.length ? r[i + 1].top : b.bottom + 99) - b.top))),
          first: Math.round(r[0].top), last: Math.round(r[r.length - 1].bottom), vh: innerHeight,
          side: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
        };
      }, LABEL);
      check(tag + clock + ': laser link shown; every link on one line, on screen, not touching its neighbours or the close button',
        m.n === 9 && m.has && m.href === '/laser/' && m.shown && m.oneLine && m.inside && m.noOverlap && m.clearOfClose && m.side, JSON.stringify(m));
      check(tag + clock + ': each menu row is at least 40 px from the next (tappable)', m.tap >= 40, String(m.tap));
      if (clock === 'closed') {
        await shot(page, 'menu-phone-' + w + '-' + engine);
        await Promise.all([page.waitForURL(/\/laser\/$/, { timeout: 15000 }), page.tap('#mobileMenu nav a[href="/laser/"]')]);
        check(tag + 'tapping it opens /laser/', /\/laser\/$/.test(page.url()), page.url());
        check(tag + 'no console errors', log.errors.length === 0 && log.failed.length === 0, JSON.stringify(log));
      } else await shot(page, 'menu-phone-' + w + '-' + engine + '-open-hours');
      await ctx.close();
    }
  }
}

async function servicePageChecks(engine, browser) {
  for (const view of ['small', 'phone', 'desktop']) {
    const w = VIEW[view].viewport.width;
    for (const p of SERVICE) {
      const { ctx, page, log } = await open(browser, view, { path: '/' + p + '/' });
      const m = await page.evaluate((LABEL) => {
        const box = (el) => el.getBoundingClientRect();
        const links = [...document.querySelectorAll('.page-top nav a')].filter((x) => getComputedStyle(x).display !== 'none');
        const a = links.find((x) => x.textContent === LABEL), brand = box(document.querySelector('.page-top .brand'));
        const r = links.map(box);
        return {
          n: links.length, href: a && a.getAttribute('href'),
          oneRow: new Set(r.map((b) => Math.round(b.top))).size === 1 && links.every((x) => box(x).height <= 48),
          inside: r.every((b) => b.left >= 8 && b.right <= innerWidth),
          clearOfBrand: Math.max.apply(null, r.map((b) => b.right)) <= brand.left - 10,
          apart: r.every((b, i) => i === 0 || Math.abs(b.right - r[i - 1].left) >= 12 || Math.abs(r[i - 1].right - b.left) >= 12),
          tall: r.every((b) => b.height >= 44), headH: Math.round(box(document.querySelector('.page-top')).height),
          side: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
        };
      }, LABEL);
      check(engine + ' /' + p + '/ ' + w + ' px: header has the laser link, one row, clear of the logo, no sideways scroll',
        m.n === (view === 'desktop' ? 3 : 2) && m.href === '/laser/' && m.oneRow && m.inside && m.clearOfBrand && m.apart && m.tall && m.headH < 90 && m.side, JSON.stringify(m));
      if (p === 'cover-up') {
        await shot(page, 'service-header-' + w + '-' + engine, { clip: { x: 0, y: 0, width: w, height: view === 'desktop' ? 140 : 220 } });
        await Promise.all([page.waitForURL(/\/laser\/$/, { timeout: 15000 }), page.click('.page-top .top-laser')]);
        check(engine + ' /' + p + '/ ' + w + ' px: the link opens /laser/, no console errors', /\/laser\/$/.test(page.url()) && log.errors.length === 0 && log.failed.length === 0, JSON.stringify(log));
      }
      await ctx.close();
    }
  }
}

// the whole homepage, walked top to bottom: nothing broke around the new section
async function wholePage(engine, browser, view) {
  const tag = engine + ' ' + view + ' whole page: ';
  const { ctx, page, log } = await open(browser, view);
  await page.waitForFunction(() => !!window.__ink, null, { timeout: 15000 }).catch(() => {});
  const r = await page.evaluate(async () => {
    let side = true;
    const step = Math.round(innerHeight * 0.5);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      scrollTo(0, y); await new Promise((r) => setTimeout(r, 90));
      if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) side = false;
    }
    scrollTo(0, document.documentElement.scrollHeight); await new Promise((r) => setTimeout(r, 1600));
    const ink = window.__ink;
    return {
      side, ids: [...document.querySelectorAll('main > section')].map((s) => s.id).join(','),
      chapters: ink ? ink.CH.length : -1, stageBase: ink ? ink.T.map((x) => x.on ? x.sec.id : '').join('') : '',
      hidden: [...document.querySelectorAll('.solid-sec [data-fade], .solid-sec [data-split]')].filter((el) => el.offsetParent !== null && parseFloat(getComputedStyle(el).opacity) < 0.7).length, // .gallery-hint rests at .75 by design
    };
  });
  check(tag + 'section order is hero … styles, laser, gallery … contact', r.ids === 'hero,story,price,craft,artists,styles,laser,gallery,studio,consult,proof,booking,faq,academy,contact', r.ids);
  check(tag + 'the stage follows 13 chapters and still rests on the styles film', r.chapters === 13 && r.stageBase === 'styles', JSON.stringify(r));
  check(tag + 'after a full walk every text below the films is shown', r.hidden === 0, String(r.hidden));
  check(tag + 'no sideways scroll anywhere', r.side, '');
  check(tag + 'no console errors, no failed requests', log.errors.length === 0 && log.failed.length === 0, JSON.stringify(log));
  await ctx.close();
}

(async () => {
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  await staticChecks();
  for (const [engine, type] of [['chromium', chromium], ['webkit', webkit]]) {
    // Chromium: ask for the real graphics card, so the full page (WebGL ink) is what gets tested; ?lowgpu covers light mode
    const browser = await type.launch(engine === 'chromium'
      ? Object.assign({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }, process.env.CHROMIUM_CHANNEL ? { channel: process.env.CHROMIUM_CHANNEL } : {})
      : {});
    for (const view of ['phone', 'desktop']) {
      const low = await sectionChecks(engine, browser, view, '');
      console.log('      (' + engine + ' ' + view + ': ' + (low ? 'light mode was on by itself — no graphics card in this browser' : 'full mode, graphics card in use') + ')');
      await sectionChecks(engine, browser, view, 'reduced');
      await sectionChecks(engine, browser, view, 'light');
      await wholePage(engine, browser, view);
    }
    await desktopMenuChecks(engine, browser);
    await phoneMenuChecks(engine, browser);
    await servicePageChecks(engine, browser);
    await browser.close();
  }
  console.log('\n' + (fail ? fail + ' FAILED of ' + (pass + fail) + ':\n  ' + failures.join('\n  ') : 'ALL ' + pass + ' CHECKS PASSED'));
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
