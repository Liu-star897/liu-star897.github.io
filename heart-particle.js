/* 粒子爱心 · 心形体积撒点 + 3D 投影 + 拖尾 + 加色辉光
   纯 Canvas 2D，不依赖任何库。参考「粒子汇聚爱心」那种效果：
   开场从下方升起聚拢成心，之后在心形体积里流动、缓慢摆转、带拖尾和辉光。
   分三组撒点：rim（轮廓亮边）/ shell（表面）/ inner（内部流动）。 */
window.DSHHeartParticle = function (opts) {
  opts = opts || {};
  var cv = opts.canvas || document.getElementById('cv');
  var ctx = cv.getContext('2d');
  var reduced = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;

  var W = 0, H = 0, CX = 0, CY = 0, SCALE = 1, DPR = 1;
  var COUNT = Math.max(200, Math.min(6000, Math.round(Number(opts.n) || 4200)));
  var SWAY = opts.sway === undefined ? 0.46 : Number(opts.sway);
  var TILT = opts.tilt === undefined ? 0.16 : Number(opts.tilt);
  var INTRO = opts.intro === undefined ? 2200 : Number(opts.intro);
  var DEBUG = /(^|&)debug=1/.test((location.search || '').slice(1));
  var PERS = 3.4, TUBE = 0.32;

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
      var r0 = Math.random();
      var t = rnd(0, Math.PI * 2);
      var o = outline(t);
      var s, z, a, rad, hue, light, flare;
      if (r0 < 0.30) {                 /* 轮廓亮边：贴着心形曲线 */
        s = 1 + rnd(-0.018, 0.018);
        z = (Math.random() < 0.5 ? -1 : 1) * TUBE * rnd(0.1, 0.55);
        rad = rnd(0.8, 1.5);
        a = rnd(0.7, 1.0);
        light = rnd(74, 93);
        hue = rnd(306, 344);
        flare = (o.y < -0.88 || Math.random() >= 0.46) ? 0 : rnd(0.6, 2.2);
      } else if (r0 < 0.62) {          /* 表面：贴边但略有厚度 */
        s = 1 + rnd(-0.13, 0.07);
        z = (Math.random() < 0.5 ? -1 : 1) * TUBE * rnd(0.35, 1);
        rad = rnd(0.5, 1.15);
        a = rnd(0.32, 0.68);
        light = rnd(66, 86);
        hue = rnd(303, 340);
        flare = Math.random() < 0.1 ? rnd(0.3, 0.9) : 0;
      } else {                         /* 内部：流动的细尘 */
        s = Math.sqrt(Math.random()) * 0.92;
        z = (Math.random() < 0.5 ? -1 : 1) * TUBE * Math.sqrt(Math.max(0.05, 1 - s * s)) * rnd(0.2, 1);
        rad = rnd(0.42, 0.95);
        a = rnd(0.32, 0.72);
        light = rnd(66, 86);
        hue = rnd(300, 338);
        flare = 0;
      }
      pts.push({
        x: o.x * s,
        y: o.y * s,
        z: z, r: rad, hue: hue, light: light, a: a, flare: flare,
        sp: rnd(0.6, 1.8),
        ph: rnd(0, Math.PI * 2),
        delay: rnd(0, 800),
        ox: rnd(-1.6, 1.6),
        oy: rnd(-2.5, -1.0)
      });
    }
    dust = [];
    var dn = Math.round(COUNT * 0.06);
    for (var k = 0; k < dn; k++) {
      dust.push({ x: rnd(-1.7, 1.7), y: rnd(-1.4, 1.4), r: rnd(0.4, 1.2), ph: rnd(0, 7), sp: rnd(0.15, 0.5), a: rnd(0.18, 0.5) });
    }
  }

  function resize() {
    DPR = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    CX = W / 2; CY = H * 0.445;
    SCALE = Math.min(W * 0.33, H * 0.335, 290);
    build();
  }

  function frame(now) {
    if (!start) start = now;
    var time = reduced && reduced.matches ? 1.6 : (now - start) / 1000;
    var tDraw = DEBUG ? performance.now() : 0;
    ctx.clearRect(0, 0, W, H);

    var ry = Math.sin(time * 0.40) * SWAY;
    var rx = TILT + Math.sin(time * 0.27 + 1.1) * 0.06;
    var omega = Math.cos(time * 0.40) * SWAY * 0.40;
    var cry = Math.cos(ry), sry = Math.sin(ry);
    var crx = Math.cos(rx), srx = Math.sin(rx);
    var pulse = 1 + 0.022 * Math.sin(time * 1.65);

    /* 心后面的暗场：让粒子在亮背景上跳出来 */
    var eAll = Math.min(1, Math.max(0, time * 1000 / INTRO));
    eAll = 1 - Math.pow(1 - eAll, 3);
    var eBack = Math.max(0, (eAll - 0.78) / 0.22);   /* 暗场晚一点才出现，避免开场一个黑影 */
    var R0 = SCALE * 1.5;
    var g0 = ctx.createRadialGradient(CX, CY, 0, CX, CY, R0);
    g0.addColorStop(0, 'rgba(9,4,20,' + (0.52 * eBack).toFixed(3) + ')');
    g0.addColorStop(0.62, 'rgba(9,4,20,' + (0.28 * eBack).toFixed(3) + ')');
    g0.addColorStop(1, 'rgba(7,3,16,0)');
    ctx.fillStyle = g0;
    ctx.beginPath(); ctx.arc(CX, CY, R0, 0, 6.2832); ctx.fill();

    ctx.globalCompositeOperation = 'lighter';
    var gp = ctx.createRadialGradient(CX, CY, 0, CX, CY, SCALE * 1.0);
    gp.addColorStop(0, 'rgba(255,90,180,0.10)');
    gp.addColorStop(0.55, 'rgba(210,60,170,0.05)');
    gp.addColorStop(1, 'rgba(150,40,140,0)');
    ctx.fillStyle = gp;
    ctx.beginPath(); ctx.arc(CX, CY, SCALE, 0, 6.2832); ctx.fill();

    /* 心形内芯的柔光 */
    ctx.save();
    ctx.beginPath();
    for (var tI = 0; tI <= 64; tI++) {
      var oI = outline(tI / 64 * Math.PI * 2), sI = 0.985;
      var X1 = oI.x * sI * cry, Z1 = -oI.x * sI * sry;
      var Y1 = oI.y * sI * crx - Z1 * srx, Z2 = oI.y * sI * srx + Z1 * crx;
      var fI = PERS / (PERS - Z2) * SCALE * pulse;
      if (tI === 0) ctx.moveTo(CX + X1 * fI, CY - Y1 * fI);
      else ctx.lineTo(CX + X1 * fI, CY - Y1 * fI);
    }
    ctx.closePath();
    ctx.clip();
    var gi = ctx.createRadialGradient(CX, CY - SCALE * 0.1, 0, CX, CY - SCALE * 0.1, SCALE * 1.1);
    gi.addColorStop(0, 'rgba(255,120,200,' + (0.16 * eBack).toFixed(3) + ')');
    gi.addColorStop(0.5, 'rgba(230,80,170,' + (0.08 * eBack).toFixed(3) + ')');
    gi.addColorStop(1, 'rgba(180,50,150,' + (0.02 * eBack).toFixed(3) + ')');
    ctx.fillStyle = gi;
    ctx.fillRect(CX - SCALE * 1.6, CY - SCALE * 1.6, SCALE * 3.2, SCALE * 3.2);
    ctx.restore();

    for (var d = 0; d < dust.length; d++) {
      var u = dust[d];
      var dy = u.y + Math.sin(time * u.sp + u.ph) * 0.06 - time * 0.010 * u.sp;
      var dx = u.x + Math.sin(time * u.sp * 1.3 + u.ph) * 0.05;
      dy = ((dy + 1.5) % 3 + 3) % 3 - 1.5;
      var da = u.a * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time * 1.7 + u.ph)));
      ctx.fillStyle = 'hsla(' + (312 + (d % 16)) + ',100%,90%,' + da.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(CX + dx * SCALE, CY - dy * SCALE, u.r, 0, 6.2832);
      ctx.fill();
    }

    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      var el = time * 1000 - p.delay;
      var e = el <= 0 ? 0 : Math.min(1, el / INTRO);
      e = 1 - Math.pow(1 - e, 3);

      var drift = 0.012;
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
      if (sx < -80 || sx > W + 80 || sy < -80 || sy > H + 80) continue;

      var depth = Math.min(1, Math.max(0, (z2 + 1.2) / 2.4));
      var tw = 0.75 + 0.25 * (0.5 + 0.5 * Math.sin(time * p.sp * 1.6 + p.ph));
      var alpha = Math.min(1, p.a * tw * (0.55 + 0.55 * depth)) * (0.12 + 0.88 * e);
      if (alpha <= 0.012) continue;

      if (p.flare && e > 0.15) {
        var fl = p.flare * 0.034 * SCALE * f * e;
        var nx = x1, ny = -y1;
        var nl = Math.sqrt(nx * nx + ny * ny) || 1;
        var ux = nx / nl, uy = ny / nl;
        ctx.strokeStyle = 'hsla(' + p.hue + ',100%,86%,' + (alpha * 0.26).toFixed(3) + ')';
        ctx.lineWidth = Math.max(0.6, p.r * 0.75 * f);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + ux * fl, sy + uy * fl);
        ctx.stroke();
      }

      var vx = z1 * omega;
      var len = Math.abs(vx) * SCALE * 1.15 * e;
      if (len > 1.2) {
        ctx.strokeStyle = 'hsla(' + p.hue + ',100%,85%,' + (alpha * 0.34).toFixed(3) + ')';
        ctx.lineWidth = Math.max(0.6, p.r * 0.75 * f);
        ctx.beginPath();
        ctx.moveTo(sx - vx * SCALE * 1.15 * e, sy);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }

      var rr = p.r * f * (0.78 + 0.32 * depth);
      ctx.fillStyle = 'hsla(' + p.hue + ',100%,' + p.light + '%,' + (alpha * 0.15).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(sx, sy, rr * 2.35, 0, 6.2832); ctx.fill();
      ctx.fillStyle = 'hsla(' + p.hue + ',100%,' + p.light + '%,' + alpha.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(sx, sy, rr, 0, 6.2832); ctx.fill();
      if (depth > 0.7 && p.r > 1.2 && alpha > 0.55) {
        ctx.fillStyle = 'rgba(255,238,250,' + (alpha * 0.4).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(sx, sy, rr * 0.42, 0, 6.2832); ctx.fill();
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
