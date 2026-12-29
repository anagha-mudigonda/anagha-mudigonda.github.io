/*
 * ShapeField: a reusable background of small shapes that react to the pointer.
 * Near the pointer the shapes grow, rotate and take a colour. While the pointer is
 * still, random shapes pulse. Static under reduced motion, animated only on screen,
 * and pointer reactions only on mouse-style devices.
 *
 * Usage: see shape-field.md in this folder.
 */
(function (root) {
  'use strict';

  var DEFAULT_PALETTE = [
    { type: 'solid', color: '#f9004d' },
    { type: 'solid', color: '#1f1f25' },
    { type: 'solid', color: '#5d5f6b' },
    { type: 'solid', color: '#ff8fb1' },
    { type: 'solid', color: '#9d85f0' },
    { type: 'solid', color: '#ff9f6e' },
    { type: 'gradient', stops: ['#f9004d', '#5d5f6b'] }
  ];

  function rnd(a, b) { return Math.random() * (b - a) + a; }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
  function clamp01(t) { return Math.min(1, Math.max(0, t)); }
  function smooth(t) { t = clamp01(t); return t * t * (3 - 2 * t); }

  /**
   * @param {HTMLCanvasElement} cv  canvas that fills the area to decorate (size it with CSS)
   * @param {object} [opts]
   *   grid        spacing between shapes in px (default 32)
   *   grey        resting colour (default rgba(31,31,37,0.28))
   *   palette     array of { type:'solid', color } or { type:'gradient', stops:[a,b] }
   *   maxScale    largest growth on hover (default 1.8)
   *   radiusFrac  hover radius as a fraction of the smaller side (default 0.3)
   *   shapeSize   base size in px (default 7.5)
   * @returns {{destroy: function}}
   */
  function init(cv, opts) {
    opts = opts || {};
    var GRID = opts.grid || 32;
    var GREY = opts.grey || 'rgba(31,31,37,0.28)';
    var PALETTE = opts.palette || DEFAULT_PALETTE;
    var MAX_SCALE = opts.maxScale || 1.8;
    var RADIUS_FRAC = opts.radiusFrac || 0.3;
    var SIZE = opts.shapeSize || 7.5;

    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var g = cv.getContext('2d');
    var shapes = [], W = 0, H = 0;
    var ptr = null, activity = 0, raf = null, onScreen = true, destroyed = false;
    var idle = { entries: [], nextAt: 0, lastHoverAt: 0 };
    var io = null, ro = null;

    function makeShape(x, y) {
      var type = pick(['circle', 'pill', 'star', 'star']);
      var s = { x: x, y: y, type: type, color: pick(PALETTE), angle: rnd(0, Math.PI * 2),
                scale: 0.22, maxScale: rnd(1, MAX_SCALE), hovered: false };
      if (type === 'star') { s.points = Math.floor(rnd(4, 10)); s.inner = rnd(0.1, 0.5); }
      return s;
    }
    function buildShapes() {
      shapes = [];
      for (var y = GRID / 2; y < H; y += GRID) {
        for (var x = GRID / 2; x < W; x += GRID) shapes.push(makeShape(x, y));
      }
    }
    function tracePath(c, s) {
      if (s.type === 'circle') {
        c.beginPath(); c.arc(0, 0, SIZE / 1.5, 0, Math.PI * 2); c.fill();
      } else if (s.type === 'pill') {
        var h = SIZE / 1.4, w = 0.48 * h;
        c.beginPath();
        if (c.roundRect) c.roundRect(-w, -h, 2 * w, 2 * h, w); else c.rect(-w, -h, 2 * w, 2 * h);
        c.fill();
      } else {
        var outer = SIZE / 1.5, n = s.points * 2;
        c.beginPath();
        for (var i = 0; i < n; i++) {
          var a = (i / n) * Math.PI * 2 - Math.PI / 2;
          var r = i % 2 === 0 ? outer : outer * s.inner;
          if (i === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        c.closePath(); c.fill();
      }
    }
    function colourFor(s) {
      if (s.color.type === 'solid') return s.color.color;
      var grd = g.createRadialGradient(0, -3, 0, 0, 3, 14);
      grd.addColorStop(0, s.color.stops[0]);
      grd.addColorStop(1, s.color.stops[1]);
      return grd;
    }
    function step(now) {
      raf = null;
      if (destroyed || !onScreen) return;
      g.clearRect(0, 0, W, H);
      activity *= 0.93;
      var radius = RADIUS_FRAC * Math.min(W, H);
      var hovering = !!ptr && activity > 0.001;
      if (hovering) idle.lastHoverAt = now;

      /* Idle pulses: after a pause in movement, a few random shapes pulse in turn */
      idle.entries = idle.entries.filter(function (e) { return now < e.start + e.dur; });
      if (!hovering && idle.entries.length === 0 && now >= idle.nextAt && now - idle.lastHoverAt >= 800) {
        var count = Math.min(Math.floor(rnd(1, 4)), shapes.length), start = now, dur = rnd(760, 1080), picks = [];
        while (picks.length < count) {
          var k = Math.floor(Math.random() * shapes.length);
          if (picks.indexOf(k) < 0) picks.push(k);
        }
        picks.forEach(function (k) {
          idle.entries.push({ index: k, start: start, dur: dur + rnd(-90, 120) });
          start += rnd(140, 260);
        });
        idle.nextAt = now + rnd(520, 1400);
      }

      for (var i = 0; i < shapes.length; i++) {
        var s = shapes[i];
        var l = 0;
        if (hovering) {
          var dist = Math.hypot(s.x - ptr.x, s.y - ptr.y);
          l = smooth(1 - dist / radius) * activity;
        }
        if (l > 0.05) {
          if (!s.hovered) {
            s.hovered = true;
            s.maxScale = rnd(1, MAX_SCALE);
            s.angle = rnd(0, Math.PI * 2);
            if (s.type === 'star') { s.points = Math.floor(rnd(4, 10)); s.inner = rnd(0.1, 0.5); }
          }
        } else {
          s.hovered = false;
          l = 0;
        }
        var p = 0;
        for (var e = 0; e < idle.entries.length; e++) {
          var en = idle.entries[e];
          if (en.index === i && now >= en.start) {
            p = Math.max(p, Math.sin(Math.PI * clamp01((now - en.start) / en.dur)));
          }
        }
        var target = Math.max(0.22 + l * (s.maxScale - 0.22), 0.22 + p * (s.maxScale - 0.22));
        s.scale += (target - s.scale) * (target > s.scale ? 0.12 : 0.08);
        if (s.scale < 0.033) continue;

        var c = Math.max(clamp01(1.8 * l), clamp01(1.1 * p));
        g.save();
        g.translate(s.x, s.y);
        g.rotate(s.angle);
        g.scale(s.scale, s.scale);
        g.globalAlpha = 1;
        g.fillStyle = GREY;
        tracePath(g, s);
        if (c > 0.01) {
          g.globalAlpha = c;
          g.fillStyle = colourFor(s);
          tracePath(g, s);
        }
        g.restore();
      }
      if (!reduce) raf = requestAnimationFrame(step);
    }
    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildShapes();
      if (reduce) step(performance.now());
    }
    function onPointer(e) {
      var r = cv.getBoundingClientRect();
      var x = e.clientX - r.left, y = e.clientY - r.top;
      if (x < 0 || y < 0 || x > r.width || y > r.height) return;
      ptr = { x: x, y: y };
      activity = 1;
    }

    size();
    if ('ResizeObserver' in window) {
      ro = new ResizeObserver(size);
      ro.observe(cv);
    }
    if (!reduce) {
      io = new IntersectionObserver(function (entries) {
        onScreen = entries[0].isIntersecting;
        if (onScreen && !raf) raf = requestAnimationFrame(step);
      }, { threshold: 0 });
      io.observe(cv);
    }
    if (fine && !reduce) window.addEventListener('pointermove', onPointer, { passive: true });

    return {
      destroy: function () {
        destroyed = true;
        if (raf) cancelAnimationFrame(raf);
        if (io) io.disconnect();
        if (ro) ro.disconnect();
        window.removeEventListener('pointermove', onPointer);
        g.clearRect(0, 0, W, H);
      }
    };
  }

  root.ShapeField = { init: init };
})(window);
