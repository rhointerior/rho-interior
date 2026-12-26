/* Two things built on one idea: a tape drawn across a room.
   Welcome: the edge of the tape opens the room; Enter draws it all the way.
   Projects: the same edge moves between the measured drawing and the finished room. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var wel = document.getElementById('welcome');
  if (wel) {
    var enter = document.getElementById('enter'), read = document.getElementById('wel-read'), words = wel.querySelector('.wel__in');
    var tall = window.matchMedia('(max-width: 900px) and (min-height: 481px), (orientation: portrait)');
    var REST = function () { return tall.matches ? 62 : 58; };
    var x = 100, to = 100, raf = 0, last = 0, leaving = false, ready = false;

    var paint = function () {
      wel.style.setProperty('--x', x.toFixed(3) + '%');
      wel.classList.toggle('is-shut', x > 99.5);
      if (tall.matches && !leaving) words.style.opacity = Math.max(0, Math.min(1, (x - 47) / 12)); else words.style.opacity = '';
      var span = tall.matches ? wel.clientHeight : wel.clientWidth;
      read.textContent = (span * (1 - x / 100) / 10).toFixed(1) + ' cm';
    };
    var step = function (now) {
      raf = 0;
      var dt = last ? Math.min(48, now - last) : 16; last = now;
      x += (to - x) * (1 - Math.exp(-dt / (leaving ? 190 : 420)));
      if (Math.abs(to - x) < 0.05) x = to;
      paint();
      if (x !== to) raf = requestAnimationFrame(step); else last = 0;
    };
    var go = function (v) { to = v; if (reduce) { x = v; paint(); } else if (!raf) raf = requestAnimationFrame(step); };
    var leave = function () {
      if (leaving) return; leaving = true;
      wel.classList.add('is-leaving'); go(0);
      setTimeout(function () { location.href = enter.href; }, reduce ? 0 : 1050);
    };

    paint();
    setTimeout(function () { ready = true; go(REST()); }, root.classList.contains('arrival') ? 2900 : 250);
    wel.addEventListener('pointermove', function (e) {
      if (!ready || leaving || tall.matches || e.pointerType !== 'mouse') return;
      var r = wel.getBoundingClientRect();
      go(Math.max(50, Math.min(90, (e.clientX - r.left) / r.width * 100)));
    });
    wel.addEventListener('pointerleave', function () { if (ready && !leaving) go(REST()); });
    enter.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault(); leave();
    });
    window.addEventListener('wheel', function (e) { if (ready && e.deltaY > 12) leave(); }, { passive: true });
    /* touch: the finger holds the edge of the tape; let go past the pull and the room opens */
    var hold = null;
    wel.addEventListener('touchstart', function (e) { hold = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, at: x } : null; }, { passive: true });
    wel.addEventListener('touchmove', function (e) {
      if (!hold || !ready || leaving || e.touches.length > 1) return;
      if (e.cancelable) e.preventDefault();
      var t = e.touches[0], d = tall.matches ? (t.clientY - hold.y) / wel.clientHeight : (t.clientX - hold.x) / wel.clientWidth;
      go(Math.max(8, Math.min(92, hold.at + d * 100)));
    }, { passive: false });
    wel.addEventListener('touchend', function (e) {
      if (!hold || !ready || leaving) return;
      var t = e.changedTouches[0], up = hold.y - t.clientY, left = hold.x - t.clientX; hold = null;
      if (up > 60 || left > 60) leave(); else if (Math.abs(up) > 8 || Math.abs(left) > 8) go(REST());
    });
    window.addEventListener('resize', function () { if (ready && !leaving) go(REST()); });
    window.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      leaving = false; wel.classList.remove('is-leaving'); go(REST());
    });
  }

  Array.prototype.slice.call(document.querySelectorAll('[data-compare]')).forEach(function (box) {
    var range = box.querySelector('input'), after = box.querySelector('.compare__b'), edge = box.querySelector('.compare__edge');
    var now = 50, raf = 0, from = null;
    /* written straight on the picture and the tape, so the two can never part */
    var set = function (v) {
      now = v = Math.max(0, Math.min(100, +v)); range.value = v;
      after.style.webkitClipPath = after.style.clipPath = 'inset(0 0 0 ' + v + '%)'; edge.style.left = v + '%';
      box.style.setProperty('--x', v + '%');
      box.classList.toggle('is-before', v > 78); box.classList.toggle('is-after', v < 22);   // only name the picture in view
    };
    var at = function (x) {
      var r = box.getBoundingClientRect(), v = (x - r.left) / r.width * 100;
      return v < 7 ? 0 : v > 93 ? 100 : v;       // near a side, finish the job: one whole picture
    };
    var glide = function (to) {
      cancelAnimationFrame(raf);
      if (reduce) { set(to); return; }
      (function step() { set(Math.abs(to - now) < 0.4 ? to : now + (to - now) * 0.2); if (now !== to) raf = requestAnimationFrame(step); })();
    };
    range.addEventListener('input', function () { set(range.value); });
    box.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { cancelAnimationFrame(raf); set(at(e.clientX)); } });
    /* touch: a browser's own slider only moves by its small handle on iPhone, so the whole picture is the handle */
    box.addEventListener('touchstart', function (e) {
      from = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, on: false } : null;
    }, { passive: true });
    box.addEventListener('touchmove', function (e) {
      if (!from) return;
      var q = e.touches[0], dx = Math.abs(q.clientX - from.x), dy = Math.abs(q.clientY - from.y);
      if (!from.on) {
        if (Math.max(dx, dy) < 5) return;
        if (dy > dx) { from = null; return; }    // up or down still changes the page
        from.on = true;
      }
      if (e.cancelable) e.preventDefault();
      glide(at(q.clientX));
    }, { passive: false });
    box.addEventListener('touchend', function () { if (from && !from.on) glide(at(from.x)); from = null; });
    box.addEventListener('touchcancel', function () { from = null; });
    set(range.value);
  });

  /* ── a project: one page, its parts brought up by the small pictures ── */
  Array.prototype.slice.call(document.querySelectorAll('[data-job]')).forEach(function (job) {
    var btns = Array.prototype.slice.call(job.querySelectorAll('[data-show]')), views = Array.prototype.slice.call(job.querySelectorAll('[data-view]')), i = 0, a = null;
    function show(n, keep) {
      if (n < 0 || n >= btns.length || n === i) return;
      job.classList.toggle('is-back', n < i); job.classList.add('is-moved'); i = n;
      var id = btns[n].dataset.show;
      btns.forEach(function (b, k) { if (k === n) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      views.forEach(function (v) { v.classList.toggle('is-on', v.dataset.view === id); });
      if (!keep) try { history.replaceState(null, '', n ? '#' + id : location.pathname); } catch (e) {}
    }
    function fromHash() { btns.forEach(function (b, k) { if ('#' + b.dataset.show === location.hash) show(k, true); }); }
    btns.forEach(function (b, k) { b.addEventListener('click', function () { show(k); }); });
    var stage = job.querySelector('.job__stage');
    stage.addEventListener('touchstart', function (e) {
      a = e.touches.length === 1 && !e.target.closest('.compare') ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (!a) return;
      var dx = e.changedTouches[0].clientX - a.x, dy = e.changedTouches[0].clientY - a.y; a = null;
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy)) show(i + (dx < 0 ? 1 : -1));
    });
    window.addEventListener('hashchange', fromHash); fromHash();
  });

  /* ── moving on: scroll past the end of a page, or use the arrow keys ── */
  var bar = document.querySelector('.bar');
  if (bar) {
    var next = bar.querySelector('[rel=next]'), prev = bar.dataset.prev;
    var named = function (href, label) { return href ? { href: new URL(href, location.href).href, label: label } : null; };
    window.rhoTravel = { next: next && named(next.href, next.lastChild.textContent), prev: named(prev, bar.dataset.prevName), to: function (h) { travel(h); } };
    var gone = false, armed = false, sum = 0, lastWheel = performance.now(), born = lastWheel;
    var travel = function (href) { if (href && !gone) { gone = true; location.href = href; } };
    window.addEventListener('pageshow', function () { gone = false; armed = false; sum = 0; born = lastWheel = performance.now(); });
    window.addEventListener('wheel', function (e) {
      var now = performance.now(), quiet = now - lastWheel; lastWheel = now;
      if (e.ctrlKey || document.querySelector('dialog[open]')) return;
      // wait for a pause first, so one long flick never skips a page
      if (!armed) { if (now - born > 700 && quiet > 180) armed = true; else return; }
      if (quiet > 260 || sum * e.deltaY < 0) sum = 0;
      var end = window.scrollY + window.innerHeight >= root.scrollHeight - 3, top = window.scrollY <= 2;
      if (e.deltaY > 0 ? !end : !top) { sum = 0; return; }
      sum += e.deltaMode ? e.deltaY * 30 : e.deltaY;
      if (sum > 150) travel(next && next.href); else if (sum < -150) travel(prev && new URL(prev, location.href).href);
    }, { passive: true });
    document.addEventListener('keydown', function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input, textarea, select, dialog')) return;
      if (e.key === 'ArrowRight') travel(next && next.href);
      if (e.key === 'ArrowLeft') travel(prev && new URL(prev, location.href).href);
    });
  }
})();
