/* 粒子爱心 · 流星丝（复刻「粒子汇聚爱心」里那种粗一点的流星拖尾）
   纯 Canvas 2D，不依赖任何库。
   每颗粒子是一颗流星：亮的头 + 逐渐收窄的尾，还有一小部分尾巴是点线。
   所有流星按色相/透明度/粗细分桶批量填充，几千颗也能跑满帧。 */
window.DSHHeartParticle = function (opts) {
  opts = opts || {};
  var cv = opts.canvas || document.getElementById('cv');
  var ctx = cv.getContext('2d');
  var reduced = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;

  var W = 0, H = 0, CX = 0, CY = 0, SCALE = 1, DPR = 1;
  var COUNT = Math.max(300, Math.min(9000, Math.round(Number(opts.n) || 3800)));
  var SWAY = opts.sway === undefined ? 0.42 : Number(opts.sway);
  var TILT = opts.tilt === undefined ? 0.15 : Number(opts.tilt);
  var INTRO = opts.intro === undefined ? 2200 : Number(opts.intro);
  var DEBUG = /(^|&)debug=1/.test((location.search || '').slice(1));
  var WMUL = (function () { var m = /[?&]w=([0-9.]+)/.exec(location.search || ''); var v = m ? parseFloat(m[1]) : 1; return v > 0 && v < 5 ? v : 1; })();
  var PERS = 3.4, TUBE = 0.26;

  var HUES = 8, ALPH = 6, WIDS = 5;
  var quads = [], dashBufs = [], dots = [];
  for (var h0 = 0; h0 < HUES; h0++) {
    quads.push([]); dashBufs.push([]); dots.push([]);
    for (var a0 = 0; a0 < ALPH; a0++) {
      quads[h0].push([]); dashBufs[h0].push([]); dots[h0].push([]);
      for (var w0 = 0; w0 < WIDS; w0++) quads[h0][a0].push([]);
    }
  }
  function clearBufs() {
    for (var h = 0; h < HUES; h++) for (var a = 0; a < ALPH; a++) {
      for (var w = 0; w < WIDS; w++) quads[h][a][w].length = 0;
      dashBufs[h][a].length = 0;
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
      var s = 1 - Math.pow(Math.random(), 1.8) * 0.14 + rnd(-0.01, 0.01);
      var z = (Math.random() < 0.5 ? -1 : 1) * TUBE * Math.pow(Math.random(), 0.7);
      var nl = Math.sqrt(o.x * o.x + o.y * o.y) || 1;
      var nx = o.x / nl, ny = o.y / nl;
      var tx = -ny, ty = nx;
      var ang = rnd(-1.35, 1.35);          /* 方向散开：切向到径向都可能 */
      var mix = Math.cos(ang), twt = Math.sin(ang);
      var dx = nx * mix + tx * twt, dy = ny * mix + ty * twt;
      var dl = Math.sqrt(dx * dx + dy * dy) || 1;
      var lg = Math.random();
      var len = lg < 0.14 ? rnd(0.30, 0.46) : lg < 0.52 ? rnd(0.16, 0.30) : rnd(0.07, 0.17);
      if (o.y < -0.78) len *= 0.5;
      pts.push({
        x: o.x * s, y: o.y * s, z: z,
        dx: dx / dl, dy: dy / dl, dz: rnd(-0.35, 0.35),
        len: len,
        wid: rnd(2.2, 8.5) * WMUL,           /* 流星粗细（?w= 可放大） */
        hue: rnd(288, 336),
        light: Math.random() < 0.45 ? rnd(58, 74) : rnd(76, 93),
        a: Math.random() < 0.18 ? rnd(0.26, 0.44) : rnd(0.06, 0.22),
        dashed: Math.random() < 0.15,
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

    var R0 = SCALE * 1.35;
    var g0 = ctx.createRadialGradient(CX, CY, 0, CX, CY, R0);
    g0.addColorStop(0, 'rgba(6,2,14,' + (0.78 * eBack).toFixed(3) + ')');
    g0.addColorStop(0.6, 'rgba(6,2,14,' + (0.42 * eBack).toFixed(3) + ')');
    g0.addColorStop(1, 'rgba(8,3,18,0)');
    ctx.fillStyle = g0;
    ctx.beginPath(); ctx.arc(CX, CY, R0, 0, 6.2832); ctx.fill();

    var ry = Math.sin(time * 0.40) * SWAY;
    var rx = TILT + Math.sin(time * 0.27 + 1.1) * 0.06;
    var cry = Math.cos(ry), sry = Math.sin(ry);
    var crx = Math.cos(rx), srx = Math.sin(rx);
    var pulse = 1 + 0.018 * Math.sin(time * 1.6);

    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    var gp = ctx.createRadialGradient(CX, CY, 0, CX, CY, SCALE * 0.9);
    gp.addColorStop(0, 'rgba(255,120,205,' + (0.03 * eBack).toFixed(3) + ')');
    gp.addColorStop(0.5, 'rgba(200,80,190,' + (0.015 * eBack).toFixed(3) + ')');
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
      if (sx < -160 || sx > W + 160 || sy < -160 || sy > H + 160) continue;

      var dx1 = p.dx * cry + p.dz * sry;
      var dz1 = -p.dx * sry + p.dz * cry;
      var dy1 = p.dy * crx - dz1 * srx;

      var depth = Math.min(1, Math.max(0, (z2 + 1.2) / 2.4));
      var tw = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(time * p.sp * 1.5 + p.ph));
      var alpha = Math.min(1, p.a * tw * (0.45 + 0.7 * depth)) * (0.10 + 0.90 * e);
      if (alpha <= 0.02) continue;

      var L = p.len * SCALE * 1.5 * f * (0.85 + 0.4 * tw) * (0.35 + 0.65 * e);
      var ex = dx1 * L, ey = -dy1 * L;
      var hi = Math.min(HUES - 1, Math.max(0, Math.floor((p.hue - 288) / 6)));
      var ai = Math.min(ALPH - 1, Math.floor(alpha * ALPH));
      var wpx = p.wid * f * (0.8 + 0.5 * depth);
      var wi = wpx < 1.1 ? 0 : wpx < 1.6 ? 1 : wpx < 2.3 ? 2 : wpx < 3.2 ? 3 : 4;

      if (p.dashed) {
        var darr = dashBufs[hi][ai];
        darr.push(sx, sy, sx + ex, sy + ey);
      } else {
        var tl = Math.sqrt(ex * ex + ey * ey) || 1;
        var nxp = -ey / tl, nyp = ex / tl;
        var hw = wpx * 0.5;
        var q = quads[hi][ai][wi];
        /* 四边形：头宽 → 尾尖 */
        q.push(
          sx + nxp * hw, sy + nyp * hw,
          sx + ex + nxp * hw * 0.12, sy + ey + nyp * hw * 0.12,
          sx + ex - nxp * hw * 0.12, sy + ey - nyp * hw * 0.12,
          sx - nxp * hw, sy - nyp * hw
        );
      }
      if (depth > 0.7) {
        var dr = dots[hi][ai];
        dr.push(sx, sy, wpx * 0.42);
      }
    }

    var WID = [0.9, 1.35, 1.9, 2.7, 3.6];
    for (var hh = 0; hh < HUES; hh++) {
      var hueNow = Math.round(288 + hh * 6 + 3);
      for (var aa = 0; aa < ALPH; aa++) {
        var aNow = ((aa + 0.6) / ALPH * 0.40).toFixed(3);
        for (var ww = 0; ww < WIDS; ww++) {
          var seg = quads[hh][aa][ww];
          if (!seg.length) continue;
          ctx.fillStyle = 'hsla(' + hueNow + ',86%,68%,' + aNow + ')';
          ctx.beginPath();
          for (var s2 = 0; s2 < seg.length; s2 += 8) {
            ctx.moveTo(seg[s2], seg[s2 + 1]);
            ctx.lineTo(seg[s2 + 2], seg[s2 + 3]);
            ctx.lineTo(seg[s2 + 4], seg[s2 + 5]);
            ctx.lineTo(seg[s2 + 6], seg[s2 + 7]);
            ctx.closePath();
          }
          ctx.fill();
        }
        var dseg = dashBufs[hh][aa];
        if (dseg.length) {
          ctx.setLineDash([2.4, 3.4]);
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = 'hsla(' + hueNow + ',86%,72%,' + (Number(aNow) * 0.85).toFixed(3) + ')';
          ctx.beginPath();
          for (var s4 = 0; s4 < dseg.length; s4 += 4) {
            ctx.moveTo(dseg[s4], dseg[s4 + 1]);
            ctx.lineTo(dseg[s4 + 2], dseg[s4 + 3]);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }
        var dp = dots[hh][aa];
        if (dp.length) {
          ctx.fillStyle = 'hsla(' + hueNow + ',90%,88%,' + ((aa + 0.6) / ALPH * 0.22).toFixed(3) + ')';
          ctx.beginPath();
          for (var s3 = 0; s3 < dp.length; s3 += 3) {
            var rad = Math.max(0.5, dp[s3 + 2] * 0.8);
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
