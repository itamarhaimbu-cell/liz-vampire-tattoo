/* ============ LASER PAGE · the "before and after" results (/laser/#results) ============
   ONE LIST. To add a result, add one entry to RESULTS below and put its files in the folder shown. Nothing else
   on the page has to change. The order of the list is the order on the page; the first FIRST entries show at once,
   the rest open with the "עוד תוצאות" button.

   Every picture here is a real client of the studio. Never an illustration, never a picture from somewhere else.
   No text on a picture besides the לפני / אחרי tags; `note` (under the picture) only states what the studio knows
   (for example the number of treatments). The after picture must look exactly as faded as it is: crop, resize and
   one shared light correction for both pictures of a pair are fine; retouching the skin or the ink is not.

   KINDS
   compare  before/after with a divider to drag (finger, mouse, arrow keys). Both pictures cropped to the same framing.
            files: /assets/img/laser/results-hd/<id>-before-<width>.avif and .webp, the same for -after-, and one JPEG
                   fallback each: -800.jpg (square) or -960.jpg (wide). See the README in that folder.
   side     before and after next to each other. Use it when the two pictures cannot share one framing: a divider over
            two pictures that do not line up reads wrong. Same files.
   photo    one picture.            files: /assets/img/laser/results-hd/<id>-<width>.avif, .webp and the JPEG fallback
   video    a short film: muted, plays inline, loops, loads only when it comes into view.
            files: /assets/video/laser/<id>.mp4 (H.264, no sound track needed, about 720 px wide, a few MB at most)
                   /assets/img/laser/results-hd/<id>-<width>.webp = its poster (a frame of the film)

   FIELDS
   id      the file-name stem (lower case, dashes)
   kind    'compare' | 'side' | 'photo' | 'video'
   shape   'sq' = square pictures (1:1) · 'wide' = pictures twice as wide as high (2:1); a wide card takes two columns.
           'side' is always two squares; a video may also be 'tall' (4:5).
   widths  the widths that exist as files (AVIF and WebP). Squares: 480, 800 and, when the original is big enough,
           1200 and 1600. Wide: 640, 960, 1280, 1920, 2560. No file is more than 2.5 times its real pixels.
   alt     what the picture shows and the stage, in plain words: { before, after } or, for photo / video, one string
   note    optional short line under the picture
   ========================================================================================================== */
(function () {
  'use strict';

  var IMG = '/assets/img/laser/results-hd/';
  var VID = '/assets/video/laser/';
  var FIRST = 4; // how many entries show before the "עוד תוצאות" button (4 = two full rows on a desktop)

  /* The order fills whole rows on a desktop (three columns; a wide or a side-by-side card takes two).
     Side by side, not a divider, for the pairs whose two photos cannot be lined up (see the README in the folder):
     shoulder-colour (close-up against the whole shoulder), back-fairy and hand-rose (two halves of one Instagram
     picture, framed differently) and hand-anchor (the hand is turned). */
  var RESULTS = [
    { id: 'shoulder-colour', kind: 'side', shape: 'sq', widths: [480, 800, 1200, 1600], note: 'קעקוע צבעוני בכתף · 8 טיפולים לאורך כשנה',
      alt: { before: 'קעקוע צבעוני ועגול על הכתף, לפני טיפולי לייזר.', after: 'אותה כתף אחרי 8 טיפולי לייזר: הקעקוע לא נראה.' } },
    { id: 'shoulder-script', kind: 'compare', shape: 'sq', widths: [480, 800, 1200], note: 'כיתוב בכתף',
      alt: { before: 'קעקוע של שני סימני כתב בדיו כהה על הכתף, לפני טיפולי לייזר.', after: 'אותה כתף אחרי טיפולי לייזר: הכיתוב לא נראה.' } },
    { id: 'lower-back-butterfly', kind: 'compare', shape: 'wide', widths: [640, 960, 1280, 1920, 2560], note: 'קעקוע פרפר בגב התחתון',
      alt: { before: 'קעקוע רחב של פרפר וקישוטים בדיו כחול־ירוק בגב התחתון, לפני טיפולי לייזר.', after: 'אותו אזור בגב התחתון אחרי טיפולי לייזר: הקעקוע לא נראה.' } },
    { id: 'shoulder-gecko', kind: 'compare', shape: 'sq', widths: [480, 800, 1200, 1600], note: 'קעקוע לטאה בכתף',
      alt: { before: 'קעקוע לטאה בדיו כחול־כהה על הכתף, לפני טיפולי לייזר.', after: 'אותה כתף אחרי טיפולי לייזר: הלטאה לא נראית.' } },
    { id: 'back-fairy', kind: 'side', shape: 'sq', widths: [480, 800], note: 'קעקוע פיה בגב · 4 טיפולים',
      alt: { before: 'קעקוע פיה עם כנפיים בקווים דקים על הגב העליון, לפני טיפולי לייזר.', after: 'אותו אזור בגב אחרי 4 טיפולי לייזר: הקעקוע לא נראה.' } },
    { id: 'forearm-kiwi', kind: 'compare', shape: 'sq', widths: [480, 800, 1200], note: 'קעקוע צבעוני באמה',
      alt: { before: 'קעקוע צבעוני של פרוסת קיווי ירוקה בתוך משולש על האמה, לפני טיפולי לייזר.', after: 'אותה אמה אחרי טיפולי לייזר: הקעקוע לא נראה.' } },
    { id: 'ankle-stars', kind: 'compare', shape: 'wide', widths: [640, 960, 1280, 1920, 2560], note: 'קעקוע כוכבים בקרסול',
      alt: { before: 'קעקוע של כוכבים וסלסולים בדיו שחור סביב הקרסול וכף הרגל, לפני טיפולי לייזר.', after: 'אותו קרסול אחרי טיפולי לייזר: הקעקוע לא נראה.' } },
    { id: 'belly-swirl', kind: 'compare', shape: 'sq', widths: [480, 800], note: 'קעקוע סביב הטבור',
      alt: { before: 'קעקוע סלסולים בדיו כחול־כהה סביב הטבור, לפני טיפולי לייזר.', after: 'אותה בטן אחרי טיפולי לייזר: הקעקוע לא נראה.' } },
    { id: 'hand-rose', kind: 'side', shape: 'sq', widths: [480, 800, 1200], note: 'קעקוע ורד בכף היד · 6 טיפולים',
      alt: { before: 'קעקוע ורד אדום גדול על גב כף היד, לפני טיפולי לייזר.', after: 'אותה כף יד אחרי 6 טיפולי לייזר: נשארו סימנים קלים בלבד.' } },
    { id: 'shoulder-dragonfly', kind: 'compare', shape: 'sq', widths: [480, 800, 1200], note: 'קעקוע שפירית בכתף',
      alt: { before: 'קעקוע שפירית קטן בדיו כחול־ירוק על הכתף, לפני טיפולי לייזר.', after: 'אותה כתף אחרי טיפולי לייזר: הקעקוע לא נראה.' } },
    { id: 'arm-spiderweb', kind: 'compare', shape: 'sq', widths: [480, 800], note: 'קעקוע קורי עכביש · אחרי 2 טיפולים',
      alt: { before: 'קעקוע שחור של עכביש בתוך קורים על הזרוע, לפני טיפולי לייזר.', after: 'אותו קעקוע אחרי 2 טיפולי לייזר: דהה מאוד ועדיין נראה.' } },
    { id: 'ribs-lettering', kind: 'compare', shape: 'sq', widths: [480, 800, 1200, 1600], note: 'כיתוב בצלעות · אחרי 3 טיפולים',
      alt: { before: 'קעקוע כיתוב באנגלית בדיו כהה על הצלעות, לפני טיפולי לייזר.', after: 'אותו כיתוב אחרי 3 טיפולי לייזר: דהוי ומטושטש, ועדיין נראה.' } },
    { id: 'back-wolf', kind: 'compare', shape: 'sq', widths: [480, 800], note: 'קעקוע זאב בגב · אחרי טיפול אחד',
      alt: { before: 'קעקוע גדול של ראש זאב על השכמה, לפני טיפולי לייזר.', after: 'אותו קעקוע אחרי טיפול לייזר אחד: דהה מאוד ועדיין נראה.' } },
    { id: 'hand-anchor', kind: 'side', shape: 'sq', widths: [480, 800, 1200], note: 'קעקוע עוגן בכף היד · אחרי טיפול אחד',
      alt: { before: 'קעקוע עוגן קטן על גב כף היד, לפני טיפולי לייזר.', after: 'אותו קעקוע אחרי טיפול לייזר אחד: דהוי ומטושטש, ועדיין נראה.' } },
    { id: 'wrist-heart', kind: 'compare', shape: 'sq', widths: [480, 800, 1200], note: 'קעקוע קטן בשורש כף היד · אחרי טיפול אחד',
      alt: { before: 'קעקוע קטן של לב ממפתחות תווים על שורש כף היד, לפני טיפולי לייזר.', after: 'אותו קעקוע אחרי טיפול לייזר אחד: דהוי יותר ועדיין נראה.' } }
  ];

  var still = document.documentElement.classList.contains('a11y-still') ||
    !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function el(tag, cls, attrs) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }

  // how wide a card is on screen, for the browser's choice of file (the grid stops growing at 1216 px: see css/laser.css)
  function sizes(span2) {
    return span2 ? '(max-width:820px) 92vw, (max-width:1300px) 64vw, 808px' : '(max-width:560px) 92vw, (max-width:820px) 46vw, (max-width:1300px) 32vw, 400px';
  }

  // One photo: AVIF first, WebP next, and a JPEG for a browser that knows neither. The class stays on the <img>.
  function picture(stem, e, alt, cls, span2) {
    var wide = e.shape === 'wide', tall = e.shape === 'tall';
    var w = e.widths[e.widths.length - 1], h = wide ? w / 2 : tall ? w * 1.25 : w;
    var pic = el('picture');
    ['avif', 'webp'].forEach(function (ext) {
      var src = el('source', '', { type: 'image/' + ext });
      src.sizes = sizes(span2);
      src.srcset = e.widths.map(function (x) { return IMG + stem + '-' + x + '.' + ext + ' ' + x + 'w'; }).join(', ');
      pic.appendChild(src);
    });
    var img = el('img', cls, { alt: alt, width: w, height: Math.round(h), loading: 'lazy', decoding: 'async', draggable: 'false' });
    img.src = IMG + stem + '-' + (wide ? 960 : 800) + '.jpg';
    pic.appendChild(img);
    return pic;
  }

  function tag(text, cls) { var s = el('span', 'cmp-tag ' + cls); s.textContent = text; return s; }

  /* ---------- compare: the after picture lies over the before picture and is cut at the divider ----------
     p = how much of the width (from the left) shows the AFTER picture, 0..100. "לפני" sits on the right, where a
     Hebrew reader starts. */
  function compare(e) {
    var fig = el('figure', 'cmp');
    var stage = el('div', 'cmp-stage');
    stage.appendChild(picture(e.id + '-before', e, e.alt.before, 'cmp-before', e.shape === 'wide'));
    stage.appendChild(picture(e.id + '-after', e, e.alt.after, 'cmp-after', e.shape === 'wide'));
    var tb = tag('לפני', 'cmp-tag-b'), ta = tag('אחרי', 'cmp-tag-a');
    stage.appendChild(tb); stage.appendChild(ta);
    var handle = el('div', 'cmp-handle', {
      role: 'slider', tabindex: '0', 'aria-orientation': 'horizontal', 'aria-valuemin': '0', 'aria-valuemax': '100',
      'aria-label': 'השוואת לפני ואחרי' + (e.note ? ': ' + e.note : '')
    });
    handle.innerHTML = '<span class="cmp-line"></span><span class="cmp-knob"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
    stage.appendChild(handle);
    fig.appendChild(stage);

    var p = 50;
    function set(v, glide) {
      p = Math.max(0, Math.min(100, v));
      fig.classList.toggle('is-gliding', !!glide && !still);
      fig.style.setProperty('--p', p.toFixed(2));
      handle.setAttribute('aria-valuenow', String(Math.round(p)));
      handle.setAttribute('aria-valuetext', Math.round(p) + '% אחרי, ' + Math.round(100 - p) + '% לפני');
      ta.classList.toggle('is-off', p < 16);
      tb.classList.toggle('is-off', p > 84);
    }
    function at(ev) { var r = stage.getBoundingClientRect(); return r.width ? (ev.clientX - r.left) / r.width * 100 : 50; }
    set(50);

    // finger and mouse. A finger that moves up or down scrolls the page (touch-action: pan-y); sideways it drags the divider.
    var drag = null;
    stage.addEventListener('pointerdown', function (ev) {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      drag = { id: ev.pointerId, x: ev.clientX, moved: false };
      try { stage.setPointerCapture(ev.pointerId); } catch (err) { /* an old browser: the drag still works inside the picture */ }
      if (ev.pointerType === 'mouse') { drag.moved = true; set(at(ev), true); ev.preventDefault(); }
    });
    stage.addEventListener('pointermove', function (ev) {
      if (!drag || ev.pointerId !== drag.id) return;
      if (!drag.moved && Math.abs(ev.clientX - drag.x) < 4) return;
      drag.moved = true;
      set(at(ev));
    });
    function end(ev) {
      if (!drag || ev.pointerId !== drag.id) return;
      if (!drag.moved && ev.type === 'pointerup') set(at(ev), true); // a tap: the divider goes there
      drag = null;
    }
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
    stage.addEventListener('dragstart', function (ev) { ev.preventDefault(); });

    // keyboard: the divider moves the way the arrow points
    handle.addEventListener('keydown', function (ev) {
      var k = ev.key, step = ev.shiftKey ? 10 : 4, v = null;
      if (k === 'ArrowLeft' || k === 'ArrowDown') v = p - step;
      else if (k === 'ArrowRight' || k === 'ArrowUp') v = p + step;
      else if (k === 'PageDown') v = p - 20;
      else if (k === 'PageUp') v = p + 20;
      else if (k === 'Home') v = 0;
      else if (k === 'End') v = 100;
      if (v === null) return;
      ev.preventDefault();
      set(v);
    });
    fig.__set = set; // for the tests
    return fig;
  }

  function side(e) {
    var fig = el('figure', 'sbs');
    [['before', 'לפני', 'cmp-tag-b'], ['after', 'אחרי', 'cmp-tag-a']].forEach(function (s) {
      var cell = el('div', 'sbs-cell');
      cell.appendChild(picture(e.id + '-' + s[0], e, e.alt[s[0]], '', false));
      cell.appendChild(tag(s[1], s[2]));
      fig.appendChild(cell);
    });
    return fig;
  }

  function photo(e) {
    var fig = el('figure', 'one');
    var cell = el('div', 'one-cell');
    cell.appendChild(picture(e.id, e, e.alt, '', e.shape === 'wide'));
    fig.appendChild(cell);
    return fig;
  }

  /* ---------- video: nothing but the poster loads until the film is near the screen; it plays only while in view ---------- */
  var vio = null;
  function watch(v) {
    if (!('IntersectionObserver' in window)) { v.controls = true; v.preload = 'none'; v.src = v.getAttribute('data-src'); return; }
    if (!vio) {
      vio = new IntersectionObserver(function (es) {
        es.forEach(function (x) {
          var vid = x.target;
          if (x.isIntersecting) {
            if (!vid.getAttribute('src')) vid.src = vid.getAttribute('data-src');
            if (!still) { var pr = vid.play(); if (pr && pr.catch) pr.catch(function () { vid.controls = true; }); }
          } else if (!vid.paused) vid.pause();
        });
      }, { rootMargin: '200px 0px', threshold: 0.01 });
    }
    vio.observe(v);
  }
  function video(e) {
    var fig = el('figure', 'one');
    var cell = el('div', 'one-cell');
    var w = e.widths[e.widths.length - 1];
    var v = el('video', '', { playsinline: '', preload: 'none', 'aria-label': e.alt, 'data-src': VID + e.id + '.mp4',
      poster: IMG + e.id + '-' + w + '.webp', width: w, height: Math.round(e.shape === 'wide' ? w / 2 : e.shape === 'tall' ? w * 1.25 : w) });
    v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true;
    v.setAttribute('muted', '');
    if (still) v.controls = true; // no motion wanted: the film waits for its play button
    cell.appendChild(v);
    fig.appendChild(cell);
    watch(v);
    return fig;
  }

  var BUILD = { compare: compare, side: side, photo: photo, video: video };

  function item(e) {
    var span2 = e.kind === 'side' || e.shape === 'wide';
    var li = el('li', 'res res-' + e.kind + ' res-' + (e.kind === 'side' ? 'pair' : e.shape) + (span2 ? ' res-span2' : ''), { 'data-id': e.id });
    var fig = BUILD[e.kind](e);
    if (e.note) { var cap = el('figcaption', 'res-note'); cap.textContent = e.note; fig.appendChild(cap); }
    li.appendChild(fig);
    return li;
  }

  /* Fills the list. Called by the one-line script right after the <ul>, so the cards exist before that part of the
     page is ever painted (nothing below them moves). */
  function mount(list, entries, first) {
    list = list || document.querySelector('[data-results]');
    if (!list || list.getAttribute('data-ready')) return;
    entries = entries || RESULTS;
    first = first || FIRST;
    list.setAttribute('data-ready', '1');
    var hidden = [];
    entries.forEach(function (e, i) {
      var li = item(e);
      if (i >= first) { li.hidden = true; hidden.push(li); }
      list.appendChild(li);
    });
    var more = document.querySelector('[data-results-more]');
    if (!more) return;
    if (!hidden.length) { more.hidden = true; return; }
    more.hidden = false;
    more.addEventListener('click', function () {
      hidden.forEach(function (li) { li.hidden = false; });
      more.hidden = true;
      var f = hidden[0].querySelector('[tabindex],video'); // the keyboard goes on from the first new card
      if (f) { try { f.focus({ preventScroll: true }); } catch (err) { f.focus(); } }
    });
  }

  window.LaserResults = { list: RESULTS, mount: mount, item: item };
})();
