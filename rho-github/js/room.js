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
      if (!keep) try { history.replaceState(null, '', '#' + (n ? id : job.closest('.screen').id)); } catch (e) {}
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

  /* ── one page, full screens: scrolling glides from part to part, and past the end to the next menu line ── */
  var page = window.rhoPage, stack = page && page.stack;
  if (stack) {
    var screens = page.screens, body = document.body.dataset, nav = document.getElementById('nav');
    var steps = window.matchMedia('(hover: hover) and (pointer: fine)').matches;   // the wheel moves by whole screens; a finger drags the page and lets it settle
    var here = 0, glideRaf = 0, gliding = false, gone = false;
    var touching = false;
    var typing = function () { var a = document.activeElement; return !!(a && a.closest && a.closest('input, textarea, select')); };

    var glide = function (y, done, quick) {
      cancelAnimationFrame(glideRaf);
      var a = stack.scrollTop, t0 = 0, time = quick ? 560 : Math.min(1500, 820 + Math.abs(y - a) / page.h() * 110);
      var end = function () { gliding = false; calm = performance.now(); if (done) done(); };
      gliding = true;
      if (reduce || Math.abs(y - a) < 2) { stack.scrollTop = y; end(); return; }
      glideRaf = requestAnimationFrame(function step(t) {
        t0 = t0 || t; var k = Math.min(1, (t - t0) / time), e = quick ? 1 - Math.pow(1 - k, 3.4) : k < .5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2;
        stack.scrollTop = a + (y - a) * e;
        if (k < 1) glideRaf = requestAnimationFrame(step); else end();
      });
    };
    var travel = function (href) { if (href && !gone) { gone = true; location.href = href; } };
    var way = function (d) {
      var s = screens[page.at() + d];
      if (s) return { label: s.dataset.name, on: d > 0, go: function () { here = screens.indexOf(s); glide(s.offsetTop); } };
      var href = d > 0 ? body.next : body.prev;
      return href ? { label: d > 0 ? body.nextName : body.prevName, on: d > 0, out: true, go: function () { travel(href); } } : null;
    };
    window.rhoTravel = { way: way };

    /* go to a part by its name: a screen, a service, or one of the pictures inside a project */
    var find = function (id) { return id && (document.getElementById(id) || document.querySelector('[data-show="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]')); };
    var pick = function (el) {
      Array.prototype.slice.call(document.querySelectorAll('.services__item')).forEach(function (x) { x.classList.toggle('is-picked', x === el); });
    };
    var goTo = function (id, smooth) {
      var el = find(id), s = el && el.closest('.screen'); if (!s) return false;
      here = screens.indexOf(s); pick(el);
      if (smooth) glide(s.offsetTop, function () { s.tabIndex = -1; s.focus({ preventScroll: true }); }); else stack.scrollTop = s.offsetTop;
      return true;
    };
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.origin !== location.origin || a.pathname !== location.pathname) return;
      var id = decodeURIComponent(a.hash.slice(1)) || screens[0].id;
      if (goTo(id, true)) { e.preventDefault(); try { history.pushState(null, '', '#' + id); } catch (err) {} }
    });
    window.addEventListener('popstate', function () { goTo(decodeURIComponent(location.hash.slice(1)) || screens[0].id, true); });
    var land = function () { if (location.hash) goTo(decodeURIComponent(location.hash.slice(1)), false); };
    land(); window.addEventListener('load', land);

    /* which part is on screen: the menu, the address and the ruler follow */
    var subs = Array.prototype.slice.call(document.querySelectorAll('.nav__sub')), idle = 0, shown = -1;
    var mark = function () {
      var n = page.at(); if (n === shown) return; shown = n;
      subs.forEach(function (a) { if (a.pathname === location.pathname && a.hash === '#' + screens[n].id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    };
    var settle = function () {
      if (gliding || touching || typing()) return;
      here = page.at(); var s = screens[here], open = s.querySelector('.job__thumb[aria-current]');
      var id = open && open.previousElementSibling ? open.dataset.show : s.id, now = location.hash.slice(1), kept = find(now);
      if (!(kept && kept.closest('.screen') === s) && !(here === 0 && !now)) try { history.replaceState(null, '', '#' + id); } catch (e) {}
      if (s.offsetHeight <= page.h() + 3 && Math.abs(s.offsetTop - stack.scrollTop) > 2) glide(s.offsetTop);
    };
    stack.addEventListener('scroll', function () { mark(); clearTimeout(idle); idle = setTimeout(settle, 160); }, { passive: true });
    mark();
    /* turning or unfolding the phone keeps you on the same part */
    if ('ResizeObserver' in window) new ResizeObserver(function () { if (!gliding && !touching && !typing()) stack.scrollTop = screens[here].offsetTop; }).observe(stack);

    /* a screen taller than the window scrolls to its own end first */
    var room = function (d) {
      var s = screens[page.at()], y = stack.scrollTop, r = d > 0 ? s.offsetTop + s.offsetHeight - y - page.h() : y - s.offsetTop;
      return s.offsetHeight > page.h() + 3 && r > 3 ? r : 0;
    };
    var step = function (d) {
      if (gliding || gone) return;
      var r = room(d); if (r) { glide(stack.scrollTop + d * Math.min(r, page.h() * .8)); return; }
      var w = way(d); if (w) w.go();
    };

    stack.addEventListener('focusout', function () { clearTimeout(idle); idle = setTimeout(settle, 260); });

    /* finger: the page follows it, and a short flick or a sixth of the screen is enough to move on */
    var f = null;
    stack.addEventListener('touchstart', function (e) {
      f = null; touching = false;
      if (e.touches.length > 1 || gliding || (e.target.closest && e.target.closest('textarea:focus'))) return;
      var q = e.touches[0]; f = { x: q.clientX, y: q.clientY, t: performance.now(), top: stack.scrollTop, k: page.at(), down: room(1), up: room(-1), on: false };
    }, { passive: true });
    stack.addEventListener('touchmove', function (e) {
      if (!f) return;
      if (e.touches.length > 1) { f = null; touching = false; settle(); return; }
      var q = e.touches[0], dx = q.clientX - f.x, dy = q.clientY - f.y;
      if (!f.on) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
        if (Math.abs(dx) > Math.abs(dy)) { f = null; return; }
        f.on = touching = true;
      }
      if (e.cancelable) e.preventDefault();
      stack.scrollTop = f.top - Math.max(-page.h(), Math.min(page.h(), dy));
    }, { passive: false });
    var lift = function (e) {
      if (!f || !f.on) { f = null; touching = false; return; }
      var g = f, dy = e.type === 'touchend' ? e.changedTouches[0].clientY - g.y : 0, d = dy < 0 ? 1 : -1, far = Math.abs(dy), left = d > 0 ? g.down : g.up;
      f = null; touching = false;
      var quickly = performance.now() - g.t < 450, s = screens[g.k];
      if (left && far < left + page.h() * .16) {                 // still reading a tall screen
        glide(g.top + d * Math.min(left, far + (quickly ? page.h() * .3 : 0)), null, true); return;
      }
      if (screens[g.k + d] && far > (quickly ? 32 : page.h() * .16)) s = screens[g.k + d];
      if (s !== screens[g.k] && typing()) document.activeElement.blur();
      here = screens.indexOf(s);
      glide(s === screens[g.k] ? Math.max(s.offsetTop, Math.min(g.top, s.offsetTop + s.offsetHeight - page.h())) : d < 0 ? s.offsetTop + s.offsetHeight - page.h() : s.offsetTop, null, true);
    };
    stack.addEventListener('touchend', lift); stack.addEventListener('touchcancel', lift);

    /* wheel: one push, one screen. The tail of a trackpad flick never counts as a second push. */
    var born = performance.now(), last = born, calm = 0, peak = 0, sum = 0, armed = false, tail = false;
    window.addEventListener('pageshow', function () { gone = gliding = armed = false; sum = 0; born = last = performance.now(); });
    window.addEventListener('wheel', function (e) {
      if (!steps || e.ctrlKey || nav.classList.contains('is-open') || document.querySelector('dialog[open]')) return;
      if (e.target.closest && e.target.closest('textarea:focus')) return;
      e.preventDefault();
      var now = performance.now(), quiet = now - last, d = e.deltaMode ? e.deltaY * 30 : e.deltaY, big = Math.abs(d); last = now;
      if (!armed) { if (now - born > 600 && quiet > 160) armed = true; else return; }
      if (gliding) { peak = big; tail = true; sum = 0; return; }
      if (tail) {
        if (quiet > 140 || (now - calm > 260 && big > 30 && big >= peak)) tail = false; else { peak = big; return; }
      }
      if (Math.abs(e.deltaX) > big) return;
      if (quiet > 260 || sum * d < 0) sum = 0;
      if (room(d > 0 ? 1 : -1)) { stack.scrollTop += d; return; }
      sum += d;
      var w = way(sum > 0 ? 1 : -1);
      if (w && Math.abs(sum) > (w.out ? 150 : 24)) { sum = 0; w.go(); }
    }, { passive: false });

    document.addEventListener('keydown', function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey || nav.classList.contains('is-open') || e.target.closest('input, textarea, select, dialog')) return;
      var k = e.key, d = k === 'ArrowDown' || k === 'PageDown' || k === 'ArrowRight' ? 1 : k === 'ArrowUp' || k === 'PageUp' || k === 'ArrowLeft' ? -1 : 0;
      if (k === ' ' && !e.target.closest('a, button, [role=button]')) d = e.shiftKey ? -1 : 1;
      if (k === 'Home' || k === 'End') { e.preventDefault(); here = k === 'Home' ? 0 : screens.length - 1; glide(screens[here].offsetTop); }
      if (d) { e.preventDefault(); if (!e.repeat) step(d); }
    });
  }
})();
