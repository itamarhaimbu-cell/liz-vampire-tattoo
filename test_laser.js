// Checks for the laser tattoo-removal page (/laser/) and the site-wide Friday hours.
// Chromium + WebKit at 320 / 390 / 768 / 1024 / 1440 / 2560 px, with and without reduced motion.
//
//   node server.js 4173            (in another terminal)
//   node test_laser.js             (SITE_URL=http://localhost:PORT/ for another port)
//
// Needs Playwright with its Chromium and WebKit builds, and axe-core. Playwright is not in package.json:
// point NODE_PATH at an install that has it (e.g. the global @playwright/cli's node_modules).
// Google's tags are answered locally with 204, so no real analytics hit or Ads conversion is ever sent.
// CHROMIUM_CHANNEL=msedge runs the Chromium pass in the installed Edge. BROWSERS=chromium or webkit runs one engine.
// SHOTS=<folder> also saves screenshots there. VERBOSE=1 prints the passing checks too.
const { chromium, webkit } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = (process.env.SITE_URL || 'http://localhost:4173/').replace(/\/$/, '');
const SHOTS = process.env.SHOTS || '';
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

const TEL = 'tel:0542264377';                       // laser leads: call and WhatsApp both go to 054-226-4377
const WA = 'https://wa.me/972542264377';
const IG = 'https://www.instagram.com/liz_vampire_removal/';
const AW = 'AW-18472197461';
const GA = 'G-M32DX04HDN';
const LABEL = { call: 'JLzeCKmD4IMdENW6nehE', wa: 'DzqeCJjpyYsdENW6nehE' };
const GOOGLE = /googletagmanager\.com|google-analytics\.com|doubleclick\.net|googleadservices\.com|google\.com\/(pagead|ccm|ads)|googlesyndication\.com/;
// Instants are UTC. Israel is UTC+3 until 25 Oct 2026, UTC+2 after.
const CLOCK = {
  tueNight: Date.UTC(2026, 9, 6, 20, 0),      // Tue 23:00 -> closed
  tueNoon: Date.UTC(2026, 9, 6, 9, 0),        // Tue 12:00 -> open
  fri1030: Date.UTC(2026, 9, 9, 7, 30),       // Fri 10:30 -> open
  fri1330: Date.UTC(2026, 9, 9, 10, 30),      // Fri 13:30 -> open
  fri1430: Date.UTC(2026, 9, 9, 11, 30),      // Fri 14:30 -> closed
  fri0930: Date.UTC(2026, 9, 9, 6, 30),       // Fri 09:30 -> closed
};
const WIDTHS = [
  { w: 320, h: 568, phone: true }, { w: 390, h: 844, phone: true }, { w: 768, h: 1024, phone: true },
  { w: 1024, h: 768 }, { w: 1440, h: 900 }, { w: 2560, h: 1440 },
];
const PHONE = WIDTHS[1], DESK = WIDTHS[4];

let pass = 0, fail = 0;
const failures = [];
function check(name, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(name + (detail ? '  — ' + detail : '')); }
  if (!ok || process.env.VERBOSE) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail && !ok ? '  — ' + detail : ''));
}

async function open(browser, size, opts) {
  opts = opts || {};
  const ctx = await browser.newContext({
    locale: 'he-IL', reducedMotion: opts.reduce ? 'reduce' : 'no-preference',
    viewport: { width: size.w, height: size.h }, deviceScaleFactor: opts.dpr || 1,
    isMobile: !!size.phone && browser.browserType().name() === 'chromium', hasTouch: !!size.phone,
  });
  await ctx.addInitScript('window.__studioNow = ' + (opts.clock || CLOCK.tueNight) + ';');
  if (!opts.firstVisit) await ctx.addInitScript(() => { try { localStorage.setItem('lv-cookies-ok', '1'); } catch (e) {} });
  const log = { errors: [], failed: [], google: [], other: [] };
  await ctx.route(GOOGLE, (r) => { log.google.push(r.request().url()); r.fulfill({ status: 204, body: '' }).catch(() => {}); });
  await ctx.route(/wa\.me\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>wa</title>' }).catch(() => {}));
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') log.errors.push(m.text()); });
  page.on('pageerror', (e) => log.errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => { if (!/google|doubleclick|wa\.me/.test(r.url())) log.failed.push(r.url() + ' ' + (r.failure() || {}).errorText); });
  page.on('response', (r) => { if (r.status() >= 400) log.failed.push(r.url() + ' ' + r.status()); });
  // anything that is not this site, its fonts or the stubbed Google tags
  page.on('request', (r) => { const u = r.url(); if (u.indexOf(BASE) !== 0 && !/^data:|fonts\.(googleapis|gstatic)\.com|wa\.me/.test(u) && !GOOGLE.test(u)) log.other.push(u); });
  await page.goto(BASE + '/laser/' + (opts.query || ''), { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__rd, null, { timeout: 5000 }).catch(() => {});
  await page.evaluate(() => document.fonts && document.fonts.ready);
  return { ctx, page, log };
}

// Scroll the whole page so lazy pictures load and every entrance runs, then return to the top.
async function walk(page, stay) {
  await page.evaluate(async (stay) => {
    const step = Math.round(innerHeight * 0.7);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 90)); }
    scrollTo(0, document.documentElement.scrollHeight); await new Promise((r) => setTimeout(r, 250));
    if (!stay) { scrollTo(0, 0); await new Promise((r) => setTimeout(r, 250)); }
  }, !!stay);
}

/* ---------- the files themselves ---------- */
function staticChecks() {
  const root = __dirname;
  const html = fs.readFileSync(path.join(root, 'laser', 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'css', 'laser.css'), 'utf8');
  const js = fs.readFileSync(path.join(root, 'js', 'laser.js'), 'utf8');
  const fonts = (html.match(/fonts\.googleapis\.com\/css2\?[^"']+/g) || []);
  check('file: fonts are Suez One and Assistant only', fonts.length > 0 && fonts.every((u) => /^fonts\.googleapis\.com\/css2\?family=(Suez\+One|Assistant)[^&]*&family=(Suez\+One|Assistant)[^&]*&display=swap$/.test(u.replace(/&amp;/g, '&'))), fonts.join(' | '));
  check('file: never "two generations"', !/שני דורות|דור שני|דורות/.test(html));
  check('file: no "painless" or full-removal promise', !/ללא כאב|בלי כאב|לא כואב\b|הסרה מלאה|מוחלטת|100%/.test(html));
  check('file: no AI wording and no illustration line', !/\bAI\b|בינה מלאכותית|נוצר ב|המחשה/.test(html.replace(/<script[\s\S]*?<\/script>/g, '')));
  check('file: indexable (no noindex), canonical /laser/', !/noindex/.test(html) && /<link rel="canonical" href="https:\/\/lizvampiretattoo\.com\/laser\/">/.test(html));
  check('file: the tags are the site\'s own GA4 and Ads ids, with both conversion labels', js.indexOf("'" + GA + "'") > -1 && js.indexOf("'" + AW + "'") > -1 && js.indexOf(LABEL.call) > -1 && js.indexOf(LABEL.wa) > -1);

  // black and white only: every colour written in the page's own files is a grey
  const grey = (c) => {
    let m = c.match(/^#([0-9a-f]{3,8})$/i);
    if (m) { let h = m[1]; if (h.length <= 4) h = h.split('').map((x) => x + x).join(''); const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)); return r === g && g === b; }
    m = c.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    return !!m && m[1] === m[2] && m[2] === m[3];
  };
  const colours = (s) => (s.match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g) || []);
  const svgs = ['map-herzl91-wide.svg', 'map-herzl91-tall.svg'].map((f) => fs.readFileSync(path.join(root, 'assets', 'img', 'laser', f), 'utf8'));
  const inlineCss = (html.match(/style="[^"]*"/g) || []).join(' ') + ' ' + ((html.match(/<meta name="theme-color" content="([^"]+)"/) || [])[1] || '');
  const notGrey = colours(css.replace(/\/\*[\s\S]*?\*\//g, '')).concat(colours(inlineCss), colours(svgs.join(' ').replace(/&#\d+;/g, ''))).filter((c) => !grey(c));
  check('file: black, white and greys only in the page\'s stylesheet, inline styles and the map', notGrey.length === 0, [...new Set(notGrey)].join(' '));
  check('file: no named or hsl colours in the stylesheet', !/\b(hsl|oklch|lab|lch|color-mix)\(|:\s*(red|blue|green|pink|purple|orange|yellow|crimson|maroon|gold)\b/i.test(css.replace(/\/\*[\s\S]*?\*\//g, '')));

  // every local file the page names is in the repo
  const refs = new Set();
  (html + ' ' + css).replace(/(?:src|href|srcset|imagesrcset)="([^"]+)"|url\(([^)]+)\)/g, (m, a, b) => {
    (a || b || '').split(',').forEach((part) => { const u = part.trim().split(/\s+/)[0].replace(/^['"]|['"]$/g, ''); if (/^\/(assets|css|js)\//.test(u)) refs.add(u.split('#')[0].split('?')[0]); });
    return m;
  });
  const missing = [...refs].filter((u) => !fs.existsSync(path.join(root, u)));
  check('file: all ' + refs.size + ' local files the page names exist', missing.length === 0, missing.join(' '));
  // ...and no laser image is left unused (the page, its stylesheet and its results list are the only users)
  const resultsJs = fs.existsSync(path.join(root, 'js', 'laser-results.js')) ? fs.readFileSync(path.join(root, 'js', 'laser-results.js'), 'utf8') : '';
  const users = html + css + js + resultsJs + fs.readFileSync(path.join(root, 'index.html'), 'utf8') + fs.readFileSync(path.join(root, 'css', 'main.css'), 'utf8');
  const unused = [];
  (function scan(dir, rel) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
      if (e.isDirectory()) return scan(path.join(dir, e.name), rel + e.name + '/');
      if (e.name === 'README.md') return;
      const stem = e.name.replace(/-\d+\.(avif|webp|jpg|png)$/, '').replace(/\.(svg|png|jpg|webp|avif|mp4)$/, '').replace(rel === 'results-hd/' ? /-(before|after)$/ : /^$/, '');
      if (users.indexOf(rel + e.name) === -1 && users.indexOf(stem) === -1) unused.push(rel + e.name);
    });
  })(path.join(root, 'assets', 'img', 'laser'), '');
  check('file: no unused image in assets/img/laser', unused.length === 0, unused.slice(0, 12).join(' '));
  // the before/after list: the high-quality set only, every file it names is there, and the old set is gone
  const sandbox = { window: { matchMedia: () => ({ matches: false }) }, document: { documentElement: { classList: { contains: () => false } } } };
  require('vm').runInNewContext(resultsJs, sandbox);
  const list = sandbox.window.LaserResults.list, hd = path.join(root, 'assets', 'img', 'laser', 'results-hd'), gone = [];
  list.forEach((e) => ['before', 'after'].forEach((s) => {
    e.widths.forEach((w) => ['avif', 'webp'].forEach((x) => { const f = e.id + '-' + s + '-' + w + '.' + x; if (!fs.existsSync(path.join(hd, f))) gone.push(f); }));
    const j = e.id + '-' + s + '-' + (e.shape === 'wide' ? 960 : 800) + '.jpg'; if (!fs.existsSync(path.join(hd, j))) gone.push(j);
  }));
  check('file: before/after list of ' + list.length + ' real results: every AVIF, WebP and JPEG fallback it names exists in results-hd', list.length === 15 && gone.length === 0, gone.slice(0, 8).join(' '));
  check('file: the old before/after folder is gone and nothing names it', !fs.existsSync(path.join(root, 'assets', 'img', 'laser', 'results')) && !/laser\/results\//.test(html + css + js + resultsJs));
  check('file: the four pairs that cannot be lined up are side by side, the rest have the compare control',
    list.filter((e) => e.kind === 'side').map((e) => e.id).sort().join() === 'back-fairy,hand-anchor,hand-rose,shoulder-colour' && list.filter((e) => e.kind === 'compare').length === 11);
  // the owner's copy speaks to "you" in the plural everywhere: no singular imperative on a button or label
  const words = (html.replace(/<script[\s\S]*?<\/script>/g, ' ') + ' ' + resultsJs + ' ' + fs.readFileSync(path.join(root, 'js', 'common.js'), 'utf8')).match(/(^|[\s>"'(])(קבע|שלח|התקשר|חייג|צור|פתח|נווט|תגיע|בוא|לחץ|גלה|ראה|קרא|שאל|דבר|כתוב|קבל)(?=[\s<"'.,!?:)])/g) || [];
  check('wording: plural throughout (קבעו, שלחו, חייגו...), no singular imperative anywhere', words.length === 0 && (html.match(/קבעו ייעוץ חינם/g) || []).length >= 2, words.join(' '));
  const big = [];
  (function scan(dir) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) return scan(f);
      const kb = fs.statSync(f).size / 1024;
      if (kb > 260) big.push(e.name + ' ' + Math.round(kb) + ' kB');
    });
  })(path.join(root, 'assets', 'img', 'laser'));
  check('file: no laser image is over 260 kB', big.length === 0, big.join(' '));
  check('file: the preview copies are gone', !fs.existsSync(path.join(root, 'laser', 'redesign')) && !fs.existsSync(path.join(root, 'laser', 'variants')) &&
    !fs.existsSync(path.join(root, 'css', 'laser-rd-a.css')) && !fs.existsSync(path.join(root, 'css', 'laser-rd-b.css')) && !fs.existsSync(path.join(root, 'js', 'laser-rd.js')));
  check('file: the first-screen button comes before the five facts, and the 10 years of laser removal lead them', html.indexOf('data-hero-cta') > -1 && html.indexOf('data-hero-cta') < html.indexOf('<ul class="facts">') && (html.match(/<ul class="facts">([\s\S]*?)<\/ul>/)[1].match(/<li>/g) || []).length === 5 && /<ul class="facts">\s*<li>יותר מ־10 שנות ניסיון בהסרת קעקועים בלייזר\.<\/li>/.test(html));
}

/* ---------- SEO, structured data, links, the studio's facts (once, Chromium desktop) ---------- */
async function seoChecks(browser) {
  const { ctx, page, log } = await open(browser, DESK);
  await walk(page);
  const d = await page.evaluate(async () => {
    const q = (s) => document.querySelector(s);
    const meta = (s) => (q(s) ? q(s).content : '');
    const get = async (u) => { for (let i = 0; i < 3; i++) { try { return await fetch(u); } catch (e) { await new Promise((r) => setTimeout(r, 300)); } } return { status: 'failed to fetch', ok: false, text: async () => '' }; };
    const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent));
    const faqLd = ld.find((x) => x['@type'] === 'FAQPage');
    const norm = (t) => t.replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
    const faq = [...document.querySelectorAll('.faq details')].map((el) => ({ q: norm(el.querySelector('summary').textContent), a: norm(el.querySelector('p').textContent) }));
    const links = [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'));
    const internal = [...new Set(links.filter((h) => h[0] === '/' || h[0] === '#'))];
    const status = {};
    for (const h of internal) {
      if (h[0] === '#') { status[h] = document.getElementById(h.slice(1)) ? 200 : 404; continue; }
      const res = await get(h.split('#')[0]);
      status[h] = res.status;
      if (res.ok && h.includes('#')) { const doc = new DOMParser().parseFromString(await res.text(), 'text/html'); if (!doc.getElementById(h.split('#')[1])) status[h] = 'no #' + h.split('#')[1]; }
    }
    const icons = {};
    for (const l of document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]')) icons[l.getAttribute('href')] = (await get(l.getAttribute('href'))).status;
    const og = meta('meta[property="og:image"]');
    const ogSize = await new Promise((res) => { const i = new Image(); i.onload = () => res(i.naturalWidth + 'x' + i.naturalHeight); i.onerror = () => res('broken'); i.src = new URL(og).pathname; });
    const sm = await (await get('/sitemap.xml')).text();
    return {
      title: document.title, desc: meta('meta[name="description"]'), canonical: q('link[rel="canonical"]').href,
      robots: meta('meta[name="robots"]'), lang: document.documentElement.lang + '/' + document.documentElement.dir,
      og: { type: meta('meta[property="og:type"]'), url: meta('meta[property="og:url"]'), title: meta('meta[property="og:title"]'), desc: meta('meta[property="og:description"]'), image: og, locale: meta('meta[property="og:locale"]'),
        w: meta('meta[property="og:image:width"]'), h: meta('meta[property="og:image:height"]'), card: meta('meta[name="twitter:card"]'), size: ogSize },
      theme: meta('meta[name="theme-color"]'), icons,
      ldTypes: ld.map((x) => x['@type']), service: ld.find((x) => x['@type'] === 'Service'),
      faqSame: !!faqLd && faqLd.mainEntity.length === faq.length && faqLd.mainEntity.every((e, i) => norm(e.name) === faq[i].q && norm(e.acceptedAnswer.text).replace('מ-200 ₪', 'מ־₪200') === faq[i].a),
      faqN: faq.length, faqLdN: faqLd ? faqLd.mainEntity.length : 0,
      ldText: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent).join(' '),
      tel: [...new Set(links.filter((h) => h.indexOf('tel:') === 0))], wa: [...new Set(links.filter((h) => /wa\.me/.test(h)).map((h) => h.split('?')[0]))],
      waText: decodeURIComponent((links.find((h) => /wa\.me/.test(h)) || '').split('text=')[1] || ''),
      external: [...new Set(links.filter((h) => /^https?:/.test(h) && !/wa\.me/.test(h)))],
      status, text: document.querySelector('main').textContent, html: document.documentElement.outerHTML,
      hours: [...document.querySelectorAll('#contact .cell')][0].innerText.replace(/\s+/g, ' '),
      inSitemap: sm.includes('<loc>https://lizvampiretattoo.com/laser/</loc>'), smText: sm,
      blank: [...document.querySelectorAll('a[target="_blank"]')].every((a) => /noopener/.test(a.rel)),
    };
  });
  check('title + description: הסרת קעקועים בלייזר, ראשון לציון, the machine, the price, free consultation',
    /^הסרת קעקועים בלייזר בראשון לציון/.test(d.title) && /הסרת קעקועים בלייזר בראשון לציון/.test(d.desc) && /פיקו 4 מבית לומניס/.test(d.desc) && /200 ₪/.test(d.desc) && /יותר מ-10 שנות ניסיון בהסרה/.test(d.desc) && /מאז 1996/.test(d.desc) && /ייעוץ ראשון חינם/.test(d.desc) && d.desc.length <= 160,
    d.title + ' | ' + d.desc + ' (' + d.desc.length + ')');
  check('indexable: canonical /laser/, no noindex, in sitemap.xml, lang he / rtl',
    d.canonical === 'https://lizvampiretattoo.com/laser/' && !/noindex/.test(d.robots) && d.inSitemap && d.lang === 'he/rtl', JSON.stringify({ c: d.canonical, r: d.robots, s: d.inSitemap, l: d.lang }));
  check('Open Graph: website, he_IL, this URL, the page title and description, a 1200×630 image that loads; twitter large card',
    d.og.type === 'website' && d.og.locale === 'he_IL' && d.og.url === 'https://lizvampiretattoo.com/laser/' && d.og.title === d.title && d.og.desc === d.desc &&
    /^https:\/\/lizvampiretattoo\.com\/assets\/img\//.test(d.og.image) && d.og.size === '1200x630' && d.og.w === '1200' && d.og.h === '630' && d.og.card === 'summary_large_image', JSON.stringify(d.og));
  // asked from here, not from the page: Playwright does not let a page with routes fetch /favicon.ico
  for (const u of Object.keys(d.icons)) d.icons[u] = (await fetch(BASE + u)).status;
  check('favicons and the touch icon all load; theme colour is white', Object.keys(d.icons).length >= 5 && Object.values(d.icons).every((s) => s === 200) && /^#fff(fff)?$/i.test(d.theme), JSON.stringify(d.icons) + ' ' + d.theme);
  check('JSON-LD: BreadcrumbList + Service (from ₪200) + FAQPage; FAQ answers are the visible ones',
    d.ldTypes.join() === 'BreadcrumbList,Service,FAQPage' && d.service.offers.priceSpecification.minPrice === 200 && d.faqSame && d.faqN === 8,
    JSON.stringify({ t: d.ldTypes, same: d.faqSame, n: d.faqN, ld: d.faqLdN }));
  check('the before/after photos stay out of the structured data and the sitemap', !/results(-hd)?\/|before|after/i.test(d.ldText) && !/assets\/img\/laser/.test(d.smText));
  check('leads: every call link is 054-226-4377, every WhatsApp link is wa.me/972542264377, the studio landline is nowhere a reader can see or tap',
    d.tel.join() === TEL && d.wa.join() === WA && !/9503487|950-3487/.test(d.html.replace(/<script[\s\S]*?<\/script>/g, '')) && /הסרת קעקוע בלייזר/.test(d.waText), JSON.stringify({ tel: d.tel, wa: d.wa, text: d.waText }));
  const bad = Object.keys(d.status).filter((k) => d.status[k] !== 200);
  check('no broken links: ' + Object.keys(d.status).length + ' internal links and anchors all resolve', bad.length === 0, JSON.stringify(bad.map((k) => k + ' ' + d.status[k])));
  const okExt = (h) => h === IG || /^https:\/\/www\.google\.com\/maps\/(place\/\?q=place_id:|search\/\?api=1&query=)/.test(h) || /^https:\/\/waze\.com\/ul\?ll=31\.96\d+%2C34\.80\d+&navigate=yes$/.test(h) || h === 'https://www.openstreetmap.org/copyright';
  check('outside links are only: the reviews and the map on Google Maps, Waze, the removal Instagram, the map credit', d.external.length >= 4 && d.external.every(okExt), JSON.stringify(d.external.filter((h) => !okExt(h))));
  check('new-tab links carry rel=noopener', d.blank);
  const T = d.text.replace(/ /g, ' ');
  check('studio facts on the page: פיקו 4 מבית לומניס, all ink colours, numbing cream 18%, 6–8 sessions, a month and a half, from ₪200, packages, free first consultation, age 16, Ministry of Health licence',
    /פיקו 4 מבית לומניס/.test(T) && /כל צבעי הדיו/.test(T) && /קרם אלחוש בהכנת רוקחים \(18%\)/.test(T) && /כחצי שעה/.test(T) && /6 עד 8 טיפולים/.test(T) && /כחודש וחצי/.test(T) &&
    /₪\s*200/.test(T) && /חבילה של כמה טיפולים זולה יותר/.test(T) && /הייעוץ הראשון חינם/.test(T) && /מגיל 16/.test(T) && /רישיון משרד הבריאות/.test(T) && /מספר קטן של טיפולים/.test(T));
  check('no operator / training / certification claim, no test patch, no technical jargon',
    !/class="ph"/.test(d.html) && !/000/.test(T) && !/הסמכ|מוסמכ|הכשר|תעוד|מי מטפל|טסט|בדיקת עור|Q-Switched|ננומטר|nm\b/.test(T) && !/הדגמה בלבד/.test(T), '');
  check('owner wording (8 Dec): Israeli machine with no word about other countries; the tattoo fades from session to session, no clean-skin or full-removal promise',
    /מכשיר ישראלי/.test(T) && /הקעקוע דוהה מטיפול לטיפול/.test(T) && !/סיני|סין|העור נקי|הסרה מלאה|נעלם/.test(d.html), '');
  check('hours on the page: Sun–Thu 11:00–20:00, Fri 10:00–14:00', /11:00–20:00/.test(d.hours) && /10:00–14:00/.test(d.hours) && !/16:00/.test(d.html), d.hours);
  check('SEO pass: no console errors, no failed requests', log.errors.length === 0 && log.failed.length === 0, JSON.stringify(log));
  await ctx.close();
}

/* ---------- what is on the page ---------- */
async function contentChecks(page, T) {
  const d = await page.evaluate(() => {
    const vis = (el) => { if (!el) return false; const s = getComputedStyle(el), r = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.01 && r.width > 1 && r.height > 1; };
    const txt = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
    const h1 = document.querySelectorAll('h1');
    const hero = document.querySelector('#top');
    const fams = {};
    document.querySelectorAll('body *').forEach((el) => {
      if (!vis(el) || !el.childNodes.length) return;
      const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!own) return;
      const f = getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim();
      fams[f] = (fams[f] || 0) + 1;
    });
    const ways = document.querySelector('#ways');
    const cta = hero.querySelector('[data-hero-cta]'), facts = hero.querySelector('.facts');
    const res = document.querySelector('#results');
    return {
      h1n: h1.length, h1: txt(h1[0]), heroText: txt(hero), fams,
      ctaFirst: !!(cta.compareDocumentPosition(facts) & Node.DOCUMENT_POSITION_FOLLOWING) && cta.getBoundingClientRect().bottom <= facts.getBoundingClientRect().top + 1,
      wayTitles: Array.from(ways.querySelectorAll('h3')).filter(vis).map(txt), waySwitch: ways.querySelectorAll('[role=tab],[role=tablist],input,select,button').length,
      sections: ['top', 'how', 'machine', 'ways', 'results', 'about', 'price', 'faq', 'contact'].filter((id) => !document.getElementById(id)),
      figcapsElsewhere: Array.from(document.querySelectorAll('figcaption')).filter((f) => !f.closest('#results')).length,
      alts: Array.from(document.images).map((i) => i.alt),
      imgsNoSize: Array.from(document.images).filter((i) => !i.getAttribute('width') || !i.getAttribute('height')).length,
      about: txt(document.querySelector('#about')), price: txt(document.querySelector('#price')),
      faqN: document.querySelectorAll('#faq details').length,
      contact: txt(document.querySelector('#contact')),
      foot: !!document.querySelector('footer'), bar: !!document.querySelector('.mobile-bar'),
      lang: document.documentElement.lang, dir: document.documentElement.dir,
      links: Array.from(document.querySelectorAll('a[href]')).map((a) => a.getAttribute('href')),
      resText: txt(res), resImgs: Array.from(res.querySelectorAll('img')).map((i) => (i.currentSrc || i.src)),
      resTags: Array.from(res.querySelectorAll('.cmp-tag')).map(txt),
      resCards: res.querySelectorAll('.res').length, resCmp: res.querySelectorAll('.cmp-handle[role=slider]').length,
      igIn: Array.from(document.querySelectorAll('a[href*="instagram.com"]')).map((a) => (a.closest('section,footer') || {}).id || (a.closest('footer') ? 'footer' : '?')),
      map: (() => { const m = document.querySelector('#contact .map img'); return { src: m.currentSrc || m.src, ok: m.complete && m.naturalWidth > 0, alt: m.alt, frames: document.querySelectorAll('iframe').length }; })(),
      mapLinks: Array.from(document.querySelectorAll('#contact .map-links a')).filter(vis).map((a) => a.getAttribute('href')),
    };
  });
  check(T + 'exactly one H1 with the fixed text', d.h1n === 1 && d.h1 === 'הסרת קעקועים בלייזר בראשון לציון', d.h1n + ' ' + d.h1);
  ['יש לכם קעקוע שכבר לא מתאים?', 'תגיעו לייעוץ בחינם, ומשם נחליט ביחד.', 'ליז וומפייר טאטו, הרצל 91, ראשון לציון.', 'יותר מ־10 שנות ניסיון בהסרת קעקועים בלייזר.', 'מסירים את כל צבעי הדיו.', 'מטפלים מגיל 16.', 'לפי הגודל והסוג.', 'לסטודיו רישיון משרד הבריאות.', '054-226-4377']
    .forEach((s) => check(T + 'first screen has: ' + s, d.heroText.replace(/ /g, ' ').indexOf(s) > -1));
  check(T + 'first screen price fact', /טיפול עולה החל מ־\s?₪\s?200, לפי הגודל והסוג\./.test(d.heroText), d.heroText);
  check(T + 'first screen: the button and the line under it sit above the five facts', d.ctaFirst);
  check(T + 'he / rtl', d.lang === 'he' && d.dir === 'rtl');
  check(T + 'rendered fonts are only Suez One and Assistant', Object.keys(d.fams).every((f) => f === 'Suez One' || f === 'Assistant'), JSON.stringify(d.fams));
  check(T + 'every section is present', d.sections.length === 0 && d.foot && d.bar, d.sections.join(','));
  check(T + 'remove and cover-up are both visible, each with its title, no switch', d.wayTitles.length === 2 && d.wayTitles[0] === 'הסרת הקעקוע' && d.wayTitles[1] === 'הבהרה לקראת כיסוי' && d.waySwitch === 0, JSON.stringify(d.wayTitles) + ' switch ' + d.waySwitch);
  check(T + 'before/after: real client results from the one list, with the line main has above them', /תוצאות של לקוחות הסטודיו\./.test(d.resText) && d.resCards >= 6 && d.resImgs.length >= 12 && d.resImgs.every((s) => /\/assets\/img\/laser\/results-hd\//.test(s)), d.resCards + ' cards, ' + d.resImgs.length + ' photos');
  check(T + 'before/after: a compare control on the pairs', d.resCmp >= 4, String(d.resCmp));
  check(T + 'before/after: nothing on a photo but לפני / אחרי', d.resTags.length >= 8 && d.resTags.every((c) => c === 'לפני' || c === 'אחרי'), [...new Set(d.resTags)].join(','));
  check(T + 'no illustration line, no AI before/after image', !/המחשה|לא צילומים של לקוחות/.test(d.resText) && d.resImgs.every((s) => !/\/(before|after)-[12]-/.test(s)));
  check(T + 'the removal Instagram is linked from the results (and elsewhere on the page)', d.links.filter((h) => h === 'https://www.instagram.com/liz_vampire_removal/').length >= 2 && d.igIn.indexOf('results') > -1, JSON.stringify(d.igIn));
  check(T + 'no captions on any other picture', d.figcapsElsewhere === 0, String(d.figcapsElsewhere));
  check(T + 'no AI or "illustration" wording in alt texts', d.alts.every((a) => !/AI|המחשה|בינה|נוצר/.test(a)));
  check(T + 'every image has width and height', d.imgsNoSize === 0, String(d.imgsNoSize));
  check(T + 'studio: rating, more than 10 years of laser removal, and licence', /4\.6/.test(d.about) && /244/.test(d.about) && /יותר מ־10 שנות ניסיון בהסרת קעקועים בלייזר\./.test(d.about) && /לסטודיו רישיון משרד הבריאות/.test(d.about));
  check(T + 'price: from 200 and free consultation', /200/.test(d.price) && /חינם/.test(d.price));
  check(T + 'questions: 8', d.faqN === 8, String(d.faqN));
  check(T + 'contact: address, hours, phone', /הרצל 91/.test(d.contact) && /11:00–20:00/.test(d.contact) && /10:00–14:00/.test(d.contact) && /054-226-4377/.test(d.contact));
  check(T + 'map: a drawn (vector) map that loads, with its description, and no embedded frame', /map-herzl91-(wide|tall)\.svg$/.test(d.map.src) && d.map.ok && /הרצל 91/.test(d.map.alt) && d.map.frames === 0, JSON.stringify(d.map));
  check(T + 'map: links to Google Maps and to Waze, and the OpenStreetMap credit', d.mapLinks.length === 3 && /google\.com\/maps/.test(d.mapLinks[0]) && /waze\.com\/ul\?ll=31\.96/.test(d.mapLinks[1]) && /openstreetmap\.org\/copyright/.test(d.mapLinks[2]), JSON.stringify(d.mapLinks));
  check(T + 'phone links go to the laser line', d.links.filter((h) => /^tel:/.test(h)).every((h) => h === TEL));
  check(T + 'WhatsApp links go to the laser line', d.links.filter((h) => /wa\.me/.test(h)).every((h) => h.indexOf(WA) === 0));
}

/* ---------- black and white: nothing a reader sees is drawn in a colour (photos aside) ---------- */
async function monoChecks(page, T) {
  const bad = await page.evaluate(() => {
    const out = [];
    const chroma = (c) => { const m = String(c).match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+))?/); if (!m) return /^(color\(|oklch|lab|lch|hsl)/.test(String(c)) ? 99 : 0; if (m[4] !== undefined && +m[4] === 0) return 0; return Math.max(+m[1], +m[2], +m[3]) - Math.min(+m[1], +m[2], +m[3]); };
    const props = ['color', 'backgroundColor', 'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor', 'outlineColor', 'fill', 'stroke', 'textDecorationColor', 'caretColor', 'columnRuleColor'];
    document.querySelectorAll('body, body *').forEach((el) => {
      if (/^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName)) return;
      const lists = [getComputedStyle(el), getComputedStyle(el, '::before'), getComputedStyle(el, '::after')];
      lists.forEach((s, i) => {
        props.forEach((p) => { if (chroma(s[p]) > 3) out.push((el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || el.tagName) + (i ? '::' + (i === 1 ? 'before' : 'after') : '') + ' ' + p + ' ' + s[p]); });
        (String(s.boxShadow) + ' ' + String(s.backgroundImage) + ' ' + String(s.textShadow)).replace(/rgba?\([^)]*\)/g, (c) => { if (chroma(c) > 3) out.push((el.className || el.tagName) + ' shadow/gradient ' + c); return c; });
      });
    });
    return [...new Set(out)].slice(0, 8);
  });
  check(T + 'black and white only: no coloured text, ground, line, icon or shadow anywhere on the page', bad.length === 0, bad.join(' | '));
}

async function layoutChecks(page, T, size) {
  const d = await page.evaluate(() => {
    const vis = (el) => { const s = getComputedStyle(el), r = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.01 && r.width > 1 && r.height > 1; };
    const de = document.documentElement;
    const small = [];
    document.querySelectorAll('a[href], button, summary, input, [role=button], [role=slider]').forEach((el) => {
      if (!vis(el)) return;
      let p = el; let hidden = false;
      while ((p = p.parentElement)) { const s = getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden') { hidden = true; break; } }
      if (hidden) return;
      // layout size, so a scroll-driven scale that has not played yet does not count
      const r = { width: el.offsetWidth || el.getBoundingClientRect().width, height: el.offsetHeight || el.getBoundingClientRect().height };
      if (r.width < 43.5 || r.height < 43.5) small.push((el.textContent.trim().slice(0, 24) || el.className || el.tagName) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
    });
    const broken = Array.from(document.images).filter((i) => i.complete && !i.naturalWidth).map((i) => i.currentSrc || i.src);
    const out = [];
    document.querySelectorAll('main *, footer *, header *').forEach((el) => {
      if (!vis(el)) return;
      const r = el.getBoundingClientRect();
      if (r.right > innerWidth + 1 || r.left < -1) {
        let p = el, clipped = false;
        while ((p = p.parentElement)) { const o = getComputedStyle(p); if (/hidden|clip|auto|scroll/.test(o.overflowX)) { clipped = true; break; } }
        if (!clipped && el.textContent.trim()) out.push((el.className || el.tagName) + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
      }
    });
    // a picture is never stretched: it either fills its frame by cropping (cover) or sits whole inside it (contain), and it is sharp for this screen
    const soft = [], stretched = [];
    Array.from(document.images).forEach((i) => {
      if (!vis(i) || /\.svg$/.test(i.currentSrc)) return;
      const s = getComputedStyle(i), r = i.getBoundingClientRect();
      if (r.width < 30) return;
      const fit = s.objectFit, ar = i.naturalWidth / i.naturalHeight, box = r.width / r.height;
      if (fit !== 'cover' && fit !== 'contain' && Math.abs(ar - box) / ar > 0.03) stretched.push(i.currentSrc.split('/').pop() + ' ' + fit);
    });
    const head = document.querySelector('.top'), nav = head.querySelector('nav'), brand = head.querySelector('.brand');
    const nr = nav.getBoundingClientRect(), br = brand.getBoundingClientRect();
    return { sw: de.scrollWidth, cw: de.clientWidth, small, broken, out: out.slice(0, 6), soft, stretched,
      navOff: Math.round((nr.left + nr.right) / 2 - de.clientWidth / 2), brandRight: Math.round(de.clientWidth - br.right), navLinks: Array.from(nav.querySelectorAll('a')).filter(vis).length, navFirst: (function (a) { return a.textContent.trim() + '|' + a.getAttribute('href'); })(Array.from(nav.querySelectorAll('a')).filter(vis)[0]),
      navRow: (function (l) { return l.every((a) => Math.abs(a.getBoundingClientRect().top - l[0].getBoundingClientRect().top) < 2 && a.getBoundingClientRect().height < 60 && a.getBoundingClientRect().left >= 0); })(Array.from(nav.querySelectorAll('a')).filter(vis)), navClear: nr.right <= br.left - 6 && nr.left >= 0,
      headBg: getComputedStyle(head).backgroundColor };
  });
  check(T + 'no sideways scroll', d.sw <= d.cw, d.sw + ' > ' + d.cw);
  check(T + 'nothing sticks out of the page', d.out.length === 0, d.out.join(' | '));
  check(T + 'tap targets are at least 44 px', d.small.length === 0, d.small.slice(0, 8).join(' | '));
  check(T + 'no broken image', d.broken.length === 0, d.broken.join(' '));
  check(T + 'no stretched picture', d.stretched.length === 0, d.stretched.join(' '));
  if (size.w >= 900) check(T + 'header: logo at the right, six links centred on the page (the main site first), white bar', d.navLinks === 6 && d.navFirst === 'ליז וומפייר|/' && Math.abs(d.navOff) <= 1 && d.brandRight < 120 && /rgb\(255, 255, 255\)/.test(d.headBg), JSON.stringify(d));
  else check(T + 'header: logo at the right, the main-site link and the contact link on one row clear of the logo, white bar', d.navLinks === 2 && d.navFirst === 'ליז וומפייר|/' && d.navRow && d.navClear && d.brandRight < 60 && /rgb\(255, 255, 255\)/.test(d.headBg), JSON.stringify(d));
}

/* ---------- every photo is sharp enough for the screen it is on (the file the browser chose against the box it fills) ---------- */
async function sharpChecks(browser, name) {
  for (const [size, dpr] of [[PHONE, 2], [PHONE, 3], [DESK, 1], [DESK, 2], [WIDTHS[5], 1]]) {
    const T = name + ' ' + size.w + ' @' + dpr + 'x: ';
    const { ctx, page } = await open(browser, size, { dpr });
    await walk(page);
    await page.waitForFunction(() => Array.from(document.images).every((i) => i.complete), null, { timeout: 10000 }).catch(() => {});
    const soft = await page.evaluate(async (dpr) => {
      const out = [];
      for (const i of Array.from(document.images)) {
        const s = getComputedStyle(i), r = i.getBoundingClientRect();
        if (s.display === 'none' || r.width < 30 || /\.svg$/.test(i.currentSrc) || i.closest('#results')) continue;
        let p = i, off = false; while ((p = p.parentElement)) { if (getComputedStyle(p).display === 'none') off = true; } if (off) continue;
        const real = await new Promise((res) => { const t = new Image(); t.onload = () => res([t.naturalWidth, t.naturalHeight]); t.onerror = () => res([0, 0]); t.src = i.currentSrc; });
        const pad = ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom'].map((k) => parseFloat(s[k]));
        const bw = r.width - pad[0] - pad[1], bh = r.height - pad[2] - pad[3];
        const k = s.objectFit === 'contain' ? Math.min(bw / real[0], bh / real[1]) : Math.max(bw / real[0], bh / real[1]);   // css px drawn per file px
        const have = 1 / (k * dpr);
        if (have < 0.9) out.push(i.currentSrc.split('/').pop() + ' ' + real.join('x') + ' in ' + Math.round(bw) + 'x' + Math.round(bh) + ' = ' + have.toFixed(2) + 'x');
      }
      return out;
    }, dpr);
    // the maker's product picture is 650 px wide at its source and only a plain enlargement of it is used; the logo is 165 px
    const real = soft.filter((s) => !/^piqo4-1300|^logo-nav/.test(s));
    check(T + 'every photo has at least 0.9 file pixels per screen pixel', real.length === 0, real.join(' | '));
    await ctx.close();
  }
}

async function barChecks(page, T, size) {
  const state = () => page.evaluate(() => { const b = document.querySelector('.mobile-bar'); const s = getComputedStyle(b); const r = b.getBoundingClientRect(); return { shown: s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.5 && r.top < innerHeight - 10, display: s.display }; });
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(350);
  const top = await state();
  if (size.w >= 900) { check(T + 'no bottom bar on desktop', top.display === 'none'); return; }
  check(T + 'bottom bar is hidden on the first screen', !top.shown);
  const first = await page.evaluate(() => { const c = document.querySelector('[data-hero-cta] a.btn:not([style*="none"])'); const a = Array.from(document.querySelectorAll('[data-hero-cta] a.btn')).find((x) => x.getBoundingClientRect().height > 0); const r = a.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, vh: innerHeight }; });
  check(T + 'the first-screen button is in view without scrolling', first.top > 0 && first.bottom <= first.vh, JSON.stringify(first));
  // just before the first screen's button leaves: still hidden
  await page.evaluate(() => { const c = Array.from(document.querySelectorAll('[data-hero-cta] a.btn')).find((x) => x.getBoundingClientRect().height > 0); const r = c.getBoundingClientRect(); scrollBy(0, r.bottom - 80); });
  await page.waitForTimeout(500);
  const mid = await page.evaluate(() => Array.from(document.querySelectorAll('[data-hero-cta] a.btn')).find((x) => x.getBoundingClientRect().height > 0).getBoundingClientRect().bottom);
  const s2 = await state();
  check(T + 'bottom bar still hidden while the first button is on screen', mid > 0 ? !s2.shown : true, 'button bottom ' + Math.round(mid));
  await page.evaluate(() => { const c = document.querySelector('[data-hero-cta]'); scrollBy(0, c.getBoundingClientRect().bottom + 60); });
  await page.waitForTimeout(700);
  check(T + 'bottom bar shows after the first button has scrolled away', (await state()).shown);
  const cover = await page.evaluate(() => { const b = document.querySelector('.mobile-bar').getBoundingClientRect(); const t = document.querySelector('.a11y-tab'); if (!t) return 'none'; const r = t.getBoundingClientRect(); return (r.bottom <= b.top + 1 || r.top >= b.bottom) ? 'clear' : 'overlap ' + Math.round(r.top) + '-' + Math.round(r.bottom) + ' bar ' + Math.round(b.top); });
  check(T + 'accessibility button does not sit on the bar', cover === 'clear', cover);
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(600);
  check(T + 'bottom bar hides again back at the top', !(await state()).shown);
}

/* ---------- the before/after grid at every width: the right file format, nothing shown soft, an even grid ---------- */
async function resultsChecks(page, T, size, name) {
  const btn = await page.evaluate(() => Array.from(document.querySelectorAll('.hero .btn')).filter((b) => b.getBoundingClientRect().height > 0).map((b) => b.textContent.replace(/\s+/g, ' ').trim()));
  check(T + 'first-screen button reads "קבעו ייעוץ חינם…" (plural)', btn.length === 1 && /^קבעו ייעוץ חינם (בוואטסאפ|בטלפון)/.test(btn[0]), JSON.stringify(btn));
  await page.evaluate(() => { const m = document.querySelector('[data-results-more]'); if (m && !m.hidden) m.click(); });
  await page.evaluate(async () => { const s = document.querySelector('#results'); const t = s.getBoundingClientRect().top + scrollY; for (let y = t - 200; y < t + s.offsetHeight; y += 250) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 100)); } });
  await page.waitForFunction(() => Array.from(document.querySelectorAll('#results img')).every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 10000 }).catch(() => {});
  const d = await page.evaluate(() => {
    const list = document.querySelector('[data-results]'), lr = list.getBoundingClientRect();
    const imgs = Array.from(list.querySelectorAll('img')).map((i) => { const p = i.parentElement, r = i.getBoundingClientRect(); const src = Array.from(p.children).filter((c) => c.tagName === 'SOURCE').map((c) => c.type).join();
      return { id: i.closest('.res').getAttribute('data-id'), pic: p.tagName, src, fallback: i.getAttribute('src').split('.').pop(), cur: i.currentSrc.split('.').pop(), file: +(i.currentSrc.match(/-(\d+)\.\w+$/) || [])[1], ok: i.complete && i.naturalWidth > 0, w: Math.round(r.width), h: Math.round(r.height), wide: !!i.closest('.res-wide') }; });
    const rows = {};
    Array.from(list.children).forEach((li) => { const r = li.getBoundingClientRect(); const k = Math.round(r.top); rows[k] = (rows[k] || 0) + r.width + 8; });
    return { imgs, listW: Math.round(lr.width), rows: Object.keys(rows).map((k) => Math.round(rows[k] - 8)), cols: getComputedStyle(list).gridTemplateColumns.split(' ').length, dpr: devicePixelRatio,
      side: Array.from(list.querySelectorAll('.res-side')).map((li) => li.getAttribute('data-id') + ':' + li.querySelectorAll('.cmp-handle').length + ':' + li.querySelectorAll('.sbs-cell').length).sort().join(' '),
      sliders: list.querySelectorAll('.res-compare .cmp-handle[role=slider]').length };
  });
  const fmt = name === 'chromium' ? ['avif'] : ['avif', 'webp'];
  check(T + 'before/after: 30 photos, each in a <picture> with AVIF and WebP sources and a JPEG fallback; all loaded', d.imgs.length === 30 && d.imgs.every((i) => i.pic === 'PICTURE' && i.src === 'image/avif,image/webp' && i.fallback === 'jpg' && i.ok), JSON.stringify(d.imgs.filter((i) => !(i.pic === 'PICTURE' && i.src === 'image/avif,image/webp' && i.fallback === 'jpg' && i.ok)).slice(0, 3)));
  check(T + 'before/after: the browser takes ' + fmt.join(' or ').toUpperCase() + ' from the high-quality set', d.imgs.every((i) => fmt.indexOf(i.cur) > -1), [...new Set(d.imgs.map((i) => i.cur))].join());
  check(T + 'before/after: no photo is shown larger than 420 px (the small originals stay sharp), and every file has at least its frame in pixels', d.imgs.every((i) => (i.wide ? i.w <= 840 : i.w <= 420) && i.file >= i.w * 0.95), JSON.stringify(d.imgs.filter((i) => !((i.wide ? i.w <= 840 : i.w <= 420) && i.file >= i.w * 0.95)).slice(0, 4)));
  check(T + 'before/after: the four pairs that do not line up are two photos side by side (no divider); the other eleven have the divider', d.side === 'back-fairy:0:2 hand-anchor:0:2 hand-rose:0:2 shoulder-colour:0:2' && d.sliders === 11, d.side + ' / ' + d.sliders);
  if (d.cols === 3) check(T + 'before/after: the grid is even, every row is full', d.rows.length === 7 && d.rows.every((w) => Math.abs(w - d.listW) <= 2), d.listW + ': ' + d.rows.join());
  await page.evaluate(() => scrollTo(0, 0));
}

/* ---------- the picture beside the reading column (desktop): one per half, and it never changes ---------- */
async function stageChecks(browser, name) {
  const T = name + ' 1440 stage: ';
  const { ctx, page } = await open(browser, DESK);
  await walk(page);
  const go = (sel, frac) => page.evaluate(([sel, frac]) => { const e = document.querySelector(sel); const r = e.getBoundingClientRect(); scrollTo(0, r.top + scrollY + r.height * frac - innerHeight / 2); }, [sel, frac]);
  const read = (i) => page.evaluate((i) => { const st = document.querySelectorAll('.split .stage')[i]; const figs = st.querySelectorAll('.st'); const img = st.querySelector('img'); const r = st.getBoundingClientRect(); const cs = getComputedStyle(figs[0]);
    return { n: figs.length, imgs: st.querySelectorAll('img').length, src: img.currentSrc.split('/').pop().replace(/-\d+\.\w+$/, ''), file: img.currentSrc.split('/').pop(), op: cs.opacity, vis: cs.visibility, tr: getComputedStyle(img).transform, top: Math.round(r.top), h: Math.round(r.height), anim: st.getAnimations({ subtree: true }).length }; }, i);
  const still = (list, want) => list.every((s) => s.n === 1 && s.imgs === 1 && s.src === want && s.file === list[0].file && s.op === '1' && s.vis === 'visible' && (s.tr === 'none' || s.tr === 'matrix(1, 0, 0, 1, 0, 0)') && s.anim === 0);
  const first = [];
  for (const [sel, f] of [['#how', 0.2], ['#how .steps', 0.5], ['#how .slip', 0.5], ['#machine', 0.3], ['#machine', 0.8], ['#ways', 0.5]]) { await go(sel, f); await page.waitForTimeout(350); first.push(await read(0)); }
  check(T + 'first half: one picture only, the treatment photo, the whole way down (no change, no cross-fade, no zoom)', still(first, 'treatment'), JSON.stringify(first));
  check(T + 'first half: the picture stays in place while the text scrolls', first.slice(0, 5).every((s) => s.top === first[0].top && s.h === first[0].h), JSON.stringify(first.map((s) => s.top)));
  const second = [];
  for (const [sel, f] of [['#about', 0.2], ['#about', 0.8], ['#price', 0.5], ['#faq', 0.3], ['#faq', 0.9]]) { await go(sel, f); await page.waitForTimeout(350); second.push(await read(1)); }
  check(T + 'second half: one picture only, the studio photo, the whole way down (no change, no cross-fade, no zoom)', still(second, 'studio-4'), JSON.stringify(second));
  check(T + 'second half: the picture stays in place while the text scrolls', second.slice(1, 4).every((s) => s.top === second[1].top && s.h === second[1].h), JSON.stringify(second.map((s) => s.top)));
  // nothing on the page swaps a picture on scroll: the same files are shown after a second walk, and no script watches the sections
  const shown = () => page.evaluate(() => Array.from(document.querySelectorAll('main img')).filter((i) => !i.closest('#results') && i.getBoundingClientRect().width > 0).map((i) => i.currentSrc.split('/').pop()).join(','));
  const before = await shown(); await walk(page); const after = await shown();
  const d = await page.evaluate(() => ({ marks: document.querySelectorAll('[data-stage],[data-stage-item],[data-level],[data-split]').length,
    inCol: ['.inl-draw', '.inl-machine', '.inl-sketch'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.width > 100 && r.height > 60; }),
    hidden: ['.inl-hero', '.inl-studio', '.inl-consult'].map((s) => getComputedStyle(document.querySelector(s)).display) }));
  check(T + 'no picture anywhere changes on scroll, and nothing is left of the cross-fade sequence', before === after && d.marks === 0, d.marks + ' marks; ' + (before === after ? 'same files' : before + ' -> ' + after));
  check(T + 'the drawing, the machine and the sketch sit in the text column; the three photos the fixed pictures stand for are not repeated', d.inCol.every(Boolean) && d.hidden.every((x) => x === 'none'), JSON.stringify(d));
  await ctx.close();
}

/* ---------- the Google Ads sitelinks open /laser/#price, #machine, #faq and #how: each lands on its own section ---------- */
const ANCHORS = { how: 'איך מסירים קעקוע בלייזר', machine: 'המכשיר: פיקו', price: 'הסרת קעקוע בלייזר, החל מ', faq: 'שאלות על הסרת קעקועים' };
async function anchorChecks(browser, name) {
  for (const size of [PHONE, DESK]) {
    for (const id of Object.keys(ANCHORS)) {
      const T = name + ' ' + size.width + ' /laser/#' + id + ': ';
      const { ctx, page, log } = await open(browser, size, { query: '#' + id });
      await page.waitForTimeout(1500);      // fonts, pictures above and the header settle; the browser keeps the target in place
      const d = await page.evaluate((id) => {
        const sec = document.getElementById(id), h = sec && sec.querySelector('h2');
        if (!sec || !h) return null;
        const hr = h.getBoundingClientRect(), top = document.querySelector('.top').getBoundingClientRect();
        const hit = document.elementFromPoint(Math.round(hr.left + hr.width / 2), Math.round(hr.top + hr.height / 2));
        return { tag: sec.tagName, n: document.querySelectorAll('[id="' + id + '"]').length, title: h.textContent.replace(/\s+/g, ' ').trim(), hTop: Math.round(hr.top), hBottom: Math.round(hr.bottom), headerBottom: Math.round(top.bottom), vh: innerHeight,
          onTitle: !!hit && (hit === h || h.contains(hit)), y: Math.round(scrollY), path: location.pathname + location.hash };
      }, id);
      check(T + 'the id is on its own section, once, and the address stays /laser/#' + id, !!d && d.tag === 'SECTION' && d.n === 1 && d.path === '/laser/#' + id && d.title.indexOf(ANCHORS[id]) === 0, JSON.stringify(d));
      check(T + 'lands on the section: its title is in the top half of the screen, below the header, not covered', !!d && d.y > 0 && d.hTop >= d.headerBottom && d.hBottom < d.vh * 0.5 && d.onTitle, JSON.stringify(d));
      check(T + 'no console errors, no failed requests', log.errors.length === 0 && log.failed.length === 0, JSON.stringify(log).slice(0, 300));
      await ctx.close();
    }
  }
}

/* ---------- opening hours decide which button leads; every tap is tracked once, with the right Ads label ---------- */
async function ctaChecks(engine, browser, size) {
  const view = size.phone ? 'phone' : 'desktop';
  const tag = `${engine} ${size.w} `;
  for (const [name, expectOpen] of [['tueNight', false], ['tueNoon', true], ['fri0930', false], ['fri1030', true], ['fri1330', true], ['fri1430', false]]) {
    const { ctx, page, log } = await open(browser, size, { clock: CLOCK[name] });
    await walk(page, true);
    await page.waitForTimeout(600);
    await page.evaluate(() => document.addEventListener('click', (e) => { if (e.target.closest('a[href^="tel:"],a[href*="wa.me"]')) e.preventDefault(); }));
    const r = await page.evaluate(async (view) => {
      const root = document.documentElement;
      const vis = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
      const kind = (a) => (a.getAttribute('href').indexOf('tel:') === 0 ? 'call' : 'wa');
      const clean = (t) => t.replace(/\(נפתח בוואטסאפ\)/g, '').replace(/\s+/g, ' ').trim();
      const out = { state: root.classList.contains('studio-open') ? 'open' : root.classList.contains('studio-closed') ? 'closed' : 'none' };
      const heroBtn = [...document.querySelectorAll('#top .cta a.btn')].filter(vis);
      out.hero = heroBtn.map(kind).join(); out.heroText = heroBtn.map((a) => clean(a.innerText)).join();
      out.under = [...document.querySelectorAll('#top .cta-alt > span')].filter(vis).map((p) => clean(p.innerText)).join();
      out.cell = [...document.querySelectorAll('.cell-cta a.btn')].filter(vis).map(kind).join();
      const bar = document.querySelector('.mobile-bar');
      if (view === 'phone') {
        const w = [...bar.querySelectorAll('a')].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width);
        out.barWide = kind(w[0]); out.barBoth = w.every(vis) && w[1].getBoundingClientRect().width >= 44;
      } else out.barHidden = getComputedStyle(bar).display === 'none';
      // the tags: gtag.js asked for once, both ids configured
      const dl = (window.dataLayer || []).map((x) => Array.from(x));
      out.config = dl.filter((x) => x[0] === 'config').map((x) => x[1]).join();
      out.gtag = [...document.querySelectorAll('script[src*="googletagmanager.com/gtag/js"]')].map((s) => s.src.split('id=')[1]).join();
      // tap every visible contact link once
      const links = [...document.querySelectorAll('a[href^="tel:"],a[href*="wa.me"]')].filter(vis);
      const sent = (label) => (window.dataLayer || []).filter((x) => x[0] === 'event' && x[1] === 'conversion' && x[2] && x[2].send_to === 'AW-18472197461/' + label).length;
      const ga = (n) => (window.dataLayer || []).filter((x) => x[0] === 'event' && x[1] === n).length;
      out.taps = [];
      for (const a of links) {
        if (!a.closest('.mobile-bar')) { a.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 450)); }
        const b = a.getBoundingClientRect();
        const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        const before = { ev: window.__events.length, call: sent('JLzeCKmD4IMdENW6nehE'), wa: sent('DzqeCJjpyYsdENW6nehE'), gaCall: ga('call_click'), gaWa: ga('whatsapp_click') };
        (hit || a).click();
        const k = kind(a), last = window.__events[window.__events.length - 1] || {};
        out.taps.push({ k, where: (a.closest('section') || {}).id || (a.closest('.mobile-bar') ? 'bar' : a.closest('footer') ? 'footer' : '?'),
          reach: !!hit && a.contains(hit), size: Math.round(b.width) + 'x' + Math.round(b.height),
          ok: window.__events.length === before.ev + 1 && last.name === (k === 'call' ? 'call_click' : 'whatsapp_click') &&
            ga('call_click') === before.gaCall + (k === 'call' ? 1 : 0) && ga('whatsapp_click') === before.gaWa + (k === 'wa' ? 1 : 0) &&
            sent('JLzeCKmD4IMdENW6nehE') === before.call + (k === 'call' ? 1 : 0) && sent('DzqeCJjpyYsdENW6nehE') === before.wa + (k === 'wa' ? 1 : 0) });
      }
      // other taps on the page send no lead
      const ev0 = window.__events.length;
      const other = document.querySelector('.faq summary'); other.scrollIntoView({ block: 'center' }); other.click();
      out.quiet = window.__events.length === ev0;
      return out;
    }, view);
    const lead = expectOpen ? 'call' : 'wa';
    check(tag + name + ': studio ' + (expectOpen ? 'open → call leads' : 'closed → WhatsApp leads') + ' (first screen, contact block' + (view === 'phone' ? ', bottom bar' : '') + ')',
      r.state === (expectOpen ? 'open' : 'closed') && r.hero === lead && r.cell === lead && (view === 'phone' ? r.barWide === lead && r.barBoth : r.barHidden), JSON.stringify({ s: r.state, hero: r.hero, cell: r.cell, bar: r.barWide }));
    if (expectOpen) check(tag + name + ': first-screen button is "קבעו ייעוץ חינם בטלפון", with the WhatsApp line under it', r.heroText === 'קבעו ייעוץ חינם בטלפון' && /^או שלחו וואטסאפ - 054-226-4377$/.test(r.under), r.heroText + ' | ' + r.under);
    else check(tag + name + ': first-screen button is "קבעו ייעוץ חינם בוואטסאפ", with "או חייגו - 054-226-4377" under it', r.heroText === 'קבעו ייעוץ חינם בוואטסאפ' && r.under === 'או חייגו - 054-226-4377', r.heroText + ' | ' + r.under);
    const badTap = r.taps.filter((t) => !t.ok || !t.reach || +t.size.split('x')[1] < 44);
    check(tag + name + ': ' + r.taps.length + ' visible contact links, each reachable, ≥44px tall, tracked once (GA4 event + its own Ads conversion label)',
      r.taps.length >= 6 && badTap.length === 0 && r.taps.some((t) => t.k === 'call') && r.taps.some((t) => t.k === 'wa'), JSON.stringify(badTap.length ? badTap : r.taps.length));
    check(tag + name + ': Google tag loaded once with the GA4 id, GA4 and Ads both configured, and only into the local stub; other taps send no lead',
      r.gtag === GA && r.config === GA + ',' + AW && log.google.length >= 1 && log.google.every((u) => /googletagmanager\.com\/gtag\/js\?id=G-M32DX04HDN/.test(u) || GOOGLE.test(u)) && r.quiet, JSON.stringify({ gtag: r.gtag, config: r.config, n: log.google.length, quiet: r.quiet }));
    check(tag + name + ': no console errors', log.errors.length === 0 && log.failed.length === 0, JSON.stringify(log));
    await ctx.close();
  }
}

async function axeCheck(page, T) {
  await page.addScriptTag({ content: AXE });
  const r = await page.evaluate(async () => { const res = await axe.run(document, { resultTypes: ['violations'] }); return res.violations.map((x) => x.id + ' (' + x.nodes.length + '): ' + x.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' ; ')); });
  check(T + 'axe: 0 violations', r.length === 0, r.join(' || '));
}

/* ---------- the cookie notice: shown on a first visit, gone for good after "הבנתי" ---------- */
async function cookieChecks(browser, name) {
  for (const size of [PHONE, DESK]) {
    const T = name + ' ' + size.w + ' cookie notice: ';
    const { ctx, page, log } = await open(browser, size, { firstVisit: true });
    await page.waitForTimeout(400);
    const a = await page.evaluate(() => {
      const n = document.querySelector('.cookie-note'); if (!n) return null;
      const r = n.getBoundingClientRect(), b = n.querySelector('button').getBoundingClientRect(), cs = getComputedStyle(n);
      const cta = Array.from(document.querySelectorAll('[data-hero-cta] a.btn')).find((x) => x.getBoundingClientRect().height > 0).getBoundingClientRect();
      return { text: n.textContent, link: n.querySelector('a').getAttribute('href'), inView: r.bottom <= innerHeight + 1 && r.top >= 0, btn: Math.round(b.width) + 'x' + Math.round(b.height),
        bg: cs.backgroundColor, overCta: !(r.bottom <= cta.top || r.top >= cta.bottom || r.right <= cta.left || r.left >= cta.right), flag: document.documentElement.classList.contains('cookie-open') };
    });
    check(T + 'shown on a first visit, names Google and links to the privacy policy', !!a && /עוגיות של Google/.test(a.text) && a.link === '/privacy.html' && a.inView && a.flag, JSON.stringify(a));
    check(T + 'does not cover the first-screen button; its own button is at least 44 px', !!a && !a.overCta && +a.btn.split('x')[1] >= 43.5, JSON.stringify(a));
    await axeCheck(page, T);
    await page.click('.cookie-note button');
    const gone = await page.evaluate(() => ({ note: !!document.querySelector('.cookie-note'), flag: document.documentElement.classList.contains('cookie-open'), saved: localStorage.getItem('lv-cookies-ok') }));
    check(T + '"הבנתי" closes it and the choice is remembered', !gone.note && !gone.flag && !!gone.saved, JSON.stringify(gone));
    await page.reload({ waitUntil: 'load' });
    check(T + 'not shown again on the next visit', !(await page.evaluate(() => !!document.querySelector('.cookie-note'))));
    check(T + 'no console errors', log.errors.length === 0, log.errors.join(' | '));
    await ctx.close();
  }
}

/* ---------- speed on a slow phone (Chromium only: 4× slower CPU, 1.6 Mbps, 150 ms latency, cache off) ---------- */
async function speedChecks(browser) {
  const runs = [];
  for (let i = 0; i < 3; i++) {
    const ctx = await browser.newContext({ locale: 'he-IL', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    await ctx.addInitScript('window.__studioNow = ' + CLOCK.tueNight + ';');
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
    let bytes = 0;
    cdp.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; });
    await page.goto(BASE + '/laser/', { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const first = await page.evaluate(() => ({ lcp: window.__lcp, cls: window.__cls, el: String(window.__lcpEl).split('/').pop() }));
    const firstBytes = bytes;
    // read on: the whole page, slowly, the way a visitor scrolls
    await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 400) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } });
    await page.waitForTimeout(1500);
    const cls = await page.evaluate(() => window.__cls);
    runs.push({ lcp: first.lcp, cls, el: first.el, firstKb: Math.round(firstBytes / 1024), allKb: Math.round(bytes / 1024) });
    await ctx.close();
  }
  runs.sort((a, b) => a.lcp - b.lcp);
  const m = runs[1];
  console.log('SPEED  slow phone, median of 3: LCP ' + (m.lcp / 1000).toFixed(2) + ' s (' + m.el + '), CLS ' + m.cls.toFixed(3) + ', first screen ' + m.firstKb + ' kB, whole page ' + m.allKb + ' kB   [' + runs.map((r) => (r.lcp / 1000).toFixed(2) + '/' + r.cls.toFixed(3)).join(', ') + ']');
  check('slow phone: LCP under 2.5 s (median of 3)', m.lcp > 0 && m.lcp < 2500, (m.lcp / 1000).toFixed(2) + ' s');
  check('slow phone: CLS under 0.1 over the whole page (worst of 3)', Math.max.apply(null, runs.map((r) => r.cls)) < 0.1, runs.map((r) => r.cls.toFixed(3)).join(','));
  check('slow phone: the first screen loads under 400 kB', m.firstKb < 400, m.firstKb + ' kB');
}

async function run(browserType, name) {
  const browser = await browserType.launch(name === 'chromium' && process.env.CHROMIUM_CHANNEL ? { channel: process.env.CHROMIUM_CHANNEL } : {});
  if (name === 'chromium') { await seoChecks(browser); await speedChecks(browser); }
  for (const size of WIDTHS) {
    const T = name + ' ' + size.w + ': ';
    const { ctx, page, log } = await open(browser, size);
    await walk(page);
    await page.waitForFunction(() => Array.from(document.images).every((i) => i.complete), null, { timeout: 8000 }).catch(() => {});
    if (size.w === 390 || size.w === 1440) await contentChecks(page, T);
    await layoutChecks(page, T, size);
    await resultsChecks(page, T, size, name);
    await monoChecks(page, T);
    await barChecks(page, T, size);
    await walk(page); await page.waitForTimeout(900); await axeCheck(page, T);
    if (SHOTS) { await page.screenshot({ path: path.join(SHOTS, `laser-${size.w}-${name}-first.png`) }); await page.screenshot({ path: path.join(SHOTS, `laser-${size.w}-${name}-full.png`), fullPage: true }); }
    check(T + 'no console errors', log.errors.length === 0, log.errors.join(' | '));
    check(T + 'no failed requests', log.failed.length === 0, log.failed.join(' | '));
    check(T + 'Google tag is asked for (and answered by the local stub); nothing else leaves the site but the fonts', log.google.length >= 1 && log.other.length === 0, JSON.stringify({ google: log.google.length, other: log.other.slice(0, 4) }));
    await ctx.close();
  }
  await stageChecks(browser, name);
  await anchorChecks(browser, name);
  await sharpChecks(browser, name);
  await cookieChecks(browser, name);
  await ctaChecks(name, browser, PHONE);
  await ctaChecks(name, browser, DESK);

  // Reduced motion: everything is visible without any entrance, and nothing keeps animating.
  for (const size of [WIDTHS[0], PHONE, DESK]) {
    const T = name + ' ' + size.w + ' reduced motion: ';
    const { ctx, page, log } = await open(browser, size, { reduce: true });
    const d = await page.evaluate(() => {
      const hiddenText = [];
      document.querySelectorAll('main h2, main h3, main p, main li, main dt, main dd, main img, main summary').forEach((el) => {
        if (el.closest('.stage') || el.closest('[aria-hidden=true]')) return;
        let p = el, off = false; while (p && p !== document.body) { const s = getComputedStyle(p); if (s.display === 'none') { off = true; break; } p = p.parentElement; }
        if (off) return;
        let o = 1; p = el; while (p && p !== document.body) { o *= +getComputedStyle(p).opacity; p = p.parentElement; }
        if (o < 0.99) hiddenText.push((el.className || el.tagName) + ' o=' + o.toFixed(2));
      });
      const running = document.getAnimations().filter((a) => a.playState === 'running').length;
      return { hiddenText: hiddenText.slice(0, 6), running };
    });
    check(T + 'all content visible without scrolling into it', d.hiddenText.length === 0, d.hiddenText.join(' | '));
    check(T + 'nothing is animating', d.running === 0, String(d.running));
    await walk(page);
    await axeCheck(page, T);
    check(T + 'no console errors', log.errors.length === 0, log.errors.join(' | '));
    await ctx.close();
  }

  // Without JavaScript the page is still complete and readable.
  {
    const T = name + ' no JS: ';
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false, locale: 'he-IL' });
    const page = await ctx.newPage();
    await page.goto(BASE + '/laser/', { waitUntil: 'load' });
    const d = await page.evaluate(() => {
      const bad = [];
      document.querySelectorAll('main h1, main h2, main h3, main p').forEach((el) => { let o = 1, p = el, off = false; while (p && p !== document.body) { const s = getComputedStyle(p); if (s.display === 'none') off = true; o *= +s.opacity; p = p.parentElement; } if (!off && o < 0.99) bad.push(el.className || el.tagName); });
      const c = document.querySelector('[data-hero-cta] a'); const s = getComputedStyle(c);
      const ig = Array.from(document.querySelectorAll('#results a[href*="instagram.com/liz_vampire_removal"]')).some((a) => a.getBoundingClientRect().height > 0);
      return { bad: bad.slice(0, 5), cta: s.display !== 'none' && c.getBoundingClientRect().width > 44, wa: /wa\.me/.test(c.getAttribute('href')), ig };
    });
    check(T + 'text is visible', d.bad.length === 0, d.bad.join(','));
    check(T + 'first-screen button is there and opens WhatsApp', d.cta && d.wa);
    check(T + 'the results section still points to the removal Instagram', d.ig);
    await ctx.close();
  }

  // Light mode for weak devices (?lowgpu) and the accessibility modes still lay out cleanly.
  for (const mode of ['lowgpu', 'a11y-contrast', 'a11y-text']) {
    const T = name + ' ' + mode + ': ';
    const { ctx, page, log } = await open(browser, PHONE, { query: mode === 'lowgpu' ? '?lowgpu' : '' });
    if (mode !== 'lowgpu') await page.evaluate((m) => document.documentElement.classList.add(m === 'a11y-text' ? 'a11y-text-2' : m), mode);
    await walk(page);
    const d = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, low: document.documentElement.classList.contains('lowgpu') }));
    check(T + 'no sideways scroll', d.sw <= d.cw, d.sw + ' > ' + d.cw);
    if (mode === 'lowgpu') check(T + 'light mode is on', d.low);
    if (mode === 'a11y-contrast') await axeCheck(page, T);
    check(T + 'no console errors', log.errors.length === 0, log.errors.join(' | '));
    await ctx.close();
  }

  await otherPagesChecks(name, browser);
  await widthSweep(name, browser);
  await browser.close();
}

// the other pages still follow the Friday clock and link to /laser/; nothing broke
async function otherPagesChecks(engine, browser) {
  const tag = engine + ' phone ';
  for (const u of ['/', '/tattoos/', '/realism/', '/black-and-white/', '/color/', '/cover-up/', '/prices/', '/aftercare/', '/piercing/']) {
    const ctx = await browser.newContext({ locale: 'he-IL', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: engine === 'chromium', hasTouch: true });
    await ctx.addInitScript('window.__studioNow = ' + CLOCK.fri1330 + ';');
    await ctx.route(/googletagmanager\.com|google-analytics\.com|doubleclick\.net|googleadservices\.com|google\.com\/(pagead|ccm|ads|maps)|googlesyndication\.com/, (r) => r.fulfill({ status: 204, body: '' }).catch(() => {}));
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await page.goto(BASE + u, { waitUntil: 'load' });
    const d = await page.evaluate((CLOCK) => {
      const c = document.documentElement.classList, st = () => (c.contains('studio-open') ? 'open' : c.contains('studio-closed') ? 'closed' : 'none');
      const out = { fri1330: st() };
      for (const k of ['fri1430', 'fri0930', 'fri1030', 'tueNoon']) { window.__studioNow = CLOCK[k]; window.__studioRefresh(); out[k] = st(); }
      out.over = document.documentElement.scrollWidth - innerWidth;
      const a = [...document.querySelectorAll('a[href="/laser/"]')].find((x) => x.getBoundingClientRect().height > 0);
      out.link = a ? Math.round(a.getBoundingClientRect().height) : (location.pathname === '/tattoos/' ? 'n/a' : 0);
      return out;
    }, CLOCK);
    check(tag + u + ': open Fri 10:30 and 13:30, closed Fri 09:30 and 14:30; link to /laser/ is there; no console errors, no sideways scroll',
      d.fri1330 === 'open' && d.fri1030 === 'open' && d.fri1430 === 'closed' && d.fri0930 === 'closed' && d.tueNoon === 'open' && d.over <= 0 && (d.link === 'n/a' || d.link > 0) && errors.length === 0,
      JSON.stringify({ d, errors }));
    await ctx.close();
  }
}

// every page at four widths, with and without reduced motion, the homepage also in light mode (?lowgpu):
// no sideways scroll, no console errors, no failed requests
async function widthSweep(engine, browser) {
  const pages = ['/', '/laser/', '/tattoos/', '/realism/', '/black-and-white/', '/color/', '/cover-up/', '/prices/', '/aftercare/', '/piercing/', '/accessibility.html', '/privacy.html', '/terms.html'];
  const runs = pages.map((u) => [u, false]).concat(pages.map((u) => [u, true]), [['/?lowgpu', false], ['/?lowgpu', true]]);
  for (const w of [320, 360, 390, 1440]) {
    const bad = [];
    for (const reduce of [false, true]) {
      const ctx = await browser.newContext(Object.assign({ locale: 'he-IL', reducedMotion: reduce ? 'reduce' : 'no-preference' },
        w < 800 ? { viewport: { width: w, height: w === 320 ? 568 : 780 }, deviceScaleFactor: 2, isMobile: engine === 'chromium', hasTouch: true } : { viewport: { width: w, height: 900 } }));
      await ctx.addInitScript('window.__studioNow = ' + CLOCK.tueNight + ';');
      await ctx.route(/googletagmanager\.com|google-analytics\.com|doubleclick\.net|googleadservices\.com|google\.com\/(pagead|ccm|ads|maps)|googlesyndication\.com/, (r) => r.fulfill({ status: 204, body: '' }).catch(() => {}));
      for (const [u, red] of runs) {
        if (red !== reduce) continue;
        const page = await ctx.newPage();
        const errors = [];
        page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
        page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
        page.on('response', (r) => { if (r.status() >= 400) errors.push(r.url() + ' ' + r.status()); });
        await page.goto(BASE + u, { waitUntil: 'load' });
        await page.evaluate(() => document.fonts && document.fonts.ready);
        await walk(page, true);
        await page.waitForTimeout(500);
        const d = await page.evaluate(() => {
          const de = document.documentElement, m = document.querySelector('.foot-mark'), r = m ? m.getBoundingClientRect() : null;
          return { over: de.scrollWidth - de.clientWidth, markIn: !r || (r.left >= -1 && r.right <= de.clientWidth + 1) };
        });
        if (d.over > 0 || !d.markIn || errors.length) bad.push(u + (reduce ? ' (reduced)' : '') + ' ' + JSON.stringify(d) + ' ' + errors.join(' | '));
        await page.close();
      }
      await ctx.close();
    }
    check(`${engine} ${w}px: all ${pages.length} pages, with and without reduced motion, homepage also in light mode: no sideways scroll, footer name inside the screen, no console errors, no failed requests`, bad.length === 0, bad.join(' || '));
  }
}

// Friday 10:00–14:00 everywhere; the laser page is linked like the other service pages
async function siteChecks() {
  const get = async (u) => { const r = await fetch(BASE + u); return { status: r.status, html: await r.text() }; };
  const pages = ['/', '/tattoos/', '/realism/', '/black-and-white/', '/color/', '/cover-up/', '/prices/', '/aftercare/', '/piercing/', '/laser/'];
  const bad = [], noFri = [];
  for (const u of pages) {
    const p = await get(u);
    if (p.status !== 200 || /16:00/.test(p.html) || /11:00–16/.test(p.html)) bad.push(u);
    if (!/ו׳ (· )?<span dir="ltr">10:00–14:00<\/span>/.test(p.html)) noFri.push(u);
    if (!/א׳–ה׳ (· )?<span dir="ltr">11:00–20:00<\/span>/.test(p.html)) noFri.push(u + ' (Sun–Thu)');
  }
  check('Friday hours: 10 pages show ו׳ 10:00–14:00 next to א׳–ה׳ 11:00–20:00, 16:00 is gone', bad.length === 0 && noFri.length === 0, JSON.stringify({ bad, noFri }));
  const home = (await get('/')).html;
  const ld = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const fri = (ld.openingHoursSpecification || []).find((h) => h.dayOfWeek === 'Friday') || {};
  const week = (ld.openingHoursSpecification || []).find((h) => Array.isArray(h.dayOfWeek)) || {};
  check('homepage JSON-LD: Friday 10:00–14:00, Sunday–Thursday 11:00–20:00', fri.opens === '10:00' && fri.closes === '14:00' && week.opens === '11:00' && week.closes === '20:00' && week.dayOfWeek.length === 5, JSON.stringify(ld.openingHoursSpecification));
  const tat = (await get('/tattoos/')).html;
  const tatLd = [...tat.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('');
  check('/tattoos/ FAQ (page + JSON-LD) says Friday 10:00–14:00', !/16:00/.test(tatLd), '');
  const common = (await get('/js/common.js')).html;
  check('js/common.js opening hours: Fri [10, 14], Sun–Thu [11, 20]', /Fri: \[10, 14\]/.test(common) && (common.match(/\[11, 20\]/g) || []).length === 5, '');
  const linked = [];
  for (const u of ['/', '/realism/', '/black-and-white/', '/color/', '/cover-up/', '/prices/', '/aftercare/', '/piercing/']) {
    if (!/<a href="\/laser\/">הסרת קעקועים בלייזר<\/a>/.test((await get(u)).html)) linked.push(u);
  }
  check('the homepage footer and the 7 service pages link to /laser/', linked.length === 0, JSON.stringify(linked));
  // owner, 10 Dec: "two generations" is removed from the whole site (mother and son is a different fact and stays)
  const gen = [];
  for (const u of pages.concat(['/accessibility.html', '/privacy.html', '/terms.html', '/404.html'])) {
    if (/דורות|דור השני|דור שני|generation/i.test((await get(u)).html)) gen.push(u);
  }
  check('owner (10 Dec): "two generations" is on no page of the site (text, meta, Open Graph, structured data, alt)', gen.length === 0, JSON.stringify(gen));
  const sm = (await get('/sitemap.xml')).html;
  check('sitemap.xml: 12 URLs, /laser/ among them, no preview page', (sm.match(/<loc>/g) || []).length === 12 && sm.includes('<loc>https://lizvampiretattoo.com/laser/</loc>') && !/redesign|variants/.test(sm), '');
  for (const u of ['/laser/redesign/a/', '/laser/redesign/b/', '/laser/variants/']) check('preview page ' + u + ' is gone (404)', (await get(u)).status === 404);
}

(async () => {
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  staticChecks();
  await siteChecks();
  const which = (process.env.BROWSERS || 'chromium,webkit').split(',');
  if (which.indexOf('chromium') > -1) await run(chromium, 'chromium');
  if (which.indexOf('webkit') > -1) await run(webkit, 'webkit');
  console.log('\n' + (fail ? fail + ' FAILED of ' + (pass + fail) + ':\n  ' + failures.join('\n  ') : 'ALL ' + pass + ' CHECKS PASSED'));
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
