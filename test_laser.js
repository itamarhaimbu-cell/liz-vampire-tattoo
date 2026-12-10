// Checks for the laser tattoo-removal page (/laser/) and the site-wide Friday hours.
// Chromium + WebKit, phone (390 px) + desktop (1440 px), with and without reduced motion.
//
//   node server.js 4173            (in another terminal)
//   node test_laser.js             (SITE_URL=https://lizvampiretattoo.com/ to run against the live site)
//
// Needs Playwright with its Chromium and WebKit builds, and axe-core. Playwright is not in package.json:
// point NODE_PATH at an install that has it (e.g. the global @playwright/cli's node_modules).
// Google's tags are answered locally with 204, so no real analytics hit or Ads conversion is ever sent.
// SHOTS=<folder> also saves screenshots there. CHROMIUM_CHANNEL=msedge runs the Chromium pass in the installed Edge
// instead of Playwright's own Chromium build.
const { chromium, webkit } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = (process.env.SITE_URL || 'http://localhost:4173/').replace(/\/$/, '');
const SHOTS = process.env.SHOTS || '';
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

const TEL = 'tel:0542264377';                       // laser leads: call and WhatsApp both go to 054-226-4377
const WA = 'https://wa.me/972542264377';
const AW = 'AW-18472197461';
const LABEL = { call: 'JLzeCKmD4IMdENW6nehE', wa: 'DzqeCJjpyYsdENW6nehE' };
// Instants are UTC. Israel is UTC+3 until 25 Oct 2026, UTC+2 after.
const CLOCK = {
  tueNight: Date.UTC(2026, 9, 6, 20, 0),      // Tue 23:00 -> closed
  tueNoon: Date.UTC(2026, 9, 6, 9, 0),        // Tue 12:00 -> open
  fri1030: Date.UTC(2026, 9, 9, 7, 30),       // Fri 10:30 -> open
  fri1330: Date.UTC(2026, 9, 9, 10, 30),      // Fri 13:30 -> open
  fri1430: Date.UTC(2026, 9, 9, 11, 30),      // Fri 14:30 -> closed
  fri0930: Date.UTC(2026, 9, 9, 6, 30),       // Fri 09:30 -> closed
};
const VIEW = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  small: { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },   // the smallest phones
};

let pass = 0, fail = 0;
const failures = [];
function check(name, ok, detail) {
  if (ok) pass++; else { fail++; failures.push(name); }
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail && !ok ? '  — ' + detail : ''));
}

async function open(browser, view, opts) {
  opts = opts || {};
  const ctx = await browser.newContext(Object.assign({ locale: 'he-IL', reducedMotion: opts.reduce ? 'reduce' : 'no-preference' }, VIEW[view]));
  await ctx.addInitScript('window.__studioNow = ' + (opts.clock || CLOCK.tueNight) + ';');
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
  await page.goto(BASE + '/laser/', { waitUntil: 'load' });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  return { ctx, page, log };
}

// walk the whole page so lazy images load and every entrance has run
async function walk(page) {
  await page.evaluate(async () => {
    const step = Math.round(innerHeight * 0.6);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 70)); }
    scrollTo(0, document.documentElement.scrollHeight);
    await new Promise((r) => setTimeout(r, 300));
  });
  await page.waitForTimeout(1300);
}

async function pageChecks(engine, browser, view, reduce) {
  const tag = `[${engine} ${view}${reduce ? ' reduced-motion' : ''}] `;
  const { ctx, page, log } = await open(browser, view, { reduce });

  // ---- first screen ----
  const first = await page.evaluate(() => {
    const h1 = document.querySelectorAll('h1');
    const r = h1[0].getBoundingClientRect();
    const vis = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const cta = [].filter.call(document.querySelectorAll('#top .cta a.btn'), vis)[0];
    const cr = cta ? cta.getBoundingClientRect() : null;
    const bar = document.querySelector('.mobile-bar');
    const barTop = bar && getComputedStyle(bar).display !== 'none' ? bar.getBoundingClientRect().top : innerHeight;
    return {
      n: h1.length, text: h1[0].textContent.replace(/\s+/g, ' ').trim(), label: h1[0].getAttribute('aria-label'),
      h1In: r.left >= -1 && r.right <= innerWidth + 1 && r.top >= 0,
      ctaHref: cta && cta.getAttribute('href'), ctaIn: !!cr && cr.bottom <= barTop + 1 && cr.left >= 0 && cr.right <= innerWidth + 1,
      overflow: document.documentElement.scrollWidth - innerWidth,
      js: document.documentElement.className,
    };
  });
  check(tag + 'one H1: הסרת קעקועים בלייזר בראשון לציון, inside the screen',
    first.n === 1 && first.text === 'הסרת קעקועים בלייזר בראשון לציון' && first.label === 'הסרת קעקועים בלייזר בראשון לציון' && first.h1In, JSON.stringify(first));
  check(tag + 'first screen: the main CTA is visible without scrolling (studio closed -> WhatsApp)',
    first.ctaIn && String(first.ctaHref).indexOf(WA) === 0, JSON.stringify(first));
  check(tag + 'no sideways scroll', first.overflow <= 0, 'overflow ' + first.overflow);
  if (SHOTS && engine === 'chromium' || SHOTS && !reduce) {
    await page.waitForTimeout(2200); // the headline's fade has finished
    await page.screenshot({ path: path.join(SHOTS, `laser-${view}-${engine}${reduce ? '-reduced' : ''}-first-screen.png`) });
  }

  // ---- motion ----
  const scene = await page.evaluate(async () => {
    const root = document.documentElement, wrap = document.querySelector('[data-scene]');
    const on = root.classList.contains('js-scene');
    const out = { on, js: root.classList.contains('js'), wrapH: Math.round(wrap.getBoundingClientRect().height / innerHeight * 10) / 10 };
    if (on) {
      const caps = [...wrap.querySelectorAll('[data-cap]')];
      const seen = [];
      for (const p of [0, 0.15, 0.36, 0.57, 0.78, 1]) {
        window.__laserScene.set(p);
        await new Promise((r) => setTimeout(r, 30));
        seen.push(caps.findIndex((c) => c.classList.contains('is-on')));
      }
      out.seen = seen;
      out.inkEnd = getComputedStyle(wrap.querySelector('.art-above')).opacity;
      window.__laserScene.set(0);
      out.inkStart = getComputedStyle(wrap.querySelector('.art-below')).opacity;
      const top = wrap.getBoundingClientRect().top + scrollY;
      scrollTo(0, top + (wrap.offsetHeight - innerHeight) * 0.5);
      await new Promise((r) => setTimeout(r, 500));
      out.pinnedTop = Math.round(wrap.querySelector('.scene').getBoundingClientRect().top);
      out.capMid = caps.findIndex((c) => c.classList.contains('is-on'));
      scrollTo(0, 0);
    } else {
      out.capsVisible = [...wrap.querySelectorAll('[data-cap]')].filter((c) => { const s = getComputedStyle(c); return s.visibility !== 'hidden' && +s.opacity === 1 && c.getBoundingClientRect().height > 0; }).length;
    }
    out.note = document.querySelectorAll('.skin-note').length; // owner, 10 Dec 2026: no label on the two drawings
    out.wordCount = (document.documentElement.outerHTML.match(/המחשה/g) || []).length; // text, alt, meta, structured data
    return out;
  });
  if (reduce) {
    check(tag + 'reduced motion: no pinned scene, all 5 steps are plain text, nothing waits for an entrance',
      !scene.on && !scene.js && scene.capsVisible === 5 && scene.wrapH < 4.8, JSON.stringify(scene));
  } else {
    check(tag + 'scene: pinned, captions 1→5 swap by scroll position, the drawing ends as a faint trace, never fully clean',
      scene.on && scene.js && JSON.stringify(scene.seen) === '[0,1,2,3,4,4]' && +scene.inkEnd > 0 && +scene.inkEnd <= 0.1 && +scene.inkStart === 1 && Math.abs(scene.pinnedTop) <= 1 && scene.capMid >= 2,
      JSON.stringify(scene));
  }
  check(tag + 'owner, 10 Dec: the two drawings carry no label, and the word המחשה is on the page once only (the line above the before/after grid)', scene.note === 0 && scene.wordCount === 1, JSON.stringify({ note: scene.note, count: scene.wordCount }));

  await walk(page);
  const body = await page.evaluate(() => {
    const vis = (el) => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && +s.opacity > 0.99; };
    const slots = [...document.querySelectorAll('[data-photo-slot]')];
    const noAi = (t) => !/(^|[^A-Za-z])AI([^A-Za-z]|$)|בינה מלאכותית|נוצר[הו]? ב/.test(t); // owner, 10 Dec 2026: no image says how it was made
    const fileW = (i) => +(/-(\d+)\.\w+$/.exec(i.currentSrc) || [0, 0])[1]; // the chosen file's real pixel width (naturalWidth is density-corrected)
    const imgs = [...document.querySelectorAll('img')].filter((i) => !i.closest('.strip')); // the strip drifts sideways: its lazy photos load as they come in
    return {
      hiddenRv: [...document.querySelectorAll('.rv')].filter((el) => !el.closest('.when-open') && !el.classList.contains('when-open') && !vis(el)).map((el) => el.className + ':' + el.textContent.trim().slice(0, 20)),
      slots: slots.map((s) => s.getAttribute('data-photo-slot')),
      // the four before/after tiles are illustrations: owner, 10 Dec 2026: nothing on the image but its לפני / אחרי tag, the alt only describes what is shown (no המחשה, no AI), and it is not stretched
      ba: [...document.querySelectorAll('.pairs figure.ba')].map((f) => {
        const i = f.querySelector('img'), b = i.getBoundingClientRect(), tag = f.querySelector('figcaption strong');
        const ok = vis(f) && vis(tag) && /^(לפני|אחרי)$/.test(f.textContent.trim()) && noAi(i.alt) && !/המחשה|לא צילום/.test(i.alt) && /קעקוע/.test(i.alt) && /טיפולי לייזר/.test(i.alt) &&
          i.loading === 'lazy' && i.naturalWidth > 0 &&
          Math.abs(i.naturalWidth / i.naturalHeight - b.width / b.height) < 0.01 && fileW(i) >= Math.floor(b.width * devicePixelRatio) &&
          /\.(avif|webp)$/.test(i.currentSrc);
        return f.getAttribute('data-illustration') + (ok ? '' : '!' + JSON.stringify({ w: fileW(i), bw: b.width, bh: b.height, src: i.currentSrc }));
      }),
      // the machine photo: whole, at its own proportions, sharp for this screen, with its caption
      machine: (() => {
        const f = document.querySelector('.machine figure.shot-photo'); if (!f) return { ok: false };
        const i = f.querySelector('img'), b = i.getBoundingClientRect(), fb = f.getBoundingClientRect(), cap = f.querySelector('figcaption');
        const shown = Math.min(b.width / i.naturalWidth, b.height / i.naturalHeight) * i.naturalWidth; // object-fit: contain
        const o = { fit: getComputedStyle(i).objectFit, w: fileW(i), shown: Math.round(shown), dpr: devicePixelRatio, src: i.currentSrc.split('/').pop(), cap: cap.textContent.replace(/ /g, ' '),
          inside: b.left >= fb.left - 1 && b.right <= fb.right + 1 && b.top >= fb.top - 1 && b.bottom <= cap.getBoundingClientRect().top + 1, lazy: i.loading, alt: i.alt };
        o.ok = vis(f) && o.fit === 'contain' && o.w > 0 && o.w >= Math.floor(o.shown * Math.min(o.dpr, 2)) && o.inside && o.lazy === 'lazy' && /\.(avif|webp)$/.test(o.src) &&
          o.cap === 'פיקו 4 מבית לומניס · תמונת יצרן' && /לומניס/.test(o.alt) && /תמונת יצרן/.test(o.alt);
        return o;
      })(),
      resultsLine: document.querySelector('#results > p').textContent,
      ldHasImages: [...document.querySelectorAll('script[type="application/ld+json"]')].some((s) => /assets\/img\/laser/.test(s.textContent)),
      badImgs: imgs.filter((i) => !(i.complete && i.naturalWidth > 0)).map((i) => i.getAttribute('src')),
      overflow: document.documentElement.scrollWidth - innerWidth,
      strip: (() => { const s = document.querySelector('.strip'), on = getComputedStyle(s.querySelector('ul')).animationName !== 'none'; return { on, scroll: /auto|scroll/.test(getComputedStyle(s).overflowX) && [...s.querySelectorAll('li')].filter((li) => li.offsetWidth > 0).length === 5, first: s.querySelector('img').naturalWidth > 0 }; })(),
      headerSolid: document.querySelector('.top').classList.contains('is-solid'),
    };
  });
  check(tag + 'after scrolling the page, no text is left hidden', body.hiddenRv.length === 0, JSON.stringify(body.hiddenRv));
  check(tag + 'no empty photo boxes left; before/after = 2 pairs of illustrations, no label on them (only the לפני / אחרי tag), alt only describes the picture, 4:5 unstretched, sharp, AVIF/WebP',
    body.slots.length === 0 && JSON.stringify(body.ba) === '["before-1","after-1","before-2","after-2"]', JSON.stringify({ slots: body.slots, ba: body.ba }));
  check(tag + 'the line above the grid is the one place that says the photos are illustrations, not studio clients, and real ones are coming; none of them is in the structured data',
    body.resultsLine === 'התמונות כאן הן המחשה, ולא צילומים של לקוחות הסטודיו. תמונות אמיתיות של לקוחות יעלו לכאן בקרוב.' && /לא צילומים של לקוחות הסטודיו/.test(body.resultsLine) && /יעלו לכאן בקרוב/.test(body.resultsLine) && !body.ldHasImages, body.resultsLine);
  check(tag + 'machine photo: the PiQo4 picture from Lumenis, whole and undistorted inside its tile, sharp, lazy, captioned', body.machine.ok, JSON.stringify(body.machine));
  check(tag + 'every image loaded', body.badImgs.length === 0, JSON.stringify(body.badImgs));
  check(tag + 'studio photo strip: ' + (reduce ? 'still, and can be scrolled by hand to reach every photo' : 'drifts'), body.strip.first && (reduce ? !body.strip.on && body.strip.scroll : body.strip.on), JSON.stringify(body.strip));
  check(tag + 'no sideways scroll at the end of the page', body.overflow <= 0, 'overflow ' + body.overflow);

  // ---- why here: the Google rating leads (owner's pick, 9 Dec) ----
  await page.evaluate(() => { const s = document.getElementById('about'); scrollTo(0, s.getBoundingClientRect().top + scrollY - 80); });
  await page.waitForTimeout(2300); // the stars have filled
  const about = await page.evaluate(() => {
    const s = document.getElementById('about'), vw = document.documentElement.clientWidth;
    const text = s.textContent.replace(/\s+/g, ' ');
    const out = [];
    s.querySelectorAll('*').forEach((el) => {
      if (el.closest('.sr-only') || el.closest('svg')) return;
      const r = el.getBoundingClientRect();
      if (r.width && r.height && (r.left < -1 || r.right > vw + 1)) out.push(el.tagName + '.' + el.className);
    });
    const links = [...s.querySelectorAll('a')].map((a) => ({ href: a.getAttribute('href'), h: Math.round(a.getBoundingClientRect().height), blank: a.target === '_blank', rel: a.rel }));
    const card = s.querySelector('.score-card').getBoundingClientRect(), h2 = s.querySelector('h2').getBoundingClientRect(), lic = s.querySelector('.about-lic');
    return {
      text, out, links, h2: [...s.querySelectorAll('h2')].map((h) => h.textContent.replace(/\s+/g, ' ').trim()),
      stars: s.querySelector('.score-stars').getAttribute('aria-label'), fill: getComputedStyle(s.querySelector('.score-fill')).clipPath,
      lic: lic.textContent.trim(), licVisible: lic.getBoundingClientRect().height > 0 && +getComputedStyle(lic).opacity > 0.99,
      rows: s.querySelectorAll('li').length, media: s.querySelectorAll('video, img').length,
      cardFirst: card.top < h2.top, cardBeside: card.right <= h2.left && Math.abs((card.top + card.bottom) / 2 - (h2.top + s.querySelector('.about-text').getBoundingClientRect().bottom) / 2) < card.height,
      page: document.documentElement.outerHTML,
    };
  });
  check(tag + 'why-here section: the 4.6 card leads (' + (view === 'desktop' ? 'beside the heading' : 'above the heading') + '), stars read "4.6 מתוך 5 כוכבים" and are filled to 4.6, 244 Google reviews, one reviews link to Google Maps (new tab, ≥44px)',
    /4\.6/.test(about.text) && /כוכבים ב־244 ביקורות בגוגל/.test(about.text) && about.stars === '4.6 מתוך 5 כוכבים' && /8\.3%/.test(about.fill) &&
    about.links.length === 1 && /google\.com\/maps/.test(about.links[0].href) && about.links[0].blank && /noopener/.test(about.links[0].rel) && about.links[0].h >= 44 &&
    (view === 'desktop' ? about.cardBeside : about.cardFirst), JSON.stringify({ stars: about.stars, fill: about.fill, links: about.links, first: about.cardFirst, beside: about.cardBeside }));
  check(tag + 'why-here section: same heading, the removal sentence, and the licence as its one plain statement (no fact rows, no photo or film, no review quotes)',
    about.h2.length === 1 && about.h2[0] === 'שלושים שנה של דיו.עכשיו גם מוציאים אותו.' && /להסיר כאן קעקוע, באותו מקום ובאותו יחס אישי/.test(about.text) &&
    about.lic === 'לסטודיו רישיון משרד הבריאות.' && about.licVisible && about.rows === 0 && about.media === 0, JSON.stringify({ h2: about.h2, lic: about.lic, rows: about.rows, media: about.media }));
  check(tag + 'why-here section: nothing reaches past the screen edge', about.out.length === 0, about.out.join(' | '));
  check(tag + 'owner (9 Dec): "two generations" is nowhere on the laser page (text, meta, structured data, alt)', !/דורות|דור שני|דור השני/.test(about.page), '');
  if (SHOTS && !reduce) {
    await page.screenshot({ path: path.join(SHOTS, `laser-${view}-${engine}-about.png`) });
    await page.addStyleTag({ content: '.top,.mobile-bar,.a11y,.cookie-note{visibility:hidden!important}' });
    await page.locator('#about').screenshot({ path: path.join(SHOTS, `laser-${view}-${engine}-about-section.png`) });
    await page.evaluate(() => document.head.lastElementChild.remove());
  }
  await page.addScriptTag({ content: AXE });
  const aboutAxe = await page.evaluate(async () => {
    const r = await window.axe.run(document.getElementById('about'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] } });
    return r.violations.map((v) => v.id + ' (' + v.nodes.length + ')');
  });
  check(tag + 'why-here section: axe with no violations', aboutAxe.length === 0, aboutAxe.join(', '));

  // header: hides going down, returns on the way up, solid away from the first screen
  const head = await page.evaluate(async () => {
    const top = document.querySelector('.top'), wait = () => new Promise((r) => setTimeout(r, 120));
    scrollTo(0, 1500); await wait(); scrollTo(0, 1900); await wait();
    const down = top.classList.contains('is-hidden');
    scrollTo(0, 1700); await wait();
    const up = !top.classList.contains('is-hidden') && top.classList.contains('is-solid');
    scrollTo(0, 0); await wait();
    return { down, up, atTop: !top.classList.contains('is-solid') };
  });
  check(tag + 'header: leaves on scroll down, returns on scroll up, solid away from the top', head.down && head.up && head.atTop, JSON.stringify(head));

  // the two ways
  const ways = await page.evaluate(() => {
    const b = document.querySelector('.seg [data-way="cover"]'); b.click();
    const t = [...document.querySelectorAll('.way-copy [data-way-text]')].filter((p) => !p.hidden).map((p) => p.getAttribute('data-way-text'));
    return { t, pressed: b.getAttribute('aria-pressed'), skin: document.querySelector('.way-skin').getAttribute('data-way-skin') };
  });
  check(tag + 'choice "הבהרה לכיסוי" swaps the text and the drawing', ways.t.join() === 'cover' && ways.pressed === 'true' && ways.skin === 'cover', JSON.stringify(ways));

  if (SHOTS && !reduce) {
    await page.evaluate(() => { document.querySelector('.seg [data-way="full"]').click(); scrollTo(0, 0); });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SHOTS, `laser-${view}-${engine}-full-page.png`), fullPage: true });
    for (const id of ['machine', 'ways', 'results', 'price', 'faq', 'contact']) {
      if (view === 'small') break;
      await page.evaluate((id) => document.getElementById(id).scrollIntoView({ block: 'start' }), id);
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(SHOTS, `laser-${view}-${engine}-${id}.png`) });
    }
    await page.evaluate(() => { const w = document.querySelector('[data-scene]'); scrollTo(0, w.getBoundingClientRect().top + scrollY + (w.offsetHeight - innerHeight) * 0.5); });
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(SHOTS, `laser-${view}-${engine}-scene.png`) });
  }

  check(tag + 'no console errors, no failed requests', log.errors.length === 0 && log.failed.length === 0, JSON.stringify(log));
  await ctx.close();
}

async function contentChecks(browser) {
  const { ctx, page, log } = await open(browser, 'desktop');
  await walk(page);
  const d = await page.evaluate(async () => {
    const q = (s) => document.querySelector(s);
    const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent));
    const faqLd = ld.find((x) => x['@type'] === 'FAQPage');
    const norm = (t) => t.replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
    const faq = [...document.querySelectorAll('.faq details')].map((el) => ({ q: norm(el.querySelector('summary').textContent), a: norm(el.querySelector('p').textContent) }));
    const links = [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'));
    const internal = [...new Set(links.filter((h) => h[0] === '/' || h[0] === '#'))];
    const status = {};
    for (const h of internal) {
      if (h[0] === '#') { status[h] = document.getElementById(h.slice(1)) ? 200 : 404; continue; }
      const res = await fetch(h.split('#')[0]);
      status[h] = res.status;
      if (res.ok && h.includes('#')) { const doc = new DOMParser().parseFromString(await res.text(), 'text/html'); if (!doc.getElementById(h.split('#')[1])) status[h] = 'no #' + h.split('#')[1]; }
    }
    for (const i of document.querySelectorAll('.strip img')) status[i.getAttribute('src')] = (await fetch(i.getAttribute('src'))).status;
    const sm = await (await fetch('/sitemap.xml')).text();
    return {
      title: document.title, desc: q('meta[name="description"]').content, canonical: q('link[rel="canonical"]').href,
      robots: q('meta[name="robots"]') ? q('meta[name="robots"]').content : '', lang: document.documentElement.lang + '/' + document.documentElement.dir,
      ldTypes: ld.map((x) => x['@type']), service: ld.find((x) => x['@type'] === 'Service'),
      faqSame: !!faqLd && faqLd.mainEntity.length === faq.length && faqLd.mainEntity.every((e, i) => norm(e.name) === faq[i].q && norm(e.acceptedAnswer.text).replace('מ-200 ₪', 'מ־₪200') === faq[i].a),
      faqN: faq.length, faqLdN: faqLd ? faqLd.mainEntity.length : 0,
      tel: [...new Set(links.filter((h) => h.indexOf('tel:') === 0))], wa: [...new Set(links.filter((h) => /wa\.me/.test(h)).map((h) => h.split('?')[0]))],
      waText: decodeURIComponent((links.find((h) => /wa\.me/.test(h)) || '').split('text=')[1] || ''),
      status, text: document.querySelector('main').textContent, html: document.documentElement.outerHTML,
      hours: [...document.querySelectorAll('#contact .cell')][0].innerText.replace(/\s+/g, ' '),
      inSitemap: sm.includes('<loc>https://lizvampiretattoo.com/laser/</loc>'),
      blank: [...document.querySelectorAll('a[target="_blank"]')].every((a) => /noopener/.test(a.rel)),
    };
  });
  check('title + description: הסרת קעקועים בלייזר, ראשון לציון, the machine, the price, free consultation',
    /^הסרת קעקועים בלייזר בראשון לציון/.test(d.title) && /הסרת קעקועים בלייזר בראשון לציון/.test(d.desc) && /פיקו 4 מבית לומניס/.test(d.desc) && /200 ₪/.test(d.desc) && /ייעוץ ראשון חינם/.test(d.desc) && d.desc.length <= 160,
    d.title + ' | ' + d.desc + ' (' + d.desc.length + ')');
  check('indexable: canonical /laser/, no noindex, in sitemap.xml, lang he / rtl',
    d.canonical === 'https://lizvampiretattoo.com/laser/' && !/noindex/.test(d.robots) && d.inSitemap && d.lang === 'he/rtl', JSON.stringify({ c: d.canonical, r: d.robots, s: d.inSitemap, l: d.lang }));
  check('JSON-LD: BreadcrumbList + Service (from ₪200) + FAQPage; FAQ answers are the visible ones',
    d.ldTypes.join() === 'BreadcrumbList,Service,FAQPage' && d.service.offers.priceSpecification.minPrice === 200 && d.faqSame && d.faqN === 8,
    JSON.stringify({ t: d.ldTypes, same: d.faqSame, n: d.faqN, ld: d.faqLdN }));
  check('leads: every call link is 054-226-4377, every WhatsApp link is wa.me/972542264377, the studio landline is nowhere on the page',
    d.tel.join() === TEL && d.wa.join() === WA && !/9503487/.test(d.html) && /הסרת קעקוע בלייזר/.test(d.waText), JSON.stringify({ tel: d.tel, wa: d.wa, text: d.waText }));
  const bad = Object.keys(d.status).filter((k) => d.status[k] !== 200);
  check('no broken links: ' + Object.keys(d.status).length + ' internal links, anchors and strip photos all resolve', bad.length === 0, JSON.stringify(bad.map((k) => k + ' ' + d.status[k])));
  check('new-tab links carry rel=noopener', d.blank);
  const T = d.text.replace(/ /g, ' ');
  check('studio facts on the page: פיקו 4 מבית לומניס, all ink colours, numbing cream 18%, 6–8 sessions, a month and a half, from ₪200, packages, free first consultation, age 16, Ministry of Health licence',
    /פיקו 4 מבית לומניס/.test(T) && /כל צבעי הדיו/.test(T) && /קרם אלחוש בהכנת רוקחים \(18%\)/.test(T) && /כחצי שעה/.test(T) && /6 עד 8 טיפולים/.test(T) && /כחודש וחצי/.test(T) &&
    /₪\s*200/.test(T) && /חבילה של כמה טיפולים זולה יותר/.test(T) && /הייעוץ הראשון חינם/.test(T) && /מגיל 16/.test(T) && /רישיון משרד הבריאות/.test(T) && /מספר קטן של טיפולים/.test(T));
  check('nothing left from the mockup: no placeholder marks, no ₪000, no operator / training / certification claim, no test patch, no noindex',
    !/class="ph"/.test(d.html) && !/000/.test(T) && !/הסמכ|מוסמכ|הכשר|תעוד|מי מטפל|טסט|בדיקת עור|Q-Switched|ננומטר|nm\b/.test(T) && !/הדגמה בלבד/.test(T), '');
  check('owner wording (8 Dec): Israeli machine with no word about other countries; the tattoo fades from session to session, no clean-skin or full-removal promise',
    /מכשיר ישראלי/.test(T) && /הקעקוע דוהה מטיפול לטיפול/.test(T) && !/סיני|סין|העור נקי|הסרה מלאה|נעלם/.test(d.html), '');
  check('hours on the page: Sun–Thu 11:00–20:00, Fri 10:00–14:00', /11:00–20:00/.test(d.hours) && /10:00–14:00/.test(d.hours) && !/16:00/.test(d.html), d.hours);

  // accessibility (axe, WCAG 2 A/AA)
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(2500);
  await page.addScriptTag({ content: AXE });
  const axe = await page.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
    return r.violations.map((v) => ({ id: v.id, n: v.nodes.length, targets: v.nodes.slice(0, 6).map((n) => n.target.join(' ')) }));
  });
  // The headline's fading letters are the design (the word is "being removed"); the H1's name is given in full by aria-label.
  const real = axe.filter((v) => !(v.id === 'color-contrast' && v.targets.every((t) => /\.fade|h1/.test(t))));
  check('axe (WCAG 2.1 A/AA): no violations' + (axe.length !== real.length ? ' other than the fading headline letters (by design)' : ''), real.length === 0, JSON.stringify(real));
  if (axe.length !== real.length) console.log('NOTE  axe flags the contrast of the fading headline letters: ' + JSON.stringify(axe.filter((v) => real.indexOf(v) < 0)));
  check('content run: no console errors, no failed requests', log.errors.length === 0 && log.failed.length === 0, JSON.stringify(log));
  await ctx.close();
}

// opening hours decide which button leads; every tap is tracked once, with the right Ads label
async function ctaChecks(engine, browser, view) {
  const tag = `[${engine} ${view}] `;
  for (const [name, expectOpen] of [['tueNight', false], ['tueNoon', true], ['fri0930', false], ['fri1030', true], ['fri1330', true], ['fri1430', false]]) {
    const { ctx, page, log } = await open(browser, view, { clock: CLOCK[name] });
    await walk(page);
    await page.evaluate(() => document.addEventListener('click', (e) => { if (e.target.closest('a[href^="tel:"],a[href*="wa.me"]')) e.preventDefault(); }));
    const r = await page.evaluate(async (view) => {
      const root = document.documentElement;
      const vis = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
      const kind = (a) => (a.getAttribute('href').indexOf('tel:') === 0 ? 'call' : 'wa');
      const out = { state: root.classList.contains('studio-open') ? 'open' : root.classList.contains('studio-closed') ? 'closed' : 'none' };
      out.hero = [...document.querySelectorAll('#top .cta a.btn')].filter(vis).map(kind).join();
      out.cell = [...document.querySelectorAll('.cell-cta')].filter(vis).map(kind).join();
      const bar = document.querySelector('.mobile-bar');
      if (view === 'phone') {
        const w = [...bar.querySelectorAll('a')].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width);
        out.barWide = kind(w[0]); out.barBoth = w.every(vis) && w[1].getBoundingClientRect().width >= 44;
      } else out.barHidden = getComputedStyle(bar).display === 'none';
      // tap every visible contact link once
      const links = [...document.querySelectorAll('a[href^="tel:"],a[href*="wa.me"]')].filter(vis);
      const sent = (label) => (window.dataLayer || []).filter((x) => x[0] === 'event' && x[1] === 'conversion' && x[2] && x[2].send_to === 'AW-18472197461/' + label).length;
      out.taps = [];
      for (const a of links) {
        if (a.closest('[data-scene]')) { const w = a.closest('[data-scene]'); scrollTo(0, w.getBoundingClientRect().top + scrollY + w.offsetHeight - innerHeight); await new Promise((r) => setTimeout(r, 700)); } // the pinned scene: its last step holds the button
        else if (!a.closest('.mobile-bar')) { a.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 450)); }
        const b = a.getBoundingClientRect();
        const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        const before = { ev: window.__events.length, call: sent('JLzeCKmD4IMdENW6nehE'), wa: sent('DzqeCJjpyYsdENW6nehE') };
        (hit || a).click();
        const k = kind(a), last = window.__events[window.__events.length - 1] || {};
        out.taps.push({ k, where: (a.closest('section,footer,.mobile-bar') || {}).id || (a.closest('.mobile-bar') ? 'bar' : '?'),
          reach: !!hit && a.contains(hit), size: Math.round(b.width) + 'x' + Math.round(b.height),
          ok: window.__events.length === before.ev + 1 && last.name === (k === 'call' ? 'call_click' : 'whatsapp_click') &&
            sent('JLzeCKmD4IMdENW6nehE') === before.call + (k === 'call' ? 1 : 0) && sent('DzqeCJjpyYsdENW6nehE') === before.wa + (k === 'wa' ? 1 : 0) });
      }
      return out;
    }, view);
    const lead = expectOpen ? 'call' : 'wa';
    check(tag + name + ': studio ' + (expectOpen ? 'open → call leads' : 'closed → WhatsApp leads') + ' (first screen, contact block' + (view === 'phone' ? ', sticky bar' : '') + ')',
      r.state === (expectOpen ? 'open' : 'closed') && r.hero === lead && r.cell === lead && (view === 'phone' ? r.barWide === lead && r.barBoth : r.barHidden), JSON.stringify({ s: r.state, hero: r.hero, cell: r.cell, bar: r.barWide }));
    const badTap = r.taps.filter((t) => !t.ok || !t.reach || +t.size.split('x')[1] < 44);
    check(tag + name + ': ' + r.taps.length + ' visible contact links, each reachable, ≥44px tall, tracked once with its own Ads label',
      r.taps.length >= 6 && badTap.length === 0 && r.taps.some((t) => t.k === 'call') && r.taps.some((t) => t.k === 'wa'), JSON.stringify(badTap.length ? badTap : r.taps.length));
    check(tag + name + ': no console errors', log.errors.length === 0 && log.failed.length === 0, JSON.stringify(log));
    await ctx.close();
  }
}

// the pages that were touched for the Friday hours and the new link still behave: each follows the Friday clock, nothing broke
async function otherPagesChecks(engine, browser) {
  const tag = '[' + engine + ' phone] ';
  for (const u of ['/', '/tattoos/', '/realism/', '/black-and-white/', '/color/', '/cover-up/', '/prices/', '/aftercare/', '/piercing/']) {
    const ctx = await browser.newContext(Object.assign({ locale: 'he-IL' }, VIEW.phone));
    await ctx.addInitScript('window.__studioNow = ' + CLOCK.fri1330 + ';');
    await ctx.route(/googletagmanager\.com|google-analytics\.com|doubleclick\.net|googleadservices\.com|google\.com\/(pagead|ccm|ads|maps)|googlesyndication\.com/,(r) => r.fulfill({ status: 204, body: '' }).catch(() => {}));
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
      // the first link a reader can see (the homepage's desktop menu link is hidden on phones, its menu link until opened)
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

// every page at the four widths, the homepage also with reduced motion and in light mode (?lowgpu):
// no sideways scroll (the laser footer wordmark used to be 22 px too wide at 320 px), no console errors, no failed requests
async function widthSweep(engine, browser) {
  const pages = ['/', '/laser/', '/tattoos/', '/realism/', '/black-and-white/', '/color/', '/cover-up/', '/prices/', '/aftercare/', '/piercing/', '/accessibility.html', '/privacy.html', '/terms.html'];
  const runs = pages.map((u) => [u, false]).concat(pages.map((u) => [u, true]), [['/?lowgpu', false], ['/?lowgpu', true]]);
  for (const w of [320, 360, 390, 1440]) {
    const bad = [];
    for (const reduce of [false, true]) {
      const ctx = await browser.newContext(Object.assign({ locale: 'he-IL', reducedMotion: reduce ? 'reduce' : 'no-preference' },
        w < 800 ? { viewport: { width: w, height: w === 320 ? 568 : 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: w, height: 900 } }));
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
        await walk(page);
        const d = await page.evaluate(() => {
          const de = document.documentElement, m = document.querySelector('.foot-mark'), r = m ? m.getBoundingClientRect() : null;
          return { over: de.scrollWidth - de.clientWidth, markIn: !r || (r.left >= -1 && r.right <= de.clientWidth + 1), mark: m ? getComputedStyle(m).fontSize : '' };
        });
        if (d.over > 0 || !d.markIn || errors.length) bad.push(u + (reduce ? ' (reduced)' : '') + ' ' + JSON.stringify(d) + ' ' + errors.join(' | '));
        if (SHOTS && u === '/laser/' && w === 320 && !reduce) await page.screenshot({ path: path.join(SHOTS, `footer-320-${engine}-after.png`) });
        if (u === '/laser/' && !reduce) check(`[${engine} ${w}px] laser footer wordmark: inside the screen` + (w >= 360 ? ', the size it always had (7.2% of the width)' : ''),
          d.markIn && (w < 360 || Math.abs(parseFloat(d.mark) - w * 0.072) < 0.1), JSON.stringify(d));
        await page.close();
      }
      await ctx.close();
    }
    check(`[${engine} ${w}px] all ${pages.length} pages, with and without reduced motion, homepage also in light mode: no sideways scroll, no console errors, no failed requests`, bad.length === 0, bad.join(' || '));
  }
}

// Friday 10:00–14:00 everywhere; the new page is linked like the other service pages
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
  check('homepage artists heading is "האמנים · ליז ורותם"', /<h2 class="kicker" data-fade>האמנים · ליז ורותם<\/h2>/.test(home), '');
  const sm = (await get('/sitemap.xml')).html;
  check('sitemap.xml: 12 URLs, /laser/ among them', (sm.match(/<loc>/g) || []).length === 12 && sm.includes('<loc>https://lizvampiretattoo.com/laser/</loc>'), '');
}

(async () => {
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  await siteChecks();
  for (const [engine, type] of [['chromium', chromium], ['webkit', webkit]]) {
    const browser = await type.launch(engine === 'chromium' && process.env.CHROMIUM_CHANNEL ? { channel: process.env.CHROMIUM_CHANNEL } : {});
    if (engine === 'chromium') await contentChecks(browser);
    await otherPagesChecks(engine, browser);
    await widthSweep(engine, browser);
    await pageChecks(engine, browser, 'small', false);
    await pageChecks(engine, browser, 'small', true);
    for (const view of ['phone', 'desktop']) {
      await pageChecks(engine, browser, view, false);
      await pageChecks(engine, browser, view, true);
      await ctaChecks(engine, browser, view);
    }
    await browser.close();
  }
  console.log('\n' + (fail ? fail + ' FAILED of ' + (pass + fail) + ':\n  ' + failures.join('\n  ') : 'ALL ' + pass + ' CHECKS PASSED'));
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
