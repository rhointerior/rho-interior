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
     The word stands in the stream like a stone: every line keeps to its own side, runs along the top
     or the foot of the letters, and closes again behind them. Lines pinch and open but never cross. */
  function flow(g, w, h, fx, fy, t, word, pull) {
    var gap = Math.max(12, Math.min(22, h / 32)), R = Math.min(w, h) * 0.13, L = Math.min(w, h) * 1.15;
    var A = h * 0.068, B = h * 0.022, k = 6.283 / L, cy = word ? word.y : fy, s = word ? word.hi * 2.2 : 1;
    g.lineWidth = 1.3;
    for (var y = -h * 0.12, n = 0; y < h * 1.12; y += gap, n++) {
      var p = y / h * 4.4 + 4.6, q = y / h * 3.4 + 0.6,   // how fast the shape turns from line to line: more than this and they bunch up
        close = Math.max(0, 1 - Math.abs(y - cy) / (h * 0.3)), d = y - cy, up = d < 0;
      g.beginPath();
      for (var x = -10; x <= w + 10; x += 4) {
        var wave = A * Math.sin(k * x - p - t * 0.00022) + B * Math.sin(1.9 * k * x + q - t * 0.00031), yy = y, calm = 0;
        if (word) {
          var out = (x < word.x0 ? word.x0 - x : x > word.x1 ? x - word.x1 : 0) / word.f;
          var clear = up ? word.low + (word.hi - word.low) / (1 + Math.exp((x - word.step) / word.ease)) : word.foot;
          yy += (up ? -1 : 1) * clear * Math.exp(-out * out - Math.abs(d) / s);
          calm = Math.exp(-out * out / 2.6 - d * d / (2.6 * s * s));
        }
        yy += wave * (1 - calm);
        var u = (x - fx) / (R * 1.7), v = (yy - fy) / R;
        yy += 1.7 * pull * (1 - calm) * (yy - fy) * Math.exp(-u * u - v * v);
        if (x < 0) g.moveTo(x, yy); else g.lineTo(x, yy);
      }
      g.setLineDash([210 + (n * 67) % 170, 14]);
      g.lineDashOffset = -(t * (0.035 + 0.04 * close) + n * 97);
      g.strokeStyle = close > 0.4 ? '#C87848' : '#F0E0CC';
      g.globalAlpha = 0.32 + 0.6 * close * (word && !up ? 0.6 : 1); g.stroke();
    }
    g.setLineDash([]); g.globalAlpha = 1;
  }

  /* where the letters are: tall as far as the l, lower over the o and w */
  function letters(el, r) {
    var n = el.firstChild, q = document.createRange(), m = document.createElement('span'), em = parseFloat(getComputedStyle(el).fontSize), pad = em * 0.13;
    q.selectNodeContents(el); var a = q.getBoundingClientRect(); q.setStart(n, 2); q.setEnd(n, 3); var o = q.getBoundingClientRect();
    m.style.cssText = 'display:inline-block;width:0;height:0'; el.appendChild(m); var base = m.getBoundingClientRect().bottom; m.remove();
    return { x0: a.left - r.left, x1: a.right - r.left, y: base - r.top - em * 0.24, hi: em * 0.5 + pad, low: em * 0.18 + pad, foot: em * 0.25 + pad,
      step: o.left - r.left + em * 0.22, ease: em * 0.1, f: a.width * 0.62 };
  }

  Array.prototype.slice.call(document.querySelectorAll('canvas[data-field]')).forEach(function (cv) {
    var g = cv.getContext('2d'); if (!g) return;
    var paint = cv.dataset.field === 'density' ? density : flow;
    var word = paint === flow && document.querySelector('[data-stone]'), stone = null, pull = word ? 0 : 1;
    var w = 0, h = 0, f = { x: 0.62, y: 0.4 }, aim = null, raf = 0, seen = false, last = 0;
    function draw(t) {
      g.clearRect(0, 0, w, h); paint(g, w, h, f.x * w, f.y * h, t, stone, pull);
    }
    function size() {
      var r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (word) stone = letters(word, r);
      draw(last);
    }
    function loop(t) {
      raf = 0;
      var dt = Math.min(48, t - last || 16); last = t;
      var to = aim || { x: 0.6 + 0.2 * Math.sin(t / 2600), y: 0.38 + 0.12 * Math.cos(t / 3400) };
      var e = 1 - Math.exp(-dt / (aim ? 160 : 700));
      f.x += (to.x - f.x) * e; f.y += (to.y - f.y) * e;
      if (word) pull += ((aim ? 1 : 0) - pull) * e;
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
    if (word && document.fonts) document.fonts.ready.then(size);
  });
})();
