/* ============ LASER TATTOO REMOVAL (/laser/) — the page's script ============
   1. analytics + Google Ads conversions (same account as js/pages.js)
   2. entrances, the header, the "two ways" choice
   3. the scene: a bar of light sweeps down the drawn tattoo once per treatment
   Loaded in <head> (not deferred) so html.js is set before the first paint. Opening hours, the accessibility
   menu and the cookie notice come from js/common.js. */
(function () {
  'use strict';

  var root = document.documentElement;

  /* ---------- 1. tracking ---------- */
  var GA_ID = 'G-M32DX04HDN'; // GA4 Measurement ID (same as js/main.js, js/pages.js)
  var AW_ID = 'AW-18472197461'; // Google Ads conversion ID (account 257-714-8713)
  // The site's two existing conversion actions. Laser leads count into them until laser has actions of its own.
  var AW_CONVERSIONS = {
    call_click: 'JLzeCKmD4IMdENW6nehE', // "Website call click"
    whatsapp_click: 'DzqeCJjpyYsdENW6nehE' // "WhatsApp click"
  };
  /* TODO(laser-ads): LASER CONVERSION LABELS NOT SET.
     When the laser campaign gets its own conversion actions in Google Ads (e.g. "Laser - WhatsApp click",
     "Laser - call click"), paste their labels here. A label set here REPLACES the shared one above for this page.
     Empty = this page reports laser leads under the site's shared tattoo conversion actions. Do not guess a label. */
  var LASER_CONVERSIONS = {
    call_click: '',
    whatsapp_click: ''
  };

  window.__events = [];
  function track(name, params) {
    window.__events.push({ name: name, params: params || {} });
    if (window.gtag) {
      window.gtag('event', name, params || {}); // GA4 event
      var label = LASER_CONVERSIONS[name] || AW_CONVERSIONS[name];
      if (AW_ID && label) window.gtag('event', 'conversion', { send_to: AW_ID + '/' + label }); // Google Ads conversion
    }
  }
  if (GA_ID || AW_ID) {
    var gs = document.createElement('script');
    gs.async = true;
    gs.src = 'https://www.googletagmanager.com/gtag/js?id=' + (GA_ID || AW_ID);
    document.head.appendChild(gs);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    if (GA_ID) window.gtag('config', GA_ID); // Google Analytics 4
    if (AW_ID) window.gtag('config', AW_ID); // Google Ads
  }

  /* ---------- motion: the OS setting or the accessibility menu's "stop animations" = a plain static page ---------- */
  var still = root.classList.contains('a11y-still') ||
    (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (!still) root.classList.add('js');

  // 0..1 progress of a tall wrapper whose child is a sticky full-height stage
  function pinProgress(wrap) {
    var r = wrap.getBoundingClientRect(), span = r.height - window.innerHeight;
    if (span <= 0) return 0;
    return Math.min(1, Math.max(0, -r.top / span));
  }

  // the artwork: a line mandala, built from petals turned around a centre (a drawing, not a photo)
  function petal(r0, r1, w) {
    var m = -(r0 + r1) / 2;
    return 'M0,' + (-r0) + ' Q' + w + ',' + m + ' 0,' + (-r1) + ' Q' + (-w) + ',' + m + ' 0,' + (-r0) + 'Z';
  }
  function ring(n, d, offset, extra) {
    var s = '';
    for (var i = 0; i < n; i++) s += '<path transform="rotate(' + (offset + i * 360 / n).toFixed(3) + ')" d="' + d + '"' + (extra || '') + '/>';
    return s;
  }
  function mandala() {
    var s = '<svg viewBox="-204 -204 408 408" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
    s += '<circle r="9" fill="currentColor"/><circle r="22"/>';
    s += ring(8, petal(22, 72, 21), 0) + ring(8, 'M0,-32 L0,-58', 0) + ring(8, petal(30, 56, 9), 22.5);
    s += '<circle r="76"/>';
    s += ring(16, petal(76, 120, 17), 0) + ring(16, petal(92, 142, 24), 11.25);
    s += '<circle r="146"/>';
    s += ring(32, 'M0,-155 L0,-155.01', 5.625, ' stroke-width="6.5"');
    s += ring(8, petal(146, 198, 40), 0) + ring(8, petal(154, 184, 20), 0) + ring(8, petal(146, 176, 20), 22.5);
    s += ring(8, 'M0,-200 L0,-200.01', 22.5, ' stroke-width="7"');
    return s + '</svg>';
  }

  function init() {
    /* ---------- conversion hooks: every call and WhatsApp link on the page ---------- */
    document.querySelectorAll('a[href^="tel:"]').forEach(function (a) {
      a.addEventListener('click', function () { track('call_click'); });
    });
    document.querySelectorAll('a[href*="wa.me/"]').forEach(function (a) {
      a.addEventListener('click', function () { track('whatsapp_click'); });
    });

    var art = mandala();
    document.querySelectorAll('[data-mandala]').forEach(function (el) { el.innerHTML = art; });

    /* ---------- the studio film: fetched only when it is near the screen, never with reduced motion ---------- */
    var film = document.querySelector('video[data-src]');
    if (film && !still && 'IntersectionObserver' in window) {
      var fio = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        fio.disconnect();
        film.src = film.getAttribute('data-src');
        var p = film.play();
        if (p && p.catch) p.catch(function () {});
      }, { rootMargin: '60% 0px' });
      fio.observe(film);
    }

    /* ---------- entrances: each group's parts rise one after another, once ---------- */
    if (!still) {
      var hero = document.querySelector('.hx2');
      // the word in the headline loses its ink once, letter by letter, after the page has arrived
      if (hero) requestAnimationFrame(function () { requestAnimationFrame(function () { hero.classList.add('is-lit'); }); });

      var groups = document.querySelectorAll('[data-rv]');
      var show = function (g) { g.querySelectorAll('.rv').forEach(function (k) { k.classList.add('in'); }); };
      groups.forEach(function (g) {
        g.querySelectorAll('.rv').forEach(function (k, i) { k.style.setProperty('--i', i); });
      });
      if (!('IntersectionObserver' in window)) groups.forEach(show);
      else {
        var io = new IntersectionObserver(function (es) {
          es.forEach(function (e) {
            if (!e.isIntersecting) return;
            show(e.target);
            io.unobserve(e.target);
          });
        }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
        groups.forEach(function (g) { io.observe(g); });
        // safety net: nothing stays hidden if an observer never fires
        setTimeout(function () {
          groups.forEach(function (g) {
            var r = g.getBoundingClientRect();
            if (r.top < window.innerHeight && r.bottom > 0) show(g);
          });
        }, 1200);
      }
    }

    /* ---------- header: out of the way while reading down, back on any scroll up ---------- */
    var top = document.querySelector('.top'), lastY = window.scrollY;
    if (top) {
      top.classList.toggle('is-solid', lastY > 120); // a page reopened part-way down
      window.addEventListener('scroll', function () {
        var y = window.scrollY;
        if (Math.abs(y - lastY) < 6) return;
        top.classList.toggle('is-hidden', y > lastY && y > 120);
        top.classList.toggle('is-solid', y > 120); // away from the first screen the bar gets its own ground, so it never sits on text
        lastY = y;
      }, { passive: true });
    }

    /* ---------- the two ways: one choice, the drawing answers ---------- */
    var seg = document.querySelectorAll('.seg button'), waySkin = document.querySelector('.way-skin');
    seg.forEach(function (b) {
      b.addEventListener('click', function () {
        var way = b.getAttribute('data-way');
        seg.forEach(function (o) { o.classList.toggle('is-on', o === b); o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        document.querySelectorAll('[data-way-text]').forEach(function (t) { t.hidden = t.getAttribute('data-way-text') !== way; });
        if (waySkin) waySkin.setAttribute('data-way-skin', way);
      });
    });

    /* ---------- the scene ----------
       Above the bar the lines are already a step lighter and more broken; below it they are still as the last
       treatment left them. Four passes and the drawing has faded to a faint trace (it never shows a fully clean skin: no promise of full removal). A pure function of scroll position; the captions
       swap by pass with a short timed fade, they never ride the scroll. Without motion: all five captions, stacked. */
    var wrap = document.querySelector('[data-scene]');
    if (!wrap || still || !window.requestAnimationFrame) return;
    root.classList.add('js-scene');

    var below = wrap.querySelector('.art-below'), above = wrap.querySelector('.art-above'), beam = wrap.querySelector('.beam');
    var skinEl = wrap.querySelector('.skin');
    var caps = [].slice.call(wrap.querySelectorAll('[data-cap]')), ticks = [].slice.call(wrap.querySelectorAll('.ticks li'));
    var LEVEL = [1, 0.62, 0.34, 0.16, 0.07];                     // how much ink is left after each pass
    var DASH = ['none', '11 4', '5 6', '1.5 8', '1 12'];          // and how broken the lines are
    var START = 0.08, SPAN = 0.21, PASSES = 4;                    // pass k runs START + k*SPAN .. +SPAN (sweep = first 78%)
    var target = 0, cur = 0, raf = 0, lastCap = -1, lastK = -1;

    function setLevel(el, k) { el.style.opacity = LEVEL[k]; el.querySelector('svg').style.strokeDasharray = DASH[k]; }

    function draw(p) {
      var t = (p - START) / SPAN, k = Math.floor(t), l;
      if (t < 0) { k = 0; l = 0; }
      else if (k >= PASSES) { k = PASSES - 1; l = 1; }
      else { l = Math.min(1, (t - k) / 0.78); }
      if (k !== lastK) { lastK = k; setLevel(below, k); setLevel(above, k + 1); }
      // the bar is at l: above it = treated (next level), below it = not yet (this level). The art box is inset 9% in the skin.
      var H = skinEl.clientHeight, y = l * H;
      var artTop = H * 0.09, artH = H * 0.82, a = Math.min(1, Math.max(0, (y - artTop) / artH)) * 100;
      above.style.clipPath = 'inset(0 0 ' + (100 - a).toFixed(2) + '% 0)';
      below.style.clipPath = 'inset(' + a.toFixed(2) + '% 0 0 0)';
      beam.style.transform = 'translateY(' + y.toFixed(1) + 'px)';
      beam.classList.toggle('is-on', l > 0.001 && l < 0.999);
    }
    function setCap(idx) {
      if (idx === lastCap) return;
      lastCap = idx;
      caps.forEach(function (c, i) { c.classList.toggle('is-on', i === idx); c.setAttribute('aria-hidden', i === idx ? 'false' : 'true'); });
    }
    function state(p) {
      var t = (p - START) / SPAN, idx = t < 0 ? 0 : Math.min(PASSES, Math.floor(t) + 1);
      setCap(idx);
      var done = t < 0 ? 0 : Math.min(PASSES, Math.floor(t + 0.22)); // a tick fills when its sweep has finished
      ticks.forEach(function (li, i) { li.classList.toggle('is-done', i < done); });
    }
    function tick() {
      raf = 0;
      cur += (target - cur) * 0.16;
      if (Math.abs(target - cur) < 0.0004) cur = target;
      draw(cur);
      if (cur !== target) raf = requestAnimationFrame(tick);
    }
    function onScroll() {
      target = pinProgress(wrap);
      state(target);
      if (!raf) raf = requestAnimationFrame(tick);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.__laserScene = { set: function (p) { target = cur = p; state(p); draw(p); } }; // test hook
    cur = target = pinProgress(wrap); state(cur); draw(cur);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
