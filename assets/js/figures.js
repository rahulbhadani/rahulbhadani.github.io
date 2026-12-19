/*
  Figures drawn in the browser, so they follow the light and dark
  themes and stay sharp at any size.

  <figure class="ringsim" data-ringsim>
    Live ring road simulation. Any <figcaption> inside is kept.

  <div class="fig" data-figure="NAME"></div>
    Static drawing. NAME is one of
    ring, coherent, bloch, followerstopper, timespace, fourier, minkowski.

  Pages that use either need
  <script src="assets/js/figures.js" defer></script>
*/

(function () {
  "use strict";

  /* Shared helpers ------------------------------------------------ */

  function mulberry(seed) {
    var t = seed >>> 0;
    return function () {
      t += 0x6D2B79F5;
      var r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(rand) {
    var u = 0;
    while (u === 0) u = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
  }
  function mean(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s / a.length; }
  function spread(a) {
    var m = mean(a), s = 0;
    for (var i = 0; i < a.length; i++) s += (a[i] - m) * (a[i] - m);
    return Math.sqrt(s / a.length);
  }
  function f1(n) { return (Math.round(n * 10) / 10).toString(); }
  function reduceMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /* Traffic model ------------------------------------------------- */
  /* Twenty-two vehicles on a 260 m single-lane ring. Human drivers
     follow the Intelligent Driver Model with random acceleration
     noise, which makes small disturbances grow into stop-and-go
     waves. Vehicle 0 can switch to the FollowerStopper controller
     (Stern et al., 2018) with a desired speed U set to 0.8 times the
     mean speed at the moment it is engaged. */

  var P = {
    N: 22, L: 260, len: 4.5,
    v0: 30, T: 1.2, a: 0.5, b: 1.5, s0: 2, delta: 4,
    noise: 0.2, dt: 0.1,
    uFactor: 0.8, gain: 0.5
  };

  function Ring(seed) {
    this.seed = seed;
    this.reset();
  }
  Ring.prototype.reset = function () {
    this.rand = mulberry(this.seed);
    var gap = P.L / P.N - P.len, lo = 0, hi = P.v0 * 0.999;
    for (var k = 0; k < 60; k++) {
      var m = (lo + hi) / 2;
      var s = (P.s0 + m * P.T) / Math.sqrt(1 - Math.pow(m / P.v0, 4));
      if (s > gap) hi = m; else lo = m;
    }
    this.x = new Float64Array(P.N);
    this.v = new Float64Array(P.N);
    this.acc = new Float64Array(P.N);
    for (var i = 0; i < P.N; i++) { this.x[i] = i * P.L / P.N; this.v[i] = lo; }
    this.v[5] = lo * 0.5;
    this.t = 0;
    this.engaged = false;
    this.U = 0;
  };
  Ring.prototype.engage = function (on) {
    this.engaged = on;
    if (on) this.U = P.uFactor * mean(this.v);
  };
  Ring.prototype.step = function () {
    var N = P.N, L = P.L, x = this.x, v = this.v, acc = this.acc, i, j, s;
    var root = 2 * Math.sqrt(P.a * P.b);
    for (i = 0; i < N; i++) {
      j = (i + 1) % N;
      s = x[j] - x[i]; if (s < 0) s += L; s -= P.len;
      var star = P.s0 + Math.max(0, v[i] * P.T + v[i] * (v[i] - v[j]) / root);
      acc[i] = P.a * (1 - Math.pow(v[i] / P.v0, P.delta) - Math.pow(star / Math.max(s, 0.1), 2)) + P.noise * gauss(this.rand);
    }
    if (this.engaged) {
      var dx = x[1] - x[0]; if (dx < 0) dx += L; dx -= P.len;
      var dm = Math.min(v[1] - v[0], 0);
      var x1 = 4.5 + dm * dm / 3, x2 = 5.25 + dm * dm / 2, x3 = 6.0 + dm * dm;
      var vl = Math.min(Math.max(v[1], 0), this.U), cmd;
      if (dx <= x1) cmd = 0;
      else if (dx <= x2) cmd = vl * (dx - x1) / (x2 - x1);
      else if (dx <= x3) cmd = vl + (this.U - vl) * (dx - x2) / (x3 - x2);
      else cmd = this.U;
      acc[0] = Math.min(1.5, Math.max(-3, P.gain * (cmd - v[0])));
    }
    for (i = 0; i < N; i++) {
      v[i] = Math.max(0, v[i] + acc[i] * P.dt);
      x[i] = (x[i] + v[i] * P.dt) % L;
    }
    for (i = 0; i < N; i++) {
      j = (i + 1) % N;
      s = x[j] - x[i]; if (s < 0) s += L;
      if (s - P.len < 0.3) { x[i] = (x[j] - P.len - 0.3 + L) % L; v[i] = Math.min(v[i], v[j]); }
    }
    this.t += P.dt;
  };

  /* Live simulation ----------------------------------------------- */

  var SIM_SPEED = 8;        // simulated seconds per real second
  var WINDOW = 240;         // seconds shown in the time-space strip
  var AUTO_ENGAGE = 100;    // seconds before the controller engages by itself

  function RingSim(fig) {
    var cap = fig.querySelector("figcaption");
    fig.innerHTML =
      '<div class="ringsim__stage">' +
        '<canvas class="ringsim__ring" role="img" aria-label="Animation of 22 vehicles driving around a ring road. One automated vehicle is drawn in orange."></canvas>' +
        '<span class="ringsim__clock" aria-hidden="true">t = 0 s</span>' +
        '<div class="ringsim__centre" aria-hidden="true"><span class="k">260 m ring, 22 vehicles</span><span class="v" data-centre>0.0 m/s</span><span class="k">mean speed</span></div>' +
      "</div>" +
      '<div class="ringsim__legend" aria-hidden="true"><span>Human driver</span><span class="av">Automated vehicle</span></div>' +
      '<div class="ringsim__strip">' +
        '<canvas class="ringsim__ts" role="img" aria-label="Time-space diagram. Each line is one vehicle, position on the ring against time. Flat stretches are stopped traffic."></canvas>' +
        '<div class="ringsim__axis" aria-hidden="true"><span>Position on the ring over the last ' + WINDOW + " s</span><span>now</span></div>" +
      "</div>" +
      '<div class="ringsim__controls">' +
        '<button class="btn btn--signal" type="button" data-act="engage">Engage the automated vehicle</button>' +
        '<button class="btn" type="button" data-act="play">Pause</button>' +
        '<button class="btn" type="button" data-act="restart">Restart</button>' +
      "</div>" +
      '<p class="ringsim__readout"><span class="ringsim__status" aria-live="polite">Human drivers only</span>' +
        "<span>Mean speed <b data-mean>0.0</b> m/s</span><span>Speed spread <b data-sd>0.0</b> m/s</span></p>";
    if (cap) fig.appendChild(cap);

    this.fig = fig;
    this.model = new Ring(7);
    this.ring = fig.querySelector(".ringsim__ring");
    this.ts = fig.querySelector(".ringsim__ts");
    this.rc = this.ring.getContext("2d");
    this.tc = this.ts.getContext("2d");
    this.clock = fig.querySelector(".ringsim__clock");
    this.centre = fig.querySelector("[data-centre]");
    this.status = fig.querySelector(".ringsim__status");
    this.outMean = fig.querySelector("[data-mean]");
    this.outSd = fig.querySelector("[data-sd]");
    this.btnEngage = fig.querySelector('[data-act="engage"]');
    this.btnPlay = fig.querySelector('[data-act="play"]');
    this.touched = false;
    this.paused = reduceMotion();
    this.visible = false;
    this.raf = 0;
    this.last = 0;
    this.pending = 0;
    this.colPending = 0;
    this.lastReadout = 0;

    var self = this;
    this.btnEngage.addEventListener("click", function () {
      self.touched = true;
      self.setEngaged(!self.model.engaged);
      if (self.paused) self.togglePlay();
    });
    this.btnPlay.addEventListener("click", function () { self.togglePlay(); });
    fig.querySelector('[data-act="restart"]').addEventListener("click", function () {
      self.touched = false;
      self.model.reset();
      self.setEngaged(false);
      self.clearStrip();
      self.draw();
      self.readout(true);
    });

    this.readColors();
    this.resize();
    this.syncPlayLabel();

    if ("ResizeObserver" in window) {
      new ResizeObserver(function () { self.resize(); }).observe(fig);
    } else {
      window.addEventListener("resize", function () { self.resize(); });
    }
    document.addEventListener("themechange", function () {
      self.readColors();
      self.clearStrip();
      self.draw();
    });
    document.addEventListener("visibilitychange", function () { self.loop(); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        self.visible = entries[0].isIntersecting;
        self.loop();
      }, { threshold: 0.05 }).observe(fig);
    } else {
      this.visible = true;
      this.loop();
    }
  }

  RingSim.prototype.readColors = function () {
    var cs = getComputedStyle(this.fig);
    var g = function (n) { return cs.getPropertyValue(n).trim(); };
    this.col = {
      ink: g("--ink"), ink2: g("--ink-2"), ink3: g("--ink-3"), rule: g("--rule"),
      paper: g("--paper"), paper2: g("--paper-2"), paper3: g("--paper-3"),
      signal: g("--signal"), accent: g("--accent")
    };
  };

  RingSim.prototype.resize = function () {
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    var r = this.ring.getBoundingClientRect();
    var t = this.ts.getBoundingClientRect();
    if (!r.width || !t.width) return;
    this.dpr = dpr;
    this.ring.width = Math.round(r.width * dpr);
    this.ring.height = Math.round(r.height * dpr);
    var w = Math.round(t.width * dpr), h = Math.round(t.height * dpr);
    if (w !== this.ts.width || h !== this.ts.height) {
      this.ts.width = w;
      this.ts.height = h;
      this.colDt = WINDOW / w;
      this.clearStrip();
    }
    this.draw();
  };

  RingSim.prototype.clearStrip = function () {
    this.tc.fillStyle = this.col.paper;
    this.tc.fillRect(0, 0, this.ts.width, this.ts.height);
  };

  RingSim.prototype.column = function () {
    var c = this.tc, w = this.ts.width, h = this.ts.height, d = this.dpr;
    c.drawImage(this.ts, -1, 0);
    c.fillStyle = this.col.paper;
    c.fillRect(w - 1, 0, 1, h);
    var pad = 4 * d, span = h - 2 * pad, x = this.model.x;
    c.fillStyle = this.col.ink2;
    for (var i = 1; i < P.N; i++) {
      c.fillRect(w - 1, pad + span * (1 - x[i] / P.L) - d * 0.75, 1, Math.max(1.5, d * 1.5));
    }
    c.fillStyle = this.col.signal;
    c.fillRect(w - 1, pad + span * (1 - x[0] / P.L) - d, 1, Math.max(2, d * 2));
  };

  RingSim.prototype.draw = function () {
    var c = this.rc, W = this.ring.width, H = this.ring.height, d = this.dpr || 1;
    if (!W) return;
    var cx = W / 2, cy = H / 2, S = Math.min(W, H);
    var R = S * 0.36, road = S * 0.075;
    c.clearRect(0, 0, W, H);

    c.lineWidth = road;
    c.strokeStyle = this.col.paper3;
    c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();

    c.lineWidth = d;
    c.strokeStyle = this.col.ink3;
    c.beginPath(); c.arc(cx, cy, R + road / 2, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(cx, cy, R - road / 2, 0, Math.PI * 2); c.stroke();

    // distance marks every 20 m
    c.strokeStyle = this.col.ink3;
    for (var m = 0; m < P.L; m += 20) {
      var a0 = m / P.L * Math.PI * 2 - Math.PI / 2;
      var r1 = R + road / 2 + 3 * d, r2 = R + road / 2 + (m % 100 === 0 ? 11 : 6) * d;
      c.beginPath();
      c.moveTo(cx + r1 * Math.cos(a0), cy + r1 * Math.sin(a0));
      c.lineTo(cx + r2 * Math.cos(a0), cy + r2 * Math.sin(a0));
      c.stroke();
    }

    var carL = P.len / P.L * Math.PI * 2 * R, carW = road * 0.36;
    var x = this.model.x, v = this.model.v;
    for (var i = P.N - 1; i >= 0; i--) {
      var ang = x[i] / P.L * Math.PI * 2 - Math.PI / 2;
      c.save();
      c.translate(cx + R * Math.cos(ang), cy + R * Math.sin(ang));
      c.rotate(ang + Math.PI / 2);
      if (i === 0) {
        c.fillStyle = this.col.signal;
        c.fillRect(-carL / 2 - d, -carW / 2 - d, carL + 2 * d, carW + 2 * d);
      } else {
        c.fillStyle = v[i] < 0.5 ? this.col.ink : this.col.ink2;
        c.fillRect(-carL / 2, -carW / 2, carL, carW);
      }
      c.restore();
    }

    this.centre.textContent = f1(mean(v)) + " m/s";
    this.clock.textContent = "t = " + Math.floor(this.model.t) + " s";
  };

  RingSim.prototype.readout = function (force) {
    var now = performance.now();
    if (!force && now - this.lastReadout < 250) return;
    this.lastReadout = now;
    this.outMean.textContent = f1(mean(this.model.v));
    this.outSd.textContent = f1(spread(this.model.v));
  };

  RingSim.prototype.setEngaged = function (on) {
    this.model.engage(on);
    this.btnEngage.textContent = on ? "Release the automated vehicle" : "Engage the automated vehicle";
    this.status.textContent = on
      ? "Controller engaged, U = " + f1(this.model.U) + " m/s"
      : "Human drivers only";
    this.status.classList.toggle("is-on", on);
  };

  RingSim.prototype.syncPlayLabel = function () {
    this.btnPlay.textContent = this.paused ? "Play" : "Pause";
    this.btnPlay.setAttribute("aria-pressed", this.paused ? "true" : "false");
  };

  RingSim.prototype.togglePlay = function () {
    this.paused = !this.paused;
    this.syncPlayLabel();
    this.loop();
  };

  RingSim.prototype.loop = function () {
    var run = this.visible && !this.paused && !document.hidden;
    var self = this;
    if (run && !this.raf) {
      this.last = 0;
      this.raf = requestAnimationFrame(function tick(ts) {
        if (!(self.visible && !self.paused && !document.hidden)) { self.raf = 0; return; }
        var dt = self.last ? Math.min(0.05, (ts - self.last) / 1000) : 0;
        self.last = ts;
        self.pending += dt * SIM_SPEED;
        while (self.pending >= P.dt) {
          self.model.step();
          self.pending -= P.dt;
          self.colPending += P.dt;
          while (self.colPending >= self.colDt) { self.colPending -= self.colDt; self.column(); }
          if (!self.touched && !self.model.engaged && self.model.t >= AUTO_ENGAGE) self.setEngaged(true);
        }
        self.draw();
        self.readout(false);
        self.raf = requestAnimationFrame(tick);
      });
    }
    if (!run) this.draw();
  };

  /* Static figures ------------------------------------------------ */

  function svg(w, h, body, label) {
    return '<svg viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="' + label + '" xmlns="http://www.w3.org/2000/svg">' + body + "</svg>";
  }
  function path(pts) {
    return pts.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join("");
  }
  function arrowHead(x, y, ang, size) {
    var a1 = ang + Math.PI * 0.85, a2 = ang - Math.PI * 0.85;
    return '<path class="fill-ink" d="M' + x.toFixed(1) + " " + y.toFixed(1) +
      "L" + (x + size * Math.cos(a1)).toFixed(1) + " " + (y + size * Math.sin(a1)).toFixed(1) +
      "L" + (x + size * Math.cos(a2)).toFixed(1) + " " + (y + size * Math.sin(a2)).toFixed(1) + 'Z"/>';
  }

  var FIG = {};

  FIG.ring = function () {
    var cx = 120, cy = 120, R = 80, out = "";
    out += '<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="none" style="stroke:var(--paper-3)" stroke-width="20"/>';
    out += '<circle class="ln-3" cx="' + cx + '" cy="' + cy + '" r="' + (R + 10) + '"/>';
    out += '<circle class="ln-3" cx="' + cx + '" cy="' + cy + '" r="' + (R - 10) + '"/>';
    var gaps = [], sum = 0, i;
    for (i = 0; i < 22; i++) { var g = 1 + 0.78 * Math.cos(2 * Math.PI * i / 22 + 0.6); gaps.push(g); sum += g; }
    var s = 0;
    for (i = 0; i < 22; i++) {
      var ang = s / sum * Math.PI * 2 - Math.PI / 2;
      s += gaps[i];
      var px = cx + R * Math.cos(ang), py = cy + R * Math.sin(ang);
      var deg = ang * 180 / Math.PI + 90;
      out += '<rect class="' + (i === 0 ? "fill-signal" : "fill-ink") + '" x="-6" y="-3.5" width="12" height="7" transform="translate(' + px.toFixed(1) + " " + py.toFixed(1) + ") rotate(" + deg.toFixed(1) + ')"/>';
    }
    out += '<text x="' + cx + '" y="' + (cy - 4) + '" text-anchor="middle">stop-and-go wave</text>';
    out += '<text x="' + cx + '" y="' + (cy + 12) + '" text-anchor="middle">on a ring road</text>';
    return svg(240, 240, out, "Ring road with 22 vehicles bunched into a traffic wave and one automated vehicle in orange");
  };

  FIG.coherent = function () {
    var out = "", ox = 160, oy = 132, d = 72;
    out += '<path class="ln-2" d="M24 ' + oy + "H296M" + ox + " 220V28" + '"/>';
    out += arrowHead(296, oy, 0, 6) + arrowHead(ox, 28, -Math.PI / 2, 6);
    out += '<text class="m" x="290" y="' + (oy + 18) + '">x</text><text class="m" x="' + (ox + 9) + '" y="34">p</text>';
    [-1, 1].forEach(function (sgn) {
      var cx = ox + sgn * d;
      [34, 24, 14].forEach(function (r, k) {
        out += '<circle class="fill-wash" cx="' + cx + '" cy="' + oy + '" r="' + r + '"/>';
        out += '<circle class="ln-accent" style="opacity:' + (0.35 + 0.3 * k) + '" cx="' + cx + '" cy="' + oy + '" r="' + r + '"/>';
      });
      out += '<circle class="fill-accent" cx="' + cx + '" cy="' + oy + '" r="2.5"/>';
    });
    out += '<text class="m lbl" x="' + (ox + d + 22) + '" y="' + (oy - 38) + '">|α⟩</text>';
    out += '<text class="m lbl" x="' + (ox - d - 52) + '" y="' + (oy - 38) + '">|−α⟩</text>';
    out += '<circle class="ln-dash" cx="' + ox + '" cy="' + oy + '" r="14"/>';
    out += '<path class="ln" d="M' + (ox - d) + " " + (oy + 40) + "Q" + (ox - d / 2) + " " + (oy + 70) + " " + (ox - 6) + " " + (oy + 22) + '"/>';
    out += arrowHead(ox - 6, oy + 22, -1.1, 7);
    out += '<text class="m" x="' + (ox - d / 2 - 14) + '" y="' + (oy + 78) + '">D(α)</text>';
    out += '<text x="' + (ox + 20) + '" y="' + (oy + 62) + '">|−α⟩ shifted to vacuum</text>';
    return svg(320, 232, out, "Phase space of two coherent states at plus and minus alpha, with a displacement that moves one of them to the vacuum");
  };

  FIG.bloch = function () {
    var cx = 130, cy = 128, r = 88, az = -0.6, el = 0.3, out = "";
    function P3(X, Y, Z) {
      var u = X * Math.cos(az) + Y * Math.sin(az);
      var w = -X * Math.sin(az) + Y * Math.cos(az);
      return [cx + r * u, cy - r * (Z * Math.cos(el) + w * Math.sin(el)), w];
    }
    out += '<circle class="fill-wash" cx="' + cx + '" cy="' + cy + '" r="' + r + '"/>';
    out += '<circle class="ln" cx="' + cx + '" cy="' + cy + '" r="' + r + '"/>';
    var front = [], back = [];
    for (var t = 0; t <= 360; t += 4) {
      var p = P3(Math.cos(t * Math.PI / 180), Math.sin(t * Math.PI / 180), 0);
      (p[2] > 0 ? back : front).push(p);
    }
    function seg(list, cls) {
      // split where the sequence jumps
      var parts = [[]], i;
      for (i = 0; i < list.length; i++) {
        if (i && Math.abs(list[i][0] - list[i - 1][0]) + Math.abs(list[i][1] - list[i - 1][1]) > 20) parts.push([]);
        parts[parts.length - 1].push(list[i]);
      }
      return parts.map(function (q) { return q.length > 1 ? '<path class="' + cls + '" d="' + path(q) + '"/>' : ""; }).join("");
    }
    out += seg(back, "ln-dash") + seg(front, "ln-2");
    var axes = [[[0, 0, 1.25], "z"], [[1.35, 0, 0], "x"], [[0, 1.3, 0], "y"]];
    axes.forEach(function (ax) {
      var e = P3(ax[0][0], ax[0][1], ax[0][2]);
      out += '<path class="ln-3" d="M' + cx + " " + cy + "L" + e[0].toFixed(1) + " " + e[1].toFixed(1) + '"/>';
      out += '<text class="m" x="' + (e[0] + 5).toFixed(1) + '" y="' + (e[1] + 4).toFixed(1) + '">' + ax[1] + "</text>";
    });
    var th = 0.9, ph = 1.05;
    var s = P3(Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th));
    var foot = P3(Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), 0);
    out += '<path class="ln-dash" d="M' + s[0].toFixed(1) + " " + s[1].toFixed(1) + "L" + foot[0].toFixed(1) + " " + foot[1].toFixed(1) + "L" + cx + " " + cy + '"/>';
    out += '<path class="ln-accent" d="M' + cx + " " + cy + "L" + s[0].toFixed(1) + " " + s[1].toFixed(1) + '"/>';
    out += '<circle class="fill-accent" cx="' + s[0].toFixed(1) + '" cy="' + s[1].toFixed(1) + '" r="4"/>';
    out += '<text class="m lbl" x="' + (s[0] + 8).toFixed(1) + '" y="' + (s[1] - 6).toFixed(1) + '">|ψ⟩</text>';
    out += '<text class="m lbl" x="' + (cx + 8) + '" y="' + (cy - r - 22) + '">|0⟩</text>';
    out += '<text class="m lbl" x="' + (cx + 8) + '" y="' + (cy + r + 18) + '">|1⟩</text>';
    return svg(260, 256, out, "Bloch sphere with a qubit state vector");
  };

  FIG.followerstopper = function () {
    var L = 46, R = 324, T = 14, B = 196;
    var dvMin = -7, dvMax = 2, gMax = 32, out = "";
    function X(dv) { return L + (dv - dvMin) / (dvMax - dvMin) * (R - L); }
    function Y(g) { return B - Math.min(g, gMax) / gMax * (B - T); }
    function bound(x0, dk) {
      var pts = [];
      for (var dv = dvMin; dv <= dvMax + 1e-9; dv += 0.1) {
        var m = Math.min(dv, 0);
        pts.push([X(dv), Y(x0 + m * m / (2 * dk))]);
      }
      return pts;
    }
    var b1 = bound(4.5, 1.5), b2 = bound(5.25, 1.0), b3 = bound(6.0, 0.5);
    function band(lower, upper, style) {
      var pts = upper.concat(lower.slice().reverse());
      return '<path style="' + style + '" d="' + path(pts) + 'Z"/>';
    }
    var floor = b1.map(function (p) { return [p[0], B]; });
    var ceil = b1.map(function (p) { return [p[0], T]; });
    out += band(b3, ceil, "fill:var(--paper)");
    out += band(b2, b3, "fill:var(--accent-wash)");
    out += band(b1, b2, "fill:var(--accent);opacity:.3");
    out += band(floor, b1, "fill:var(--ink);opacity:.16");
    out += '<path class="ln-2" d="' + path(b1) + '"/><path class="ln-2" d="' + path(b2) + '"/><path class="ln-2" d="' + path(b3) + '"/>';
    out += '<path class="ln" d="M' + L + " " + T + "V" + B + "H" + R + '"/>';
    out += '<path class="ln-dash" d="M' + X(0) + " " + T + "V" + B + '"/>';
    [-6, -4, -2, 0, 2].forEach(function (v) {
      out += '<path class="ln" d="M' + X(v) + " " + B + "v4" + '"/><text x="' + X(v) + '" y="' + (B + 16) + '" text-anchor="middle">' + (v < 0 ? "−" + (-v) : v) + "</text>";
    });
    [0, 10, 20, 30].forEach(function (g) {
      out += '<path class="ln" d="M' + L + " " + Y(g) + "h-4" + '"/><text x="' + (L - 8) + '" y="' + (Y(g) + 4) + '" text-anchor="end">' + g + "</text>";
    });
    out += '<text x="' + ((L + R) / 2) + '" y="' + (B + 34) + '" text-anchor="middle">relative speed Δv (m/s)</text>';
    out += '<text x="14" y="' + ((T + B) / 2) + '" text-anchor="middle" transform="rotate(-90 14 ' + ((T + B) / 2) + ')">gap Δx (m)</text>';
    out += '<text class="lbl" x="' + X(-6.2) + '" y="' + Y(4) + '">stop</text>';
    out += '<text class="lbl" x="' + X(-4.75) + '" y="' + Y(12.4) + '">follow</text>';
    out += '<text class="lbl" x="' + X(-3.05) + '" y="' + Y(10.9) + '">blend</text>';
    out += '<text class="lbl" x="' + X(-1.6) + '" y="' + Y(24) + '">cruise at U</text>';
    return svg(340, 236, out, "FollowerStopper command regions in the plane of relative speed and gap");
  };

  FIG.fourier = function () {
    var L = 16, R = 324, mid = 96, A = 62, out = "";
    function X(t) { return L + t / (4 * Math.PI) * (R - L); }
    function series(N) {
      var pts = [];
      for (var t = 0; t <= 4 * Math.PI + 1e-9; t += 4 * Math.PI / 600) {
        var s = 0;
        for (var k = 1; k <= N; k += 2) s += Math.sin(k * t) / k;
        pts.push([X(t), mid - A * 4 / Math.PI * s]);
      }
      return pts;
    }
    out += '<path class="ln-3" d="M' + L + " " + mid + "H" + R + '"/>';
    var sq = [[X(0), mid], [X(0), mid - A], [X(Math.PI), mid - A], [X(Math.PI), mid + A], [X(2 * Math.PI), mid + A], [X(2 * Math.PI), mid - A], [X(3 * Math.PI), mid - A], [X(3 * Math.PI), mid + A], [X(4 * Math.PI), mid + A], [X(4 * Math.PI), mid]];
    out += '<path class="ln-dash" d="' + path(sq) + '"/>';
    out += '<path class="ln-3" d="' + path(series(1)) + '"/>';
    out += '<path class="ln-2" d="' + path(series(5)) + '"/>';
    out += '<path class="ln-accent" d="' + path(series(25)) + '"/>';
    out += '<text x="' + X(0.5 * Math.PI) + '" y="' + (mid - A - 12) + '" text-anchor="middle">N = 25</text>';
    out += '<text x="' + X(1.5 * Math.PI) + '" y="' + (mid + A + 20) + '" text-anchor="middle">N = 1, 5, 25 terms</text>';
    return svg(340, 190, out, "Fourier partial sums approaching a square wave");
  };

  FIG.minkowski = function () {
    var s = 38, ox = 40, oy = 176, out = "";
    function pt(p) { return [ox + p[0] * s, oy - p[1] * s]; }
    var A = [[0, 0], [2, 0], [2, 2], [0, 2]];
    var B = [[0, 0], [1.4, 0], [0.7, 1.2]];
    var sums = [];
    A.forEach(function (a) { B.forEach(function (b) { sums.push([a[0] + b[0], a[1] + b[1]]); }); });
    sums.sort(function (p, q) { return p[0] - q[0] || p[1] - q[1]; });
    function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lower = [], upper = [];
    sums.forEach(function (p) { while (lower.length > 1 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); });
    sums.slice().reverse().forEach(function (p) { while (upper.length > 1 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); });
    var hull = lower.slice(0, -1).concat(upper.slice(0, -1));
    out += '<path class="ln" d="' + path(hull.map(pt)) + 'Z"/>';
    A.forEach(function (a) {
      out += '<path class="ln-3" d="' + path(B.map(function (b) { return pt([a[0] + b[0], a[1] + b[1]]); })) + 'Z"/>';
    });
    out += '<path class="fill-wash" d="' + path(A.map(pt)) + 'Z"/><path class="ln-accent" d="' + path(A.map(pt)) + 'Z"/>';
    var bo = [255, 176];
    out += '<path class="fill-wash" d="' + path(B.map(function (b) { return [bo[0] + b[0] * s, bo[1] - b[1] * s]; })) + 'Z"/>';
    out += '<path class="ln-accent" d="' + path(B.map(function (b) { return [bo[0] + b[0] * s, bo[1] - b[1] * s]; })) + 'Z"/>';
    out += '<text class="lbl m" x="' + (ox + s * 0.8) + '" y="' + (oy - s * 0.85) + '">A</text>';
    out += '<text class="lbl m" x="' + (bo[0] + s * 0.55) + '" y="' + (bo[1] - s * 0.3) + '">B</text>';
    out += '<text class="lbl m" x="' + (ox + s * 2.05) + '" y="' + (oy - s * 3.35) + '">A ⊕ B</text>';
    return svg(330, 196, out, "Minkowski sum of a square and a triangle");
  };

  var tsCache = null;
  function timespaceData() {
    if (tsCache) return tsCache;
    var m = new Ring(11), out = [], i;
    for (i = 0; i < P.N; i++) out.push([]);
    for (var k = 0; k <= 3600; k++) {
      if (k === 1800) m.engage(true);
      if (k % 10 === 0) for (i = 0; i < P.N; i++) out[i].push(m.x[i]);
      m.step();
    }
    tsCache = out;
    return out;
  }

  FIG.timespace = function (el) {
    var W = Math.max(320, Math.round(el.clientWidth || 900)), H = W < 600 ? 190 : 230;
    var L = 10, R = W - 10, T = 22, B = H - 26, data = timespaceData(), out = "";
    var n = data[0].length - 1;
    function X(k) { return L + k / n * (R - L); }
    function Y(x) { return B - x / P.L * (B - T); }
    data.forEach(function (series, i) {
      var d = "", prev = null;
      series.forEach(function (x, k) {
        d += (prev === null || prev - x > P.L / 2 ? "M" : "L") + X(k).toFixed(1) + " " + Y(x).toFixed(1);
        prev = x;
      });
      out += '<path class="' + (i === 0 ? "ln-signal" : "ln-3") + '" d="' + d + '"/>';
    });
    var mid = X(n / 2);
    out += '<path class="ln" d="M' + mid.toFixed(1) + " " + (T - 8) + "V" + B + '"/>';
    out += '<text x="' + (mid - 8).toFixed(1) + '" y="' + (T - 10) + '" text-anchor="end">human drivers only</text>';
    out += '<text x="' + (mid + 8).toFixed(1) + '" y="' + (T - 10) + '">automated vehicle engaged</text>';
    out += '<path class="ln-2" d="M' + L + " " + B + "H" + R + '"/>';
    out += '<text x="' + L + '" y="' + (H - 6) + '">0 s</text><text x="' + R + '" y="' + (H - 6) + '" text-anchor="end">360 s</text>';
    out += '<text x="' + ((L + R) / 2) + '" y="' + (H - 6) + '" text-anchor="middle">time</text>';
    return svg(W, H, out, "Simulated vehicle trajectories on a ring road. Stop-and-go waves appear on the left and fade after the automated vehicle engages");
  };

  /* Start-up ------------------------------------------------------ */

  function renderFigures() {
    document.querySelectorAll("[data-figure]").forEach(function (el) {
      var f = FIG[el.getAttribute("data-figure")];
      if (f) el.innerHTML = f(el);
    });
  }

  function init() {
    renderFigures();
    document.querySelectorAll("[data-ringsim]").forEach(function (fig) { new RingSim(fig); });
    var wide = document.querySelectorAll('[data-figure="timespace"]');
    if (wide.length) {
      var w0 = window.innerWidth, timer;
      window.addEventListener("resize", function () {
        if (Math.abs(window.innerWidth - w0) < 40) return;
        w0 = window.innerWidth;
        clearTimeout(timer);
        timer = setTimeout(function () { wide.forEach(function (el) { el.innerHTML = FIG.timespace(el); }); }, 150);
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
