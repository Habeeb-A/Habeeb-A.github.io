/* Hero: a live network of leaky integrate-and-fire neurons.
   Spikes travel along synapses as pulses; the cursor acts as a stimulating electrode. */
(() => {
  const canvas = document.getElementById("neural");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const traceC = document.getElementById("trace");
  const rasterC = document.getElementById("raster");
  const tctx = traceC && traceC.getContext("2d");
  const rctx = rasterC && rasterC.getContext("2d");
  const popRateEl = document.getElementById("pop-rate");
  const probeLabel = document.getElementById("probe-label");
  const simTimeEl = document.getElementById("sim-time");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const P = {
    tau: 0.55,          // membrane time constant (s)
    thresh: 1,
    refractory: 0.09,
    noiseRate: 0.8,    // background Poisson kicks per neuron per second
    noiseAmp: [0.35, 0.65],
    speed: 260,         // pulse speed (px/s)
    k: 3,               // outgoing synapses per neuron
    stimRadius: 140,
    stimGain: 5.5,
  };

  let W = 0, H = 0, DPR = 1;
  let neurons = [], synapses = [], out = [], pulses = [];
  let col = {};
  let t = 0, last = 0, running = false, visible = true;
  let probe = 0;
  const RASTER_UNITS = 32, RASTER_WIN = 4;
  let units = [];
  let spikesLog = []; // {t, u}
  const TRACE_N = 260;
  const trace = new Float32Array(TRACE_N);
  let traceHead = 0, traceAcc = 0;
  let spikeCountWin = []; // timestamps of all spikes (for population rate)
  const mouse = { x: -1e4, y: -1e4, inside: false };

  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    const g = (n) => cs.getPropertyValue(n).trim();
    col = { text: g("--text"), accent: g("--neuro"), faint: g("--faint"), line: g("--line-2"), ml: g("--ml"), robo: g("--robo"), bg: g("--bg") };
  }
  function rgba(hex, a) {
    let h = hex.replace("#", "");
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const n = parseInt(h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  function sizeCanvas(c, cx, w, h) {
    c.width = Math.round(w * DPR);
    c.height = Math.round(h * DPR);
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function build() {
    const r = canvas.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    sizeCanvas(canvas, ctx, W, H);
    if (traceC) { const tr = traceC.getBoundingClientRect(); sizeCanvas(traceC, tctx, tr.width, tr.height); }
    if (rasterC) { const rr = rasterC.getBoundingClientRect(); sizeCanvas(rasterC, rctx, rr.width, rr.height); }

    const count = Math.round(Math.max(45, Math.min(150, (W * H) / 11000)));
    const minD = Math.sqrt((W * H) / count) * 0.55;
    neurons = [];
    let tries = 0;
    while (neurons.length < count && tries < count * 60) {
      tries++;
      const x = 20 + Math.random() * (W - 40), y = 20 + Math.random() * (H - 40);
      if (neurons.every((n) => (n.bx - x) ** 2 + (n.by - y) ** 2 > minD * minD)) {
        neurons.push({
          bx: x, by: y, x, y,
          ph: Math.random() * Math.PI * 2, f: 0.15 + Math.random() * 0.25, amp: 3 + Math.random() * 6,
          v: Math.random() * 0.6, ref: 0, lastSpike: -10,
          size: 1.3 + Math.random() * 1.4,
        });
      }
    }
    // Synapses: k nearest neighbours, directed
    synapses = []; out = neurons.map(() => []);
    neurons.forEach((n, i) => {
      const d = neurons.map((m, j) => [j, (m.bx - n.bx) ** 2 + (m.by - n.by) ** 2]).filter((a) => a[0] !== i).sort((a, b) => a[1] - b[1]);
      for (let q = 0; q < P.k; q++) {
        const j = d[q][0];
        const s = { a: i, b: j, w: 0.34 + Math.random() * 0.34 };
        out[i].push(synapses.length);
        synapses.push(s);
      }
    });
    pulses = [];
    // Probe: a neuron near the right side, middle-ish (close to the readout panel)
    let best = 0, bestScore = Infinity;
    neurons.forEach((n, i) => {
      const score = Math.abs(n.bx - W * 0.72) + Math.abs(n.by - H * 0.42);
      if (score < bestScore) { bestScore = score; best = i; }
    });
    probe = best;
    if (probeLabel) probeLabel.textContent = "ch." + String(probe).padStart(2, "0");
    const nc = document.getElementById("n-count"); if (nc) nc.textContent = neurons.length;
    units = [];
    const idx = neurons.map((_, i) => i).sort(() => Math.random() - 0.5);
    units = idx.slice(0, Math.min(RASTER_UNITS, neurons.length));
    if (!units.includes(probe)) units[0] = probe;
    spikesLog = []; spikeCountWin = [];
    trace.fill(0);
  }

  function fire(i) {
    const n = neurons[i];
    n.v = 0; n.ref = P.refractory; n.lastSpike = t;
    for (const si of out[i]) {
      if (pulses.length < 900) pulses.push({ s: si, p: 0 });
    }
    const u = units.indexOf(i);
    if (u >= 0) spikesLog.push({ t, u });
    spikeCountWin.push(t);
    if (i === probe) traceSpike = true;
  }
  let traceSpike = false;

  function step(dt) {
    t += dt;
    // neuron dynamics
    for (let i = 0; i < neurons.length; i++) {
      const n = neurons[i];
      n.x = n.bx + Math.sin(t * n.f + n.ph) * n.amp;
      n.y = n.by + Math.cos(t * n.f * 0.8 + n.ph) * n.amp;
      if (n.ref > 0) { n.ref -= dt; n.v = 0; continue; }
      n.v -= (n.v / P.tau) * dt;
      if (Math.random() < P.noiseRate * dt) n.v += P.noiseAmp[0] + Math.random() * (P.noiseAmp[1] - P.noiseAmp[0]);
      if (mouse.inside) {
        const d = Math.hypot(n.x - mouse.x, n.y - mouse.y);
        if (d < P.stimRadius) n.v += (1 - d / P.stimRadius) ** 2 * P.stimGain * dt;
      }
      if (n.v >= P.thresh) fire(i);
    }
    // pulses
    for (let k = pulses.length - 1; k >= 0; k--) {
      const pu = pulses[k], s = synapses[pu.s];
      const a = neurons[s.a], b = neurons[s.b];
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      pu.p += (P.speed * dt) / len;
      if (pu.p >= 1) {
        const tgt = neurons[s.b];
        if (tgt.ref <= 0) tgt.v += s.w;
        pulses[k] = pulses[pulses.length - 1];
        pulses.pop();
      }
    }
    // record probe trace at ~65 Hz
    traceAcc += dt;
    if (traceAcc >= 1 / 65) {
      traceAcc = 0;
      trace[traceHead] = traceSpike ? 2.4 : neurons[probe].v;
      traceSpike = false;
      traceHead = (traceHead + 1) % TRACE_N;
    }
    // trim logs
    while (spikesLog.length && spikesLog[0].t < t - RASTER_WIN) spikesLog.shift();
    while (spikeCountWin.length && spikeCountWin[0] < t - 1) spikeCountWin.shift();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    // synapses
    ctx.lineWidth = 1;
    ctx.strokeStyle = rgba(col.text, 0.065);
    ctx.beginPath();
    for (const s of synapses) {
      const a = neurons[s.a], b = neurons[s.b];
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();

    // pulses
    ctx.lineCap = "round";
    for (const pu of pulses) {
      const s = synapses[pu.s];
      const a = neurons[s.a], b = neurons[s.b];
      const p0 = Math.max(0, pu.p - 0.18);
      const x0 = a.x + (b.x - a.x) * p0, y0 = a.y + (b.y - a.y) * p0;
      const x1 = a.x + (b.x - a.x) * pu.p, y1 = a.y + (b.y - a.y) * pu.p;
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, rgba(col.accent, 0));
      g.addColorStop(1, rgba(col.accent, 0.9));
      ctx.strokeStyle = g; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }

    // neurons
    for (let i = 0; i < neurons.length; i++) {
      const n = neurons[i];
      const since = t - n.lastSpike;
      if (since < 0.45) {
        const k = since / 0.45;
        ctx.strokeStyle = rgba(col.accent, (1 - k) * 0.7);
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(n.x, n.y, 3 + k * 22, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = rgba(col.accent, 1 - k * 0.6);
        ctx.beginPath(); ctx.arc(n.x, n.y, n.size + 1.6, 0, Math.PI * 2); ctx.fill();
      } else {
        const v = Math.max(0, Math.min(1, n.v));
        ctx.fillStyle = rgba(col.text, 0.22 + v * 0.55);
        ctx.beginPath(); ctx.arc(n.x, n.y, n.size + v * 1.4, 0, Math.PI * 2); ctx.fill();
      }
    }

    // probe marker
    const pr = neurons[probe];
    if (pr) {
      ctx.strokeStyle = rgba(col.text, 0.55);
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.arc(pr.x, pr.y, 11, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(pr.x + 11, pr.y - 11); ctx.lineTo(pr.x + 24, pr.y - 24); ctx.lineTo(pr.x + 60, pr.y - 24);
      ctx.stroke();
      ctx.fillStyle = rgba(col.text, 0.7);
      ctx.font = "500 10px 'Geist Mono', monospace";
      ctx.fillText("ch." + String(probe).padStart(2, "0") + " · Vm", pr.x + 64, pr.y - 21);
    }

    // electrode (cursor)
    if (mouse.inside) {
      ctx.strokeStyle = rgba(col.accent, 0.35);
      ctx.setLineDash([3, 5]);
      ctx.beginPath(); ctx.arc(mouse.x, mouse.y, P.stimRadius * 0.6, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = rgba(col.accent, 0.8);
      ctx.font = "500 10px 'Geist Mono', monospace";
      ctx.fillText("STIM", mouse.x + 10, mouse.y - 10);
    }

    drawTrace();
    drawRaster();
  }

  function drawTrace() {
    if (!tctx || !traceC.offsetParent) return;
    const w = traceC.clientWidth, h = traceC.clientHeight;
    tctx.clearRect(0, 0, w, h);
    // threshold line
    const yOf = (v) => h - 6 - (Math.min(v, 2.4) / 2.4) * (h - 12);
    tctx.strokeStyle = rgba(col.text, 0.15);
    tctx.setLineDash([2, 4]); tctx.lineWidth = 1;
    tctx.beginPath(); tctx.moveTo(0, yOf(1)); tctx.lineTo(w, yOf(1)); tctx.stroke();
    tctx.setLineDash([]);
    tctx.fillStyle = rgba(col.text, 0.35);
    tctx.font = "9px 'Geist Mono', monospace";
    tctx.fillText("θ", w - 9, yOf(1) - 3);
    // trace
    tctx.strokeStyle = col.accent; tctx.lineWidth = 1.3; tctx.lineJoin = "round";
    tctx.beginPath();
    for (let i = 0; i < TRACE_N; i++) {
      const v = trace[(traceHead + i) % TRACE_N];
      const x = (i / (TRACE_N - 1)) * w, y = yOf(v);
      i ? tctx.lineTo(x, y) : tctx.moveTo(x, y);
    }
    tctx.stroke();
  }

  function drawRaster() {
    if (!rctx || !rasterC.offsetParent) return;
    const w = rasterC.clientWidth, h = rasterC.clientHeight;
    rctx.clearRect(0, 0, w, h);
    const rowH = h / units.length;
    rctx.fillStyle = rgba(col.text, 0.05);
    for (let s = 1; s < RASTER_WIN; s++) rctx.fillRect(w - (s / RASTER_WIN) * w, 0, 1, h);
    for (const sp of spikesLog) {
      const x = w - ((t - sp.t) / RASTER_WIN) * w;
      const isProbe = units[sp.u] === probe;
      rctx.fillStyle = isProbe ? col.accent : rgba(col.text, 0.75);
      rctx.fillRect(x, sp.u * rowH, 1.5, Math.max(1.2, rowH - 0.6));
    }
    if (popRateEl) popRateEl.textContent = (spikeCountWin.length / Math.max(1, neurons.length)).toFixed(1) + " Hz";
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
    last = now;
    step(dt);
    draw();
    if (simTimeEl && (simTimeEl._t = (simTimeEl._t || 0) + dt) > 0.1) { simTimeEl._t = 0; simTimeEl.textContent = t.toFixed(1); }
    requestAnimationFrame(loop);
  }
  function start() {
    if (running || reduce) return;
    running = true; last = performance.now();
    requestAnimationFrame(loop);
  }
  function stop() { running = false; }

  // Events
  window.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    mouse.inside = e.pointerType !== "touch" && mouse.y >= 0 && mouse.y <= r.height && mouse.x >= 0 && mouse.x <= r.width;
  }, { passive: true });
  document.addEventListener("pointerleave", () => { mouse.inside = false; });
  canvas.closest(".hero").addEventListener("pointerdown", (e) => {
    if (e.target.closest("a,button")) return;
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    neurons.forEach((n) => {
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < 130) n.v += 1.25 * (1 - d / 160);
    });
  });

  let rw = 0;
  window.addEventListener("resize", () => {
    clearTimeout(window.__nr);
    window.__nr = setTimeout(() => {
      const w = canvas.getBoundingClientRect().width;
      if (Math.abs(w - rw) > 40) { rw = w; build(); if (reduce) warmStatic(); }
    }, 200);
  });
  document.addEventListener("themechange", () => { readColors(); if (!running) draw(); });
  document.addEventListener("visibilitychange", () => { document.hidden ? stop() : visible && start(); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible && !document.hidden ? start() : stop(); }).observe(canvas);

  function warmStatic() { for (let i = 0; i < 400; i++) step(1 / 60); draw(); }

  readColors();
  build();
  rw = W;
  // Warm up so the network is already alive on first paint
  for (let i = 0; i < 120; i++) step(1 / 60);
  draw();
  if (reduce) warmStatic(); else start();
})();
