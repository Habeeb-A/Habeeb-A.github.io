/* Small live visuals for the research pillars, plus generative project thumbnails. */
window.Viz = (() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const rgba = (hex, a) => {
    let h = hex.replace("#", "");
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const n = parseInt(h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };
  const MONO = "500 10px 'Geist Mono', monospace";
  let col = {};
  const readColors = () => { col = { text: css("--text"), faint: css("--faint"), muted: css("--muted"), ml: css("--ml"), robo: css("--robo"), neuro: css("--neuro"), bg: css("--bg-2") }; };

  /* ---------- stage + shared loop ---------- */
  const stages = [];
  function Stage(canvas, impl) {
    const s = { c: canvas, ctx: canvas.getContext("2d"), impl, visible: false, w: 0, h: 0, pointer: null };
    s.resize = () => {
      const r = canvas.getBoundingClientRect();
      const d = Math.min(devicePixelRatio || 1, 2);
      s.w = r.width; s.h = r.height;
      canvas.width = Math.round(r.width * d); canvas.height = Math.round(r.height * d);
      s.ctx.setTransform(d, 0, 0, d, 0, 0);
      impl.init && impl.init(s);
    };
    canvas.addEventListener("pointermove", (e) => { const r = canvas.getBoundingClientRect(); s.pointer = { x: e.clientX - r.left, y: e.clientY - r.top }; });
    canvas.addEventListener("pointerleave", () => { s.pointer = null; });
    new IntersectionObserver(([e]) => { s.visible = e.isIntersecting; }).observe(canvas);
    s.resize();
    stages.push(s);
    if (reduce) { for (let i = 0; i < 240; i++) impl.step(s, 1 / 60); impl.draw(s); }
    return s;
  }
  let last = performance.now(), t = 0;
  function loop(now) {
    const dt = Math.min(0.033, (now - last) / 1000); last = now; t += dt;
    for (const s of stages) if (s.visible) { s.impl.step(s, dt); s.impl.draw(s); }
    requestAnimationFrame(loop);
  }
  if (!reduce) requestAnimationFrame(loop);
  window.addEventListener("resize", () => { clearTimeout(window.__vr); window.__vr = setTimeout(() => stages.forEach((s) => s.resize()), 200); });
  document.addEventListener("themechange", () => { readColors(); stages.forEach((s) => { s.impl.init && s.impl.init(s); s.impl.draw(s); }); });

  /* ---------- ML: optimizers descending a loss landscape ---------- */
  const ML = () => {
    const f = (x, y) =>
      0.55 * (0.8 * x * x + 1.1 * y * y)
      - 0.95 * Math.exp(-((x - 0.55) ** 2 + (y + 0.25) ** 2) / 0.09)
      - 0.7 * Math.exp(-((x + 0.6) ** 2 + (y - 0.35) ** 2) / 0.14)
      - 0.4 * Math.exp(-((x + 0.05) ** 2 + (y + 0.6) ** 2) / 0.05)
      + 0.07 * Math.sin(5 * x) * Math.cos(4 * y);
    const grad = (x, y) => { const e = 1e-3; return [(f(x + e, y) - f(x - e, y)) / (2 * e), (f(x, y + e) - f(x, y - e)) / (2 * e)]; };
    let field = null, toPx, toDom, runners = [], acc = 0;
    const newRunner = (s, i) => {
      const a = Math.random() * Math.PI * 2;
      const span = toDom(s.w, s.h);
      return { x: Math.cos(a) * span[0] * 0.85, y: Math.sin(a) * span[1] * 0.85, vx: 0, vy: 0, trail: [], steps: 0, still: 0, fade: 1, hue: i };
    };
    return {
      init(s) {
        const sc = s.h / 2 / 1.05;
        toPx = (x, y) => [s.w / 2 + x * sc, s.h / 2 + y * sc];
        toDom = (px, py) => [(px - s.w / 2) / sc, (py - s.h / 2) / sc];
        // contour field
        const W = Math.max(1, Math.round(s.w)), H = Math.max(1, Math.round(s.h));
        const off = document.createElement("canvas"); off.width = W; off.height = H;
        const octx = off.getContext("2d");
        const img = octx.createImageData(W, H);
        const vals = new Float32Array(W * H);
        let mn = Infinity, mx = -Infinity;
        for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
          const [x, y] = toDom(px, py); const v = f(x, y);
          vals[py * W + px] = v; if (v < mn) mn = v; if (v > mx) mx = v;
        }
        const hex = col.ml.replace("#", ""); const n = parseInt(hex, 16);
        const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
        for (let i = 0; i < vals.length; i++) {
          const v = (vals[i] - mn) / (mx - mn);
          const band = v * 16, fr = band - Math.floor(band);
          const line = fr < 0.07 ? 0.42 * (1 - v * 0.6) : 0;
          const a = Math.max(line, (1 - v) ** 3 * 0.22);
          img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = a * 255;
        }
        octx.putImageData(img, 0, 0);
        field = off;
        runners = [0, 1, 2].map((i) => newRunner(s, i));
      },
      step(s, dt) {
        acc += dt;
        while (acc > 1 / 90) {
          acc -= 1 / 90;
          runners.forEach((r, i) => {
            if (r.fade < 1) { r.fade -= 0.02; if (r.fade <= 0) runners[i] = newRunner(s, i); return; }
            const [gx, gy] = grad(r.x, r.y);
            r.vx = 0.93 * r.vx - 0.0022 * gx; r.vy = 0.93 * r.vy - 0.0022 * gy;
            r.x += r.vx; r.y += r.vy; r.steps++;
            const p = toPx(r.x, r.y); r.trail.push(p); if (r.trail.length > 260) r.trail.shift();
            if (Math.hypot(r.vx, r.vy) < 0.0006) r.still++; else r.still = 0;
            if (r.still > 70 || r.steps > 900) r.fade = 0.99;
          });
        }
      },
      draw(s) {
        const c = s.ctx; c.clearRect(0, 0, s.w, s.h);
        if (field) c.drawImage(field, 0, 0, s.w, s.h);
        runners.forEach((r, i) => {
          const color = i === 0 ? col.ml : col.text;
          c.globalAlpha = Math.max(0, r.fade);
          c.strokeStyle = rgba(color, 0.85); c.lineWidth = 1.4; c.lineJoin = "round";
          c.beginPath(); r.trail.forEach((p, k) => (k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke();
          const p = r.trail[r.trail.length - 1];
          if (p) {
            c.fillStyle = color; c.beginPath(); c.arc(p[0], p[1], 3.2, 0, 7); c.fill();
            c.strokeStyle = rgba(color, 0.35); c.beginPath(); c.arc(p[0], p[1], 7, 0, 7); c.stroke();
          }
          c.globalAlpha = 1;
        });
        const r0 = runners[0];
        c.fillStyle = col.faint; c.font = MONO;
        c.fillText("SGD + MOMENTUM", 12, 18);
        c.fillStyle = col.muted;
        c.fillText(`step ${String(r0.steps).padStart(3, "0")}   loss ${f(r0.x, r0.y).toFixed(3)}`, 12, s.h - 12);
      },
    };
  };

  /* ---------- Robotics: 2-link arm solving inverse kinematics ---------- */
  const ROBO = () => {
    let a1 = -1.2, a2 = -1.2, trail = [], tt = 0, tgt = [0, 0];
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    return {
      init() {},
      step(s, dt) {
        tt += dt;
        const base = [s.w * 0.5, s.h * 0.86];
        const L1 = s.h * 0.4, L2 = s.h * 0.33;
        tgt = s.pointer ? [s.pointer.x, s.pointer.y]
          : [s.w * 0.5 + Math.sin(tt * 0.75) * s.w * 0.3, s.h * 0.42 + Math.sin(tt * 1.5) * s.h * 0.2];
        let dx = tgt[0] - base[0], dy = tgt[1] - base[1];
        let d = Math.hypot(dx, dy);
        const maxR = L1 + L2 - 1, minR = Math.abs(L1 - L2) + 1;
        if (d > maxR) { dx *= maxR / d; dy *= maxR / d; d = maxR; }
        if (d < minR) { dx *= minR / d; dy *= minR / d; d = minR; }
        const c2 = Math.max(-1, Math.min(1, (d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2)));
        const t2 = Math.acos(c2);
        const t1 = Math.atan2(dy, dx) - Math.atan2(L2 * Math.sin(t2), L1 + L2 * Math.cos(t2));
        const k = Math.min(1, dt * 5);
        a1 += wrap(t1 - a1) * k; a2 += wrap(t2 - a2) * k;
        const j1 = [base[0] + Math.cos(a1) * L1, base[1] + Math.sin(a1) * L1];
        const ee = [j1[0] + Math.cos(a1 + a2) * L2, j1[1] + Math.sin(a1 + a2) * L2];
        trail.push(ee); if (trail.length > 140) trail.shift();
        s._g = { base, j1, ee, L1, L2 };
      },
      draw(s) {
        const c = s.ctx; c.clearRect(0, 0, s.w, s.h);
        if (!s._g) return;
        const { base, j1, ee } = s._g;
        // grid
        c.fillStyle = rgba(col.text, 0.08);
        for (let x = 12; x < s.w; x += 18) for (let y = 12; y < s.h; y += 18) c.fillRect(x, y, 1, 1);
        // reach envelope
        c.strokeStyle = rgba(col.robo, 0.14); c.setLineDash([3, 5]);
        c.beginPath(); c.arc(base[0], base[1], s._g.L1 + s._g.L2, Math.PI, 2 * Math.PI); c.stroke(); c.setLineDash([]);
        // trail
        trail.forEach((p, i) => { c.fillStyle = rgba(col.robo, (i / trail.length) * 0.6); c.fillRect(p[0] - 0.8, p[1] - 0.8, 1.6, 1.6); });
        // target
        c.strokeStyle = rgba(col.text, 0.5); c.lineWidth = 1;
        c.beginPath(); c.moveTo(tgt[0] - 7, tgt[1]); c.lineTo(tgt[0] + 7, tgt[1]); c.moveTo(tgt[0], tgt[1] - 7); c.lineTo(tgt[0], tgt[1] + 7); c.stroke();
        c.beginPath(); c.arc(tgt[0], tgt[1], 4, 0, 7); c.stroke();
        // links
        const link = (p, q, w) => {
          c.lineCap = "round";
          c.strokeStyle = rgba(col.robo, 0.18); c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke();
          c.strokeStyle = col.robo; c.lineWidth = 1.6; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke();
        };
        link(base, j1, 14); link(j1, ee, 10);
        // base
        c.fillStyle = rgba(col.robo, 0.15); c.strokeStyle = col.robo; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(base[0] - 26, s.h); c.lineTo(base[0] - 14, base[1] + 4); c.lineTo(base[0] + 14, base[1] + 4); c.lineTo(base[0] + 26, s.h); c.fill(); c.stroke();
        // joints
        [base, j1].forEach((p) => { c.fillStyle = col.bg; c.beginPath(); c.arc(p[0], p[1], 6, 0, 7); c.fill(); c.strokeStyle = col.robo; c.stroke(); c.fillStyle = col.robo; c.beginPath(); c.arc(p[0], p[1], 2, 0, 7); c.fill(); });
        // gripper
        const ang = a1 + a2, open = 0.45;
        c.strokeStyle = col.robo; c.lineWidth = 1.8;
        [-1, 1].forEach((sg) => { c.beginPath(); c.moveTo(ee[0], ee[1]); c.lineTo(ee[0] + Math.cos(ang + sg * open) * 10, ee[1] + Math.sin(ang + sg * open) * 10); c.stroke(); });
        // labels
        c.fillStyle = col.faint; c.font = MONO;
        c.fillText(s.pointer ? "INVERSE KINEMATICS · TRACKING CURSOR" : "INVERSE KINEMATICS · 2-DOF", 12, 18);
        const deg = (r) => ((r * 180) / Math.PI).toFixed(1).padStart(6, " ");
        c.fillStyle = col.muted;
        c.fillText(`θ1 ${deg(wrap(a1))}°  θ2 ${deg(wrap(a2))}°`, 12, s.h - 12);
      },
    };
  };

  /* ---------- Neuro: scrolling spike raster with theta rhythm ---------- */
  const NEURO = () => {
    const N = 22, WIN = 4;
    let rows = [], tt = 0, rates = [];
    return {
      init() {
        if (!rows.length) {
          rows = Array.from({ length: N }, () => []);
          rates = Array.from({ length: N }, (_, i) => ({ base: 1.5 + Math.random() * 5, phase: (i / N) * 1.2 + Math.random() * 0.3, gain: 0.3 + Math.random() * 1.1 }));
          for (let i = 0; i < WIN * 60; i++) this.step(null, 1 / 60); // pre-fill the window
        }
      },
      step(s, dt) {
        tt += dt;
        const theta = (ph) => Math.max(0, Math.sin(2 * Math.PI * 1.1 * tt - ph));
        rows.forEach((r, i) => {
          const q = rates[i];
          const rate = q.base * 0.7 + q.gain * 14 * theta(q.phase) ** 4;
          if (Math.random() < rate * dt) r.push(tt);
          while (r.length && r[0] < tt - WIN) r.shift();
        });
      },
      draw(s) {
        const c = s.ctx; c.clearRect(0, 0, s.w, s.h);
        const top = 28, rasterH = s.h * 0.6, rowH = rasterH / N, x0 = 12, w = s.w - 24;
        const xOf = (ts) => x0 + w - ((tt - ts) / WIN) * w;
        // time grid
        c.fillStyle = rgba(col.text, 0.06);
        for (let k = 0; k <= WIN; k++) c.fillRect(x0 + (k / WIN) * w, top, 1, rasterH);
        // spikes
        rows.forEach((r, i) => {
          c.fillStyle = i < 3 ? col.neuro : rgba(col.text, 0.8);
          r.forEach((ts) => c.fillRect(xOf(ts), top + i * rowH + 1, 1.6, Math.max(1, rowH - 2)));
        });
        // population rate (binned)
        const bins = 80, counts = new Array(bins).fill(0);
        rows.forEach((r) => r.forEach((ts) => { const b = Math.floor(((tt - ts) / WIN) * bins); if (b >= 0 && b < bins) counts[bins - 1 - b]++; }));
        const sm = counts.map((_, i) => (counts[i - 1] || 0) * 0.25 + counts[i] * 0.5 + (counts[i + 1] || 0) * 0.25);
        const maxC = Math.max(4, ...sm);
        const baseY = s.h - 22, hh = s.h - top - rasterH - 40;
        c.beginPath(); c.moveTo(x0, baseY);
        sm.forEach((v, i) => c.lineTo(x0 + (i / (bins - 1)) * w, baseY - (v / maxC) * hh));
        c.lineTo(x0 + w, baseY); c.closePath();
        c.fillStyle = rgba(col.neuro, 0.16); c.fill();
        c.beginPath(); sm.forEach((v, i) => { const x = x0 + (i / (bins - 1)) * w, y = baseY - (v / maxC) * hh; i ? c.lineTo(x, y) : c.moveTo(x, y); });
        c.strokeStyle = col.neuro; c.lineWidth = 1.4; c.stroke();
        c.fillStyle = col.faint; c.font = MONO;
        c.fillText(`SPIKE RASTER · ${N} UNITS`, 12, 18);
        c.fillStyle = col.muted;
        c.fillText("population rate · θ ≈ 1.1 Hz", 12, s.h - 6);
      },
    };
  };

  const kinds = { ml: ML, robo: ROBO, neuro: NEURO };
  function mount(canvas, kind) { if (!col.text) readColors(); return Stage(canvas, kinds[kind]()); }

  /* ---------- generative project thumbnails (SVG) ---------- */
  function hash(str) { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let s = seed || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

  function thumb(p) {
    const kind = (p.tags && p.tags[0]) || "ml";
    const R = rng(hash(p.title));
    const W = 400, H = 225;
    const v = `var(--${kind})`;
    let body = "";
    const dots = () => { let d = ""; for (let x = 10; x < W; x += 16) for (let y = 10; y < H; y += 16) d += `<circle cx="${x}" cy="${y}" r=".7"/>`; return `<g style="fill:var(--text);opacity:.12">${d}</g>`; };

    if (kind === "ml") {
      const layers = [3 + Math.floor(R() * 2), 5 + Math.floor(R() * 2), 5 + Math.floor(R() * 2), 2 + Math.floor(R() * 2)];
      const pts = layers.map((n, li) => Array.from({ length: n }, (_, k) => [70 + li * ((W - 140) / (layers.length - 1)), H / 2 + (k - (n - 1) / 2) * 30]));
      let edges = "", hot = "";
      for (let li = 0; li < pts.length - 1; li++) for (const a of pts[li]) for (const b of pts[li + 1]) {
        const w = R();
        const line = `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`;
        if (w > 0.82) hot += line; else edges += line;
      }
      const nodes = pts.flat().map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.5"/>`).join("");
      body = `${dots()}<g style="stroke:var(--text);opacity:.14;stroke-width:1">${edges}</g><g style="stroke:${v};opacity:.85;stroke-width:1.4">${hot}</g><g style="fill:var(--bg-2);stroke:${v};stroke-width:1.5">${nodes}</g>`;
    } else if (kind === "robo") {
      const n = 5, wp = Array.from({ length: n }, (_, i) => [50 + i * ((W - 100) / (n - 1)), 40 + R() * (H - 80)]);
      let d = `M${wp[0][0]},${wp[0][1]}`;
      for (let i = 1; i < n; i++) { const a = wp[i - 1], b = wp[i], mx = (a[0] + b[0]) / 2; d += ` C${mx},${a[1]} ${mx},${b[1]} ${b[0]},${b[1]}`; }
      const marks = wp.map(([x, y], i) => i === 0 || i === n - 1 ? `<rect x="${x - 6}" y="${y - 6}" width="12" height="12" rx="2"/>` : `<circle cx="${x}" cy="${y}" r="4"/>`).join("");
      const ghost = Array.from({ length: 3 }, (_, g) => `<path d="${d}" transform="translate(0 ${(g + 1) * 9})" style="opacity:${0.25 - g * 0.07}"/>`).join("");
      body = `${dots()}<g style="fill:none;stroke:${v};stroke-width:1">${ghost}</g><path d="${d}" style="fill:none;stroke:${v};stroke-width:2;stroke-dasharray:6 5"/><g style="fill:var(--bg-2);stroke:${v};stroke-width:1.6">${marks}</g>`;
    } else {
      const lines = 6; let paths = "";
      for (let l = 0; l < lines; l++) {
        const y0 = 30 + l * ((H - 50) / (lines - 1));
        let d = `M0,${y0}`, x = 0;
        while (x < W) {
          x += 4 + R() * 6;
          if (R() < 0.06) { d += ` L${x},${y0 - 18 - R() * 8} L${x + 3},${y0 + 8} L${x + 7},${y0}`; x += 7; }
          else d += ` L${x},${y0 + (R() - 0.5) * 4}`;
        }
        paths += `<path d="${d}" style="opacity:${l % 2 ? 0.45 : 0.95}"/>`;
      }
      body = `${dots()}<g style="fill:none;stroke:${v};stroke-width:1.3;stroke-linejoin:round">${paths}</g>`;
    }
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${body}</svg>`;
  }

  return { mount, thumb };
})();
