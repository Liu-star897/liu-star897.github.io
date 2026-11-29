/* 粒子爱心 · 丝状放射（复刻「粒子汇聚爱心」视频里的毛茸茸丝线感）
   纯 Canvas 2D，不依赖任何库。
   粒子贴着心形表面撒，每颗朝外甩一根细丝（少数很短像绒毛、少数很长像放射刺），
   丝线和亮点的样本按色相/透明度分桶批量绘制，几千颗粒子也能跑满帧。 */
window.DSHHeartParticle = function (opts) {
  opts = opts || {};
  var cv = opts.canvas || document.getElementById('cv');
  var ctx = cv.getContext('2d');
  var reduced = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;

  var W = 0, H = 0, CX = 0, CY = 0, SCALE = 1, DPR = 1;
  var COUNT = Math.max(300, Math.min(9000, Math.round(Number(opts.n) || 6800)));
  var SWAY = opts.sway === undefined ? 0.42 : Number(opts.sway);
  var TILT = opts.tilt === undefined ? 0.15 : Number(opts.tilt);
  var INTRO = opts.intro === undefined ? 2200 : Number(opts.intro);
  var DEBUG = /(^|&)debug=1/.test((location.search || '').slice(1));
  var PERS = 3.4, TUBE = 0.26;

  var HUES = 8, ALPH = 6, WIDS = 3;
  var bufs = [], dots = [];
  for (var h = 0; h < HUES; h++) {
    bufs.push([]); dots.push([]);
    for (var a = 0; a < ALPH; a++) {
      bufs[h].push([]); dots[h].push([]);
      for (var w = 0; w < WIDS; w++) bufs[h][a].push([]);
    }
  }
  function clearBufs() {
    for (var h = 0; h < HUES; h++) for (var a = 0; a < ALPH; a++) {
      for (var w = 0; w < WIDS; w++) bufs[h][a][w].length = 0;
      dots[h][a].length = 0;
    }
  }

  var pts = [], dust = [];
  var start = 0, running = false, raf = 0, frames = 0, acc = 0;

  function rnd(a, b) { return a + Math.random() * (b - a); }

  function outline(t) {
    return {
      x: 16 * Math.pow(Math.sin(t), 3) / 17 * 0.92,
      y: (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 * 1.16
    };
  }

  function build() {
    pts = [];
    for (var i = 0; i < COUNT; i++) {
      var t = rnd(0, Math.PI * 2);
      var o = outline(t);
      var s = 1 - Math.pow(Math.random(), 1.6) * 0.17 + rnd(-0.015, 0.015);
      var z = (Math.random() < 0.5 ? -1 : 1) * TUBE * Math.pow(Math.random(), 0.7);
      var nl = Math.sqrt(o.x * o.x + o.y * o.y) || 1;
      var nx = o.x / nl, ny = o.y / nl;
      var tx = -ny, ty = nx;
      var mix = rnd(0.35, 0.85), twt = rnd(-0.9, 0.9);
      var dx = nx * mix + tx * twt, dy = ny * mix + ty * twt;
      var dl = Math.sqrt(dx * dx + dy * dy) || 1;
      var lg = Math.random();
      var tip = o.y < -0.78;          /* 心尖附近别拖太长 */
      var len = lg < 0.06 ? rnd(0.14, 0.26) : lg < 0.34 ? rnd(0.055, 0.13) : rnd(0.012, 0.055);
      if (tip) len *= 0.45;
      pts.push({
        x: o.x * s, y: o.y * s, z: z,
        dx: dx / dl, dy: dy / dl, dz: rnd(-0.35, 0.35),
        len: len,
        r: rnd(0.5, 1.5),
        hue: rnd(292, 336),
        light: rnd(62, 82),
        a: rnd(0.42, 0.95),
        sp: rnd(0.7, 1.9),
        ph: rnd(0, Math.PI * 2),
        delay: rnd(0, 700),
        ox: rnd(-1.6, 1.6),
        oy: rnd(-2.6, -1.0)
      });
    }
    dust = [];
    var dn = Math.round(COUNT * 0.05);
    for (var k = 0; k < dn; k++) {
      dust.push({ x: rnd(-1.8, 1.8), y: rnd(-1.4, 1.4), r: rnd(0.4, 1.2), ph: rnd(0, 7), sp: rnd(0.15, 0.5), a: rnd(0.15, 0.45) });
    }
  }

  function resize() {
    DPR = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    CX = W / 2; CY = H * 0.455;
    SCALE = Math.min(W * 0.315, H * 0.325, 285);
    build();
  }

  function frame(now) {
    if (!start) start = now;
    var time = reduced && reduced.matches ? 1.6 : (now - start) / 1000;
    var tDraw = DEBUG ? performance.now() : 0;
    ctx.clearRect(0, 0, W, H);

    var eAll = Math.min(1, Math.max(0, time * 1000 / INTRO));
    eAll = 1 - Math.pow(1 - eAll, 3);
    var eBack = Math.max(0, (eAll - 0.8) / 0.2);

    var R0 = SCALE * 1.55;
    var g0 = ctx.createRadialGradient(CX, CY, 0, CX, CY, R0);
    g0.addColorStop(0, 'rgba(8,3,18,' + (0.5 * eBack).toFixed(3) + ')');
    g0.addColorStop(0.6, 'rgba(8,3,18,' + (0.26 * eBack).toFixed(3) + ')');
    g0.addColorStop(1, 'rgba(8,3,18,0)');
    ctx.fillStyle = g0;
    ctx.beginPath(); ctx.arc(CX, CY, R0, 0, 6.2832); ctx.fill();

    var ry = Math.sin(time * 0.40) * SWAY;
    var rx = TILT + Math.sin(time * 0.27 + 1.1) * 0.06;
    var cry = Math.cos(ry), sry = Math.sin(ry);
    var crx = Math.cos(rx), srx = Math.sin(rx);
    var pulse = 1 + 0.018 * Math.sin(time * 1.6);

    ctx.globalCompositeOperation = 'lighter';

    var gp = ctx.createRadialGradient(CX, CY, 0, CX, CY, SCALE * 0.9);
    gp.addColorStop(0, 'rgba(255,120,205,' + (0.10 * eBack).toFixed(3) + ')');
    gp.addColorStop(0.5, 'rgba(200,80,190,' + (0.05 * eBack).toFixed(3) + ')');
    gp.addColorStop(1, 'rgba(150,50,160,0)');
    ctx.fillStyle = gp;
    ctx.beginPath(); ctx.arc(CX, CY, SCALE * 0.9, 0, 6.2832); ctx.fill();

    for (var d = 0; d < dust.length; d++) {
      var u = dust[d];
      var dyy = u.y + Math.sin(time * u.sp + u.ph) * 0.06 - time * 0.010 * u.sp;
      var dxx = u.x + Math.sin(time * u.sp * 1.3 + u.ph) * 0.05;
      dyy = ((dyy + 1.5) % 3 + 3) % 3 - 1.5;
      var da = u.a * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time * 1.7 + u.ph)));
      ctx.fillStyle = 'hsla(' + (310 + (d % 14)) + ',100%,90%,' + da.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(CX + dxx * SCALE, CY - dyy * SCALE, u.r, 0, 6.2832);
      ctx.fill();
    }

    clearBufs();

    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      var el = time * 1000 - p.delay;
      var e = el <= 0 ? 0 : Math.min(1, el / INTRO);
      e = 1 - Math.pow(1 - e, 3);

      var drift = 0.010;
      var px = p.ox + (p.x - p.ox) * e + Math.sin(time * p.sp * 0.9 + p.ph) * drift;
      var py = p.oy + (p.y - p.oy) * e + Math.cos(time * p.sp * 0.8 + p.ph) * drift;
      var pz = p.z * e;

      var x1 = px * cry + pz * sry;
      var z1 = -px * sry + pz * cry;
      var y1 = py * crx - z1 * srx;
      var z2 = py * srx + z1 * crx;

      var f = PERS / (PERS - z2);
      var sx = CX + x1 * SCALE * f * pulse;
      var sy = CY - y1 * SCALE * f * pulse;
      if (sx < -140 || sx > W + 140 || sy < -140 || sy > H + 140) continue;

      var dx1 = p.dx * cry + p.dz * sry;
      var dz1 = -p.dx * sry + p.dz * cry;
      var dy1 = p.dy * crx - dz1 * srx;

      var depth = Math.min(1, Math.max(0, (z2 + 1.2) / 2.4));
      var tw = 0.7 + 0.3 * (0.5 + 0.5 * Math.sin(time * p.sp * 1.5 + p.ph));
      var alpha = Math.min(1, p.a * tw * (0.45 + 0.7 * depth)) * (0.10 + 0.90 * e);
      if (alpha <= 0.02) continue;

      var L = p.len * SCALE * 1.25 * f * (0.85 + 0.4 * tw) * (0.35 + 0.65 * e);
      var ex = dx1 * L, ey = -dy1 * L;
      var hi = Math.min(HUES - 1, Math.max(0, Math.floor((p.hue - 286) / 5.5)));
      var ai = Math.min(ALPH - 1, Math.floor(alpha * ALPH));
      var wi = p.r > 1.15 ? 2 : (p.r > 0.85 ? 1 : 0);
      var arr = bufs[hi][ai][wi];
      arr.push(sx, sy, sx + ex, sy + ey);
      if (depth > 0.35) {
        var dr = dots[hi][ai];
        dr.push(sx, sy, p.r * f);
      }
    }

    var WID = [0.55, 0.8, 1.15];
    var LIGHT = 74;
    for (var hh = 0; hh < HUES; hh++) {
      var hueNow = Math.round(286 + hh * 5.5 + 2.75);
      for (var aa = 0; aa < ALPH; aa++) {
        var aNow = ((aa + 0.5) / ALPH * 0.72).toFixed(3);
        for (var ww = 0; ww < WIDS; ww++) {
          var seg = bufs[hh][aa][ww];
          if (!seg.length) continue;
          ctx.strokeStyle = 'hsla(' + hueNow + ',100%,' + LIGHT + '%,' + aNow + ')';
          ctx.lineWidth = WID[ww];
          ctx.beginPath();
          for (var s2 = 0; s2 < seg.length; s2 += 4) {
            ctx.moveTo(seg[s2], seg[s2 + 1]);
            ctx.lineTo(seg[s2 + 2], seg[s2 + 3]);
          }
          ctx.stroke();
        }
        var dp = dots[hh][aa];
        if (dp.length) {
          ctx.fillStyle = 'hsla(' + hueNow + ',100%,93%,' + ((aa + 0.5) / ALPH * 0.95).toFixed(3) + ')';
          ctx.beginPath();
          for (var s3 = 0; s3 < dp.length; s3 += 3) {
            var rad = Math.max(0.45, dp[s3 + 2] * 0.62);
            ctx.moveTo(dp[s3] + rad, dp[s3 + 1]);
            ctx.arc(dp[s3], dp[s3 + 1], rad, 0, 6.2832);
          }
          ctx.fill();
        }
      }
    }

    ctx.globalCompositeOperation = 'source-over';

    if (DEBUG) {
      frames++;
      acc += performance.now() - tDraw;
      if (frames === 120) {
        console.log('avg draw ms', (acc / frames).toFixed(2), 'count', COUNT);
        frames = -1e9;
      }
    }
  }

  function loop(now) { if (!running) return; frame(now); raf = requestAnimationFrame(loop); }
  function startAnim() { if (running) return; running = true; raf = requestAnimationFrame(loop); }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  function restart() { start = performance.now(); render(); startAnim(); }
  function render() { frame(performance.now()); }
  function destroy() {
    stop();
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVis);
    if (reduced && reduced.removeEventListener) reduced.removeEventListener('change', onVis);
  }
  function onResize() { resize(); render(); }
  function onVis() {
    if (document.hidden || (reduced && reduced.matches)) { stop(); render(); }
    else startAnim();
  }

  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVis);
  if (reduced && reduced.addEventListener) reduced.addEventListener('change', onVis);

  resize();
  render();
  startAnim();

  return { stop: stop, restart: restart, render: render, destroy: destroy, resize: resize };
};
