/*
 * PixelName: the footer name made of small dots. The name is drawn from dots that
 * scatter at random, then assemble into the letters the first time the band is on
 * screen. The pointer pushes nearby dots away and they spring back.
 * Reduced motion: the name is shown as plain text, no animation.
 *
 * Markup expected:
 *   <div class="sf-nameband">
 *     <h2 class="sr-only sf-name">Anagha Mudigonda</h2>
 *     <canvas aria-hidden="true"></canvas>
 *   </div>
 *
 * Usage: PixelName.init(document.querySelector('.sf-nameband'));
 * Options: { text, ink, pink, font }
 * Dot colours follow docs/brand.md.
 * Returns { destroy() }.
 */
(function (root) {
  'use strict';

  function init(wrap, opts) {
    opts = opts || {};
    var text = opts.text || 'Anagha Mudigonda';
    var INK = opts.ink || '#1f1f25', PINK = opts.pink || '#f9004d';
    /* brand mix: mostly pink, with ink, lavender and peach */
    var MIX = [PINK, PINK, PINK, PINK, PINK, INK, INK, '#9d85f0', '#9d85f0', '#ff9f6e', '#ff9f6e'];
    var FONT = opts.font || '"Poppins",Helvetica,Arial,sans-serif';
    var nameEl = wrap.querySelector('.sf-name');
    var cv = wrap.querySelector('canvas');
    var noop = { destroy: function () {} };
    if (!nameEl || !cv) return noop;

    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) {
      nameEl.classList.remove('sr-only');
      nameEl.classList.add('sf-static');
      cv.style.display = 'none';
      return noop;
    }

    var ctx = cv.getContext('2d'), W = 0, H = 0, dpr = 1, parts = [];
    var inView = false, running = false, mx = -999, my = -999;

    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = wrap.clientWidth; H = wrap.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function buildPixels() {
      var off = document.createElement('canvas');
      off.width = W; off.height = H;
      var o = off.getContext('2d');
      var fs = Math.min(W * 0.13, 150, H * 0.7);
      o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillStyle = '#000';
      o.font = '700 ' + fs + 'px ' + FONT;
      while (o.measureText(text).width > W * 0.9 && fs > 24) {
        fs -= 4;
        o.font = '700 ' + fs + 'px ' + FONT;
      }
      o.fillText(text, W / 2, H / 2);
      var d = o.getImageData(0, 0, W, H).data;
      var step = Math.max(4, Math.round(fs / 24));
      parts = [];
      for (var y = 0; y < H; y += step) {
        for (var x = 0; x < W; x += step) {
          if (d[(y * W + x) * 4 + 3] > 128) {
            var p = { hx: x, hy: y, sx: Math.random() * W, sy: Math.random() * H, x: 0, y: 0, vx: 0, vy: 0, s: step * 0.7, c: MIX[Math.floor(Math.random() * MIX.length)] };
            p.x = p.sx; p.y = p.sy;
            parts.push(p);
          }
        }
      }
    }
    function repel(p, rad, strength) {
      var dx = p.x - mx, dy = p.y - my, dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 0 && dist < rad) {
        var f = (1 - dist / rad) * strength;
        p.vx += dx / dist * f; p.vy += dy / dist * f;
      }
    }
    function drawDots() {
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        var tx = inView ? p.hx : p.sx, ty = inView ? p.hy : p.sy;
        p.vx += (tx - p.x) * 0.045;
        p.vy += (ty - p.y) * 0.045;
        repel(p, 60, 1.2);
        p.vx *= 0.84; p.vy *= 0.84;
        p.x += p.vx; p.y += p.vy;
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x + p.s / 2, p.y + p.s / 2, p.s / 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    function frame() {
      if (!running) return;
      ctx.clearRect(0, 0, W, H);
      drawDots();
      requestAnimationFrame(frame);
    }
    function build() { size(); buildPixels(); ctx.clearRect(0, 0, W, H); drawDots(); }

    var onMove = function (e) { var r = wrap.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; };
    var onLeave = function () { mx = -999; my = -999; };
    wrap.addEventListener('pointermove', onMove, { passive: true });
    wrap.addEventListener('pointerleave', onLeave);
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(build);
    window.addEventListener('resize', build);

    var io = new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) {
        inView = true;
        if (!running) { running = true; requestAnimationFrame(frame); }
      } else {
        running = false;
      }
    }, { threshold: 0.25 });
    io.observe(wrap);

    return {
      destroy: function () {
        running = false;
        io.disconnect();
        window.removeEventListener('resize', build);
        wrap.removeEventListener('pointermove', onMove);
        wrap.removeEventListener('pointerleave', onLeave);
      }
    };
  }

  root.PixelName = { init: init };
})(window);

/* Email links copy the address instead of opening a mail app. */
(function () {
  var links = document.querySelectorAll('a[href^="mailto:"]');
  if (!links.length) return;
  var css = document.createElement('style');
  css.textContent = '.copy-ic{display:inline-block;vertical-align:-2px;margin-left:6px;line-height:0}' +
    '.copy-ic svg{width:15px!important;height:15px!important;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}' +
    '.connect a .copy-ic{margin-left:auto}' +
    '.copy-status{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:20;max-width:90vw;padding:10px 18px;border-radius:40px;background:#1f1f25;color:#fff;font-size:14px;text-align:center}' +
    '.copy-status:empty{display:none}';
  document.head.appendChild(css);
  var status = document.createElement('div'), timer;
  status.className = 'copy-status';
  status.setAttribute('role', 'status');
  document.body.appendChild(status);
  function say(text) {
    status.textContent = text;
    clearTimeout(timer);
    timer = setTimeout(function () { status.textContent = ''; }, 4000);
  }
  Array.prototype.forEach.call(links, function (link) {
    var address = link.getAttribute('href').slice(7).split('?')[0];
    link.setAttribute('role', 'button');
    link.setAttribute('aria-label', 'Copy email address ' + address);
    link.title = 'Copy ' + address;
    link.insertAdjacentHTML('beforeend', '<span class="copy-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5V5a2 2 0 0 0-2-2H6a3 3 0 0 0-3 3v7a2 2 0 0 0 2 2"/></svg></span>');
    link.addEventListener('click', function (e) {
      e.preventDefault();
      var fail = function () { say('Copy did not work. The address is ' + address); };
      if (!navigator.clipboard) return fail();
      navigator.clipboard.writeText(address).then(function () { say('Copied ' + address); }, fail);
    });
  });
})();
