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
  check(tag + 'owner, 10 Dec: the two drawings carry no label, and the word המחשה is nowhere on the page (the before/after photos are real clients now)', scene.note === 0 && scene.wordCount === 0, JSON.stringify({ note: scene.note, count: scene.wordCount }));

  await walk(page);
  const body = await page.evaluate(() => {
    const vis = (el) => { const b = el.getBoundingClientRect(); const s = getComputedStyle(el); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && +s.opacity > 0.99; };
    const slots = [...document.querySelectorAll('[data-photo-slot]')];
    const noAi = (t) => !/(^|[^A-Za-z])AI([^A-Za-z]|$)|בינה מלאכותית|נוצר[הו]? ב/.test(t); // owner, 10 Dec 2026: no image says how it was made
    const fileW = (i) => +(/-(\d+)\.\w+$/.exec(i.currentSrc) || [0, 0])[1]; // the chosen file's real pixel width (naturalWidth is density-corrected)
    const imgs = [...document.querySelectorAll('img')].filter((i) => !i.closest('.strip') && !i.closest('[hidden]')); // the strip drifts sideways: its lazy photos load as they come in
    return {
      hiddenRv: [...document.querySelectorAll('.rv')].filter((el) => !el.closest('.when-open') && !el.classList.contains('when-open') && !vis(el)).map((el) => el.className + ':' + el.textContent.trim().slice(0, 20)),
      slots: slots.map((s) => s.getAttribute('data-photo-slot')),
      // before/after: real client photos, built from the one list in js/laser-results.js. Nothing on a picture but its לפני / אחרי tags,
      // the alt says what is shown and the stage (no AI wording), the file is WebP, lazy, unstretched and sharp for this screen
      res: [...document.querySelectorAll('.res-list > li:not([hidden])')].map((li) => {
        const e = window.LaserResults.list.find((x) => x.id === li.getAttribute('data-id'));
        const pics = [...li.querySelectorAll('img')], tags = [...li.querySelectorAll('.cmp-tag')].map((t) => t.textContent).join(',');
        const bad = pics.filter((i) => {
          const b = i.getBoundingClientRect(), max = Math.max(...e.widths);
          return !(i.complete && i.naturalWidth > 0 && i.loading === 'lazy' && i.getAttribute('width') && i.getAttribute('height') && /\.webp$/.test(i.currentSrc) && /\/assets\/img\/laser\/results\//.test(i.currentSrc) &&
            noAi(i.alt) && !/המחשה|לא צילום/.test(i.alt) && /קעקוע|כיתוב|כתף|גב|אמה|קרסול|בטן|יד/.test(i.alt) && /לפני טיפולי לייזר|אחרי|טיפול/.test(i.alt) &&
            Math.abs(i.naturalWidth / i.naturalHeight - b.width / b.height) < 0.035 && fileW(i) >= Math.min(max, Math.floor(b.width * Math.min(devicePixelRatio, 2))));
        }).map((i) => i.currentSrc.split('/').pop() + ' ' + fileW(i) + ' ' + Math.round(i.getBoundingClientRect().width) + 'x' + Math.round(i.getBoundingClientRect().height));
        const stageText = [...li.querySelectorAll('.cmp-stage,.sbs-cell')].map((x) => x.textContent.trim()).join('|');
        const ok = e && vis(li) && pics.length === 2 && bad.length === 0 && tags === 'לפני,אחרי' && /^(לפניאחרי|לפני\|אחרי)$/.test(stageText) &&
          /לפני/.test(pics[0].alt) && /אחרי/.test(pics[1].alt);
        return li.getAttribute('data-id') + (ok ? '' : '!' + JSON.stringify({ bad, tags, stageText }));
      }),
      resCount: document.querySelectorAll('.res-list > li').length,
      oldFiles: [...document.querySelectorAll('img,source')].filter((x) => /\/laser\/(before|after)-\d/.test((x.getAttribute('src') || '') + (x.getAttribute('srcset') || ''))).length,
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
  check(tag + 'before/after = the studio\'s real client pairs from the one list: the first 5 show, WebP, lazy, unstretched, sharp, only the לפני / אחרי tags on a picture, plain alt texts; no illustration file is left',
    body.slots.length === 0 && body.oldFiles === 0 && body.resCount === 15 && JSON.stringify(body.res) === '["shoulder-colour","shoulder-script","shoulder-gecko","lower-back-butterfly","back-fairy"]', JSON.stringify({ slots: body.slots, res: body.res, n: body.resCount, old: body.oldFiles }));
  check(tag + 'the line above the grid says only what is true: results of the studio\'s clients; no promise, and the pictures are not in the structured data',
    body.resultsLine === 'תוצאות של לקוחות הסטודיו.' && !body.ldHasImages, body.resultsLine);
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

// ---- the before/after results: the list, the compare control (mouse, finger, keyboard), the Instagram links, no layout shift ----
const IG = 'https://www.instagram.com/liz_vampire_removal/';
const RES_VIEW = {
  320: { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  1440: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  2560: { viewport: { width: 2560, height: 1300 }, deviceScaleFactor: 1 },
};
async function resultsChecks(engine, browser, w, reduce) {
  const tag = `[${engine} ${w}px${reduce ? ' reduced-motion' : ''}] results: `;
  const touch = w < 800;
  const ctx = await browser.newContext(Object.assign({ locale: 'he-IL', reducedMotion: reduce ? 'reduce' : 'no-preference' }, RES_VIEW[w]));
  await ctx.addInitScript('window.__studioNow = ' + CLOCK.tueNight + ';');
  // layout shifts, where the browser reports them (Chromium)
  await ctx.addInitScript(() => {
    window.__cls = 0; window.__clsNodes = [];
    try {
      new PerformanceObserver((l) => l.getEntries().forEach((e) => {
        if (e.hadRecentInput) return;
        window.__cls += e.value;
        (e.sources || []).forEach((s) => { const n = s.node && (s.node.nodeType === 1 ? s.node : s.node.parentElement); if (n) window.__clsNodes.push((n.className || n.tagName) + ''); });
      })).observe({ type: 'layout-shift', buffered: true });
    } catch (e) { window.__cls = -1; }
  });
  const log = { errors: [], failed: [], results: [], video: [] };
  await ctx.route(/googletagmanager\.com|google-analytics\.com|doubleclick\.net|googleadservices\.com|google\.com\/(pagead|ccm|ads)|googlesyndication\.com/, (r) => r.fulfill({ status: 204, body: '' }).catch(() => {}));
  await ctx.route(/\/x-(film|photo)[-.]/, (r) => r.fulfill({ status: 204, body: '' }).catch(() => {})); // the made-up entries of check 6
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') log.errors.push(m.text()); });
  page.on('pageerror', (e) => log.errors.push('pageerror: ' + e.message));
  page.on('request', (r) => { if (/\/laser\/results\//.test(r.url())) log.results.push(r.url().split('/').pop()); if (/\.mp4/.test(r.url())) log.video.push(r.url()); });
  page.on('requestfailed', (r) => { if (!/google|doubleclick/.test(r.url())) log.failed.push(r.url() + ' ' + (r.failure() || {}).errorText); });
  page.on('response', (r) => { if (r.status() >= 400) log.failed.push(r.url() + ' ' + r.status()); });
  await page.goto(BASE + '/laser/', { waitUntil: 'load' });
  // every web-font face in first, so a late font swap (text re-wrapping anywhere on the page) is not mistaken for a shift caused by the pictures
  await page.evaluate(async () => { if (!document.fonts) return; await Promise.all([...document.fonts].map((f) => f.load().catch(() => {}))); await document.fonts.ready; });
  await page.waitForTimeout(600);

  // 1. built before anything is painted there, nothing loaded yet, and every box already has its final size
  const geo = () => page.evaluate(() => {
    const y = (el) => Math.round(el.getBoundingClientRect().top + scrollY);
    return { price: y(document.getElementById('price')), contact: y(document.getElementById('contact')),
      boxes: [...document.querySelectorAll('.res-list > li:not([hidden])')].map((li) => { const b = li.getBoundingClientRect(); return Math.round(b.width) + 'x' + Math.round(b.height); }).join(',') };
  });
  const first = await page.evaluate(() => {
    const list = document.querySelector('[data-results]'), items = [...list.children], more = document.querySelector('[data-results-more]');
    const shape = [...list.querySelectorAll('li:not([hidden]) .cmp-stage')].map((s) => { const b = s.getBoundingClientRect(); return +(b.width / b.height).toFixed(2); });
    const cols = getComputedStyle(list).gridTemplateColumns.split(' ').length;
    const tops = [...list.querySelectorAll('li:not([hidden]) .cmp-stage')].map((s) => { const b = s.getBoundingClientRect(); return Math.round(b.top + scrollY) + ':' + Math.round(b.height); });
    return { n: items.length, listN: window.LaserResults.list.length, shown: items.filter((li) => !li.hidden).length, more: !more.hidden && more.textContent.trim(), shape, cols, tops,
      line: document.querySelector('#results > p').textContent, far: list.getBoundingClientRect().top > innerHeight,
      ids: new Set(window.LaserResults.list.map((e) => e.id)).size };
  });
  const g0 = await geo();
  const squareRows = first.cols === 3 ? new Set(first.tops.map((t) => t.split(':')[1])).size === 1 : true; // desktop: the wide card is exactly as high as the squares beside it
  check(tag + 'the list builds 15 cards from 15 entries (unique ids), 5 show and the rest wait behind "עוד תוצאות"; nothing of it is downloaded before it is near the screen',
    first.n === 15 && first.listN === 15 && first.ids === 15 && first.shown === 5 && first.more === 'עוד תוצאות' && first.far && log.results.length === 0, JSON.stringify({ first, loaded: log.results.length }));
  check(tag + 'every card has its final size before its pictures load: squares 1:1, the wide card 2:1' + (first.cols === 3 ? ' and exactly as high as the squares in its row' : ''),
    first.shape.every((r) => Math.abs(r - 1) < 0.02 || Math.abs(r - 2) < 0.08) && first.shape.filter((r) => r > 1.5).length === 1 && squareRows && first.cols === (w >= 821 ? 3 : w > 560 ? 2 : 1), JSON.stringify(first));

  // 2. scroll through it: pictures load, nothing moves
  await walk(page);
  const g1 = await geo();
  const cls = await page.evaluate(() => ({ v: window.__cls, nodes: window.__clsNodes.filter((n) => /res|cmp|sbs/.test(n)) }));
  check(tag + 'no layout shift: the sections below and every card are where they were before the pictures loaded' + (cls.v >= 0 ? ', and the browser reports no shift from the results' : ''),
    JSON.stringify(g0) === JSON.stringify(g1) && cls.nodes.length === 0, JSON.stringify({ g0, g1, cls }));

  // 3. the compare control
  const stage = page.locator('.res-list > li[data-id="shoulder-colour"] .cmp-stage');
  await stage.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(250);
  const state = () => stage.evaluate((el) => {
    const fig = el.closest('figure'), h = el.querySelector('.cmp-handle'), after = el.querySelector('.cmp-after'), sb = el.getBoundingClientRect(), hb = h.getBoundingClientRect();
    const clip = getComputedStyle(after).clipPath;
    return { p: +fig.style.getPropertyValue('--p'), now: +h.getAttribute('aria-valuenow'), text: h.getAttribute('aria-valuetext'), handleAt: +(((hb.left + hb.width / 2) - sb.left) / sb.width * 100).toFixed(1),
      clip, gliding: fig.classList.contains('is-gliding'), tr: getComputedStyle(after).transitionDuration, scrollY: Math.round(scrollY),
      tagA: el.querySelector('.cmp-tag-a').classList.contains('is-off'), tagB: el.querySelector('.cmp-tag-b').classList.contains('is-off') };
  });
  const s0 = await state();
  const box = await stage.boundingBox();
  const X = (f) => box.x + box.width * f, Y = box.y + box.height * 0.4;
  check(tag + 'starts half and half: the divider in the middle, "לפני" on the right, "אחרי" on the left, both tags showing',
    s0.p === 50 && s0.now === 50 && Math.abs(s0.handleAt - 50) < 1 && !s0.tagA && !s0.tagB && /inset\(0(px)? 50% 0(px)? 0(px)?\)/.test(s0.clip) &&
    await stage.evaluate((el) => { const b = el.querySelector('.cmp-tag-b').getBoundingClientRect(), a = el.querySelector('.cmp-tag-a').getBoundingClientRect(); return b.left > a.right && el.querySelector('.cmp-tag-b').textContent === 'לפני' && a.width > 0; }),
    JSON.stringify(s0));

  // keyboard
  const handle = stage.locator('.cmp-handle');
  await handle.focus();
  const kb = {};
  kb.focus = await handle.evaluate((el) => document.activeElement === el && el.tabIndex === 0 && el.getAttribute('role') === 'slider' && /לפני ואחרי/.test(el.getAttribute('aria-label')));
  await page.keyboard.press('ArrowLeft'); kb.left = (await state()).p;
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); kb.right = (await state()).p;
  await page.keyboard.press('End'); kb.end = await state();
  await page.keyboard.press('Home'); kb.home = await state();
  await page.keyboard.press('PageUp'); kb.pgup = (await state()).p;
  check(tag + 'keyboard: the divider is a slider you can tab to; arrows move it the way they point, Home / End go to the ends, the tag of a side that has closed goes away',
    kb.focus && kb.left === 46 && kb.right === 54 && kb.end.p === 100 && kb.end.now === 100 && kb.end.tagB && !kb.end.tagA && kb.home.p === 0 && kb.home.tagA && !kb.home.tagB && kb.pgup === 20 && Math.abs(kb.home.handleAt) < 1,
    JSON.stringify(kb));

  if (!touch) {
    // mouse: press = the divider comes to the pointer, drag follows it, even past the edge
    await page.mouse.move(X(0.25), Y); await page.mouse.down();
    const m1 = await state();
    await page.mouse.move(X(0.6), Y, { steps: 6 }); const m2 = await state();
    await page.mouse.move(X(0.8), Y + 30, { steps: 4 }); const m3 = await state();
    await page.mouse.move(box.x + box.width + 80, Y, { steps: 3 }); const m4 = await state();
    await page.mouse.up();
    await page.mouse.move(X(0.3), Y); const m5 = await state(); // released: moving the mouse does nothing
    check(tag + 'mouse: press and drag moves the divider with the pointer (25% → 60% → 80% → held at the edge), and it stops on release',
      Math.abs(m1.p - 25) < 1 && Math.abs(m2.p - 60) < 1 && Math.abs(m3.p - 80) < 1 && m4.p === 100 && m5.p === 100 && Math.abs(m3.handleAt - 80) < 1.5 && m3.now === 80,
      JSON.stringify({ m1: m1.p, m2: m2.p, m3: m3.p, m4: m4.p, m5: m5.p }));
  } else {
    // finger (pointer events, both engines): a sideways drag moves the divider, a tap sends it to the finger
    const finger = (type, fx, dy) => stage.evaluate((el, a) => {
      el.dispatchEvent(new PointerEvent(a.type, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, button: 0, buttons: a.type === 'pointerup' ? 0 : 1, clientX: a.x, clientY: a.y }));
    }, { type, x: X(fx), y: Y + (dy || 0) });
    await finger('pointerdown', 0.5); const f0 = await state();
    await finger('pointermove', 0.45); await finger('pointermove', 0.3); const f1 = await state();
    await finger('pointermove', 0.72); const f2 = await state();
    await finger('pointerup', 0.72); await finger('pointermove', 0.2); const f3 = await state();
    await finger('pointerdown', 0.35); await finger('pointerup', 0.35); const f4 = await state();
    check(tag + 'finger: touching does not jump the divider, a sideways drag moves it with the finger (30% → 72%), it stops on release, and a tap sends it there',
      f0.p === 20 && Math.abs(f1.p - 30) < 1 && Math.abs(f2.p - 72) < 1 && Math.abs(f3.p - 72) < 1 && Math.abs(f4.p - 35) < 1 && f4.gliding === !reduce,
      JSON.stringify({ f0: f0.p, f1: f1.p, f2: f2.p, f3: f3.p, f4: f4.p, gliding: f4.gliding }));
    check(tag + 'the picture lets the page scroll up and down under a finger (touch-action: pan-y) and cannot be selected or dragged out',
      await stage.evaluate((el) => { const s = getComputedStyle(el); return s.touchAction === 'pan-y' && (s.userSelect === 'none' || s.webkitUserSelect === 'none') && getComputedStyle(el.querySelector('img')).pointerEvents === 'none'; }), '');
    if (engine === 'chromium') {
      // real touches through the browser's own input pipeline: sideways = the divider, up/down = the page
      const cdp = await ctx.newCDPSession(page);
      const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: Math.round(x), y: Math.round(y), id: 1 }] });
      await stage.evaluate((el) => el.closest('figure').__set(50));
      const before = await state();
      await tp('touchStart', X(0.5), Y);
      for (let i = 1; i <= 8; i++) { await tp('touchMove', X(0.5 + 0.03 * i), Y); await page.waitForTimeout(16); }
      await tp('touchEnd'); await page.waitForTimeout(150);
      const side = await state();
      await stage.evaluate((el) => el.closest('figure').__set(50));
      await tp('touchStart', X(0.5), Y + 60);
      for (let i = 1; i <= 8; i++) { await tp('touchMove', X(0.5), Y + 60 - 14 * i); await page.waitForTimeout(16); }
      await tp('touchEnd'); await page.waitForTimeout(500);
      const vert = await state();
      check(tag + 'real touch: a sideways swipe moves the divider and the page stays put; an upward swipe scrolls the page and leaves the divider alone',
        side.p > 65 && side.scrollY === before.scrollY && vert.scrollY > before.scrollY + 40 && vert.p === 50, JSON.stringify({ before: before.scrollY, sideP: side.p, sideY: side.scrollY, vertY: vert.scrollY, vertP: vert.p }));
      await stage.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    }
  }
  if (reduce) {
    const r = await state();
    check(tag + 'reduced motion: the divider never glides (no transition on the picture or the handle)', !r.gliding && /^0s/.test(r.tr), JSON.stringify({ g: r.gliding, tr: r.tr }));
  }

  // 4. "עוד תוצאות": the rest opens, the keyboard goes on from the first new card, every picture loads sharp
  const more = page.locator('[data-results-more]');
  await more.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  if (touch) await more.tap(); else await more.click();
  await walk(page);
  const all = await page.evaluate(() => {
    const fileW = (i) => +(/-(\d+)\.\w+$/.exec(i.currentSrc) || [0, 0])[1];
    const list = document.querySelector('[data-results]');
    const bad = [...list.querySelectorAll('img')].filter((i) => {
      const e = window.LaserResults.list.find((x) => x.id === i.closest('li').getAttribute('data-id')), b = i.getBoundingClientRect();
      return !(i.complete && i.naturalWidth > 0 && /\.webp$/.test(i.currentSrc) && fileW(i) >= Math.min(Math.max(...e.widths), Math.floor(b.width * Math.min(devicePixelRatio, 2))) && Math.abs(i.naturalWidth / i.naturalHeight - b.width / b.height) < 0.035);
    }).map((i) => i.currentSrc.split('/').pop());
    const a = document.activeElement;
    return { shown: [...list.children].filter((li) => !li.hidden && li.getBoundingClientRect().height > 0).length, moreHidden: document.querySelector('[data-results-more]').hidden, bad,
      focus: a && a.closest('li') ? a.closest('li').getAttribute('data-id') + '/' + a.className : String(a && a.tagName),
      side: (() => { const c = [...list.querySelectorAll('.res-side .sbs-cell')].map((x) => x.getBoundingClientRect()); return c.length === 2 && c[0].left > c[1].right && Math.abs(c[0].width - c[0].height) < 2 && list.querySelector('.res-side .sbs-cell').textContent === 'לפני'; })(),
      texts: [...list.querySelectorAll('.cmp-stage,.sbs-cell')].map((x) => x.textContent.trim()).filter((t) => !/^(לפניאחרי|לפני|אחרי)$/.test(t)),
      notes: [...list.querySelectorAll('.res-note')].map((n) => n.textContent).filter((t) => /מובטח|100%|לגמרי|לחלוטין|תמיד|כל קעקוע/.test(t)),
      overflow: document.documentElement.scrollWidth - innerWidth };
  });
  check(tag + 'after "עוד תוצאות": all 15 show, the button is gone, focus is on the first new card, every picture loaded sharp and unstretched; the side-by-side pair has "לפני" on the right',
    all.shown === 15 && all.moreHidden && all.bad.length === 0 && /^forearm-kiwi\/cmp-handle/.test(all.focus) && all.side, JSON.stringify(all));
  check(tag + 'no text on any picture besides the לפני / אחרי tags; no note promises a full removal; no sideways scroll', all.texts.length === 0 && all.notes.length === 0 && all.overflow <= 0, JSON.stringify(all));

  // 5. the removal Instagram: under the results, in the contact block, in the footer
  const ig = await page.evaluate((IG) => {
    const links = [...document.querySelectorAll('a[href="' + IG + '"]')];
    const vis = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height >= 44; };
    return { n: links.length, where: links.map((a) => a.closest('.res-actions') ? 'results' : a.closest('#contact') ? 'contact' : a.closest('footer') ? 'footer' : '?').join(','),
      ok: links.every((a) => a.target === '_blank' && /noopener/.test(a.rel) && vis(a) && /נפתח בחלון חדש/.test(a.textContent)),
      text: links[0] && links[0].textContent.replace(/\s+/g, ' ').trim(), handle: links.every((a) => /@liz_vampire_removal/.test(a.textContent)),
      under: links[0] && links[0].getBoundingClientRect().top > document.querySelector('[data-results]').getBoundingClientRect().bottom,
      any: [...document.querySelectorAll('a[href*="instagram.com"]')].length };
  }, IG);
  check(tag + 'the removal Instagram @liz_vampire_removal is linked under the results ("עוד תוצאות באינסטגרם"), in the contact block and in the footer; each opens in a new tab and is a full-size target',
    ig.n === 3 && ig.where === 'results,contact,footer' && ig.ok && ig.handle && ig.under && /^עוד תוצאות באינסטגרם/.test(ig.text), JSON.stringify(ig));

  // 6. later additions: a photo and a short film are one entry each
  const later = await page.evaluate(() => {
    const box = document.createElement('ul'); // not in the page: nothing is fetched
    const v = window.LaserResults.item({ id: 'x-film', kind: 'video', shape: 'tall', widths: [480, 800], alt: 'סרטון קצר של טיפול לייזר בסטודיו', note: 'טיפול' });
    const ph = window.LaserResults.item({ id: 'x-photo', kind: 'photo', shape: 'sq', widths: [480, 800], alt: 'קעקוע אחרי טיפול' });
    box.appendChild(v); box.appendChild(ph);
    const vid = v.querySelector('video'), img = ph.querySelector('img');
    return { muted: vid.muted && vid.hasAttribute('muted'), inline: vid.playsInline || vid.hasAttribute('playsinline'), loop: vid.loop, preload: vid.preload, src: vid.getAttribute('src'), data: vid.getAttribute('data-src'),
      poster: vid.getAttribute('poster'), label: vid.getAttribute('aria-label'), note: v.querySelector('.res-note').textContent, cls: v.className,
      img: img.getAttribute('srcset'), lazy: img.loading, wh: img.getAttribute('width') + 'x' + img.getAttribute('height') };
  });
  check(tag + 'a film entry gives a muted, inline, looping video with a poster that fetches nothing until it is in view; a photo entry gives one lazy picture',
    later.muted && later.inline && later.loop && later.preload === 'none' && later.src === null && later.data === '/assets/video/laser/x-film.mp4' && later.poster === '/assets/img/laser/results/x-film-800.webp' &&
    later.label && later.note === 'טיפול' && /res-video/.test(later.cls) && /x-photo-480\.webp 480w, .*x-photo-800\.webp 800w/.test(later.img) && later.lazy === 'lazy' && later.wh === '800x800' && log.video.length === 0, JSON.stringify(later));

  if (!reduce) {
    await page.evaluate(AXE);
    const axe = await page.evaluate(async () => {
      const r = await window.axe.run({ include: ['#results'] }, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
      return r.violations.map((v) => v.id + ':' + v.nodes.length);
    });
    check(tag + 'accessibility (axe, WCAG 2.1 AA): no violations in the results', axe.length === 0, JSON.stringify(axe));
  }
  if (SHOTS) {
    await page.evaluate(() => document.getElementById('results').scrollIntoView());
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(SHOTS, `results-${w}-${engine}${reduce ? '-reduced' : ''}.png`) });
  }
  check(tag + 'no console errors, no failed requests', log.errors.length === 0 && log.failed.length === 0, JSON.stringify(log.errors.concat(log.failed)));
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
    for (const w of [320, 390, 1440, 2560]) await resultsChecks(engine, browser, w, false);
    await resultsChecks(engine, browser, 390, true);
    await resultsChecks(engine, browser, 1440, true);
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
