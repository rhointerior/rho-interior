/* The pointer is the end of a tape measure, on the same scale as the ruler (1px = 1mm).
   Move: the blade pays out behind the hook and winds back in.
   Hover a link, button or drawing: it is dimensioned.
   Press and drag on empty space: measure anything on the page.
   Touch: the finger pulls the tape, and a swipe moves to the next or previous page.
   Never when reduced motion is on. The logos are never measured. */
(function () {
  'use strict';
  var root = document.documentElement;
  var mq = function (q) { return window.matchMedia(q).matches; };
  if (mq('(prefers-reduced-motion: reduce)')) return;

  /* ── eased scrolling ── */
  var lenis = null;
  if (window.Lenis && mq('(hover: hover) and (pointer: fine)')) {
    root.classList.add('eased');
    lenis = new window.Lenis({ lerp: 0.11, wheelMultiplier: 1 });
    (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(performance.now());

    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
      var id = a.getAttribute('href').slice(1);
      var to = id && document.getElementById(id);
      if (!to && id !== 'top') return;
      e.preventDefault();
      var nav = document.getElementById('nav');
      var y = to ? Math.max(0, to.getBoundingClientRect().top + window.scrollY - nav.offsetHeight + 1) : 0;
      if (id === 'top') y = 0;
      var far = Math.abs(y - window.scrollY);
      lenis.scrollTo(y, {
        duration: Math.min(1.9, 0.8 + far / 5000),
        easing: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
      });
      try { if (location.hash !== '#' + id) history.pushState(null, '', '#' + id); } catch (err) { /* framed page */ }
      if (to) {
        if (!to.hasAttribute('tabindex')) to.setAttribute('tabindex', '-1');
        to.focus({ preventScroll: true });
      }
    });
  }

  if (mq('(forced-colors: active)')) return;

  /* ── the tape ── */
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

  var REST = 17, MAX = 260, HALF = 4;
  var p = { x: -99, y: -99 };            // hook, exactly at the pointer
  var tail = { x: -99, y: -99 };         // case end, follows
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
    if (!seen) { seen = true; tail.x = p.x + REST * 0.7; tail.y = p.y + REST * 0.7; root.classList.add('has-tape'); }
    inside = true;
    if (pull && down) pullEnd = { x: p.x + window.scrollX, y: p.y + window.scrollY };
    else look(e.target);
    wake();
  }, { passive: true });

  /* carry the tape across to the next page, so it doesn't vanish between them */
  window.addEventListener('pagehide', function () {
    if (seen && inside && !finger) try { sessionStorage.setItem('rho-tape', [p.x, p.y, Date.now()].join()); } catch (e) {}
  });
  try {
    var was = (sessionStorage.getItem('rho-tape') || '').split(',').map(Number);
    if (was.length === 3 && Date.now() - was[2] < 4000) {
      p.x = was[0]; p.y = was[1]; tail.x = p.x + 12; tail.y = p.y + 12;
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
    pull = { x: e.clientX + window.scrollX, y: e.clientY + window.scrollY };
    pullEnd = { x: pull.x, y: pull.y };
    wake();
  });
  function release() { if (down) { down = false; tail.x = pull.x - window.scrollX; tail.y = pull.y - window.scrollY; pull = null; wake(); } }
  window.addEventListener('mouseup', release);
  window.addEventListener('blur', release);

  /* ── touch ── */
  (function () {
    var go = window.rhoTravel, nav = document.getElementById('nav');
    if (!go) return;                              // the welcome screen has its own edge to pull
    var drawing = document.querySelector('canvas[data-field]');
    var s = null, rest = 0;
    var fits = function () { return root.scrollHeight <= window.innerHeight + 3; };
    var quit = function () { s = null; sign = ''; hot = null; if (down) release(); clearTimeout(rest); rest = setTimeout(function () { if (finger) { inside = false; wake(); } }, 420); };

    document.addEventListener('touchstart', function (e) {
      if (e.touches.length > 1) { quit(); return; }
      if (nav.classList.contains('is-open') || document.querySelector('dialog[open]')) return;
      var t = e.touches[0], el = e.target;
      if (t.clientX < 18 || t.clientX > W - 18) return;      // leave the browser's own back swipe alone
      if (el.closest && el.closest('input:not([type=range]), textarea, select')) return;
      clearTimeout(rest); finger = true; seen = true;
      s = { x: t.clientX, y: t.clientY, t: performance.now(), slide: !!(el.closest && el.closest('.compare, .job__stage')), axis: '',
            top: window.scrollY <= 2, end: window.scrollY + window.innerHeight >= root.scrollHeight - 3 };
      if (!s.slide) { look(el); wake(); }
    }, { passive: true });

    document.addEventListener('touchmove', function (e) {
      if (!s) return;
      if (e.touches.length > 1) { quit(); return; }
      var t = e.touches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
      if (!s.axis) {
        if (Math.hypot(dx, dy) < 9) return;
        s.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
        if (s.slide && s.axis === 'x') { s = null; return; }  // sliding the drawing into the room
        hot = null; hotK = 0; field = false; inside = true; down = true;
        pull = { x: s.x + window.scrollX, y: s.y + window.scrollY };
      }
      if (fits() && e.cancelable) e.preventDefault();
      p.x = t.clientX; p.y = t.clientY; pullEnd = { x: p.x + window.scrollX, y: p.y + window.scrollY };
      var way = heading(dx, dy, false); sign = way ? (way === go.next ? 'Next: ' : 'Back: ') + way.label : '';
      wake();
    }, { passive: false });

    /* up or left is on, down or right is back. A slow pull has to go further than a flick. */
    function heading(dx, dy, flick) {
      var d = s.axis === 'x' ? dx : dy, on = d < 0;
      if (s.axis === 'y' && !(on ? s.end : s.top)) return null;
      if (!flick && drawing) return null;                    // room to play with density and flow
      var far = flick ? 48 : Math.min(150, (s.axis === 'x' ? W : H) * 0.24);
      return Math.abs(d) > far ? (on ? go.next : go.prev) : null;
    }
    document.addEventListener('touchend', function (e) {
      if (!s) return;
      var t = e.changedTouches[0], way = s.axis ? heading(t.clientX - s.x, t.clientY - s.y, performance.now() - s.t < 420) : null;
      quit(); if (way) go.to(way.href);
    });
    document.addEventListener('touchcancel', quit);
  })();

  window.addEventListener('scroll', function () {
    if (pull && down) pullEnd = { x: p.x + window.scrollX, y: p.y + window.scrollY };
    else if (inside && seen) look(document.elementFromPoint(p.x, p.y));
    wake();
  }, { passive: true });
  window.addEventListener('resize', size);

  /* an open drawing sits above the page, so the tape moves in with it */
  var box = document.querySelector('.lightbox');
  if (box) new MutationObserver(function () {
    var open = box.hasAttribute('open');
    (open ? box : document.body).appendChild(cv);
    hot = null;
    if (lenis) { if (open) lenis.stop(); else lenis.start(); }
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

  /* parchment blade from the hook (ax, ay) back to (bx, by), ticks counted from the hook */
  function blade(ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    g.save();
    g.translate(ax, ay); g.rotate(Math.atan2(dy, dx));
    if (len > 4) {
      g.fillStyle = INK; g.fillRect(1, -HALF - 1, len - 1, HALF * 2 + 2);
      g.fillStyle = PAPER; g.fillRect(2, -HALF, len - 2, HALF * 2);
      g.fillStyle = INK;
      for (var i = 10, n = 1; i < len - 2; i += 10, n++) g.fillRect(i, -HALF, 1, n % 10 === 0 ? HALF * 2 : n % 5 === 0 ? 6 : 3.5);
    }
    g.fillStyle = INK; g.fillRect(-1, -HALF - 3, 5, HALF * 2 + 6);
    g.fillStyle = BLADE; g.fillRect(0, -HALF - 2, 3, HALF * 2 + 4);
    g.restore();
  }

  /* the case the blade winds into, sitting on the blade's far end */
  function body(x, y, ang) {
    g.save(); g.translate(x, y); g.rotate(ang);
    g.beginPath(); g.roundRect ? g.roundRect(-3, -10, 21, 20, 5) : g.rect(-3, -10, 21, 20);
    g.fillStyle = BLADE; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.25; g.stroke();
    g.beginPath(); g.arc(7.5, 0, 5, 0, 7); g.stroke();
    g.beginPath(); g.arc(7.5, 0, 1.4, 0, 7); g.fillStyle = INK; g.fill();
    g.restore();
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

    /* the case follows the hook, keeping a short stub out at rest */
    var dx = tail.x - p.x, dy = tail.y - p.y, d = Math.hypot(dx, dy) || 1;
    var want = d + (REST - d) * (1 - Math.exp(-dt / 95));
    if (want > MAX) want = MAX;
    var ang = Math.atan2(dy, dx), rest = Math.PI / 4;
    var turn = Math.atan2(Math.sin(rest - ang), Math.cos(rest - ang));
    var near = Math.max(0, 1 - (want - REST) / 40);
    ang += turn * near * (1 - Math.exp(-dt / 160));
    tail.x = p.x + Math.cos(ang) * want; tail.y = p.y + Math.sin(ang) * want;
    if (Math.abs(want - REST) > .3 || Math.abs(turn) > .01) busy = true;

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
        var sx = pull.x - window.scrollX, sy = pull.y - window.scrollY;
        var L = Math.hypot(p.x - sx, p.y - sy);
        blade(sx, sy, p.x, p.y);
        body(p.x, p.y, Math.atan2(p.y - sy, p.x - sx));
        if (L > 12) label(sign || (L >= 1000 ? (L / 1000).toFixed(2) + ' m' : cm(L)), p.x, finger ? p.y - 74 : p.y + 30, 1);
      } else {
        /* over something clickable only the hook shows, so its words stay readable */
        if (hot && !onDrawing) blade(p.x, p.y, p.x + Math.cos(ang), p.y + Math.sin(ang));
        else { blade(p.x, p.y, tail.x, tail.y); body(tail.x, tail.y, ang); }
        if (onDrawing) label('Enlarge', p.x, p.y + 44, hotK);
      }
    }
    if (busy) raf = requestAnimationFrame(draw);
  }

  size();
})();
