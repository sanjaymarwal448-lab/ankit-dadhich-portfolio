/* Binary black hole merger: an illustrative animation (not a numerical-relativity simulation).
   Needs a <canvas id="bh-sim"> inside a positioned container. */
(function () {
  var canvas = document.getElementById('bh-sim');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var DT = 1 / 60;
  var T_IN = 16, T_FLASH = 0.5, T_RING = 5, T_HOLD = 2;
  var T_TOTAL = T_IN + T_FLASH + T_RING + T_HOLD;
  var N = Math.ceil(T_TOTAL / DT) + 2;
  var M1 = 1.0, M2 = 0.7, MT = M1 + M2;
  var R0 = 30, R_MIN = 4;          // separation at start and at merger (sim units)
  var W0 = 1.3, W_RING = 24;       // initial orbital rate and ringdown rate (rad/s)
  var C = 40;                      // speed of the wave pattern (units/s)
  var RHO_MIN = 5, RHO_MAX = 60, NSEG = 220;

  var ph = new Float32Array(N), am = new Float32Array(N);
  var step = 0, phase = 0, acc = 0, last = 0;
  var w = 1, h = 1, cx = 0, cy = 0, scale = 1, stars = [];

  function makeStars() {
    stars = [];
    var s = 7;
    function rnd() { s = (s * 16807) % 2147483647; return s / 2147483647; }
    for (var i = 0; i < 130; i++) { var c = rnd(); stars.push([rnd(), rnd(), 0.35 + c * 0.8, 0.15 + c * 0.45]); }
  }

  function reset() { step = 0; phase = 0; ph.fill(0); am.fill(0); }

  function advance() {
    if (step >= N - 2) reset();
    var t = step * DT, wv, a;
    if (t < T_IN) {
      var r = Math.max(R_MIN, R0 * Math.pow(1 - t / T_IN, 0.25));
      wv = W0 * Math.pow(r / R0, -1.5);
      a = R_MIN / r;
    } else {
      var s = t - T_IN;
      wv = W_RING;
      a = s < T_RING ? Math.exp(-s / 0.7) : 0;
    }
    phase += wv * DT;
    ph[step] = phase;
    am[step] = a;
    step++;
  }

  function resize() {
    var rect = canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.max(1, rect.width); h = Math.max(1, rect.height);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var composition = window.getComputedStyle(canvas.parentNode);
    cx = w * (parseFloat(composition.getPropertyValue('--orbit-x')) || 0.5);
    cy = h * (parseFloat(composition.getPropertyValue('--orbit-y')) || 0.5);
    scale = Math.min(w * 1.34, h) / (2 * RHO_MAX);
    makeStars();
    render();
  }

  function blackHole(x, y, R) {
    var g = ctx.createRadialGradient(x, y, R * 0.9, x, y, R * 3);
    g.addColorStop(0, 'rgba(255,189,57,0.55)');
    g.addColorStop(1, 'rgba(255,189,57,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, R * 3, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(x, y, R, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,130,0.9)';
    ctx.lineWidth = Math.max(1, R * 0.08);
    ctx.beginPath(); ctx.arc(x, y, R * 1.06, 0, 6.2832); ctx.stroke();
  }

  function render() {
    var field = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.6);
    field.addColorStop(0, '#1b3021');
    field.addColorStop(1, '#090e0c');
    ctx.fillStyle = field;
    ctx.fillRect(0, 0, w, h);
    for (var i = 0; i < stars.length; i++) {
      var st = stars[i];
      ctx.fillStyle = 'rgba(255,255,255,' + st[3].toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(st[0] * w, st[1] * h, st[2], 0, 6.2832); ctx.fill();
    }

    ctx.strokeStyle = 'rgba(157,207,143,0.17)';
    ctx.lineWidth = 1;
    for (var radius = 10; radius <= RHO_MAX; radius += 10) {
      ctx.beginPath(); ctx.arc(cx, cy, radius * scale, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx, 0); ctx.lineTo(cx, h);
    ctx.moveTo(0, cy); ctx.lineTo(w, cy);
    ctx.stroke();

    var cur = step - 1;
    if (cur >= 0) {
      // gravitational-wave pattern: two spiral arms, each point drawn at its retarded phase
      for (var k = 0; k < 2; k++) {
        var px = 0, py = 0, have = false;
        for (var j = 0; j <= NSEG; j++) {
          var rho = RHO_MIN + (RHO_MAX - RHO_MIN) * j / NSEG;
          var idx = cur - Math.round(rho / C / DT);
          if (idx < 0) break;
          var ang = ph[idx] + k * Math.PI, a = am[idx];
          var x = cx + rho * scale * Math.cos(ang), y = cy + rho * scale * Math.sin(ang);
          if (have) {
            var f = 1 - rho / RHO_MAX;
            ctx.strokeStyle = 'rgba(191,251,143,' + (f * (0.12 + 1.1 * a)).toFixed(3) + ')';
            ctx.lineWidth = 0.8 + 2.2 * a * f;
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
          }
          px = x; py = y; have = true;
        }
      }

      var t = cur * DT;
      if (t < T_IN) {
        var r = Math.max(R_MIN, R0 * Math.pow(1 - t / T_IN, 0.25));
        blackHole(cx + r * (M2 / MT) * scale * Math.cos(phase), cy + r * (M2 / MT) * scale * Math.sin(phase), 2.45 * scale);
        blackHole(cx - r * (M1 / MT) * scale * Math.cos(phase), cy - r * (M1 / MT) * scale * Math.sin(phase), 1.8 * scale);
      } else {
        var s = t - T_IN;
        var ring = s < T_RING ? Math.exp(-s / 0.7) : 0;
        var grow = Math.min(1, s / 0.4);
        blackHole(cx, cy, (3.4 + (3.0 - 3.4) * grow) * (1 + 0.07 * ring * Math.cos(phase)) * scale);
        if (s < T_FLASH) {
          var q = s / T_FLASH, fr = (8 + 60 * q) * scale;
          var fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, fr);
          fg.addColorStop(0, 'rgba(255,255,255,' + (0.9 * (1 - q)).toFixed(3) + ')');
          fg.addColorStop(1, 'rgba(255,189,57,0)');
          ctx.fillStyle = fg;
          ctx.beginPath(); ctx.arc(cx, cy, fr, 0, 6.2832); ctx.fill();
        }
      }
    }
  }

  function frame(now) {
    if (!last) last = now;
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= DT) { advance(); acc -= DT; }
    render();
    requestAnimationFrame(frame);
  }

  function seek(seconds) {
    reset();
    var target = Math.min(N - 2, Math.round(seconds / DT) + 1);
    while (step < target) advance();
    render();
  }

  resize();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas.parentNode);
  else window.addEventListener('resize', resize);

  seek(reduce ? 12 : 6);
  if (!reduce) requestAnimationFrame(frame);
})();

(function () {
  var canvas = document.getElementById('chirp');
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  function draw() {
    var width = canvas.clientWidth;
    var height = canvas.clientHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.beginPath();
    for (var x = 0; x <= width; x++) {
      var t = x / width;
      var amplitude = t < 0.74 ? 0.06 + Math.pow(t / 0.74, 4) * 0.33 : 0.39 * Math.exp(-(t - 0.74) * 24);
      var angle = t < 0.74 ? 30 * t + 150 * Math.pow(t, 5) : 30 * 0.74 + 150 * Math.pow(0.74, 5) + 255 * (t - 0.74);
      var y = height * (0.5 + amplitude * Math.sin(angle));
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#d2fa88';
    ctx.lineWidth = 1.6;
    ctx.shadowColor = '#a0ed74';
    ctx.shadowBlur = 9;
    ctx.stroke();
  }

  if (window.ResizeObserver) new ResizeObserver(draw).observe(canvas.parentNode);
  else window.addEventListener('resize', draw);
  draw();
})();
