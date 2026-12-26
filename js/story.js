/* About: density and flow, drawn. Marks crowd towards the pointer; lines of air part around it.
   Without a pointer the focus drifts by itself. Still when reduced motion is on. */
(function () {
  'use strict';
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function density(g, w, h, fx, fy) {
    var gap = Math.max(12, Math.min(20, w / 46)), s = Math.min(w, h) * 0.36;
    for (var y = gap / 2; y < h; y += gap) for (var x = gap / 2; x < w; x += gap) {
      var dx = fx - x, dy = fy - y, near = Math.exp(-(dx * dx + dy * dy) / (2 * s * s)), k = 0.66 * near;
      g.globalAlpha = 0.3 + 0.7 * near;
      g.fillStyle = near > 0.45 ? '#C87848' : '#F0E0CC';
      g.fillRect(x + dx * k - 1.2, y + dy * k - 1.2, 2.4, 2.4);
    }
    g.globalAlpha = 1;
  }

  /* long loose waves: the shape turns over from line to line, so one rises where a lower one dips.
     The turn is slow enough that lines pinch and open but never cross. The pointer parts them. */
  function flow(g, w, h, fx, fy, t, over) {
    var gap = Math.max(12, Math.min(22, h / 32)), R = Math.min(w, h) * 0.13, L = Math.min(w, h) * 1.15;
    var A = h * 0.068, B = h * 0.022, k = 6.283 / L;
    g.lineWidth = over ? 1.7 : 1.3;
    for (var y = -h * 0.12, n = 0; y < h * 1.12; y += gap, n++) {
      var p = y / h * 9.8 + 2.5, q = y / h * 7 - 1, close = Math.max(0, 1 - Math.abs(y - fy) / (h * 0.3));
      g.beginPath();
      for (var x = -10; x <= w + 10; x += 6) {
        var d = y + A * Math.sin(k * x - p - t * 0.00022) + B * Math.sin(1.9 * k * x + q - t * 0.00031) - fy;
        var u = (x - fx) / (R * 1.7), v = d / R, yy = fy + d + 1.7 * d * Math.exp(-u * u - v * v);
        if (x < 0) g.moveTo(x, yy); else g.lineTo(x, yy);
      }
      g.setLineDash([210 + (n * 67) % 170, 14]);
      g.lineDashOffset = -(t * (0.035 + 0.04 * close) + n * 97);
      g.strokeStyle = over || close > 0.4 ? '#C87848' : '#F0E0CC';
      g.globalAlpha = over ? 1 : 0.32 + 0.6 * close; g.stroke();
    }
    g.setLineDash([]); g.globalAlpha = 1;
  }

  Array.prototype.slice.call(document.querySelectorAll('canvas[data-field]')).forEach(function (cv) {
    var g = cv.getContext('2d'); if (!g) return;
    var paint = cv.dataset.field === 'density' ? density : flow;
    /* the same lines again, in front of the word only: the canvas blends as "darken", so they show on the pale letters and nowhere else */
    var top = cv.closest('.screen') && cv.closest('.screen').querySelector('.flow-over'), word = top && document.getElementById('t'), o = top && top.getContext('2d'), box = null;
    var w = 0, h = 0, f = { x: 0.62, y: 0.4 }, aim = null, raf = 0, seen = false, last = 0;
    function draw(t) {
      g.clearRect(0, 0, w, h); paint(g, w, h, f.x * w, f.y * h, t);
      if (!o || !box) return;
      o.clearRect(0, 0, w, h); o.save(); o.beginPath(); o.rect(box.x, box.y, box.w, box.h); o.clip();
      flow(o, w, h, f.x * w, f.y * h, t, true); o.restore();
    }
    function size() {
      var r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (o) {
        var b = word.getBoundingClientRect(); box = { x: b.left - r.left - 10, y: b.top - r.top - 24, w: b.width + 20, h: b.height + 24 };
        top.width = cv.width; top.height = cv.height; o.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      draw(last);
    }
    function loop(t) {
      raf = 0;
      var dt = Math.min(48, t - last || 16); last = t;
      var to = aim || { x: 0.6 + 0.2 * Math.sin(t / 2600), y: 0.38 + 0.12 * Math.cos(t / 3400) };
      var e = 1 - Math.exp(-dt / (aim ? 160 : 700));
      f.x += (to.x - f.x) * e; f.y += (to.y - f.y) * e;
      draw(t);
      if (seen && !document.hidden) raf = requestAnimationFrame(loop);
    }
    function wake() { if (!still && seen && !raf) raf = requestAnimationFrame(loop); }
    var area = cv.closest('.screen') || cv;
    area.addEventListener('pointermove', function (e) {
      var r = cv.getBoundingClientRect(); aim = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
      if (still) { f = aim; draw(0); }
    });
    ['pointerleave', 'pointercancel', 'pointerup'].forEach(function (n) {
      area.addEventListener(n, function (e) { if (n !== 'pointerup' || e.pointerType !== 'mouse') aim = null; });
    });
    new IntersectionObserver(function (en) { seen = en[en.length - 1].isIntersecting; wake(); }).observe(cv);
    document.addEventListener('visibilitychange', wake);
    new ResizeObserver(size).observe(cv); size();
    if (o && document.fonts) document.fonts.ready.then(size);
  });
})();
