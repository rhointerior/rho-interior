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

  function flow(g, w, h, fx, fy, t) {
    var gap = Math.max(11, Math.min(20, h / 34)), R = Math.min(w, h) * 0.17;
    g.lineWidth = 1.2;
    for (var y = gap / 2, n = 0; y < h; y += gap, n++) {
      var d = y - fy, side = d < 0 ? -1 : 1, close = Math.max(0, 1 - Math.abs(d) / (R * 2.2));
      g.beginPath();
      for (var x = -10; x <= w + 10; x += 8) {
        var u = (x - fx) / (R * 1.25), lift = R * R / Math.pow(1 + u * u, 1.5);
        var yy = fy + side * (Math.abs(d) / 2 + Math.sqrt(d * d / 4 + lift));
        if (x < 0) g.moveTo(x, yy); else g.lineTo(x, yy);
      }
      g.setLineDash([70 + (n * 37) % 60, 12]);
      g.lineDashOffset = -(t * (0.035 + 0.05 * close) + n * 53);
      g.strokeStyle = close > 0.4 ? '#C87848' : '#F0E0CC';
      g.globalAlpha = 0.32 + 0.6 * close; g.stroke();
    }
    g.setLineDash([]); g.globalAlpha = 1;
  }

  Array.prototype.slice.call(document.querySelectorAll('canvas[data-field]')).forEach(function (cv) {
    var g = cv.getContext('2d'); if (!g) return;
    var paint = cv.dataset.field === 'density' ? density : flow;
    var w = 0, h = 0, f = { x: 0.62, y: 0.4 }, aim = null, raf = 0, seen = false, last = 0;
    function draw(t) {
      g.clearRect(0, 0, w, h); paint(g, w, h, f.x * w, f.y * h, t);
    }
    function size() {
      var r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); draw(last);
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
  });
})();
