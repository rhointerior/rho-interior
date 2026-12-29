/* The pointer draws like an architect's pencil, on the same scale as the ruler (1px = 1mm).
   Move: a fine ring follows the point and a hairline joins them.
   Hover a link, button or drawing: it is dimensioned.
   Press and drag on empty space: a dimension line measures anything on the page.
   Touch: the finger draws the line, a swipe scrolls from part to part, and past the end to the next page.
   Never when reduced motion is on. The logos are never measured. */
(function () {
  'use strict';
  var root = document.documentElement;
  var mq = function (q) { return window.matchMedia(q).matches; };
  if (mq('(prefers-reduced-motion: reduce)')) return;

  var page = window.rhoPage, SY = page.y;

  if (mq('(forced-colors: active)')) return;

  /* ── the line ── */
  var cv = document.createElement('canvas');
  cv.className = 'tapeline'; cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  var g = cv.getContext('2d');
  if (!g) { cv.remove(); return; }

  var INK = '#1A0E08', BLADE = '#C87848', PAPER = '#F0E0CC';
  var W = 0, H = 0, dpr = 1;
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    wake();
  }

  var MAX = 220, RING = 12;
  var p = { x: -99, y: -99 };            // the point, exactly at the pointer
  var tail = { x: -99, y: -99 };         // the ring, follows
  var seen = false, inside = false, down = false, field = false;
  var hot = null, hotK = 0, hotRect = null, hotText = '';
  var pull = null, pullEnd = null; // page coordinates
  var raf = 0, last = 0, finger = false, sign = '';

  var SKIP = '.nav__brand, .foot__brand, .mark';
  var HOT = 'a, button, [data-enlarge] img, summary, label[for]';
  var FIELD = 'input:not([type=hidden]), textarea, select';
  var TEXT = 'p, h1, h2, h3, h4, li, dt, dd, figcaption, span, label, img';

  function cm(px) { return (px / 10).toFixed(1) + ' cm'; }

  function look(el) {
    if (!el || !el.closest) { field = false; hot = null; return; }
    field = !!el.closest(FIELD);
    var h = field || el.closest(SKIP) ? null : el.closest(HOT);
    if (h && h.closest('.lightbox')) h = null;
    if (h !== hot) { hot = h; if (h) hotK = 0; }
  }

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    finger = false;
    p.x = e.clientX; p.y = e.clientY;
    if (!seen) { seen = true; tail.x = p.x; tail.y = p.y; root.classList.add('has-tape'); }
    inside = true;
    if (pull && down) pullEnd = { x: p.x + 0, y: p.y + SY() };
    else look(e.target);
    wake();
  }, { passive: true });

  /* carry the pointer across to the next page, so it doesn't vanish between them */
  window.addEventListener('pagehide', function () {
    if (seen && inside && !finger) try { sessionStorage.setItem('rho-tape', [p.x, p.y, Date.now()].join()); } catch (e) {}
  });
  try {
    var was = (sessionStorage.getItem('rho-tape') || '').split(',').map(Number);
    if (was.length === 3 && Date.now() - was[2] < 4000) {
      p.x = was[0]; p.y = was[1]; tail.x = p.x; tail.y = p.y;
      seen = inside = true; root.classList.add('has-tape'); look(document.elementFromPoint(p.x, p.y));
    }
  } catch (e) {}

  document.addEventListener('mouseleave', function () { inside = false; wake(); });
  document.addEventListener('mouseenter', function () { inside = true; wake(); });

  document.addEventListener('mousedown', function (e) {
    if (e.button !== 0 || !seen || finger) return;
    var t = e.target;
    if (!t.closest || t.closest(HOT + ',' + FIELD + ',' + SKIP + ',' + TEXT + ',dialog')) return;
    if (e.clientX >= root.clientWidth) return;   // scrollbar
    e.preventDefault();                          // empty space only, so text still selects
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    down = true;
    pull = { x: e.clientX + 0, y: e.clientY + SY() };
    pullEnd = { x: pull.x, y: pull.y };
    wake();
  });
  function release() { if (down) { down = false; tail.x = pull.x - 0; tail.y = pull.y - (finger ? 0 : SY()); pull = null; wake(); } }
  window.addEventListener('mouseup', release);
  window.addEventListener('blur', release);

  /* ── touch ── */
  (function () {
    var go = window.rhoTravel, nav = document.getElementById('nav');
    if (!go) return;                              // the welcome screen has its own edge to pull
    var drawing = function () { return page.screens[page.at()].querySelector('canvas[data-field]'); };
    var s = null, rest = 0;
    var fits = function () { return page.full() <= page.h() + 3; };
    var quit = function () { s = null; sign = ''; hot = null; if (down) release(); clearTimeout(rest); rest = setTimeout(function () { if (finger) { inside = false; wake(); } }, 420); };

    document.addEventListener('touchstart', function (e) {
      if (e.touches.length > 1) { quit(); return; }
      if (nav.classList.contains('is-open') || document.querySelector('dialog[open]')) return;
      var t = e.touches[0], el = e.target;
      if (t.clientX < 18 || t.clientX > W - 18) return;      // leave the browser's own back swipe alone
      if (el.closest && el.closest('input:not([type=range]), textarea, select')) return;
      clearTimeout(rest); finger = true; seen = true;
      s = { x: t.clientX, y: t.clientY, t: performance.now(), slide: !!(el.closest && el.closest('.compare, .job__stage')), axis: '',
            top: SY() <= 2, end: SY() + page.h() >= page.full() - 3 };
      if (!s.slide) { look(el); wake(); }
    }, { passive: true });

    document.addEventListener('touchmove', function (e) {
      if (!s) return;
      if (e.touches.length > 1) { quit(); return; }
      var t = e.touches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
      if (!s.axis) {
        if (e.cancelable && !s.slide && (Math.abs(dx) > Math.abs(dy) || (dy < 0 ? s.end : s.top))) e.preventDefault();
        if (Math.hypot(dx, dy) < 9) return;
        s.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
        if (s.slide && s.axis === 'x') { s = null; return; }  // sliding the drawing into the room
        hot = null; hotK = 0; field = false; inside = true; down = true;
        pull = { x: s.x, y: s.y };       // held on the glass, while the page moves under it
      }
      if (e.cancelable && (fits() || s.axis === 'x' || (dy < 0 ? s.end : s.top))) e.preventDefault();
      p.x = t.clientX; p.y = t.clientY; pullEnd = { x: p.x + 0, y: p.y + SY() };
      var way = heading(dx, dy, false); sign = way ? (way.on ? 'Next: ' : 'Back: ') + way.label : '';
      wake();
    }, { passive: false });

    /* up or left is on, down or right is back. A slow pull has to go further than a flick. */
    function heading(dx, dy, flick) {
      var d = s.axis === 'x' ? dx : dy, on = d < 0;
      if (s.axis === 'y' && !(on ? s.end : s.top)) return null;
      if (!flick && drawing()) return null;                    // room to play with density and flow
      var far = flick ? 48 : Math.min(150, (s.axis === 'x' ? W : H) * 0.24);
      return Math.abs(d) > far ? go.way(on ? 1 : -1) : null;
    }
    document.addEventListener('touchend', function (e) {
      if (!s) return;
      var t = e.changedTouches[0], way = s.axis ? heading(t.clientX - s.x, t.clientY - s.y, performance.now() - s.t < 420) : null;
      quit(); if (way) way.go();
    });
    document.addEventListener('touchcancel', quit);
  })();

  window.addEventListener('scroll', function () {
    if (pull && down) pullEnd = { x: p.x + 0, y: p.y + SY() };
    else if (inside && seen) look(document.elementFromPoint(p.x, p.y));
    wake();
  }, { passive: true, capture: true });
  window.addEventListener('resize', size);

  /* an open drawing sits above the page, so the line moves in with it */
  var box = document.querySelector('.lightbox');
  if (box) new MutationObserver(function () {
    var open = box.hasAttribute('open');
    (open ? box : document.body).appendChild(cv);
    hot = null;
    wake();
  }).observe(box, { attributes: true, attributeFilter: ['open'] });

  function wake() { if (!raf) { last = 0; raf = requestAnimationFrame(draw); } }

  function label(text, x, y, k) {
    g.save();
    g.globalAlpha = k;
    g.font = '500 11px Montserrat, system-ui, sans-serif';
    var w = Math.ceil(g.measureText(text).width) + 16, h = 22;
    x = Math.max(6, Math.min(W - w - 6, x - w / 2)); y = Math.max(6, Math.min(H - h - 6, y));
    g.fillStyle = INK; g.fillRect(x, y, w, h);
    g.strokeStyle = BLADE; g.lineWidth = 1; g.strokeRect(x + .5, y + .5, w - 1, h - 1);
    g.fillStyle = PAPER; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillText(text, x + 8, y + h / 2 + 1);
    g.restore();
  }

  /* everything is drawn twice: a soft dark edge first, so the hairline holds on photographs, then terracotta */
  function twice(path, width, k) {
    [[INK, width + 2, .2], [BLADE, width, 1]].forEach(function (s) {
      g.strokeStyle = s[0]; g.lineWidth = s[1]; g.globalAlpha = s[2] * k;
      g.beginPath(); path(); g.stroke();
    });
    g.globalAlpha = 1;
  }

  /* a dimension line: a hairline with a cross mark at each end and a small one every 10 cm */
  function measure(ax, ay, bx, by) {
    var len = Math.hypot(bx - ax, by - ay); if (len < 2) return;
    g.save(); g.translate(ax, ay); g.rotate(Math.atan2(by - ay, bx - ax));
    twice(function () {
      g.moveTo(0, 0); g.lineTo(len, 0);
      g.moveTo(0, -8); g.lineTo(0, 8); g.moveTo(len, -8); g.lineTo(len, 8);
      for (var i = 100; i < len - 12; i += 100) { g.moveTo(i, -3); g.lineTo(i, 3); }
    }, 1.2, 1);
    g.restore();
  }

  /* the point, and the ring that follows it. Over something clickable the ring opens and clears. */
  function pointer(open) {
    var dx = tail.x - p.x, dy = tail.y - p.y, d = Math.hypot(dx, dy), R = RING + open * 9;
    if (d > R + 1) twice(function () { g.moveTo(p.x, p.y); g.lineTo(p.x + dx / d * (d - R), p.y + dy / d * (d - R)); }, 1, .8);
    if (open < .98) twice(function () { g.arc(tail.x, tail.y, R, 0, 6.2832); }, 1.1, 1 - open);
    g.beginPath(); g.arc(p.x, p.y, 4, 0, 6.2832); g.fillStyle = INK; g.globalAlpha = .45; g.fill(); g.globalAlpha = 1;
    g.beginPath(); g.arc(p.x, p.y, 2.6, 0, 6.2832); g.fillStyle = BLADE; g.fill();
  }

  function dimension(r, text, k) {
    var e = 1 - Math.pow(1 - k, 3), mid = (r.left + r.right) / 2, half = r.width / 2 * e;
    var y = r.bottom + 9, tag = y + 9;
    if (y > H - 34) { y = H - 40; tag = y - 30; }
    [[INK, 3], [BLADE, 1]].forEach(function (s) {
      g.strokeStyle = s[0]; g.lineWidth = s[1]; g.globalAlpha = s[1] === 3 ? .45 * k : k;
      g.beginPath();
      g.moveTo(mid - half, y); g.lineTo(mid + half, y);
      g.moveTo(mid - half, y - 5); g.lineTo(mid - half, y + 5);
      g.moveTo(mid + half, y - 5); g.lineTo(mid + half, y + 5);
      g.stroke();
    });
    g.globalAlpha = 1;
    label(text, mid, tag, Math.max(0, k * 1.6 - .6));
  }

  function draw(now) {
    raf = 0;
    var dt = last ? Math.min(48, now - last) : 16; last = now;
    var busy = false;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);

    /* the ring glides after the point */
    var dx = tail.x - p.x, dy = tail.y - p.y, d = Math.hypot(dx, dy), want = Math.min(MAX, d * Math.exp(-dt / 85));
    if (d > .3) { tail.x = p.x + dx / d * want; tail.y = p.y + dy / d * want; busy = true; } else { tail.x = p.x; tail.y = p.y; }

    if (hot && !hot.isConnected) hot = null;
    if (hot && !down) {
      hotRect = hot.getBoundingClientRect();
      hotText = hot.matches('[data-enlarge] img') ? 'Enlarge' : cm(hotRect.width);
      if (hotK < 1) { hotK = Math.min(1, hotK + dt / 260); busy = true; }
    } else if (hotK > 0) { hotK = Math.max(0, hotK - dt / 140); busy = true; }

    var onDrawing = hot && hot.matches('[data-enlarge] img');
    if (hotK > 0 && hotRect && !onDrawing && hotText !== 'Enlarge' && !(hot && hot.closest('.nav__group, .job__thumb'))) dimension(hotRect, hotText, hotK);

    if (seen && inside && !field) {
      if (down && pull) {
        var sx = pull.x - 0, sy = pull.y - (finger ? 0 : SY());
        var L = Math.hypot(p.x - sx, p.y - sy);
        measure(sx, sy, p.x, p.y);
        if (L > 12) label(sign || (L >= 1000 ? (L / 1000).toFixed(2) + ' m' : cm(L)), p.x, finger ? p.y - 74 : p.y + 30, 1);
      } else {
        pointer(onDrawing ? 0 : hotK);
        if (onDrawing) label('Enlarge', p.x, p.y + 44, hotK);
      }
    }
    if (busy) raf = requestAnimationFrame(draw);
  }

  size();
})();
