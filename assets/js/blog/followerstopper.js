/* Figures for the article "Followerstopper Revisited".
   The controller, the nominal controller and the ring-road simulation
   mirror blog/code/followerstopper.py. Equation numbers refer to
   R. Bhadani, arXiv:2506.08036, 2025. */

(function () {
  "use strict";
  const F = window.BlogFigures;
  const { svg, html, LineChart } = F;

  /* Model ------------------------------------------------------------------ */

  const OMEGA = [4.5, 5.25, 6.0];
  const ALPHA = [1.5, 1.0, 0.5];
  const TABLE_1 = [
    [0, 126, null], [126, 222, 6.5], [222, 292, 7.0], [292, 347, 7.5],
    [347, 415, 8.0], [415, 463, 7.5], [463, Infinity, null],
  ];

  const boundary = (vrel, w, a) => w + Math.min(0, vrel) ** 2 / (2 * a);          // Eq. (10)

  // Eq. (8) with Eq. (9) and (10), as drawn in Figure 6.
  function controlLaw(xrel, vrel, vlead, r) {
    const v = Math.min(Math.max(vlead, 0), r);
    const d1 = boundary(vrel, OMEGA[0], ALPHA[0]);
    const d2 = boundary(vrel, OMEGA[1], ALPHA[1]);
    const d3 = boundary(vrel, OMEGA[2], ALPHA[2]);
    if (xrel <= d1) return { u: 0, set: 1 };
    if (xrel <= d2) return { u: v * (xrel - d1) / (d2 - d1), set: 2 };
    if (xrel <= d3) return { u: v + (r - v) * (xrel - d2) / (d3 - d2), set: 3 };
    return { u: r, set: 4 };
  }

  // FollowerStopper.m from Appendix A.1, including its 16 m cut-off.
  function followerStopper(r, dx, dv, vAV) {
    const dxMin = OMEGA[0], dxAct = OMEGA[2], dxMid = (dxMin + dxAct) / 2;
    const vLead = Math.max(vAV + dv, 0);
    const v = Math.min(r, vLead);
    dv = Math.min(dv, 0);
    const dx1 = dxMin + dv * dv / (2 * ALPHA[0]);
    const dx2 = dxMid + dv * dv / (2 * ALPHA[1]);
    const dx3 = dxAct + dv * dv / (2 * ALPHA[2]);
    let u = 0;
    if (dx1 < dx && dx <= dx2) u = v * (dx - dx1) / (dx2 - dx1);
    else if (dx2 < dx && dx <= dx3) u = v + (r - v) * (dx - dx2) / (dx3 - dx2);
    else if (dx > dx3) u = r;
    if (dx > 16) u = r;
    return u;
  }

  // smoothUpParams.m from Appendix A.2 (Algorithm 1).
  function nominal(maxAccel, maxDecel, dt) {
    const st = { y: 0 };
    st.step = (maxSpeed, vel) => {
      let y = st.y;
      if (y > maxSpeed + 1) y = Math.max(maxSpeed, y - Math.abs(maxDecel) * dt);
      else if (y < maxSpeed - 1) y = Math.min(maxSpeed, y + maxAccel * dt);
      else y = maxSpeed;
      if (y < 2 && maxSpeed > 2) y = 2;
      else if (y < 1 && maxSpeed > 1) y = 1;
      st.y = y;
      return Math.min(Math.max(y, vel - 1), vel + 2);
    };
    return st;
  }

  const RING = { n: 22, length: 260, car: 4.5, dt: 0.05, tEnd: 560, av: 0, every: 10 };
  const HUMAN = { alpha: 0.8, beta: 20, vMax: 12, lv: 4, h: 1.5, noise: 0.1 };
  const LOOP = { tau: 0.6, aMax: 1.5, bMax: 4 };

  const ov = (s, p) => p.vMax * (Math.tanh(s / p.lv - p.h) + Math.tanh(p.h)) / (1 + Math.tanh(p.h));

  function referenceAt(t) {
    for (const [a, b, r] of TABLE_1) if (t >= a && t < b) return r;
    return null;
  }

  function rng(seed) {
    let a = seed >>> 0, spare = null;
    const u = () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    u.normal = () => {
      if (spare !== null) { const s = spare; spare = null; return s; }
      let x, y, r2;
      do { x = 2 * u() - 1; y = 2 * u() - 1; r2 = x * x + y * y; } while (r2 >= 1 || r2 === 0);
      const f = Math.sqrt(-2 * Math.log(r2) / r2);
      spare = y * f;
      return x * f;
    };
    return u;
  }

  function simulate(seed) {
    const R = rng(seed), n = RING.n, L = RING.length, dt = RING.dt;
    const steps = Math.round(RING.tEnd / dt), frames = Math.floor(steps / RING.every) + 1;
    const x = new Float64Array(n), v = new Float64Array(n), acc = new Float64Array(n), gap = new Float64Array(n);
    const spacing = L / n;
    const v0 = ov(spacing - RING.car, HUMAN);
    for (let i = 0; i < n; i++) { x[i] = i * spacing + (R() * 0.2 - 0.1); v[i] = v0; }
    const nom = nominal(1.0, 1.5, dt);
    const out = {
      t: new Float64Array(frames), x: new Float64Array(frames * n), v: new Float64Array(frames * n),
      gap: new Float64Array(frames), dv: new Float64Array(frames), ref: new Float64Array(frames), u: new Float64Array(frames),
    };
    let f = 0;
    const av = RING.av;
    for (let k = 0; k <= steps; k++) {
      const t = k * dt;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        let s = x[j] - x[i];
        s = ((s % L) + L) % L - RING.car;
        gap[i] = s;
        const g = Math.max(s, 0.5);
        acc[i] = HUMAN.alpha * (ov(g, HUMAN) - v[i]) + HUMAN.beta * (v[j] - v[i]) / (g * g) + HUMAN.noise * R.normal();
      }
      const ref = referenceAt(t);
      let u = NaN;
      if (ref !== null) {
        const dv = v[(av + 1) % n] - v[av];
        const r = nom.step(ref, v[av]);
        u = followerStopper(r, gap[av], dv, v[av]);
        acc[av] = Math.min(Math.max((u - v[av]) / LOOP.tau, -LOOP.bMax), LOOP.aMax);
      } else nom.y = 0;
      if (k % RING.every === 0) {
        out.t[f] = t;
        for (let i = 0; i < n; i++) { out.x[f * n + i] = x[i]; out.v[f * n + i] = v[i]; }
        out.gap[f] = gap[av];
        out.dv[f] = v[(av + 1) % n] - v[av];
        out.ref[f] = ref === null ? 0 : ref;
        out.u[f] = u;
        f++;
      }
      for (let i = 0; i < n; i++) {
        const vn = Math.max(v[i] + acc[i] * dt, 0);
        x[i] += 0.5 * (v[i] + vn) * dt;
        v[i] = vn;
      }
    }
    out.frames = f;
    return out;
  }

  function spread(sim, t0, t1) {
    const n = RING.n;
    let sum = 0, count = 0;
    for (let f = 0; f < sim.frames; f++) {
      if (sim.t[f] < t0 || sim.t[f] >= t1) continue;
      let m = 0, q = 0;
      for (let i = 0; i < n; i++) m += sim.v[f * n + i];
      m /= n;
      for (let i = 0; i < n; i++) q += (sim.v[f * n + i] - m) ** 2;
      sum += Math.sqrt(q / n); count++;
    }
    return sum / count;
  }

  window.FSModel = { OMEGA, ALPHA, TABLE_1, boundary, controlLaw, followerStopper, nominal, simulate, spread, RING, HUMAN };

  /* Shared drawing helpers -------------------------------------------------- */

  function diagram(mount, height, draw, aria) {
    const box = html("div", { class: "dg" }, mount);
    const s = svg("svg", { role: "img", "aria-label": aria }, box);
    let lastW = 0;
    const api = { s, W: 0, H: 0, redraw() { lastW = 0; render(); } };
    function render() {
      const W = Math.round(box.clientWidth);
      if (!W || W === lastW) return;
      lastW = W;
      const H = typeof height === "function" ? height(W) : height;
      api.W = W; api.H = H;
      while (s.firstChild) s.removeChild(s.firstChild);
      s.setAttribute("viewBox", `0 0 ${W} ${H}`);
      s.setAttribute("width", W);
      s.setAttribute("height", H);
      draw(s, W, H);
    }
    new ResizeObserver(render).observe(box);
    return api;
  }

  function text(parent, x, y, str, cls, anchor) {
    const t = svg("text", { x, y, class: cls || "", "text-anchor": anchor || "middle" }, parent);
    t.textContent = str;
    return t;
  }

  function arrow(parent, x1, y1, x2, y2, cls) {
    svg("line", { x1, y1, x2, y2, class: cls || "ln" }, parent);
    const a = Math.atan2(y2 - y1, x2 - x1), L = 7, w = 3.8;
    const p = [[x2, y2], [x2 - L * Math.cos(a) + w * Math.sin(a), y2 - L * Math.sin(a) - w * Math.cos(a)],
      [x2 - L * Math.cos(a) - w * Math.sin(a), y2 - L * Math.sin(a) + w * Math.cos(a)]];
    svg("polygon", { points: p.map(q => q.join(",")).join(" "), class: "fill-ink" }, parent);
  }

  // A car seen from the side, nose to the right. Its length is len pixels.
  function car(parent, x, yBase, len, cls, sensor) {
    const g = svg("g", { class: "car " + (cls || "") }, parent);
    const h = len * 0.26, r = len * 0.085;
    svg("path", { d: `M${x} ${yBase - r} V${yBase - h * 0.62} L${x + len * 0.2} ${yBase - h * 0.66} L${x + len * 0.34} ${yBase - h} H${x + len * 0.7} L${x + len * 0.84} ${yBase - h * 0.64} L${x + len} ${yBase - h * 0.56} V${yBase - r} Z`, class: "body" }, g);
    svg("path", { d: `M${x + len * 0.37} ${yBase - h * 0.92} H${x + len * 0.52} V${yBase - h * 0.66} H${x + len * 0.27} Z M${x + len * 0.55} ${yBase - h * 0.92} H${x + len * 0.68} L${x + len * 0.79} ${yBase - h * 0.66} H${x + len * 0.55} Z`, class: "glass" }, g);
    for (const cx of [x + len * 0.22, x + len * 0.78]) svg("circle", { cx, cy: yBase - r, r, class: "wheel" }, g);
    if (sensor) svg("rect", { x: x + len * 0.45, y: yBase - h - len * 0.07, width: len * 0.12, height: len * 0.07, class: "sensor" }, g);
    return g;
  }

  /* Figure 1: three vehicles ------------------------------------------------- */

  F.add("fs-cars", mount => {
    diagram(mount, W => (W < 460 ? 150 : 170), (s, W, H) => {
      const road = H - 44;
      svg("rect", { x: 0, y: road, width: W, height: 26, class: "road" }, s);
      for (let x = 10; x < W; x += 34) svg("rect", { x, y: road + 12, width: 16, height: 2, class: "lane" }, s);
      const len = Math.min(140, W * 0.22), gapPx = (W - 3 * len) / 4;
      const xs = [gapPx, 2 * gapPx + len, 3 * gapPx + 2 * len];
      car(s, xs[0], road + 2, len, "human");
      car(s, xs[1], road + 2, len, "av", true);
      car(s, xs[2], road + 2, len, "human");
      const narrow = W < 460;
      text(s, xs[0] + len / 2, 22, narrow ? "Human" : "Human-driven", "lbl");
      text(s, xs[1] + len / 2, 22, narrow ? "Ego (AV)" : "Ego vehicle (AV)", "lbl");
      text(s, xs[2] + len / 2, 22, narrow ? "Lead" : "Lead vehicle", "lbl");
      text(s, xs[2] + len / 2, 38, "human-driven", "cap");
      text(s, xs[1] + len / 2, 38, "Lagrangian control", "cap");
      text(s, xs[0] + len / 2, 38, "follower", "cap");
      // gap between ego and lead
      const y = road + 36, a = xs[1] + len, b = xs[2];
      svg("line", { x1: a, x2: b, y1: y, y2: y, class: "ln" }, s);
      svg("line", { x1: a, x2: a, y1: y - 5, y2: y + 5, class: "ln" }, s);
      svg("line", { x1: b, x2: b, y1: y - 5, y2: y + 5, class: "ln" }, s);
      const t = svg("text", { x: (a + b) / 2, y: y - 6, class: "m", "text-anchor": "middle" }, s);
      t.textContent = "x"; const sub = svg("tspan", { dy: "0.3em", "font-size": "0.72em" }, t); sub.textContent = "rel";
      arrow(s, W - 40, 58, W - 8, 58);
      text(s, W - 46, 62, "travel", "cap", "end");
    }, "An automated ego vehicle follows a human-driven lead vehicle and is followed by another human-driven vehicle. The relative distance x_rel is the gap from the ego vehicle to the lead vehicle.");
  });

  /* Figure 2: three classes of phase portrait ---------------------------------- */

  F.add("fs-classes", mount => {
    const grid = html("div", { class: "chart-trio" }, mount);
    const vr = F.linspace(-10, 10, 201);
    const base = (title) => ({
      title, aspect: 1, minH: 200, maxH: 300, legend: false, readout: false,
      x: { type: "linear", min: -10, max: 10, label: "v_{rel}", ticks: [-10, -5, 0, 5, 10] },
      y: { type: "linear", min: -15, max: 15, label: "x_{rel}", ticks: [-15, -10, -5, 0, 5, 10, 15] },
      margin: { l: 40, r: 8 },
    });
    const c1 = new LineChart(html("div", null, grid), base("Constant relative velocity"));
    c1.setSeries([-6, -3, 0, 3, 6].map((c, i) => ({ key: "c" + i, label: "", cls: i % 2 ? "s3" : "s1", points: [[c, -15], [c, 15]] })));
    const c2 = new LineChart(html("div", null, grid), base("Linear relationship (spring-like)"));
    c2.setSeries([-2, -1, -0.5, 0.5, 1, 2].map((k, i) => ({ key: "k" + i, label: "", cls: k < 0 ? "s3" : "s1", points: vr.map(v => [v, v / k]) })));
    const c3 = new LineChart(html("div", null, grid), base("Constant acceleration"));
    c3.setSeries([-1, -0.5, -0.25, 0.25, 0.5, 1].map((a, i) => ({ key: "a" + i, label: "", cls: a < 0 ? "s3" : "s1", dash: a < 0, points: vr.map(v => [v, v * v / (2 * a)]) })));
  });

  /* Figure 3: Eq. (6) with an animated pair of cars -------------------------- */

  const ALPHAS = [-2, -1, -0.5, 0.5, 1, 2];
  const ALPHA_CLS = { "-2": "s3 thin", "-1": "s3 thin", "-0.5": "s3 thin", "0.5": "s1 thin", "1": "s1 thin", "2": "s1 thin" };

  function phaseChart(host, law, opt) {
    const vr = F.linspace(-10, 10, 241);
    const omega = 5;
    const chart = new LineChart(host, Object.assign({
      aspect: 0.75, minH: 260, maxH: 420, legend: true, readout: false,
      x: { type: "linear", min: -10, max: 10, label: "Relative velocity, v_{rel} (m/s)", ticks: [-10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10] },
      y: { type: "linear", min: -5, max: 25, label: "Relative distance, x_{rel} (m)", ticks: [-5, 0, 5, 10, 15, 20, 25] },
      under(g, c) {
        svg("rect", { x: c.m.l, y: c.y(0), width: c.W - c.m.l - c.m.r, height: c.y(-5) - c.y(0), class: "zone" }, g);
        text(g, c.x(-9.6), c.y(-3), "Collision risk zone", "zone-label", "start");
        svg("line", { x1: c.m.l, x2: c.W - c.m.r, y1: c.y(omega), y2: c.y(omega), class: "ref-dash" }, g);
        text(g, c.x(9.7), c.y(omega) - 5, "\u03c9 = 5", "cap", "end");
      },
    }, opt || {}));
    chart.setSeries(ALPHAS.map(a => ({ key: String(a), label: `\u03b1 = ${String(a).replace("-", F.MINUS)}`, cls: ALPHA_CLS[a], dash: a < 0,
      points: vr.map(v => [v, law(v, a)]) })));
    return chart;
  }

  F.add("fs-phase", mount => {
    const state = { a: 1, t: 0, hold: 0 };
    const controls = html("div", { class: "fig-controls" }, mount);
    const strip = diagram(mount, W => (W < 460 ? 96 : 110), drawStrip, "Two cars on a road. The gap between them follows the selected phase-space curve.");
    const status = html("p", { class: "fig-status" }, mount);
    const chartEl = html("div", null, mount);
    const law = (v, a) => 5 + v * v / (2 * a);
    let scroll = 0;

    // Point on the curve at time t of the run, with its start and end.
    function run(a) {
      const span = a > 0 ? Math.sqrt(2 * a * 20) : Math.sqrt(2 * -a * 10);
      const v0 = a > 0 ? -span : span;
      return { v0, T: 2 * span / Math.abs(a) };
    }
    function point() {
      const { v0 } = run(state.a);
      const vrel = v0 + state.a * state.t;
      return [vrel, law(vrel, state.a)];
    }

    const chart = phaseChart(chartEl, law, {
      extra(g, c) {
        // Quiver of (d v_rel / dt, d x_rel / dt) = (alpha, v_rel) for the chosen alpha
        const a = state.a;
        for (let vx = -9; vx <= 9; vx += 2) for (let xy = -3; xy <= 23; xy += 4) {
          const dx = a, dy = vx;
          const px = c.x(vx), py = c.y(xy);
          const sx = dx * (c.x(1) - c.x(0)), sy = dy * (c.y(1) - c.y(0));
          const len = Math.hypot(sx, sy) || 1, L = 11;
          const ex = px + sx / len * L, ey = py + sy / len * L;
          svg("line", { x1: px, y1: py, x2: ex, y2: ey, class: "quiver" }, g);
          const ang = Math.atan2(ey - py, ex - px);
          svg("polygon", { points: `${ex},${ey} ${ex - 4 * Math.cos(ang) + 2.2 * Math.sin(ang)},${ey - 4 * Math.sin(ang) - 2.2 * Math.cos(ang)} ${ex - 4 * Math.cos(ang) - 2.2 * Math.sin(ang)},${ey - 4 * Math.sin(ang) + 2.2 * Math.cos(ang)}`, class: "quiver-head" }, g);
        }
        // Highlight the chosen curve and the moving point
        const vr = F.linspace(-10, 10, 241);
        let d = "";
        vr.forEach((v, i) => { const y = law(v, a); d += (i ? "L" : "M") + c.x(v).toFixed(1) + " " + Math.max(-1e4, Math.min(1e4, c.y(y))).toFixed(1); });
        svg("path", { d, class: "s strong-curve " + (a > 0 ? "s1" : "s3") }, g);
        const [pv, px] = point();
        svg("circle", { cx: c.x(pv), cy: c.y(px), r: 6, class: "dot-av" }, g);
      }
    });

    function drawStrip(s, W, H) {
      const road = H - 30;
      svg("rect", { x: 0, y: road, width: W, height: 22, class: "road" }, s);
      const off = ((scroll % 30) + 30) % 30;
      for (let x = -30 + off; x < W; x += 30) svg("rect", { x: W - x, y: road + 10, width: 14, height: 2, class: "lane" }, s);
      const [vrel, xrel] = point();
      const len = Math.min(70, W * 0.13), egoX = W * 0.12;
      const pxPerM = (W * 0.86 - egoX - 2 * len) / 25;
      const leadX = egoX + len + xrel * pxPerM;
      car(s, egoX, road + 2, len, "av", true);
      car(s, leadX, road + 2, len, xrel < 0 ? "human crash" : "human");
      const y = road - len * 0.36 - 12;
      if (xrel > 0) {
        svg("line", { x1: egoX + len, x2: leadX, y1: y, y2: y, class: "ln" }, s);
        svg("line", { x1: egoX + len, x2: egoX + len, y1: y - 4, y2: y + 4, class: "ln" }, s);
        svg("line", { x1: leadX, x2: leadX, y1: y - 4, y2: y + 4, class: "ln" }, s);
      }
      text(s, egoX + len / 2, 16, "Ego", "cap");
      text(s, Math.min(W - 30, leadX + len / 2), 16, "Lead", "cap");
    }

    function update() {
      const [vrel, xrel] = point();
      chart.render();
      strip.redraw();
      status.innerHTML = `<b>\u03b1 = ${String(state.a).replace("-", F.MINUS)} m/s\u00b2</b> <span>v<sub>rel</sub> = ${F.fmt(vrel, 2)} m/s</span> <span>x<sub>rel</sub> = ${F.fmt(xrel, 2)} m</span>` +
        (xrel < 0 ? ' <span class="warn">collision</span>' : "");
    }

    F.segmented(controls, "Relative acceleration", ALPHAS.map(a => ({ value: a, label: `\u03b1 = ${String(a).replace("-", F.MINUS)}` })), state.a, v => {
      state.a = v; state.t = 0; state.hold = 0; update();
    });
    const play = F.playButton(controls, () => anim.toggle());
    const anim = F.animator(mount, dt => {
      const { T } = run(state.a);
      if (state.t >= T) {
        state.hold += dt;
        if (state.hold > 1.2) { state.t = 0; state.hold = 0; }
      } else state.t = Math.min(T, state.t + dt * 1.6);
      scroll += dt * 1.6 * 8 * 4;
      update();
      return true;
    }, play);
    update();
    anim.autoplay();
  });

  /* Figure 4: Eq. (7) --------------------------------------------------------- */

  F.add("fs-eq7", mount => {
    phaseChart(mount, (v, a) => 5 + Math.min(0, v) ** 2 / (2 * a));
  });

  /* Figure 5: block diagram ---------------------------------------------------- */

  F.add("fs-block", mount => {
    diagram(mount, W => (W < 460 ? 300 : 270), (s, W, H) => {
      const narrow = W < 460;
      const bw = Math.max(104, Math.min(160, W * 0.28)), bh = 44;
      const colL = narrow ? 8 : W * 0.12, colR = W - bw - (narrow ? 8 : W * 0.08);
      const y1 = 44, y2 = 140, y3 = H - 56;
      const box = (x, y, lines, cls) => {
        svg("rect", { x, y, width: bw, height: bh, class: "box " + (cls || "") }, s);
        lines.forEach((l, i) => text(s, x + bw / 2, y + bh / 2 + 5 - (lines.length - 1) * 7.5 + i * 15, l, "lbl"));
      };
      box(colL, y1, ["Nominal", "controller"], "fill-wash");
      box(colL, y2, ["Followerstopper"], "strong");
      box(colR, y2, ["AV + sensors"], "av-box");
      box((colL + colR) / 2, y3, ["Estimator"]);
      // input
      arrow(s, colL + bw / 2, 8, colL + bw / 2, y1 - 1);
      text(s, colL + bw / 2 + 8, 20, "Input", "cap", "start");
      const vm = svg("text", { x: colL + bw / 2 + 8, y: 34, class: "m", "text-anchor": "start" }, s);
      vm.textContent = "v"; svg("tspan", { dy: "0.3em", "font-size": "0.72em" }, vm).textContent = "max";
      // reference
      arrow(s, colL + bw / 2, y1 + bh, colL + bw / 2, y2 - 1);
      text(s, colL + bw / 2 + 8, (y1 + bh + y2) / 2 + 4, "Reference, r", "cap", "start");
      // control input
      arrow(s, colL + bw, y2 + bh / 2, colR - 1, y2 + bh / 2);
      const ci = svg("text", { x: (colL + bw + colR) / 2, y: y2 + bh / 2 - 8, class: "m", "text-anchor": "middle" }, s);
      ci.textContent = "v"; svg("tspan", { dy: "0.3em", "font-size": "0.72em" }, ci).textContent = "cmd";
      // AV to estimator
      const ex = (colL + colR) / 2, ey = y3 + bh / 2;
      svg("path", { d: `M${colR + bw / 2} ${y2 + bh} V${ey} H${ex + bw + 1}`, class: "ln" }, s);
      arrow(s, ex + bw + 12, ey, ex + bw + 1, ey);
      text(s, colR + bw / 2 + 6, y2 + bh + 22, "sensor data", "cap", "start");
      // estimator back to followerstopper and the nominal controller
      svg("path", { d: `M${ex} ${ey} H${colL + bw / 2}`, class: "ln" }, s);
      arrow(s, colL + bw / 2, ey, colL + bw / 2, y2 + bh + 1);
      const fb = svg("text", { x: colL + bw / 2 + 8, y: y2 + bh + 22, class: "m", "text-anchor": "start" }, s);
      fb.textContent = "x"; svg("tspan", { dy: "0.3em", "font-size": "0.72em" }, fb).textContent = "rel";
      svg("tspan", { dy: "-0.3em" }, fb).textContent = ", v";
      svg("tspan", { dy: "0.3em", "font-size": "0.72em" }, fb).textContent = "rel";
      svg("tspan", { dy: "-0.3em" }, fb).textContent = ", v";
      svg("tspan", { dy: "0.3em", "font-size": "0.72em" }, fb).textContent = "lead";
      svg("path", { d: `M${colL} ${ey} H${Math.max(2, colL - (narrow ? 0 : 22))} V${y1 + bh / 2}`, class: "ln" + (narrow ? " hidden" : "") }, s);
      if (!narrow) {
        arrow(s, colL - 22, y1 + bh / 2, colL - 1, y1 + bh / 2);
        const va = svg("text", { x: colL - 26, y: (y1 + ey) / 2, class: "m", "text-anchor": "end" }, s);
        va.textContent = "v"; svg("tspan", { dy: "0.3em", "font-size": "0.72em" }, va).textContent = "AV";
      }
    }, "Block diagram: an input speed goes to the nominal controller, which gives the reference r to Followerstopper. Followerstopper sends the commanded velocity to the AV. An estimator turns sensor data into the relative distance, relative velocity and lead velocity fed back to the controllers.");
  });

  /* Figure 6: switching regions, with the commanded velocity ------------------ */

  F.add("fs-switch", mount => {
    const state = { r: 7.5, vlead: 6 };
    const controls = html("div", { class: "fig-controls" }, mount);
    const vr = F.linspace(-10, 10, 241);
    const chart = new LineChart(html("div", null, mount), {
      aspect: 0.72, minH: 260, maxH: 420, legend: true, readoutMode: "point",
      x: { type: "linear", min: -10, max: 10, label: "Relative velocity, v_{rel} (m/s)", ticks: [-10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10] },
      y: { type: "linear", min: 0, max: 25, label: "Relative distance, x_{rel} (m)", ticks: [0, 5, 10, 15, 20, 25] },
      readoutHint: "Point at the plane to read the region and the commanded velocity.",
      readout(x, y) {
        const { u, set } = controlLaw(y, x, state.vlead, state.r);
        return `Relative velocity ${F.fmt(x, 2)} m/s, gap ${F.fmt(y, 2)} m: set S${set}, command ${F.fmt(u, 2)} m/s`;
      },
      paint(ctx, c) {
        const sig = F.cssVar("--signal");
        const x0 = c.m.l, x1 = c.W - c.m.r, y0 = c.m.t, y1 = c.H - c.m.b;
        const step = 3;
        ctx.fillStyle = sig;
        for (let px = x0; px < x1; px += step) {
          const v = c.x.invert(px + step / 2);
          for (let py = y0; py < y1; py += step) {
            const xr = c.y.invert(py + step / 2);
            const { u } = controlLaw(xr, v, state.vlead, state.r);
            const a = 0.4 * (1 - u / state.r);
            if (a <= 0.005) continue;
            ctx.globalAlpha = a;
            ctx.fillRect(px, py, step, step);
          }
        }
        ctx.globalAlpha = 1;
      },
      extra(g, c) {
        const lab = (set, v, xr) => {
          const t = svg("text", { x: c.x(v), y: c.y(xr), class: "set-label", "text-anchor": "middle" }, g);
          t.textContent = "S"; svg("tspan", { dy: "0.3em", "font-size": "0.72em" }, t).textContent = set;
        };
        lab("1", 4, 2.2); lab("4", 4, 14);
        lab("2", -5.4, 16.5); lab("3", -4.6, 24);
      }
    });
    function update() {
      chart.setSeries(OMEGA.map((w, i) => ({ key: "d" + i, label: `d${i + 1}: \u03c9 = ${w}, \u03b1 = ${ALPHA[i]}`, cls: ["s3", "s4", "s1"][i],
        points: vr.map(v => [v, boundary(v, w, ALPHA[i])]) })));
    }
    F.slider(controls, "Reference, <i>r</i>", { min: 1, max: 12, step: 0.5, value: state.r, format: v => v.toFixed(1) + " m/s" }, v => { state.r = v; update(); });
    F.slider(controls, "Lead speed, <i>v</i><sub>lead</sub>", { min: 0, max: 12, step: 0.5, value: state.vlead, format: v => v.toFixed(1) + " m/s" }, v => { state.vlead = v; update(); });
    update();
  });

  /* Simulation: ring road with the schedule of Table 1 ------------------------- */

  F.add("fs-sim", mount => {
    const n = RING.n, L = RING.length;
    let sim = simulate(7);
    const state = { t: 0, speed: 20, tsDrawn: -1, seed: 7 };

    const controls = html("div", { class: "fig-controls" }, mount);
    const top = html("div", { class: "sim-top" }, mount);
    const ringBox = html("div", { class: "sim-ring" }, top);
    const phaseBox = html("div", { class: "sim-phase" }, top);
    const tsBox = html("div", { class: "sim-ts" }, mount);

    // Speed colours come from five CSS stops, --ts-0 for a stop to --ts-4
    // for free flow. Jams read dark on the light theme and bright on the dark.
    let ramp = [];
    function readColours() {
      const parse = c => {
        const m = c.match(/^#([0-9a-f]{6})$/i);
        return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : [128, 128, 128];
      };
      const stops = [0, 1, 2, 3, 4].map(k => parse(F.cssVar("--ts-" + k)));
      ramp = [];
      for (let k = 0; k <= 24; k++) {
        const s = k / 24 * 4, i = Math.min(3, Math.floor(s)), f = s - i;
        ramp.push(`rgb(${[0, 1, 2].map(j => Math.round(stops[i][j] + (stops[i + 1][j] - stops[i][j]) * f)).join(",")})`);
      }
    }
    const speedColour = v => ramp[Math.max(0, Math.min(24, Math.round(v / 11 * 24)))];
    readColours();

    /* ring view */
    const ringSvg = svg("svg", { viewBox: "-130 -130 260 260", role: "img", "aria-label": "Vehicles on the ring road, coloured by speed. The automated vehicle is outlined." }, ringBox);
    svg("circle", { cx: 0, cy: 0, r: 100, class: "track" }, ringSvg);
    svg("circle", { cx: 0, cy: 0, r: 100, class: "track-line" }, ringSvg);
    const cars = [];
    for (let i = 0; i < n; i++) {
      const g = svg("g", null, ringSvg);
      const rect = svg("rect", { x: -3.2, y: -5.6, width: 6.4, height: 11.2, class: i === RING.av ? "ring-av" : "ring-car" }, g);
      cars.push({ g, rect });
    }
    const centreT = svg("text", { x: 0, y: -14, class: "ring-time", "text-anchor": "middle" }, ringSvg);
    const centreMode = svg("text", { x: 0, y: 8, class: "ring-mode", "text-anchor": "middle" }, ringSvg);
    const centreSpread = svg("text", { x: 0, y: 26, class: "ring-mode", "text-anchor": "middle" }, ringSvg);

    /* phase view */
    const vr = F.linspace(-10, 10, 201);
    const phase = new LineChart(phaseBox, {
      aspect: 0.86, minH: 230, maxH: 360, legend: false, readout: false,
      title: "Phase space of the AV, last 40 s",
      x: { type: "linear", min: -10, max: 10, label: "v_{rel} (m/s)", ticks: [-10, -5, 0, 5, 10] },
      y: { type: "linear", min: -5, max: 30, label: "x_{rel} (m)", ticks: [0, 10, 20, 30] },
      margin: { l: 44, r: 8 },
      under(g, c) { svg("rect", { x: c.m.l, y: c.y(0), width: c.W - c.m.l - c.m.r, height: c.y(-5) - c.y(0), class: "zone" }, g); },
      extra(g, c) {
        const f1 = frameAt(state.t), f0 = Math.max(0, f1 - 80);
        let prev = null;
        for (let f = f0; f <= f1; f++) {
          const p = [c.x(Math.max(-10.5, Math.min(10.5, sim.dv[f]))), c.y(Math.max(-5.5, Math.min(31, sim.gap[f])))];
          if (prev) svg("line", { x1: prev[0], y1: prev[1], x2: p[0], y2: p[1], class: "trace", style: `opacity:${(0.15 + 0.85 * (f - f0) / (f1 - f0 + 1)).toFixed(2)}` }, g);
          prev = p;
        }
        if (prev) svg("circle", { cx: prev[0], cy: prev[1], r: 4.5, class: "dot-av" }, g);
      }
    });
    phase.setSeries(OMEGA.map((w, i) => ({ key: "d" + i, label: "", cls: ["s3", "s4", "s1"][i] + " thin", points: vr.map(v => [v, boundary(v, w, ALPHA[i])]) })));

    /* time-space view */
    const ts = new LineChart(tsBox, {
      aspect: 0.36, minH: 220, maxH: 340, legend: false, readout: false,
      title: "Time-space diagram, coloured by speed",
      x: { type: "linear", min: 0, max: RING.tEnd, label: "Time (s)" },
      y: { type: "linear", min: 0, max: L, label: "Position (m)", ticks: [0, 50, 100, 150, 200, 250] },
      margin: { t: 26 },
      paint(ctx, c) { paintTS(ctx, c); },
      extra(g, c) {
        for (const [a, , r] of TABLE_1.slice(1)) {
          svg("line", { x1: c.x(a), x2: c.x(a), y1: c.m.t - 16, y2: c.H - c.m.b, class: "sched" }, g.parentNode);
          const t = svg("text", { x: c.x(a) + 3, y: c.m.t - 6, class: "sched-label", "text-anchor": "start" }, g.parentNode);
          t.textContent = r === null ? "off" : r.toFixed(1);
        }
        svg("line", { x1: c.x(state.t), x2: c.x(state.t), y1: c.m.t, y2: c.H - c.m.b, class: "cursor" }, g);
      }
    });
    const legend = html("div", { class: "speed-legend" }, mount);

    function paintTS(ctx, c) {
      const fEnd = frameAt(state.t);
      const bins = new Map();
      for (let i = 0; i < n; i++) {
        if (i === RING.av) continue;
        for (let f = 1; f <= fEnd; f++) {
          const a = ((sim.x[(f - 1) * n + i] % L) + L) % L, b = ((sim.x[f * n + i] % L) + L) % L;
          if (b < a) continue;
          const col = speedColour(sim.v[f * n + i]);
          let p = bins.get(col);
          if (!p) { p = new Path2D(); bins.set(col, p); }
          p.moveTo(c.x(sim.t[f - 1]), c.y(a));
          p.lineTo(c.x(sim.t[f]), c.y(b));
        }
      }
      ctx.lineWidth = 1.1;
      for (const [col, p] of bins) { ctx.strokeStyle = col; ctx.stroke(p); }
      const av = new Path2D();
      for (let f = 1; f <= fEnd; f++) {
        const a = ((sim.x[(f - 1) * n + RING.av] % L) + L) % L, b = ((sim.x[f * n + RING.av] % L) + L) % L;
        if (b < a) continue;
        av.moveTo(c.x(sim.t[f - 1]), c.y(a));
        av.lineTo(c.x(sim.t[f]), c.y(b));
      }
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = F.cssVar("--signal");
      ctx.stroke(av);
    }

    function frameAt(t) { return Math.max(0, Math.min(sim.frames - 1, Math.floor(t / (RING.dt * RING.every)))); }

    function drawRing() {
      const fr = t => t / (RING.dt * RING.every);
      const fA = Math.min(sim.frames - 1, Math.floor(fr(state.t))), fB = Math.min(sim.frames - 1, fA + 1);
      const w = Math.min(1, fr(state.t) - fA);
      let sum = 0, sum2 = 0;
      for (let i = 0; i < n; i++) {
        const x = sim.x[fA * n + i] + (sim.x[fB * n + i] - sim.x[fA * n + i]) * w;
        const v = sim.v[fA * n + i] + (sim.v[fB * n + i] - sim.v[fA * n + i]) * w;
        sum += v; sum2 += v * v;
        const th = (x / L) * 360;
        cars[i].g.setAttribute("transform", `rotate(${(th - 90).toFixed(2)}) translate(100 0)`);
        if (i !== RING.av) cars[i].rect.style.fill = speedColour(v);
      }
      const sd = Math.sqrt(Math.max(0, sum2 / n - (sum / n) ** 2));
      centreT.textContent = `t = ${Math.floor(state.t)} s`;
      const ref = referenceAt(state.t);
      centreMode.textContent = ref === null ? "Human driving" : `Followerstopper, ${ref.toFixed(1)} m/s`;
      centreMode.classList.toggle("is-on", ref !== null);
      centreSpread.textContent = `speed spread ${sd.toFixed(2)} m/s`;
    }

    function draw(full) {
      drawRing();
      phase.render();
      if (full || Math.abs(state.t - state.tsDrawn) > 2.5 || state.t < state.tsDrawn) { ts.render(); state.tsDrawn = state.t; }
      scrub.set(Math.round(state.t));
    }

    const play = F.playButton(controls, () => anim.toggle());
    F.segmented(controls, "Speed", [10, 20, 40].map(s => ({ value: s, label: `${s}\u00d7` })), state.speed, v => { state.speed = v; });
    const scrub = F.slider(controls, "Time", { min: 0, max: RING.tEnd, step: 1, value: 0, format: v => `${v} s` }, v => {
      anim.pause(); state.t = v; draw(true);
    });
    const again = html("button", { type: "button", class: "btn" }, controls, "New run");
    again.addEventListener("click", () => {
      state.seed = (state.seed * 7919 + 13) % 100003;
      sim = simulate(state.seed);
      state.t = 0; draw(true); anim.play();
    });
    legend.innerHTML = '<span class="sw sw-slow"></span>stopped <span class="sw sw-mid"></span>about 5.5 m/s <span class="sw sw-fast"></span>11 m/s and faster <span class="sw sw-av"></span>automated vehicle';

    const anim = F.animator(mount, dt => {
      state.t += dt * state.speed;
      if (state.t >= RING.tEnd) { state.t = RING.tEnd; draw(true); return false; }
      draw(false);
      return true;
    }, play);
    document.addEventListener("themechange", () => { readColours(); draw(true); });
    draw(true);
    anim.autoplay();
  });
})();
