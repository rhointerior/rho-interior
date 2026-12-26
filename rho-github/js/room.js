/* Two things built on one idea: a tape drawn across a room.
   Welcome: the edge of the tape opens the room; Enter draws it all the way.
   Projects: the same edge moves between the measured drawing and the finished room. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var wel = document.getElementById('welcome');
  if (wel) {
    var enter = document.getElementById('enter'), read = document.getElementById('wel-read');
    var tall = window.matchMedia('(max-width: 900px), (orientation: portrait)');
    var REST = function () { return tall.matches ? 62 : 58; };
    var x = 100, to = 100, raf = 0, last = 0, leaving = false, ready = false;

    var paint = function () {
      wel.style.setProperty('--x', x.toFixed(3) + '%');
      wel.classList.toggle('is-shut', x > 99.5);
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
    var ty = null;
    wel.addEventListener('touchstart', function (e) { ty = e.touches[0].clientY; }, { passive: true });
    wel.addEventListener('touchend', function (e) { if (ready && ty !== null && ty - e.changedTouches[0].clientY > 60) leave(); });
    window.addEventListener('resize', function () { if (ready && !leaving) go(REST()); });
    window.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      leaving = false; wel.classList.remove('is-leaving'); go(REST());
    });
  }

  Array.prototype.slice.call(document.querySelectorAll('[data-compare]')).forEach(function (box) {
    var range = box.querySelector('input');
    var set = function (v) { box.style.setProperty('--x', v + '%'); };
    range.addEventListener('input', function () { set(range.value); });
    box.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var r = box.getBoundingClientRect(); range.value = (e.clientX - r.left) / r.width * 100; set(range.value);
    });
    set(range.value);
  });
})();
