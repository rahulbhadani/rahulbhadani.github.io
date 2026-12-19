/* Charts and helpers for the blog figures.
   Plain SVG with no library. Each figure on a page is a <figure> with a
   data-fig attribute. The article scripts register a builder for each name
   with BlogFigures.add(name, fn), and the builder fills the figure's
   .fig-mount element. Colours come from CSS variables, so the light and dark
   themes need no redraw, except for canvas layers, which listen for the
   site's themechange event. */

(function () {
  "use strict";

  const NS = "http://www.w3.org/2000/svg";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function svg(tag, attrs, parent) {
    const node = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) node.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(node);
    return node;
  }

  function html(tag, attrs, parent, text) {
    const node = document.createElement(tag);
    if (attrs) for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) node.setAttribute(k, attrs[k]);
    if (text !== undefined) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }

  function cssVar(name, host) {
    return getComputedStyle(host || document.documentElement).getPropertyValue(name).trim();
  }

  /* Numbers ------------------------------------------------------------ */

  // erf by its Taylor series for small |x| and erfc by a continued fraction
  // for large |x|. Both are accurate to about 1e-15.
  function erf(x) {
    const ax = Math.abs(x);
    if (ax < 2.5) {
      let term = x, sum = x;
      const x2 = x * x;
      for (let n = 1; n < 60; n++) {
        term *= -x2 / n;
        const add = term / (2 * n + 1);
        sum += add;
        if (Math.abs(add) < 1e-17 * Math.abs(sum)) break;
      }
      return (2 / Math.sqrt(Math.PI)) * sum;
    }
    const c = erfcLarge(ax);
    return x > 0 ? 1 - c : c - 1;
  }

  function erfcLarge(x) {
    // Lentz's method for erfc(x) = exp(-x^2)/sqrt(pi) * 1/(x + 1/2/(x + 1/(x + 3/2/(x + ...))))
    const tiny = 1e-300;
    let f = x, C = x, D = 0;
    for (let n = 1; n < 200; n++) {
      const a = n / 2;
      D = x + a * D; D = D === 0 ? tiny : D; D = 1 / D;
      C = x + a / C; C = C === 0 ? tiny : C;
      const delta = C * D;
      f *= delta;
      if (Math.abs(delta - 1) < 1e-16) break;
    }
    return Math.exp(-x * x) / Math.sqrt(Math.PI) / f;
  }

  function erfc(x) {
    if (x > 2.5) return erfcLarge(x);
    if (x < -2.5) return 2 - erfcLarge(-x);
    return 1 - erf(x);
  }

  // Normal CDF and survival function.
  const ncdf = (x, mu, sd) => 0.5 * erfc(-(x - mu) / (sd * Math.SQRT2));
  const nsf = (x, mu, sd) => 0.5 * erfc((x - mu) / (sd * Math.SQRT2));
  const npdf = (x, mu, sd) => Math.exp(-0.5 * ((x - mu) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI));

  function bisect(f, lo, hi, tol) {
    let flo = f(lo);
    for (let i = 0; i < 200; i++) {
      const mid = 0.5 * (lo + hi);
      const fm = f(mid);
      if ((fm < 0) === (flo < 0)) { lo = mid; flo = fm; } else hi = mid;
      if (hi - lo < (tol || 1e-10)) break;
    }
    return 0.5 * (lo + hi);
  }

  function linspace(a, b, n) {
    const out = new Array(n);
    for (let i = 0; i < n; i++) out[i] = a + (b - a) * i / (n - 1);
    return out;
  }
  function logspace(a, b, n) { return linspace(a, b, n).map(v => Math.pow(10, v)); }

  /* Scales and ticks ---------------------------------------------------- */

  function niceStep(span, n) {
    const raw = span / Math.max(1, n);
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const r = raw / mag;
    return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag;
  }

  function linearTicks(a, b, n) {
    const step = niceStep(b - a, n);
    const out = [];
    for (let v = Math.ceil(a / step - 1e-9) * step; v <= b + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
    return out;
  }

  function logTicks(a, b) {
    const lo = Math.floor(Math.log10(a) + 1e-9), hi = Math.ceil(Math.log10(b) - 1e-9);
    const major = [], minor = [];
    const fine = hi - lo <= 1;
    for (let e = lo; e <= hi; e++) {
      for (let m = 1; m < 10; m++) {
        const v = m * Math.pow(10, e);
        if (v < a * (1 - 1e-9) || v > b * (1 + 1e-9)) continue;
        if (m === 1) major.push(v);
        else if (fine && (m === 2 || m === 3 || m === 4 || m === 6 || m === 8)) major.push(v);
        else minor.push(v);
      }
    }
    return { major, minor };
  }

  function scale(type, d0, d1, r0, r1) {
    if (type === "log") {
      const l0 = Math.log10(d0), l1 = Math.log10(d1);
      const f = v => r0 + (Math.log10(v) - l0) * (r1 - r0) / (l1 - l0);
      f.invert = p => Math.pow(10, l0 + (p - r0) * (l1 - l0) / (r1 - r0));
      f.type = "log"; f.d = [d0, d1]; f.r = [r0, r1];
      return f;
    }
    const f = v => r0 + (v - d0) * (r1 - r0) / (d1 - d0);
    f.invert = p => d0 + (p - r0) * (d1 - d0) / (r1 - r0);
    f.type = "linear"; f.d = [d0, d1]; f.r = [r0, r1];
    return f;
  }

  const MINUS = "\u2212";
  function fmt(v, digits) {
    if (!isFinite(v)) return "";
    if (digits !== undefined) return v.toFixed(digits).replace("-", MINUS);
    const a = Math.abs(v);
    let s;
    if (a === 0) s = "0";
    else if (a >= 1000) s = Math.round(v).toString();
    else if (a >= 1) s = (+v.toPrecision(4)).toString();
    else if (a >= 0.001) s = (+v.toPrecision(3)).toString();
    else s = v.toExponential(1);
    return s.replace("-", MINUS);
  }

  // Tick label: powers of ten as 10 with a raised exponent.
  function tickLabel(text, v, isLog) {
    if (isLog) {
      const e = Math.log10(v);
      if (Math.abs(e - Math.round(e)) < 1e-9) {
        const n = Math.round(e);
        if (n === 0) { text.textContent = "1"; return; }
        if (n === 1) { text.textContent = "10"; return; }
        text.textContent = "10";
        const sup = svg("tspan", { dy: "-0.45em", "font-size": "0.78em" }, text);
        sup.textContent = String(n).replace("-", MINUS);
        return;
      }
    }
    text.textContent = fmt(v);
  }

  /* Line chart ----------------------------------------------------------- */

  /* opt:
       x, y: { type: "linear" | "log", min, max, label, ticks, auto, pad }
       aspect: height / width, minH, maxH
       margin: { l, r, t, b }
       legend: true to show a legend with toggles
       readout: function (x, rows) returning text, or true
       xFormat, yFormat: formatters for the readout
       paint(ctx, chart): optional canvas layer under the lines
       extra(group, chart): optional SVG drawing above the lines
       title: optional small heading above the plot */
  class LineChart {
    constructor(host, opt) {
      this.host = host;
      this.opt = Object.assign({ aspect: 0.62, minH: 230, maxH: 460, legend: true, readout: true }, opt);
      this.series = [];
      this.hidden = new Set();
      host.classList.add("chart");
      if (this.opt.title) html("p", { class: "chart-title" }, host, this.opt.title);
      this.box = html("div", { class: "chart-box" }, host);
      if (this.opt.paint) {
        this.canvas = html("canvas", { class: "chart-canvas", "aria-hidden": "true" }, this.box);
      }
      this.svgEl = svg("svg", { role: "img" }, this.box);
      if (this.opt.ariaLabel) this.svgEl.setAttribute("aria-label", this.opt.ariaLabel);
      if (this.opt.legend) this.legendEl = html("div", { class: "chart-legend" }, host);
      if (this.opt.readout) this.readoutEl = html("p", { class: "chart-readout", "aria-live": "off" }, host);
      this.width = 0;
      const ro = new ResizeObserver(() => {
        const w = Math.round(this.box.clientWidth);
        if (w && w !== this.width) { this.width = w; this.render(); }
      });
      ro.observe(this.box);
      if (this.canvas) document.addEventListener("themechange", () => this.render());
    }

    setSeries(series) {
      this.series = series;
      this.render();
      const sig = series.map(s => s.key + "|" + s.label).join(";");
      if (this.legendEl && sig !== this.legendSig) { this.legendSig = sig; this.renderLegend(); }
    }

    visible() { return this.series.filter(s => !this.hidden.has(s.key)); }

    domain(axis) {
      const o = this.opt[axis];
      if (!o.auto) return [o.min, o.max];
      let lo = Infinity, hi = -Infinity;
      for (const s of this.visible()) {
        if (s.noAuto) continue;
        for (const p of s.points) {
          const v = axis === "x" ? p[0] : p[1];
          if (!isFinite(v) || (o.type === "log" && v <= 0)) continue;
          if (axis === "y" && (p[0] < this.x.d[0] || p[0] > this.x.d[1])) continue;
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
      }
      if (!isFinite(lo)) return [o.min, o.max];
      if (o.min !== undefined) lo = Math.min(lo, o.min);
      if (o.max !== undefined && o.fixMax) hi = o.max;
      if (o.type === "log") return [lo / (o.pad || 1.15), hi * (o.pad || 1.15)];
      const span = hi - lo || Math.abs(hi) || 1;
      const pad = o.pad === undefined ? 0.06 : o.pad;
      lo = o.zero ? Math.min(0, lo) : lo - span * pad;
      hi = hi + span * pad;
      const step = niceStep(hi - lo, 5);
      return [o.zero && lo >= 0 ? 0 : Math.floor(lo / step) * step, Math.ceil(hi / step) * step];
    }

    render() {
      const W = this.width || this.box.clientWidth;
      if (!W) return;
      const o = this.opt;
      const H = Math.round(Math.max(o.minH, Math.min(o.maxH, W * o.aspect)));
      const narrow = W < 420;
      const m = Object.assign({ l: narrow ? 46 : 58, r: 14, t: 12, b: 44 }, o.margin || {});
      this.W = W; this.H = H; this.m = m;
      const s = this.svgEl;
      while (s.firstChild) s.removeChild(s.firstChild);
      s.setAttribute("viewBox", `0 0 ${W} ${H}`);
      s.setAttribute("width", W);
      s.setAttribute("height", H);
      const px0 = m.l, px1 = W - m.r, py0 = H - m.b, py1 = m.t;
      this.x = scale(o.x.type, o.x.min, o.x.max, px0, px1);
      const xd = this.domain("x");
      this.x = scale(o.x.type, xd[0], xd[1], px0, px1);
      const yd = this.domain("y");
      this.y = scale(o.y.type, yd[0], yd[1], py0, py1);
      const x = this.x, y = this.y;

      if (this.canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const cw = px1 - px0, ch = py0 - py1;
        this.canvas.style.left = px0 + "px";
        this.canvas.style.top = py1 + "px";
        this.canvas.style.width = cw + "px";
        this.canvas.style.height = ch + "px";
        this.canvas.width = Math.round(cw * dpr);
        this.canvas.height = Math.round(ch * dpr);
        const ctx = this.canvas.getContext("2d");
        ctx.setTransform(dpr, 0, 0, dpr, -px0 * dpr, -py1 * dpr);
        o.paint(ctx, this);
      }

      const clipId = "clip" + Math.random().toString(36).slice(2, 9);
      const defs = svg("defs", null, s);
      const cp = svg("clipPath", { id: clipId }, defs);
      svg("rect", { x: px0, y: py1, width: px1 - px0, height: py0 - py1 }, cp);

      // Grid and ticks
      const grid = svg("g", { class: "grid" }, s);
      const ax = svg("g", { class: "ax" }, s);
      const xt = o.x.type === "log" ? logTicks(xd[0], xd[1]) : { major: o.x.ticks || linearTicks(xd[0], xd[1], narrow ? 4 : 6), minor: [] };
      const yt = o.y.type === "log" ? logTicks(yd[0], yd[1]) : { major: o.y.ticks || linearTicks(yd[0], yd[1], H < 300 ? 4 : 5), minor: [] };
      for (const v of xt.minor) svg("line", { x1: x(v), x2: x(v), y1: py0, y2: py1, class: "minor" }, grid);
      for (const v of yt.minor) svg("line", { y1: y(v), y2: y(v), x1: px0, x2: px1, class: "minor" }, grid);
      for (const v of xt.major) {
        svg("line", { x1: x(v), x2: x(v), y1: py0, y2: py1 }, grid);
        const t = svg("text", { x: x(v), y: py0 + 18, "text-anchor": "middle" }, ax);
        tickLabel(t, v, o.x.type === "log");
      }
      for (const v of yt.major) {
        svg("line", { y1: y(v), y2: y(v), x1: px0, x2: px1 }, grid);
        const t = svg("text", { x: px0 - 7, y: y(v) + 4, "text-anchor": "end" }, ax);
        tickLabel(t, v, o.y.type === "log");
      }
      svg("rect", { x: px0, y: py1, width: px1 - px0, height: py0 - py1, class: "frame" }, ax);
      if (o.x.label) {
        const t = svg("text", { x: (px0 + px1) / 2, y: H - 6, "text-anchor": "middle", class: "ax-label" }, ax);
        label(t, o.x.label);
      }
      if (o.y.label) {
        const t = svg("text", { x: 0, y: 0, transform: `translate(13 ${(py0 + py1) / 2}) rotate(-90)`, "text-anchor": "middle", class: "ax-label" }, ax);
        label(t, o.y.label);
      }

      const plot = svg("g", { "clip-path": `url(#${clipId})` }, s);
      this.plot = plot;
      if (o.under) o.under(plot, this);
      for (const ser of this.visible()) {
        const d = pathData(ser.points, x, y, o.x.type === "log", o.y.type === "log");
        if (!d) continue;
        const cls = "s " + (ser.cls || "s1") + (ser.dash ? " dash" : "") + (ser.dot ? " dotted" : "") + (ser.thin ? " thin" : "");
        svg("path", { d, class: cls }, plot);
      }
      if (o.extra) o.extra(plot, this);

      // Hover readout
      this.hoverG = svg("g", { class: "hover" }, s);
      const hit = svg("rect", { x: px0, y: py1, width: px1 - px0, height: py0 - py1, class: "hit" }, s);
      if (this.readoutEl) {
        const move = ev => this.hover(ev);
        hit.addEventListener("pointermove", move);
        hit.addEventListener("pointerdown", move);
        hit.addEventListener("pointerleave", () => this.clearHover());
        this.clearHover();
      }
    }

    clearHover() {
      if (this.hoverG) while (this.hoverG.firstChild) this.hoverG.removeChild(this.hoverG.firstChild);
      if (this.readoutEl) this.readoutEl.textContent = this.opt.readoutHint || "Point at the chart to read values.";
    }

    hover(ev) {
      const r = this.svgEl.getBoundingClientRect();
      const px = (ev.clientX - r.left) * (this.W / r.width);
      const py = (ev.clientY - r.top) * (this.H / r.height);
      const xv = this.x.invert(px);
      const g = this.hoverG;
      while (g.firstChild) g.removeChild(g.firstChild);
      if (typeof this.opt.readout === "function" && this.opt.readoutMode === "point") {
        this.readoutEl.textContent = this.opt.readout(xv, this.y.invert(py));
        svg("circle", { cx: px, cy: py, r: 3.5, class: "dot dot-ink" }, g);
        return;
      }
      svg("line", { x1: px, x2: px, y1: this.m.t, y2: this.H - this.m.b, class: "hover-rule" }, g);
      const rows = [];
      for (const ser of this.visible()) {
        if (ser.noReadout) continue;
        const p = nearest(ser.points, xv, this.opt.x.type === "log");
        if (!p || !isFinite(p[1])) continue;
        if (this.opt.y.type === "log" && p[1] <= 0) continue;
        const cy = this.y(p[1]);
        if (cy < this.m.t - 1 || cy > this.H - this.m.b + 1) continue;
        svg("circle", { cx: this.x(p[0]), cy, r: 3.5, class: "dot " + (ser.cls || "s1") }, g);
        rows.push({ series: ser, x: p[0], y: p[1] });
      }
      const xf = this.opt.xFormat || fmt, yf = this.opt.yFormat || fmt;
      if (typeof this.opt.readout === "function") this.readoutEl.textContent = this.opt.readout(xv, rows);
      else this.readoutEl.textContent = (this.opt.xName || "x") + " = " + xf(rows.length ? rows[0].x : xv) + ".  " +
        rows.map(r => r.series.short + " " + yf(r.y)).join(",  ");
    }

    renderLegend() {
      const L = this.legendEl;
      while (L.firstChild) L.removeChild(L.firstChild);
      for (const ser of this.series) {
        if (ser.noLegend) continue;
        const b = html("button", { type: "button", "aria-pressed": String(!this.hidden.has(ser.key)) }, L);
        const sw = svg("svg", { width: 26, height: 10, "aria-hidden": "true", class: "swatch" }, b);
        svg("line", { x1: 1, x2: 25, y1: 5, y2: 5, class: "s " + (ser.cls || "s1") + (ser.dash ? " dash" : "") + (ser.dot ? " dotted" : "") }, sw);
        html("span", null, b, ser.label);
        b.addEventListener("click", () => {
          if (this.hidden.has(ser.key)) this.hidden.delete(ser.key); else this.hidden.add(ser.key);
          b.setAttribute("aria-pressed", String(!this.hidden.has(ser.key)));
          this.render();
        });
      }
    }
  }

  // Axis labels may hold simple subscripts written as N_s or N_{th}.
  function label(text, s) {
    const parts = s.split(/(_\{[^}]+\}|_[A-Za-z0-9]|\^\{[^}]+\}|\^[A-Za-z0-9-])/);
    for (const part of parts) {
      if (!part) continue;
      if (part[0] === "_" || part[0] === "^") {
        const body = part[1] === "{" ? part.slice(2, -1) : part.slice(1);
        const up = part[0] === "^";
        const t = svg("tspan", { dy: up ? "-0.4em" : "0.3em", "font-size": "0.78em" }, text);
        t.textContent = body.replace("-", MINUS);
        const back = svg("tspan", { dy: up ? "0.4em" : "-0.3em" }, text);
        back.textContent = "\u200A";
      } else {
        const t = svg("tspan", null, text);
        t.textContent = part;
      }
    }
  }

  function pathData(points, x, y, xlog, ylog) {
    let d = "", pen = false;
    for (const p of points) {
      const ok = isFinite(p[0]) && isFinite(p[1]) && (!xlog || p[0] > 0) && (!ylog || p[1] > 0);
      if (!ok) { pen = false; continue; }
      let py = y(p[1]);
      py = Math.max(-1e4, Math.min(1e4, py));
      d += (pen ? "L" : "M") + x(p[0]).toFixed(2) + " " + py.toFixed(2);
      pen = true;
    }
    return d;
  }

  function nearest(points, xv, isLog) {
    let best = null, bd = Infinity;
    for (const p of points) {
      const d = isLog ? Math.abs(Math.log(p[0]) - Math.log(xv)) : Math.abs(p[0] - xv);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  /* Controls --------------------------------------------------------------- */

  // Segmented buttons. options: [{ value, label }]. Calls onChange(value).
  function segmented(parent, name, options, value, onChange) {
    const wrap = html("div", { class: "seg", role: "group", "aria-label": name }, parent);
    const buttons = options.map(o => {
      const b = html("button", { type: "button", "aria-pressed": String(o.value === value) }, wrap);
      b.innerHTML = o.label;
      b.addEventListener("click", () => {
        buttons.forEach(x => x.setAttribute("aria-pressed", "false"));
        b.setAttribute("aria-pressed", "true");
        onChange(o.value);
      });
      return b;
    });
    return {
      el: wrap,
      set(v) { options.forEach((o, i) => buttons[i].setAttribute("aria-pressed", String(o.value === v))); }
    };
  }

  // Labelled range input. Calls onInput(value).
  function slider(parent, labelHtml, opt, onInput) {
    const wrap = html("label", { class: "range" }, parent);
    const name = html("span", { class: "range-name" }, wrap);
    name.innerHTML = labelHtml;
    const input = html("input", { type: "range", min: opt.min, max: opt.max, step: opt.step, value: opt.value }, wrap);
    const out = html("output", null, wrap);
    const show = () => { out.textContent = opt.format ? opt.format(+input.value) : input.value; };
    input.addEventListener("input", () => { show(); onInput(+input.value); });
    show();
    return {
      input,
      set(v) { input.value = v; show(); }
    };
  }

  function playButton(parent, onToggle) {
    const b = html("button", { type: "button", class: "btn btn-play", "aria-pressed": "false" }, parent);
    const set = playing => {
      b.setAttribute("aria-pressed", String(playing));
      b.innerHTML = playing
        ? '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12" fill="currentColor"/><rect x="9.5" y="2" width="3.5" height="12" fill="currentColor"/></svg><span>Pause</span>'
        : '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2 L14 8 L3 14 Z" fill="currentColor"/></svg><span>Play</span>';
    };
    set(false);
    b.addEventListener("click", () => onToggle());
    return { el: b, set };
  }

  /* Animation loop that runs only while the figure is on screen and playing.
     step(dtSeconds) returns false to stop. Starts paused when the reader
     prefers reduced motion. */
  function animator(host, step, button) {
    let playing = false, onScreen = false, raf = 0, last = 0;
    function frame(t) {
      raf = 0;
      if (!playing || !onScreen) return;
      const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
      last = t;
      if (step(dt) === false) { api.pause(); return; }
      raf = requestAnimationFrame(frame);
    }
    function kick() { if (playing && onScreen && !raf) { last = 0; raf = requestAnimationFrame(frame); } }
    const io = new IntersectionObserver(es => { onScreen = es[0].isIntersecting; kick(); }, { threshold: 0.15 });
    io.observe(host);
    const api = {
      play() { playing = true; if (button) button.set(true); kick(); },
      pause() { playing = false; if (button) button.set(false); },
      toggle() { playing ? api.pause() : api.play(); },
      get playing() { return playing; },
      autoplay() { if (!reduceMotion.matches) api.play(); }
    };
    return api;
  }

  /* Registry --------------------------------------------------------------- */

  const builders = {};
  function add(name, fn) { builders[name] = fn; }
  function start() {
    document.querySelectorAll("figure[data-fig]").forEach(fig => {
      const fn = builders[fig.dataset.fig];
      if (!fn || fig.dataset.built) return;
      fig.dataset.built = "1";
      const mount = fig.querySelector(".fig-mount") || fig;
      mount.textContent = "";
      try { fn(mount, fig); } catch (err) {
        mount.textContent = "This figure could not be drawn in this browser.";
        console.error(err);
      }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else setTimeout(start, 0);

  window.BlogFigures = {
    svg, html, cssVar, erf, erfc, ncdf, nsf, npdf, bisect, linspace, logspace,
    scale, linearTicks, logTicks, fmt, label, LineChart, segmented, slider, playButton,
    animator, add, start, reduceMotion, MINUS
  };
})();
