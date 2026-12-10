/* ============ LASER TATTOO REMOVAL (/laser/) - the page's script ============
   1. analytics + Google Ads conversions (same account as js/pages.js)
   2. the drawing   3. entrances   4. header   5. phone bar   6. the fixed picture beside the reading column
   Loaded with defer. html.js (motion allowed) and html.lowgpu are set by the inline script in <head>;
   opening hours, the accessibility menu and the cookie notice come from js/common.js. */
(function () {
  'use strict';
  window.__rd = true;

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

  /* ---------- conversion hooks: every call and WhatsApp link on the page ---------- */
  document.querySelectorAll('a[href^="tel:"]').forEach(function (a) {
    a.addEventListener('click', function () { track('call_click'); });
  });
  document.querySelectorAll('a[href*="wa.me/"]').forEach(function (a) {
    a.addEventListener('click', function () { track('whatsapp_click'); });
  });

  var still = !root.classList.contains('js');
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return [].slice.call((el || document).querySelectorAll(s)); };

  /* ---------- 1. the drawing: a line mandala built from petals turned around a centre (a drawing, not a photo) ---------- */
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
  var art = mandala();
  $$('[data-mandala]').forEach(function (el) { el.innerHTML = art; });

  /* how much ink is left, and how broken the lines are. It never reaches zero: no promise of a clean skin. */
  var LEVEL = [1, 0.6, 0.32, 0.14];
  var DASH = ['none', '11 4', '5 6', '1.5 8'];

  /* ---------- 2. entrances: the parts of a section arrive one after another, once ---------- */
  if (!still) {
    var groups = $$('[data-rv]');
    var show = function (g) { g.classList.add('seen'); $$('.rv', g).forEach(function (k) { k.classList.add('in'); }); };
    groups.forEach(function (g) { $$('.rv', g).forEach(function (k, i) { k.style.setProperty('--i', i); }); });
    if (!('IntersectionObserver' in window)) groups.forEach(show);
    else {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } });
      }, { rootMargin: '0px 0px -10% 0px', threshold: 0.05 });
      groups.forEach(function (g) { io.observe(g); });
      // nothing stays hidden if an observer never fires
      setTimeout(function () {
        groups.forEach(function (g) { var r = g.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) show(g); });
      }, 1200);
    }
    requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add('lit'); }); });
  }

  /* ---------- 3. header: on a phone it steps aside while reading down and returns on any scroll up ---------- */
  var top = $('.top'), lastY = window.scrollY;
  if (top) {
    top.classList.toggle('is-scrolled', lastY > 8);
    window.addEventListener('scroll', function () {
      var y = window.scrollY;
      top.classList.toggle('is-scrolled', y > 8);
      if (Math.abs(y - lastY) < 6) return;
      top.classList.toggle('is-hidden', y > lastY && y > 160);
      lastY = y;
    }, { passive: true });
  }

  /* ---------- 4. phone bar: only after the first screen's button has scrolled away ---------- */
  var heroCta = $('[data-hero-cta]');
  function setBar(on) { root.classList.toggle('bar-on', on); }
  if (heroCta && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      es.forEach(function (e) { setBar(!e.isIntersecting && e.boundingClientRect.top < 0); });
    }, { threshold: 0 }).observe(heroCta);
  } else setBar(true);

  /* ---------- 5. the fixed picture follows the section being read ---------- */
  $$('[data-split]').forEach(function (split) {
    var stage = $('.stage', split);
    if (!stage || !('IntersectionObserver' in window)) return;
    var items = $$('[data-stage-item]', stage), marks = $$('[data-stage]', split), drawn = $('.st-draw', stage);
    var ticks = $$('.ticks li', stage), cur = -1, curLevel = -1;
    function setLevel(k) {
      if (!drawn || k === curLevel) return;
      curLevel = k;
      var a = $('.art', drawn);
      a.style.opacity = LEVEL[k];
      $('svg', a).style.strokeDasharray = DASH[k];
      ticks.forEach(function (li, i) { li.classList.toggle('is-done', i <= k); });
    }
    function set(n) {
      if (n === cur) return;
      cur = n;
      items.forEach(function (it) { it.classList.toggle('is-on', +it.getAttribute('data-stage-item') === n); });
    }
    setLevel(0);
    // the mark that crosses the middle of the screen decides
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        set(+e.target.getAttribute('data-stage'));
        var l = e.target.getAttribute('data-level');
        if (l !== null) setLevel(+l);
      });
    }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
    marks.forEach(function (m) { io.observe(m); });
  });

})();
