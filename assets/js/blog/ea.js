/* Figures for the article on entanglement-assisted receivers.
   The model functions mirror blog/code/ea_receivers.py. Equation numbers
   refer to Bhadani and Djordjevic, Optics Express 31(24), 2023. */

(function () {
  "use strict";
  const F = window.BlogFigures;
  const { svg, html, ncdf, nsf, npdf, fmt, LineChart } = F;

  /* Model ------------------------------------------------------------------ */

  const P = { Ns: 0.01, NB: 1, eta: 0.01, G: 1.1 };

  function opaIdler(th, p) {                       // Eq. (7)
    const cross = 2 * Math.cos(th) * Math.sqrt(p.G * (p.G - 1)) * Math.sqrt(p.eta * p.Ns * (p.Ns + 1));
    const n = p.G * p.Ns + (p.G - 1) * (1 + p.eta * p.Ns + p.NB) + cross;
    return [n, Math.sqrt(n * (n + 1))];
  }
  function opaReturn(th, p) {                      // Eq. (6)
    const cross = 2 * Math.cos(th) * Math.sqrt(p.G * (p.G - 1)) * Math.sqrt(p.eta * p.Ns * (p.Ns + 1));
    const n = p.G * (p.eta * p.Ns + p.NB) + (p.G - 1) * (1 + p.Ns) + cross;
    return [n, Math.sqrt(n * (n + 1))];
  }
  function opc(th, p) {                            // Eqs. (10) and (11), G = 2
    const c = p.eta * p.Ns * (p.Ns + 1);
    const mean = 2 * Math.cos(th) * Math.sqrt(c);
    const v = p.Ns * (p.eta * p.Ns + p.NB + 1) + (p.Ns + 1) * (p.eta * p.Ns + p.NB + 1)
      - 2 * c * Math.cos(2 * th) - 4 * c * Math.cos(th) ** 2;
    return [mean, Math.sqrt(v)];
  }
  function oh(th, p) {                             // Eqs. (16) and (18), phi1 = 0, phi2 = pi
    const NR = p.eta * p.Ns + p.NB, NI = p.Ns, c = p.eta * p.Ns * (p.Ns + 1);
    const mean = 2 * Math.sqrt(c) * Math.cos(th);
    const v = (2 * NR * NI + NR + NI) + 2 * c * (1 - Math.cos(2 * th)) - 2 * c;
    return [mean, Math.sqrt(v)];
  }

  const RX = {
    OPA: { fn: opaIdler, label: "OPA", cls: "s1" },
    OPC: { fn: opc, label: "OPC", cls: "s2" },
    OH: { fn: oh, label: "2\u00d72 OH", cls: "s3" },
  };

  function stats(rx, M, p) {
    const a = rx(0, p), b = rx(Math.PI, p);
    return [M * a[0], Math.sqrt(M) * a[1], M * b[0], Math.sqrt(M) * b[1]];
  }

  function threshold(rx, M, p0, p) {
    const [mu0, sd0, mu1, sd1] = stats(rx, M, p);
    if (Math.abs(p0 - 0.5) < 1e-12) return (sd1 * mu0 + sd0 * mu1) / (sd1 + sd0);    // Eq. (28)
    const lo = Math.min(mu0, mu1) - 12 * Math.max(sd0, sd1);
    const hi = Math.max(mu0, mu1) + 12 * Math.max(sd0, sd1);
    return F.bisect(t => p0 * ncdf(t, mu0, sd0) - (1 - p0) * nsf(t, mu1, sd1), lo, hi, 1e-10 * (hi - lo));  // Eq. (20)
  }

  function errorProbability(rx, M, p0, p) {         // Eqs. (19) and (21)
    const [mu0, sd0, mu1, sd1] = stats(rx, M, p);
    const t = threshold(rx, M, p0, p);
    return p0 * ncdf(t, mu0, sd0) + (1 - p0) * nsf(t, mu1, sd1);
  }

  function h2(x) {
    if (x <= 0 || x >= 1) return 0;
    return -(x * Math.log2(x) + (1 - x) * Math.log2(1 - x));
  }
  function g(n) { return n > 0 ? (n + 1) * Math.log2(n + 1) - n * Math.log2(n) : 0; }   // Eq. (23)
  function mutualInformation(p0, e0, e1) {                                              // Eq. (32)
    const py0 = p0 * (1 - e0) + (1 - p0) * e1;
    return h2(py0) - (p0 * h2(e0) + (1 - p0) * h2(e1));
  }

  // Eq. (24). I(X;Y) is concave in the prior, so a golden-section search
  // over the prior is run for each threshold on a grid.
  function capacity(rx, M, Ns, base) {
    const p = Object.assign({}, base || P, { Ns });
    const [mu0, sd0, mu1, sd1] = stats(rx, M, p);
    const lo = Math.min(mu0, mu1) - 8 * Math.max(sd0, sd1);
    const hi = Math.max(mu0, mu1) + 8 * Math.max(sd0, sd1);
    const n = 401, gr = (Math.sqrt(5) - 1) / 2;
    let best = 0;
    for (let i = 0; i < n; i++) {
      const t = lo + (hi - lo) * i / (n - 1);
      const e0 = ncdf(t, mu0, sd0), e1 = nsf(t, mu1, sd1);
      if (Math.abs(1 - e0 - e1) < 1e-15) continue;
      let a = 0.01, b = 0.99;
      let c = b - gr * (b - a), d = a + gr * (b - a);
      let fc = mutualInformation(c, e0, e1), fd = mutualInformation(d, e0, e1);
      for (let k = 0; k < 40; k++) {
        if (fc > fd) { b = d; d = c; fd = fc; c = b - gr * (b - a); fc = mutualInformation(c, e0, e1); }
        else { a = c; c = d; fc = fd; d = a + gr * (b - a); fd = mutualInformation(d, e0, e1); }
      }
      const v = Math.max(fc, fd);
      if (v > best) best = v;
    }
    return best;
  }

  const holevo = (Ns, p) => g((p || P).eta * Ns + (p || P).NB) - g((p || P).NB);                 // Eq. (22)
  const homodyne = (Ns, p) => 0.5 * Math.log2(1 + 4 * (p || P).eta * Ns / (2 * (p || P).NB + 1));
  function ultimate(Ns, p) {                                                                     // Eq. (26)
    p = p || P;
    const NR = p.eta * Ns + p.NB, a = 2 * Ns + 1, b = 2 * NR + 1;
    const ce = 2 * Math.sqrt(p.eta * Ns * (Ns + 1));
    const root = Math.sqrt((a + b) ** 2 - 4 * ce * ce);
    const nup = (root + (b - a)) / 2, num = (root - (b - a)) / 2;
    return g(Ns) + g(NR) - (g((nup - 1) / 2) + g((num - 1) / 2));
  }
  const rate = (pe, M) => (1 - h2(pe)) / M;                                                       // Eq. (27)

  window.EAModel = { P, opaIdler, opaReturn, opc, oh, stats, threshold, errorProbability, capacity, holevo, homodyne, ultimate, rate, mutualInformation };

  const PRIORS = [{ p0: 0.5, label: "equal prior", dash: false }, { p0: 0.45, label: "p\u2080 = 0.45, p\u2081 = 0.55", dash: true }];

  /* Schematic helpers ------------------------------------------------------ */

  function diagram(mount, height, draw, aria) {
    const box = html("div", { class: "dg" }, mount);
    const s = svg("svg", { role: "img", "aria-label": aria }, box);
    let lastW = 0;
    const render = () => {
      const W = Math.round(box.clientWidth);
      if (!W || W === lastW) return;
      lastW = W;
      const H = typeof height === "function" ? height(W) : height;
      while (s.firstChild) s.removeChild(s.firstChild);
      s.setAttribute("viewBox", `0 0 ${W} ${H}`);
      s.setAttribute("width", W);
      s.setAttribute("height", H);
      draw(s, W, H);
    };
    new ResizeObserver(render).observe(box);
    return s;
  }

  function text(parent, x, y, str, cls, anchor) {
    const t = svg("text", { x, y, class: cls || "", "text-anchor": anchor || "middle" }, parent);
    t.textContent = str;
    return t;
  }

  // Operator label such as a-hat with a subscript: op(g, x, y, "â", "R")
  function op(parent, x, y, base, sub, anchor) {
    const t = svg("text", { x, y, class: "m", "text-anchor": anchor || "middle" }, parent);
    const b = svg("tspan", null, t); b.textContent = base;
    if (sub) {
      const s = svg("tspan", { dy: "0.32em", "font-size": "0.72em" }, t);
      s.textContent = sub;
    }
    return t;
  }

  function arrowHead(parent, x, y, dir, cls) {
    const a = 6, w = 3.6;
    const pts = dir === "r" ? [[x, y], [x - a, y - w], [x - a, y + w]]
      : dir === "d" ? [[x, y], [x - w, y - a], [x + w, y - a]]
      : dir === "u" ? [[x, y], [x - w, y + a], [x + w, y + a]]
      : [[x, y], [x + a, y - w], [x + a, y + w]];
    svg("polygon", { points: pts.map(p => p.join(",")).join(" "), class: cls || "fill-ink" }, parent);
  }

  function boxText(parent, x, y, w, h, lines, cls) {
    svg("rect", { x, y, width: w, height: h, class: cls || "box" }, parent);
    const lh = 15, y0 = y + h / 2 - (lines.length - 1) * lh / 2 + 4.5;
    lines.forEach((l, i) => text(parent, x + w / 2, y0 + i * lh, l, "lbl"));
  }

  // Photodetector drawn as a D shape facing right.
  function detector(parent, x, y, h, dashed) {
    const r = h / 2;
    svg("path", { d: `M${x} ${y - r} H${x + r * 0.6} A${r} ${r} 0 0 1 ${x + r * 0.6} ${y + r} H${x} Z`, class: dashed ? "box dashed" : "box det" }, parent);
    return x + r * 0.6 + r;
  }

  /* Fig. 1: concept --------------------------------------------------------- */

  F.add("ea-concept", mount => {
    diagram(mount, W => (W < 480 ? 300 : 280), (s, W, H) => {
      const narrow = W < 480;
      const bw = Math.max(98, Math.min(170, W * 0.25));
      const cxL = 10, cxR = W - 10 - bw - 20;
      const top = 92, memY = top + 26, memH = 44, lowY = memY + memH + 34, lowH = 50;
      // containers
      for (const x0 of [cxL, cxR]) svg("rect", { x: x0, y: top, width: bw + 20, height: lowY + lowH + 14 - top, class: "box dashed soft" }, s);
      text(s, cxL + 10, top + 17, "Alice", "lbl", "start");
      text(s, cxR + 10, top + 17, "Bob", "lbl", "start");
      boxText(s, cxL + 10, memY, bw, memH, ["Quantum", "memory"], "box fill-wash");
      boxText(s, cxL + 10, lowY, bw, lowH, ["Quantum", "encoder"], "box fill-wash");
      boxText(s, cxR + 10, memY, bw, memH, ["Quantum", "memory"], "box fill-wash");
      boxText(s, cxR + 10, lowY, bw, lowH, narrow ? ["Optimum", "receiver"] : ["Optimum quantum", "receiver"], "box strong");
      for (const x0 of [cxL, cxR]) {
        svg("line", { x1: x0 + 10 + bw / 2, x2: x0 + 10 + bw / 2, y1: memY + memH, y2: lowY - 2, class: "ln" }, s);
        arrowHead(s, x0 + 10 + bw / 2, lowY - 1, "d");
      }
      // entanglement source: a satellite with two panels
      const sx = W / 2, sy = 30;
      svg("rect", { x: sx - 9, y: sy - 9, width: 18, height: 18, class: "box strong" }, s);
      svg("rect", { x: sx - 36, y: sy - 6, width: 22, height: 12, class: "box panel" }, s);
      svg("rect", { x: sx + 14, y: sy - 6, width: 22, height: 12, class: "box panel" }, s);
      svg("line", { x1: sx - 14, x2: sx - 9, y1: sy, y2: sy, class: "ln" }, s);
      svg("line", { x1: sx + 9, x2: sx + 14, y1: sy, y2: sy, class: "ln" }, s);
      text(s, sx, sy + 30, "Entanglement distribution", "cap");
      text(s, sx, sy + 45, "by fibre or satellite", "cap");
      // pair paths to the two memories
      svg("path", { d: `M${sx - 12} ${sy + 9} L${cxL + 10 + bw * 0.8} ${memY - 2}`, class: "beam dotted" }, s);
      svg("path", { d: `M${sx + 12} ${sy + 9} L${cxR + 10 + bw * 0.2} ${memY - 2}`, class: "beam dotted" }, s);
      // channel with noise cloud
      const y = lowY + lowH / 2, x1 = cxL + 10 + bw, x2 = cxR + 10;
      const cx = (x1 + x2) / 2, cw = Math.min(70, (x2 - x1) * 0.32);
      svg("line", { x1, x2: cx - cw, y1: y, y2: y, class: "beam" }, s);
      svg("line", { x1: cx + cw, x2: x2 - 2, y1: y, y2: y, class: "beam" }, s);
      arrowHead(s, x2 - 1, y, "r", "fill-gold");
      const cloud = `M${cx - cw} ${y + 8} C${cx - cw - 10} ${y + 8} ${cx - cw - 10} ${y - 10} ${cx - cw + 6} ${y - 10}
        C${cx - cw + 8} ${y - 24} ${cx - 6} ${y - 26} ${cx} ${y - 16} C${cx + 8} ${y - 28} ${cx + cw - 4} ${y - 22} ${cx + cw - 6} ${y - 10}
        C${cx + cw + 10} ${y - 10} ${cx + cw + 10} ${y + 8} ${cx + cw} ${y + 8} Z`;
      svg("path", { d: cloud, class: "box cloud" }, s);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.39996, r = 4 + (i * 37 % 13);
        svg("circle", { cx: cx + Math.cos(a) * r * cw / 22, cy: y - 7 + Math.sin(a) * r * 0.5, r: 1.6, class: "fill-signal" }, s);
      }
      text(s, cx, y + 26, narrow ? "Lossy, noisy" : "Lossy, noisy bosonic channel", "cap");
      if (narrow) text(s, cx, y + 40, "channel", "cap");
    }, "Concept of entanglement-assisted communication: a source distributes entangled pairs to quantum memories at Alice and Bob. Alice encodes on the signal and sends it through a lossy, noisy channel to Bob's receiver, which also uses the stored idler.");
  });

  /* Fig. 2: OPA receiver ---------------------------------------------------- */

  F.add("ea-opa", mount => {
    diagram(mount, 190, (s, W, H) => {
      const narrow = W < 460;
      const x0 = narrow ? 34 : 70, bx = narrow ? 70 : 140, bw = Math.min(200, W * 0.36), by = 44, bh = 100;
      const yR = 72, yI = 118;
      if (!narrow) { text(s, x0 - 4, yR - 22, "Return", "cap", "start"); text(s, x0 - 4, yI - 22, "Idler", "cap", "start"); }
      op(s, x0 - 14, yR + 5, "â", "R"); op(s, x0 - 14, yI + 5, "â", "I");
      svg("line", { x1: x0, x2: bx, y1: yR, y2: yR, class: "beam" }, s);
      svg("line", { x1: x0, x2: bx, y1: yI, y2: yI, class: "beam beam-2" }, s);
      svg("rect", { x: bx, y: by, width: bw, height: bh, class: "box strong" }, s);
      text(s, bx + bw / 2, by + 38, "Optical parametric", "lbl");
      text(s, bx + bw / 2, by + 54, "amplifier", "lbl");
      const gl = svg("text", { x: bx + bw / 2, y: by + 80, class: "m", "text-anchor": "middle" }, s); gl.textContent = "G";
      const ox = bx + bw, dx = ox + Math.max(30, W * 0.08);
      svg("line", { x1: ox, x2: dx, y1: yR, y2: yR, class: "ln dashed" }, s);
      svg("line", { x1: ox, x2: dx, y1: yI, y2: yI, class: "ln" }, s);
      op(s, ox + (dx - ox) / 2, yR - 8, "û");
      op(s, ox + (dx - ox) / 2, yI - 8, "v\u0302");
      const e1 = detector(s, dx, yR, 26, true);
      const e2 = detector(s, dx, yI, 26, false);
      svg("line", { x1: e1, x2: Math.min(W - 8, e1 + 40), y1: yR, y2: yR, class: "ln dashed" }, s);
      const tail = Math.min(W - 8, e2 + (narrow ? 34 : 70));
      svg("line", { x1: e2, x2: tail, y1: yI, y2: yI, class: "ln" }, s);
      arrowHead(s, tail, yI, "r");
      text(s, Math.min(e2 + 4, W - 90), yI + 26, "Photon count", "cap", "start");
      text(s, dx + 10, yI + 44, "Photodetector", "cap", "middle");
    }, "Optical parametric amplifier receiver: the return and idler modes enter an amplifier of gain G. Photons are counted at the idler output port.");
  });

  /* Fig. 3: OPC receiver ---------------------------------------------------- */

  F.add("ea-opc", mount => {
    diagram(mount, 230, (s, W, H) => {
      const narrow = W < 500;
      const x0 = 30, ax = narrow ? 56 : 80, aw = Math.min(120, W * 0.2), ay = 40, ah = 70;
      const yR = 62, yV = 92;
      op(s, x0 - 10, yR + 5, "â", "R"); op(s, x0 - 10, yV + 5, "â", "v");
      svg("line", { x1: x0 + 4, x2: ax, y1: yR, y2: yR, class: "beam" }, s);
      svg("line", { x1: x0 + 4, x2: ax, y1: yV, y2: yV, class: "ln dashed" }, s);
      svg("rect", { x: ax, y: ay, width: aw, height: ah, class: "box strong" }, s);
      text(s, ax + aw / 2, ay + 30, "OPA", "lbl");
      const gt = svg("text", { x: ax + aw / 2, y: ay + 50, class: "m", "text-anchor": "middle" }, s); gt.textContent = "G = 2";
      // conjugate output to the beam splitter
      const bsx = ax + aw + Math.max(50, W * 0.12), bsy = 77, bs = 34;
      svg("line", { x1: ax + aw, x2: bsx - bs / 2, y1: bsy, y2: bsy, class: "beam" }, s);
      op(s, ax + aw + (bsx - bs / 2 - ax - aw) / 2, bsy - 9, "â", "c");
      svg("rect", { x: bsx - bs / 2, y: bsy - bs / 2, width: bs, height: bs, class: "box" }, s);
      svg("line", { x1: bsx - bs / 2, y1: bsy + bs / 2, x2: bsx + bs / 2, y2: bsy - bs / 2, class: "ln" }, s);
      // idler from below
      svg("line", { x1: bsx, x2: bsx, y1: H - 26, y2: bsy + bs / 2, class: "beam beam-2" }, s);
      arrowHead(s, bsx, bsy + bs / 2 + 1, "u", "fill-blue");
      op(s, bsx + 14, H - 14, "â", "I", "start");
      // outputs: A straight on, B upward
      const dx = Math.min(W - 120, bsx + Math.max(60, W * 0.15));
      svg("line", { x1: bsx + bs / 2, x2: dx, y1: bsy, y2: bsy, class: "ln" }, s);
      svg("line", { x1: bsx, x2: bsx, y1: bsy - bs / 2, y2: 22, class: "ln" }, s);
      svg("line", { x1: bsx, x2: dx, y1: 22, y2: 22, class: "ln" }, s);
      text(s, bsx + bs / 2 + 6, bsy + 16, "A", "cap", "start");
      text(s, bsx + 8, 38, "B", "cap", "start");
      const e1 = detector(s, dx, bsy, 24, false);
      const e2 = detector(s, dx, 22, 24, false);
      // subtraction node
      const nx = Math.min(W - 54, e1 + 34), ny = (bsy + 22) / 2;
      svg("path", { d: `M${e1} ${bsy} H${nx} V${ny + 12}`, class: "ln" }, s);
      svg("path", { d: `M${e2} 22 H${nx} V${ny - 12}`, class: "ln" }, s);
      svg("circle", { cx: nx, cy: ny, r: 12, class: "box" }, s);
      text(s, nx, ny + 4.5, "\u2212", "lbl");
      text(s, nx - 18, ny - 14, "\u2212", "cap");
      text(s, nx - 18, ny + 25, "+", "cap");
      const tail = Math.min(W - 6, nx + 46);
      svg("line", { x1: nx + 12, x2: tail, y1: ny, y2: ny, class: "ln" }, s);
      arrowHead(s, tail, ny, "r");
      op(s, Math.min(nx + 30, W - 12), ny - 10, "k\u0302");
      text(s, bsx, bsy + bs / 2 + 40, narrow ? "50:50" : "50:50 beam splitter", "cap", "start").setAttribute("x", bsx + 10);
    }, "Optical phase conjugate receiver: the return mode and a vacuum mode pass through an OPA with gain 2, the result is mixed with the idler on a 50:50 beam splitter, and the two outputs are detected and subtracted.");
  });

  /* Fig. 4: 2x2 optical hybrid ---------------------------------------------- */

  F.add("ea-oh", mount => {
    diagram(mount, 190, (s, W, H) => {
      const narrow = W < 460;
      const x0 = 30, bx = narrow ? 58 : 84, bw = Math.min(170, W * 0.3), by = 34, bh = 112;
      const yR = 64, yI = 116;
      op(s, x0 - 10, yR + 5, "â", "R"); op(s, x0 - 10, yI + 5, "â", "I");
      svg("line", { x1: x0 + 4, x2: bx, y1: yR, y2: yR, class: "beam" }, s);
      svg("line", { x1: x0 + 4, x2: bx, y1: yI, y2: yI, class: "beam beam-2" }, s);
      svg("rect", { x: bx, y: by, width: bw, height: bh, class: "box strong fill-wash" }, s);
      text(s, bx + bw / 2, by + bh / 2 - 4, "2\u00d72 optical", "lbl");
      text(s, bx + bw / 2, by + bh / 2 + 13, "hybrid", "lbl");
      const ox = bx + bw;
      // balanced detector: two photodiodes in series, output from the middle
      const dx = Math.min(W - 120, ox + Math.max(50, W * 0.12));
      svg("line", { x1: ox, x2: dx, y1: yR, y2: yR, class: "ln" }, s);
      svg("line", { x1: ox, x2: dx, y1: yI, y2: yI, class: "ln" }, s);
      const e1 = detector(s, dx, yR, 24, false);
      const e2 = detector(s, dx, yI, 24, false);
      const nx = Math.min(W - 60, Math.max(e1, e2) + 30), ny = (yR + yI) / 2;
      svg("path", { d: `M${e1} ${yR} H${nx} V${ny - 12}`, class: "ln" }, s);
      svg("path", { d: `M${e2} ${yI} H${nx} V${ny + 12}`, class: "ln" }, s);
      svg("circle", { cx: nx, cy: ny, r: 12, class: "box" }, s);
      text(s, nx, ny + 4.5, "\u2212", "lbl");
      const tail = Math.min(W - 6, nx + 50);
      svg("line", { x1: nx + 12, x2: tail, y1: ny, y2: ny, class: "ln" }, s);
      arrowHead(s, tail, ny, "r");
      op(s, Math.min(nx + 34, W - 18), ny - 10, "î", "OH");
      svg("rect", { x: dx - 8, y: yR - 24, width: nx - dx + 30, height: yI - yR + 48, class: "box dashed soft" }, s);
      text(s, dx + (nx - dx) / 2 + 8, yI + 42, "Balanced detector", "cap");
    }, "Two-by-two optical hybrid receiver: the return and idler modes enter the hybrid and its two outputs feed a balanced detector.");
  });

  /* Animation: photon-count distributions as M grows ------------------------- */

  F.add("ea-counts", mount => {
    const state = { rx: "OPA", p0: 0.5, logM: 0, hold: 0 };
    const controls = html("div", { class: "fig-controls" }, mount);
    const status = html("p", { class: "fig-status" });
    const chartEl = html("div", null, mount);
    mount.appendChild(status);
    const maxLog = Math.log(400);
    const chart = new LineChart(chartEl, {
      aspect: 0.5, minH: 220, maxH: 360, legend: true, readout: false,
      x: { type: "linear", min: 0, max: 1, label: "Total photon count over M modes" },
      y: { type: "linear", min: 0, max: 1, ticks: [] },
      margin: { l: 14 },
      extra(g, c) {
        const M = Math.round(Math.exp(state.logM));
        const fn = RX[state.rx].fn;
        const [mu0, sd0, mu1, sd1] = stats(fn, M, P);
        const t = threshold(fn, M, state.p0, P);
        const xs = F.linspace(c.x.d[0], c.x.d[1], 240);
        const area = (f, keep) => {
          let d = "", first = true;
          const pts = xs.filter(keep);
          if (keep(t)) pts.push(t);
          pts.sort((a, b) => a - b);
          if (!pts.length) return "";
          d = `M${c.x(pts[0])} ${c.y(0)}`;
          for (const x of pts) { d += `L${c.x(x).toFixed(2)} ${c.y(f(x)).toFixed(2)}`; first = false; }
          d += `L${c.x(pts[pts.length - 1])} ${c.y(0)}Z`;
          return d;
        };
        const w0 = state.p0, w1 = 1 - state.p0;
        svg("path", { d: area(x => w0 * npdf(x, mu0, sd0), x => x <= t), class: "area a1" }, g);
        svg("path", { d: area(x => w1 * npdf(x, mu1, sd1), x => x >= t), class: "area a3" }, g);
        svg("line", { x1: c.x(t), x2: c.x(t), y1: c.y(0), y2: c.m.t, class: "thresh" }, g);
        const lab = svg("text", { x: c.x(t) + 5, y: c.m.t + 14, class: "ax-label", "text-anchor": "start" }, g);
        F.label(lab, "N_{th}");
      }
    });
    function update() {
      const M = Math.round(Math.exp(state.logM));
      const fn = RX[state.rx].fn;
      const [mu0, sd0, mu1, sd1] = stats(fn, M, P);
      const lo = Math.min(mu0 - 4 * sd0, mu1 - 4 * sd1), hi = Math.max(mu0 + 4 * sd0, mu1 + 4 * sd1);
      chart.opt.x.min = lo; chart.opt.x.max = hi;
      chart.opt.x.label = state.rx === "OPA" ? "Total photon count over M modes" : "Photocurrent summed over M modes";
      const xs = F.linspace(lo, hi, 240);
      const peak = Math.max(state.p0 * npdf(mu0, mu0, sd0), (1 - state.p0) * npdf(mu1, mu1, sd1));
      chart.opt.y.max = peak * 1.12;
      chart.setSeries([
        { key: "0", label: "\u03b8 = 0, weighted by p\u2080", cls: "s1", points: xs.map(x => [x, state.p0 * npdf(x, mu0, sd0)]) },
        { key: "1", label: "\u03b8 = \u03c0, weighted by p\u2081", cls: "s3", points: xs.map(x => [x, (1 - state.p0) * npdf(x, mu1, sd1)]) },
      ]);
      const pe = errorProbability(fn, M, state.p0, P);
      status.innerHTML = `<b>M = ${M}</b> <span>N<sub>th</sub> = ${fmt(threshold(fn, M, state.p0, P))}</span> <span>P<sub>E</sub> = ${pe.toFixed(4)}</span>`;
      slider.set(M);
    }
    F.segmented(controls, "Receiver", [
      { value: "OPA", label: "OPA" }, { value: "OPC", label: "OPC" }, { value: "OH", label: "2\u00d72 OH" }
    ], state.rx, v => { state.rx = v; update(); });
    F.segmented(controls, "Priors", [
      { value: 0.5, label: "Equal priors" }, { value: 0.45, label: "p<sub>0</sub> = 0.45" }
    ], state.p0, v => { state.p0 = v; update(); });
    const slider = F.slider(controls, "Modes, <i>M</i>", { min: 1, max: 400, step: 1, value: 1 }, v => {
      anim.pause(); state.logM = Math.log(v); state.hold = 0; update();
    });
    const play = F.playButton(controls, () => anim.toggle());
    const anim = F.animator(mount, dt => {
      if (state.logM >= maxLog) {
        state.hold += dt;
        if (state.hold > 1.6) { state.logM = 0; state.hold = 0; update(); }
        return true;
      }
      state.logM = Math.min(maxLog, state.logM + dt * maxLog / 9);
      update();
      return true;
    }, play);
    update();
    anim.autoplay();
  });

  /* Fig. 5: error probability against M -------------------------------------- */

  F.add("ea-pe", mount => {
    const grid = html("div", { class: "chart-stack" }, mount);
    const a = html("div", null, grid), b = html("div", null, grid);
    const Ms = []; for (let M = 1; M <= 400; M += (M < 20 ? 1 : 3)) Ms.push(M);
    if (Ms[Ms.length - 1] !== 400) Ms.push(400);
    const common = {
      aspect: 0.56, minH: 250, maxH: 380, xName: "M",
      x: { type: "linear", min: 0, max: 400, label: "M" },
      xFormat: v => String(Math.round(v)), yFormat: v => v.toFixed(4),
    };
    const ca = new LineChart(a, Object.assign({}, common, { title: "(a) Idler output port", y: { type: "linear", auto: true, label: "P_E", pad: 0.03 } }));
    const cb = new LineChart(b, Object.assign({}, common, { title: "(b) Return output port, OPA", y: { type: "linear", auto: true, label: "P_E", pad: 0.03 } }));
    const sa = [];
    for (const k of ["OPA", "OPC", "OH"]) for (const pr of PRIORS) {
      sa.push({ key: k + pr.p0, label: `${RX[k].label}, ${pr.label}`, short: `${RX[k].label}${pr.dash ? " (unequal)" : ""}`, cls: RX[k].cls, dash: pr.dash,
        points: Ms.map(M => [M, errorProbability(RX[k].fn, M, pr.p0, P)]) });
    }
    ca.setSeries(sa);
    cb.setSeries(PRIORS.map(pr => ({ key: "r" + pr.p0, label: `OPA, ${pr.label}`, short: `OPA${pr.dash ? " (unequal)" : ""}`, cls: "s1", dash: pr.dash,
      points: Ms.map(M => [M, errorProbability(opaReturn, M, pr.p0, P)]) })));
  });

  /* Fig. 6: optimal threshold against M ---------------------------------------- */

  F.add("ea-nth", mount => {
    const Ms = []; for (let M = 1; M <= 400; M += (M < 20 ? 1 : 3)) Ms.push(M);
    if (Ms[Ms.length - 1] !== 400) Ms.push(400);
    const chart = new LineChart(mount, {
      aspect: 0.62, minH: 240, maxH: 380, xName: "M",
      x: { type: "linear", min: 0, max: 400, label: "M" },
      y: { type: "linear", auto: true, zero: true, label: "N_{th}", pad: 0.03 },
      xFormat: v => String(Math.round(v)), yFormat: v => v.toFixed(1),
    });
    chart.setSeries([
      { key: "i", label: "Detection at idler output port", short: "idler", cls: "s3", points: Ms.map(M => [M, threshold(opaIdler, M, 0.45, P)]) },
      { key: "r", label: "Detection at return output port", short: "return", cls: "s2", points: Ms.map(M => [M, threshold(opaReturn, M, 0.45, P)]) },
    ]);
  });

  /* Fig. 7: P_E over prior and threshold --------------------------------------- */

  const RAMP = ["#0E1C2E", "#1F4166", "#4F7183", "#9C9A6C", "#D7B65C", "#F6E7B4"];
  function ramp(t) {
    t = Math.max(0, Math.min(1, t)) * (RAMP.length - 1);
    const i = Math.min(RAMP.length - 2, Math.floor(t)), f = t - i;
    const c0 = hex(RAMP[i]), c1 = hex(RAMP[i + 1]);
    return [0, 1, 2].map(k => Math.round(c0[k] + (c1[k] - c0[k]) * f));
  }
  function hex(h) { return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); }

  F.add("ea-heat", mount => {
    const state = { M: 400 };
    const controls = html("div", { class: "fig-controls" }, mount);
    const chartEl = html("div", null, mount);
    const bar = html("div", { class: "colorbar" }, mount);
    bar.innerHTML = `<span>P<sub>E</sub></span><i style="background:linear-gradient(90deg,${RAMP.join(",")})"></i><span class="cb-ticks"><b>0.1</b><b>0.5</b><b>0.9</b></span>`;
    const chart = new LineChart(chartEl, {
      aspect: 0.62, minH: 240, maxH: 400, legend: false, readoutMode: "point",
      x: { type: "linear", min: 0, max: 1, label: "Threshold, N_{th}" },
      y: { type: "linear", min: 0.1, max: 0.9, label: "Prior, p_0" },
      readoutHint: "Point at the map to read the error probability.",
      readout(x, y) {
        const [mu0, sd0, mu1, sd1] = stats(opaIdler, state.M, P);
        const pe = y * ncdf(x, mu0, sd0) + (1 - y) * nsf(x, mu1, sd1);
        return `Threshold ${x.toFixed(1)}, prior ${y.toFixed(2)}: error probability ${pe.toFixed(3)}`;
      },
      paint(ctx, c) {
        const [mu0, sd0, mu1, sd1] = stats(opaIdler, state.M, P);
        const x0 = c.m.l, x1 = c.W - c.m.r, y0 = c.m.t, y1 = c.H - c.m.b;
        const nx = Math.max(40, Math.round((x1 - x0) / 3)), ny = Math.max(30, Math.round((y1 - y0) / 3));
        const img = ctx.createImageData(nx, ny);
        for (let i = 0; i < nx; i++) {
          const t = c.x.invert(x0 + (i + 0.5) * (x1 - x0) / nx);
          const e0 = ncdf(t, mu0, sd0), e1 = nsf(t, mu1, sd1);
          for (let j = 0; j < ny; j++) {
            const p0 = c.y.invert(y0 + (j + 0.5) * (y1 - y0) / ny);
            const pe = p0 * e0 + (1 - p0) * e1;
            const col = ramp((pe - 0.1) / 0.8);
            const k = 4 * (j * nx + i);
            img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2]; img.data[k + 3] = 255;
          }
        }
        const off = document.createElement("canvas");
        off.width = nx; off.height = ny;
        off.getContext("2d").putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(off, x0, y0, x1 - x0, y1 - y0);
      }
    });
    function update() {
      const [mu0] = stats(opaIdler, state.M, P);
      chart.opt.x.max = 2 * mu0;
      chart.setSeries([]);
    }
    F.slider(controls, "Modes, <i>M</i>", { min: 10, max: 1000, step: 10, value: state.M }, v => { state.M = v; update(); });
    update();
  });

  /* Figs. 8 and 9: capacity against N_s ---------------------------------------- */

  F.add("ea-cap", mount => {
    const state = { M: 1, G: 1.1 };
    const cache = {};
    const Ns = F.logspace(-4, 0, 41);
    const controls = html("div", { class: "fig-controls" }, mount);
    const chartEl = html("div", null, mount);
    const chart = new LineChart(chartEl, {
      aspect: 0.62, minH: 260, maxH: 430, xName: "N\u209b",
      x: { type: "log", min: 1e-4, max: 1, label: "N_s" },
      y: { type: "linear", auto: true, zero: true, label: "Capacity, bits per channel use", pad: 0.04 },
      xFormat: v => v.toExponential(1).replace("-", F.MINUS), yFormat: v => v < 0.01 ? v.toExponential(2).replace("-", F.MINUS) : v.toFixed(3),
    });
    function compute(M, G) {
      const id = M + "|" + G;
      if (cache[id]) return cache[id];
      const out = [];
      const base = Object.assign({}, P, { G });
      for (const k of ["OPA", "OPC", "OH"]) {
        out.push({ key: k, label: `${RX[k].label}, M = ${M}` + (k === "OPA" ? `, G = ${G}` : ""), short: RX[k].label, cls: RX[k].cls,
          points: Ns.map(n => [n, capacity(RX[k].fn, M, n, base)]) });
      }
      if (M === 1) {
        out.push({ key: "hol", label: "Holevo capacity", short: "Holevo", cls: "s0", points: Ns.map(n => [n, holevo(n)]) });
        out.push({ key: "hom", label: "Homodyne capacity", short: "Homodyne", cls: "s5", dash: true, points: Ns.map(n => [n, homodyne(n)]) });
        out.push({ key: "ult", label: "EA-assisted classical capacity, Eq. (26)", short: "EA ultimate", cls: "s4", points: Ns.map(n => [n, ultimate(n)]) });
      }
      return (cache[id] = out);
    }
    function show() { chart.setSeries(compute(state.M, state.G)); }
    function later(fn) {
      chartEl.classList.add("is-busy");
      setTimeout(() => { fn(); show(); chartEl.classList.remove("is-busy"); }, 20);
    }
    F.segmented(controls, "Modes", [1, 10, 100, 1000, 10000].map(m => ({ value: m, label: `<i>M</i> = ${m}` })), 1, v => later(() => { state.M = v; }));
    F.segmented(controls, "OPA gain", [1.1, 2].map(g => ({ value: g, label: `OPA <i>G</i> = ${g}` })), 1.1, v => later(() => { state.G = v; }));
    show();
  });

  /* Fig. 10: normalised rate against M ---------------------------------------- */

  F.add("ea-rate", mount => {
    const C = holevo(P.Ns);
    const Ms = F.logspace(0, 4, 61).map(Math.round).filter((v, i, a) => a.indexOf(v) === i);
    const chart = new LineChart(mount, {
      aspect: 0.66, minH: 260, maxH: 430, xName: "M",
      x: { type: "log", min: 1, max: 1e4, label: "M" },
      y: { type: "log", auto: true, label: "R / C, bits per mode", pad: 1.08 },
      xFormat: v => String(Math.round(v)), yFormat: v => v.toFixed(2),
    });
    const ser = [];
    for (const k of ["OPA", "OPC", "OH"]) for (const pr of PRIORS) {
      ser.push({ key: k + pr.p0, label: `${RX[k].label}, ${pr.label}`, short: `${RX[k].label}${pr.dash ? " (unequal)" : ""}`, cls: RX[k].cls, dash: pr.dash,
        points: Ms.map(M => [M, rate(errorProbability(RX[k].fn, M, pr.p0, P), M) / C]) });
    }
    chart.setSeries(ser);
  });
})();
