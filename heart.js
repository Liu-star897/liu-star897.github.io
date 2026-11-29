/* 粉色流光心形：沿心形轮廓铺一圈"管"，再从管面放射针刺，
   按投影深度排序绘制，配合心跳脉冲与缓慢摆动。
   纯 Canvas 2D，不依赖任何 3D 库。 */
window.DSHHeart = function(opts){
  opts = opts || {};
  var q = { get: function(k){ return opts[k] === undefined ? null : String(opts[k]); } };
  var cv = opts.canvas || document.getElementById("cv");
  var ctx = cv.getContext("2d");
  var dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  var W = 0, H = 0, CX = 0, CY = 0, SCALE = 1;

  var SPIN = q.get("spin") === null ? 0.40 : Number(q.get("spin"));
  var SWAY = q.get("sway") === null ? 0.34 : Number(q.get("sway"));  /* 摆动幅度（弧度） */
  var TILT0 = q.get("tilt") === null ? -0.20 : Number(q.get("tilt"));
  var DENS = Math.min(900, Math.max(160, Number(q.get("n")) || 600));   /* 轮廓采样点 */
  var ZSCALE = q.get("zs") === null ? 1.0 : Number(q.get("zs"));  /* 厚度放大 */

  function fit(){
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    CX = W / 2; CY = H * 0.52;
    SCALE = Math.min(W, H) * 0.30;
  }

  /* ---- 心形轮廓：经典心形参数方程，归一化到 [-1,1] ---- */
  function heartOutline(t){
    var x = 16 * Math.pow(Math.sin(t), 3);
    var y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    /* 纵向拉高一点，参考图里的心更瘦长，不是圆的 */
    return [x / 17 * 0.92, y / 17 * 1.16];
  }

  /* ---- 建点：沿轮廓铺一圈"管"，管面上再放针刺 ---- */
  var pts = [];   /* {x,y,z, dx,dy,dz, seed} 世界坐标 + 针刺方向 */
  (function build(){
    var step = Math.PI * 2 / DENS;
    var TUBE = 0.19;            /* 管的半径（给一点厚度，侧面才不塌） */
    var RIBS = 5;               /* 管截面方向数（太少会有断口） */

    for (var i = 0; i < DENS; i++){
      var t = i * step;
      var p = heartOutline(t);
      var p2 = heartOutline(t + step * 0.5);
      var p0 = heartOutline(t - step * 0.5);

      /* 2D 外法线：切线的右手法向 */
      var tx = p2[0] - p0[0], ty = p2[1] - p0[1];
      var tl = Math.hypot(tx, ty) || 1;
      var n2x = ty / tl, n2y = -tx / tl;     /* 指向外 */

      for (var j = 0; j < RIBS; j++){
        var phi = (j / RIBS) * Math.PI * 2 + i * 0.7;
        var cs = Math.cos(phi), sn = Math.sin(phi);
        /* 管截面：一部分朝 2D 法线，一部分朝 z（垂直屏幕） */
        var ox = n2x * cs, oy = n2y * cs, oz = sn;
        var bx = p[0] + ox * TUBE;
        var by = p[1] + oy * TUBE;
        var bz = oz * TUBE * ZSCALE;
        var s = Math.random();
        /* 针长分两层：大量短针压住轮廓，少量中等长针做流光（太长会破坏形状） */
        var len = s > 0.90 ? (0.30 + s * 0.26) : (0.07 + s * 0.24);
        /* 心尖（最下方）附近最容易拉出一条长线，那里再收一点 */
        if (p[1] < -0.62) len *= 0.45;
        pts.push({
          x: bx, y: by, z: bz,
          dx: ox, dy: oy, dz: oz,
          len: len,
          seed: s,
          /* 每根针再抖一点，不然像刺猬太规整 */
          jx: (Math.random() - 0.5) * 0.10,
          jy: (Math.random() - 0.5) * 0.10,
          jz: (Math.random() - 0.5) * 0.10
        });
      }
    }
  })();

  var f = 3.4, camD = 5.2;
  var t0 = 0;

  /* 模型坐标：x 左右、y 上下（心尖朝下为负）、z 厚度（朝屏幕外为正）。
     ① 绕 y 轴自转  ② 绕 x 轴略微前倾  ③ 透视投影 */
  function project(x, y, z, cosA, sinA, cosT, sinT){
    var x1 = x * cosA - z * sinA;
    var z1 = x * sinA + z * cosA;
    var y2 = y * cosT - z1 * sinT;
    var z2 = y * sinT + z1 * cosT;
    var depth = z2 + camD;
    if (depth < 0.4) depth = 0.4;
    var k = f / depth;
    return [CX + x1 * k * SCALE, CY - y2 * k * SCALE, depth];
  }

  var _sort = [], _order = [];
  var dust = [];
  for (var d = 0; d < 46; d++){
    dust.push({ x: Math.random(), y: Math.random(), s: 0.4 + Math.random() * 1.2,
                v: 0.004 + Math.random() * 0.016, ph: Math.random() * 6.28 });
  }

  function draw(ts){
    if (!t0) t0 = ts;
    var t = (ts - t0) / 1000;
    /* 只在 ±SWAY 之间缓慢摆动：心形是薄片，整圈转会压成一条线 */
    var ang = Math.sin(t * SPIN * 0.55) * SWAY;
    var cosA = Math.cos(ang), sinA = Math.sin(ang);
    var tilt = TILT0 + Math.sin(t * 0.33) * 0.06;
    var cosT = Math.cos(tilt), sinT = Math.sin(tilt);

    var ph = (t * 1.1) % 1;
    var pulse = 1 + 0.035 * Math.exp(-Math.pow((ph - 0.06) / 0.05, 2))
                  + 0.022 * Math.exp(-Math.pow((ph - 0.26) / 0.055, 2));

    ctx.clearRect(0, 0, W, H);

    var bg = ctx.createRadialGradient(CX, CY, 0, CX, CY, Math.max(W, H) * 0.52);
    bg.addColorStop(0, "rgba(96,24,74,0.50)");
    bg.addColorStop(0.42, "rgba(48,12,48,0.26)");
    bg.addColorStop(1, "rgba(3,4,10,0)");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";

    var S = SCALE * pulse;
    var hue = 316 + Math.sin(t * 0.55) * 12;

    /* 按投影后的深度排序：远的先画、暗一点，近的后画、亮一点 */
    for (var i2 = 0; i2 < pts.length; i2++){
      var pp = pts[i2];
      var aa2 = project(pp.x, pp.y, pp.z, cosA, sinA, cosT, sinT);
      var bb2 = project(pp.x + pp.dx * pp.len + pp.jx,
                        pp.y + pp.dy * pp.len + pp.jy,
                        pp.z + pp.dz * pp.len + pp.jz,
                        cosA, sinA, cosT, sinT);
      var rec = _sort[i2] || (_sort[i2] = {});
      rec.ax = aa2[0]; rec.ay = aa2[1]; rec.depth = aa2[2];
      rec.bx = bb2[0]; rec.by = bb2[1];
      rec.seed = pp.seed;
      rec.k = i2;
      rec.ax = CX + (rec.ax - CX) * pulse; rec.ay = CY + (rec.ay - CY) * pulse;
      rec.bx = CX + (rec.bx - CX) * pulse; rec.by = CY + (rec.by - CY) * pulse;
    }
    _order.length = 0;
    for (var i3 = 0; i3 < pts.length; i3++) _order.push(_sort[i3]);
    _order.sort(function(m, n){ return n.depth - m.depth; });

    for (var i4 = 0; i4 < _order.length; i4++){
      var r = _order[i4];
      var far = Math.max(0, Math.min(1, (r.depth - (camD - 1.2)) / 2.4));
      var fade = 0.62 - far * 0.40;              /* 远 -> 0.22，近 -> 0.62 */
      var h = hue + r.seed * 30;
      var alpha = (fade * (0.55 + r.seed * 0.55)).toFixed(3);
      ctx.strokeStyle = "hsla(" + h.toFixed(0) + ",95%,74%," + alpha + ")";
      ctx.lineWidth = 0.5 + (1 - far) * 0.55;
      ctx.beginPath();
      ctx.moveTo(r.ax, r.ay);
      ctx.lineTo(r.bx, r.by);
      ctx.stroke();

      /* 沿光丝移动的亮点，让光真正流动。 */
      if (r.seed > 0.86){
        var flow = (t * 0.42 + r.seed * 7 + r.k * 0.017) % 1;
        ctx.fillStyle = "rgba(255,240,255," + (0.38 + 0.3 * (1 - far)).toFixed(2) + ")";
        ctx.beginPath(); ctx.arc(r.ax + (r.bx-r.ax)*flow, r.ay + (r.by-r.ay)*flow, 1.2, 0, 6.2832); ctx.fill();
      }
      if (r.seed > 0.80){
        ctx.fillStyle = "rgba(255,242,252," + (fade * 1.15).toFixed(3) + ")";
        ctx.beginPath();
        ctx.arc(r.bx, r.by, 0.7 + (1 - far) * 0.9, 0, 6.2832);
        ctx.fill();
      }
    }

    /* 心的中空处透一点粉光 */
    var core = ctx.createRadialGradient(CX, CY, 0, CX, CY, S * 0.55);
    core.addColorStop(0, "rgba(255,150,205,0.09)");
    core.addColorStop(0.65, "rgba(200,70,160,0.045)");
    core.addColorStop(1, "rgba(120,20,90,0)");
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, W, H);

    /* 飘落的碎光 */
    for (var k2 = 0; k2 < dust.length; k2++){
      var dd = dust[k2];
      dd.y -= dd.v * 0.016;
      if (dd.y < -0.05){ dd.y = 1.05; dd.x = Math.random(); }
      var dx2 = (dd.x + Math.sin(t * 0.5 + dd.ph) * 0.02) * W;
      var dy2 = dd.y * H;
      var aa = 0.18 + 0.20 * (0.5 + 0.5 * Math.sin(t * 1.5 + dd.ph));
      ctx.fillStyle = "rgba(255,190,225," + aa.toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(dx2, dy2, dd.s, 0, 6.2832);
      ctx.fill();
    }

    ctx.globalCompositeOperation = "source-over";
  }

  window.addEventListener("resize", fit);
  fit();
  var running = true, frame = 0, last = 0;
  function loop(ts){ if (!running) return; if (!last || ts - last >= 30){ draw(ts); last = ts; } frame = requestAnimationFrame(loop); }
  frame = requestAnimationFrame(loop);
  return {
    stop: function(){ running = false; cancelAnimationFrame(frame); },
    restart: function(){ if (!running){ running = true; last = 0; frame = requestAnimationFrame(loop); } },
    destroy: function(){ running = false; cancelAnimationFrame(frame); window.removeEventListener("resize", fit); }
  };
};