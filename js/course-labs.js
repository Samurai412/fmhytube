/* ==========================================================================
   suntube — Interactive Math Micro-Labs (Pure Canvas + DOM)
   ========================================================================== */

(() => {
  "use strict";

  function themePalette() {
    const cs = getComputedStyle(document.documentElement);
    const get = (v, fb) => (cs.getPropertyValue(v) || "").trim() || fb;
    return {
      bg: get("--bg-canvas", "#09090b"),
      surface: get("--bg-surface", "#111114"),
      text: get("--text-primary", "#f4f4f5"),
      muted: get("--text-muted", "#71717a"),
      secondary: get("--text-secondary", "#a1a1aa"),
      accent: get("--accent", "#e5a93c"),
      border: get("--border-hairline-strong", "rgba(255,255,255,0.14)"),
      grid: "rgba(128,128,140,0.16)",
      blue: "#60a5fa",
      green: "#4ade80",
      red: "#f87171",
    };
  }

  function setupHiDPI(canvas, logicalW, logicalH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
    canvas.style.width = "100%";
    canvas.style.maxWidth = `${logicalW}px`;
    canvas.style.aspectRatio = `${logicalW} / ${logicalH}`;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function drawArrow(ctx, x1, y1, x2, y2, color, width = 2.2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    if (len > 8) {
      const ang = Math.atan2(dy, dx);
      const head = 8;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - head * Math.cos(ang - 0.42), y2 - head * Math.sin(ang - 0.42));
      ctx.lineTo(x2 - head * Math.cos(ang + 0.42), y2 - head * Math.sin(ang + 0.42));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  const LABS = {
    "1.1": {
      title: "Interactive Lab: Cosine Similarity vs. Euclidean Distance",
      desc: "Scale vector u or rotate either vector. Notice how cosine similarity stays invariant to positive scaling while L2 distance grows.",
      render() {
        return `
          <div class="course-lab-grid">
            <div class="course-lab-canvas-wrap">
              <canvas id="lab-canvas-1-1"></canvas>
            </div>
            <div class="course-lab-controls">
              <label class="course-lab-slider">
                <span>Vector <strong>u</strong> angle: <strong id="lab11-ua-val">35°</strong></span>
                <input type="range" id="lab11-ua" min="0" max="355" value="35" />
              </label>
              <label class="course-lab-slider">
                <span>Vector <strong>u</strong> scale: <strong id="lab11-us-val">1.0×</strong></span>
                <input type="range" id="lab11-us" min="0.4" max="2.6" step="0.1" value="1.0" />
              </label>
              <label class="course-lab-slider">
                <span>Vector <strong>v</strong> angle: <strong id="lab11-va-val">75°</strong></span>
                <input type="range" id="lab11-va" min="0" max="355" value="75" />
              </label>
              <div class="course-lab-metrics" id="lab11-metrics"></div>
            </div>
          </div>
        `;
      },
      mount(root) {
        const canvas = root.querySelector("#lab-canvas-1-1");
        const ua = root.querySelector("#lab11-ua");
        const us = root.querySelector("#lab11-us");
        const va = root.querySelector("#lab11-va");
        const uaVal = root.querySelector("#lab11-ua-val");
        const usVal = root.querySelector("#lab11-us-val");
        const vaVal = root.querySelector("#lab11-va-val");
        const metricsEl = root.querySelector("#lab11-metrics");

        function update() {
          const p = themePalette();
          const W = 380;
          const H = 260;
          const ctx = setupHiDPI(canvas, W, H);
          const cx = W / 2;
          const cy = H / 2;
          const unitPx = 42;

          const angU = (parseFloat(ua.value) * Math.PI) / 180;
          const scaleU = parseFloat(us.value);
          const angV = (parseFloat(va.value) * Math.PI) / 180;

          uaVal.textContent = `${ua.value}°`;
          usVal.textContent = `${scaleU.toFixed(1)}×`;
          vaVal.textContent = `${va.value}°`;

          const ux = Math.cos(angU) * scaleU;
          const uy = Math.sin(angU) * scaleU;
          const vx = Math.cos(angV) * 1.4;
          const vy = Math.sin(angV) * 1.4;

          ctx.fillStyle = p.bg;
          ctx.fillRect(0, 0, W, H);

          // Grid
          ctx.strokeStyle = p.grid;
          ctx.lineWidth = 1;
          for (let x = cx % unitPx; x < W; x += unitPx) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
          }
          for (let y = cy % unitPx; y < H; y += unitPx) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
          }
          // Axes
          ctx.strokeStyle = p.border;
          ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(W, cy); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, H); ctx.stroke();

          const pxU = cx + ux * unitPx;
          const pyU = cy - uy * unitPx;
          const pxV = cx + vx * unitPx;
          const pyV = cy - vy * unitPx;

          // Distance dashed line
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = p.muted;
          ctx.beginPath(); ctx.moveTo(pxU, pyU); ctx.lineTo(pxV, pyV); ctx.stroke();
          ctx.restore();

          drawArrow(ctx, cx, cy, pxU, pyU, p.accent, 2.5);
          drawArrow(ctx, cx, cy, pxV, pyV, p.blue, 2.5);

          ctx.font = "600 12px sans-serif";
          ctx.fillStyle = p.accent;
          ctx.fillText("u", pxU + 6, pyU - 6);
          ctx.fillStyle = p.blue;
          ctx.fillText("v", pxV + 6, pyV - 6);

          const dot = ux * vx + uy * vy;
          const l1u = Math.abs(ux) + Math.abs(uy);
          const l2u = Math.hypot(ux, uy);
          const l2v = Math.hypot(vx, vy);
          const l2dist = Math.hypot(ux - vx, uy - vy);
          const cos = dot / (l2u * l2v);

          metricsEl.innerHTML = `
            <div class="course-lab-metric"><span>u · v (dot)</span><strong>${dot.toFixed(2)}</strong></div>
            <div class="course-lab-metric"><span>cos(u, v)</span><strong>${cos.toFixed(3)}</strong></div>
            <div class="course-lab-metric"><span>||u - v||₂</span><strong>${l2dist.toFixed(2)}</strong></div>
            <div class="course-lab-metric"><span>||u||₁ / ||u||₂</span><strong>${l1u.toFixed(2)} / ${l2u.toFixed(2)}</strong></div>
          `;
        }

        [ua, us, va].forEach((el) => el.addEventListener("input", update));
        update();
      },
    },

    "1.2": {
      title: "Interactive Lab: 2×2 Matrix Transformation & Bias",
      desc: "Watch how columns of W move basis vectors î and ĵ, transforming the unit square. When columns are collinear, det(W) = 0 and space collapses.",
      render() {
        return `
          <div class="course-lab-grid">
            <div class="course-lab-canvas-wrap">
              <canvas id="lab-canvas-1-2"></canvas>
            </div>
            <div class="course-lab-controls">
              <div class="course-lab-presets">
                <button type="button" class="course-lab-preset" data-m="1,0,0,1,0,0">Identity</button>
                <button type="button" class="course-lab-preset" data-m="1,1.2,0,1,0,0">Shear</button>
                <button type="button" class="course-lab-preset" data-m="0.7,-0.7,0.7,0.7,0,0">Rotate 45°</button>
                <button type="button" class="course-lab-preset" data-m="1,0.5,2,1,0,0">Rank-1 Collapse</button>
              </div>
              <div class="course-lab-matrix-grid">
                <label class="course-lab-slider"><span>w₁₁: <strong id="lab12-a-v">1.2</strong></span><input type="range" id="lab12-a" min="-2" max="2" step="0.1" value="1.2" /></label>
                <label class="course-lab-slider"><span>w₁₂: <strong id="lab12-b-v">0.6</strong></span><input type="range" id="lab12-b" min="-2" max="2" step="0.1" value="0.6" /></label>
                <label class="course-lab-slider"><span>w₂₁: <strong id="lab12-c-v">0.0</strong></span><input type="range" id="lab12-c" min="-2" max="2" step="0.1" value="0.0" /></label>
                <label class="course-lab-slider"><span>w₂₂: <strong id="lab12-d-v">1.0</strong></span><input type="range" id="lab12-d" min="-2" max="2" step="0.1" value="1.0" /></label>
                <label class="course-lab-slider"><span>bias b₁: <strong id="lab12-bx-v">0.0</strong></span><input type="range" id="lab12-bx" min="-1.5" max="1.5" step="0.1" value="0.0" /></label>
                <label class="course-lab-slider"><span>bias b₂: <strong id="lab12-by-v">0.0</strong></span><input type="range" id="lab12-by" min="-1.5" max="1.5" step="0.1" value="0.0" /></label>
              </div>
              <div class="course-lab-metrics" id="lab12-metrics"></div>
            </div>
          </div>
        `;
      },
      mount(root) {
        const canvas = root.querySelector("#lab-canvas-1-2");
        const ids = ["a", "b", "c", "d", "bx", "by"];
        const inputs = Object.fromEntries(ids.map((k) => [k, root.querySelector(`#lab12-${k}`)]));
        const vals = Object.fromEntries(ids.map((k) => [k, root.querySelector(`#lab12-${k}-v`)]));
        const metricsEl = root.querySelector("#lab12-metrics");

        function update() {
          const p = themePalette();
          const W = 380;
          const H = 260;
          const ctx = setupHiDPI(canvas, W, H);
          const cx = W / 2;
          const cy = H / 2;
          const unit = 44;

          const a = parseFloat(inputs.a.value);
          const b = parseFloat(inputs.b.value);
          const c = parseFloat(inputs.c.value);
          const d = parseFloat(inputs.d.value);
          const bx = parseFloat(inputs.bx.value);
          const by = parseFloat(inputs.by.value);

          ids.forEach((k) => {
            vals[k].textContent = parseFloat(inputs[k].value).toFixed(1);
          });

          const tx = (x, y) => cx + (a * x + b * y + bx) * unit;
          const ty = (x, y) => cy - (c * x + d * y + by) * unit;

          ctx.fillStyle = p.bg;
          ctx.fillRect(0, 0, W, H);

          // Reference axes
          ctx.strokeStyle = p.grid;
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(W, cy); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, H); ctx.stroke();

          // Original unit square (ghost)
          ctx.strokeStyle = p.border;
          ctx.strokeRect(cx, cy - unit, unit, unit);

          // Transformed unit square
          ctx.fillStyle = "rgba(229, 169, 60, 0.16)";
          ctx.strokeStyle = p.accent;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(tx(0, 0), ty(0, 0));
          ctx.lineTo(tx(1, 0), ty(1, 0));
          ctx.lineTo(tx(1, 1), ty(1, 1));
          ctx.lineTo(tx(0, 1), ty(0, 1));
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Basis vectors from shifted origin
          const ox = tx(0, 0);
          const oy = ty(0, 0);
          drawArrow(ctx, ox, oy, tx(1, 0), ty(1, 0), p.green, 2.3);
          drawArrow(ctx, ox, oy, tx(0, 1), ty(0, 1), p.blue, 2.3);

          const det = a * d - b * c;
          metricsEl.innerHTML = `
            <div class="course-lab-metric"><span>det(W) (area scale)</span><strong>${det.toFixed(2)}</strong></div>
            <div class="course-lab-metric"><span>Rank</span><strong>${Math.abs(det) < 0.05 ? "1 (Collapsed)" : "2 (Full)"}</strong></div>
          `;
        }

        root.querySelectorAll(".course-lab-preset").forEach((btn) => {
          btn.addEventListener("click", () => {
            const nums = btn.getAttribute("data-m").split(",");
            ids.forEach((k, idx) => { inputs[k].value = nums[idx]; });
            update();
          });
        });

        ids.forEach((k) => inputs[k].addEventListener("input", update));
        update();
      },
    },

    "4.2": {
      title: "Interactive Lab: Gradient Descent Step Size & Divergence",
      desc: "Explore L(w) = a·w². Small learning rates crawl; moderate rates converge cleanly; η > 1/a oscillates or diverges.",
      render() {
        return `
          <div class="course-lab-grid">
            <div class="course-lab-canvas-wrap">
              <canvas id="lab-canvas-4-2"></canvas>
            </div>
            <div class="course-lab-controls">
              <label class="course-lab-slider">
                <span>Learning rate η: <strong id="lab42-lr-v">0.25</strong></span>
                <input type="range" id="lab42-lr" min="0.05" max="1.15" step="0.05" value="0.25" />
              </label>
              <label class="course-lab-slider">
                <span>Curvature a: <strong id="lab42-a-v">1.0</strong></span>
                <input type="range" id="lab42-a" min="0.4" max="2.0" step="0.1" value="1.0" />
              </label>
              <div class="course-lab-presets">
                <button type="button" class="course-lab-preset" id="lab42-step">Step</button>
                <button type="button" class="course-lab-preset" id="lab42-run">Run 12 Steps</button>
                <button type="button" class="course-lab-preset" id="lab42-reset">Reset</button>
              </div>
              <div class="course-lab-metrics" id="lab42-metrics"></div>
            </div>
          </div>
        `;
      },
      mount(root) {
        const canvas = root.querySelector("#lab-canvas-4-2");
        const lrIn = root.querySelector("#lab42-lr");
        const aIn = root.querySelector("#lab42-a");
        const lrVal = root.querySelector("#lab42-lr-v");
        const aVal = root.querySelector("#lab42-a-v");
        const metricsEl = root.querySelector("#lab42-metrics");

        let pathPts = [-2.2];

        function draw() {
          const p = themePalette();
          const W = 380;
          const H = 250;
          const ctx = setupHiDPI(canvas, W, H);
          const a = parseFloat(aIn.value);
          const lr = parseFloat(lrIn.value);
          lrVal.textContent = lr.toFixed(2);
          aVal.textContent = a.toFixed(1);

          ctx.fillStyle = p.bg;
          ctx.fillRect(0, 0, W, H);

          const wMin = -3;
          const wMax = 3;
          const maxL = a * 9;
          const toX = (w) => ((w - wMin) / (wMax - wMin)) * (W - 40) + 20;
          const toY = (l) => H - 26 - (Math.min(l, maxL) / maxL) * (H - 48);

          // Axes
          ctx.strokeStyle = p.grid;
          ctx.beginPath(); ctx.moveTo(toX(0), 12); ctx.lineTo(toX(0), H - 20); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(16, toY(0)); ctx.lineTo(W - 16, toY(0)); ctx.stroke();

          // Parabola L(w) = a * w^2
          ctx.strokeStyle = p.secondary;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let i = 0; i <= 120; i++) {
            const w = wMin + (i / 120) * (wMax - wMin);
            const x = toX(w);
            const y = toY(a * w * w);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();

          // Trajectory
          ctx.strokeStyle = p.accent;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          pathPts.forEach((w, idx) => {
            const x = toX(Math.max(wMin, Math.min(wMax, w)));
            const y = toY(a * w * w);
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.stroke();

          pathPts.forEach((w, idx) => {
            const x = toX(Math.max(wMin, Math.min(wMax, w)));
            const y = toY(a * w * w);
            ctx.fillStyle = idx === pathPts.length - 1 ? p.green : p.accent;
            ctx.beginPath();
            ctx.arc(x, y, idx === pathPts.length - 1 ? 5 : 3.2, 0, Math.PI * 2);
            ctx.fill();
          });

          const curW = pathPts[pathPts.length - 1];
          const curL = a * curW * curW;
          const critical = 1 / a;
          const regime = lr < critical * 0.5 ? "Smooth" : lr < critical ? "Oscillating" : "Diverging";

          metricsEl.innerHTML = `
            <div class="course-lab-metric"><span>Step ${pathPts.length - 1} · w</span><strong>${curW.toFixed(3)}</strong></div>
            <div class="course-lab-metric"><span>Loss L(w)</span><strong>${curL.toFixed(3)}</strong></div>
            <div class="course-lab-metric"><span>Stability (η_crit = ${critical.toFixed(2)})</span><strong>${regime}</strong></div>
          `;
        }

        function stepOnce() {
          const a = parseFloat(aIn.value);
          const lr = parseFloat(lrIn.value);
          const w = pathPts[pathPts.length - 1];
          if (Math.abs(w) > 100) return;
          const grad = 2 * a * w;
          pathPts.push(w - lr * grad);
        }

        root.querySelector("#lab42-step").addEventListener("click", () => { stepOnce(); draw(); });
        root.querySelector("#lab42-run").addEventListener("click", () => {
          for (let i = 0; i < 12; i++) stepOnce();
          draw();
        });
        root.querySelector("#lab42-reset").addEventListener("click", () => {
          pathPts = [-2.2];
          draw();
        });
        [lrIn, aIn].forEach((el) => el.addEventListener("input", () => { pathPts = [-2.2]; draw(); }));
        draw();
      },
    },

    "6.1": {
      title: "Interactive Lab: Entropy, Cross-Entropy & KL Divergence",
      desc: "Match model prediction q to true probability p. Watch KL divergence vanish to 0 bits only when q = p.",
      render() {
        return `
          <div class="course-lab-grid">
            <div class="course-lab-canvas-wrap">
              <canvas id="lab-canvas-6-1"></canvas>
            </div>
            <div class="course-lab-controls">
              <label class="course-lab-slider">
                <span>True p(y=1): <strong id="lab61-p-v">0.80</strong></span>
                <input type="range" id="lab61-p" min="0.05" max="0.95" step="0.05" value="0.80" />
              </label>
              <label class="course-lab-slider">
                <span>Model q(y=1): <strong id="lab61-q-v">0.50</strong></span>
                <input type="range" id="lab61-q" min="0.05" max="0.95" step="0.05" value="0.50" />
              </label>
              <div class="course-lab-metrics" id="lab61-metrics"></div>
            </div>
          </div>
        `;
      },
      mount(root) {
        const canvas = root.querySelector("#lab-canvas-6-1");
        const pIn = root.querySelector("#lab61-p");
        const qIn = root.querySelector("#lab61-q");
        const pVal = root.querySelector("#lab61-p-v");
        const qVal = root.querySelector("#lab61-q-v");
        const metricsEl = root.querySelector("#lab61-metrics");

        function update() {
          const pal = themePalette();
          const W = 380;
          const H = 220;
          const ctx = setupHiDPI(canvas, W, H);
          const p = parseFloat(pIn.value);
          const q = parseFloat(qIn.value);
          pVal.textContent = p.toFixed(2);
          qVal.textContent = q.toFixed(2);

          ctx.fillStyle = pal.bg;
          ctx.fillRect(0, 0, W, H);

          const bars = [
            { label: "True p(1)", val: p, color: pal.accent, x: 55 },
            { label: "Model q(1)", val: q, color: pal.blue, x: 115 },
            { label: "True p(0)", val: 1 - p, color: pal.accent, x: 215 },
            { label: "Model q(0)", val: 1 - q, color: pal.blue, x: 275 },
          ];
          const baseY = H - 36;
          const maxH = H - 64;

          ctx.strokeStyle = pal.border;
          ctx.beginPath(); ctx.moveTo(24, baseY); ctx.lineTo(W - 24, baseY); ctx.stroke();

          bars.forEach((b) => {
            const bh = b.val * maxH;
            ctx.fillStyle = b.color;
            ctx.fillRect(b.x, baseY - bh, 42, bh);
            ctx.fillStyle = pal.text;
            ctx.font = "600 11px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(b.val.toFixed(2), b.x + 21, baseY - bh - 6);
            ctx.fillStyle = pal.secondary;
            ctx.fillText(b.label, b.x + 21, baseY + 16);
          });

          const hp = -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p));
          const hpq = -(p * Math.log2(q) + (1 - p) * Math.log2(1 - q));
          const kl = hpq - hp;

          metricsEl.innerHTML = `
            <div class="course-lab-metric"><span>Entropy H(p)</span><strong>${hp.toFixed(3)} bits</strong></div>
            <div class="course-lab-metric"><span>Cross-Entropy H(p, q)</span><strong>${hpq.toFixed(3)} bits</strong></div>
            <div class="course-lab-metric"><span>KL(p || q) = H(p,q) - H(p)</span><strong>${Math.max(0, kl).toFixed(3)} bits</strong></div>
          `;
        }

        [pIn, qIn].forEach((el) => el.addEventListener("input", update));
        update();
      },
    },

    "6.2": {
      title: "Interactive Lab: Softmax Temperature & Shift Invariance",
      desc: "Adjust logits, temperature T, and a global shift c. Notice that adding c to every logit leaves softmax probabilities identical.",
      render() {
        return `
          <div class="course-lab-grid">
            <div class="course-lab-canvas-wrap">
              <canvas id="lab-canvas-6-2"></canvas>
            </div>
            <div class="course-lab-controls">
              <label class="course-lab-slider"><span>Logit z₁: <strong id="lab62-z1-v">2.0</strong></span><input type="range" id="lab62-z1" min="-4" max="6" step="0.2" value="2.0" /></label>
              <label class="course-lab-slider"><span>Logit z₂: <strong id="lab62-z2-v">1.0</strong></span><input type="range" id="lab62-z2" min="-4" max="6" step="0.2" value="1.0" /></label>
              <label class="course-lab-slider"><span>Logit z₃: <strong id="lab62-z3-v">0.0</strong></span><input type="range" id="lab62-z3" min="-4" max="6" step="0.2" value="0.0" /></label>
              <label class="course-lab-slider"><span>Temperature T: <strong id="lab62-t-v">1.0</strong></span><input type="range" id="lab62-t" min="0.2" max="4.0" step="0.1" value="1.0" /></label>
              <label class="course-lab-slider"><span>Shift c (z + c): <strong id="lab62-c-v">0</strong></span><input type="range" id="lab62-c" min="-100" max="100" step="10" value="0" /></label>
              <div class="course-lab-metrics" id="lab62-metrics"></div>
            </div>
          </div>
        `;
      },
      mount(root) {
        const canvas = root.querySelector("#lab-canvas-6-2");
        const z1In = root.querySelector("#lab62-z1");
        const z2In = root.querySelector("#lab62-z2");
        const z3In = root.querySelector("#lab62-z3");
        const tIn = root.querySelector("#lab62-t");
        const cIn = root.querySelector("#lab62-c");
        const metricsEl = root.querySelector("#lab62-metrics");

        function update() {
          const pal = themePalette();
          const W = 380;
          const H = 220;
          const ctx = setupHiDPI(canvas, W, H);

          const z = [parseFloat(z1In.value), parseFloat(z2In.value), parseFloat(z3In.value)];
          const T = parseFloat(tIn.value);
          const c = parseFloat(cIn.value);

          root.querySelector("#lab62-z1-v").textContent = z[0].toFixed(1);
          root.querySelector("#lab62-z2-v").textContent = z[1].toFixed(1);
          root.querySelector("#lab62-z3-v").textContent = z[2].toFixed(1);
          root.querySelector("#lab62-t-v").textContent = T.toFixed(1);
          root.querySelector("#lab62-c-v").textContent = String(c);

          const shifted = z.map((v) => (v + c) / T);
          const m = Math.max(...shifted);
          const exps = shifted.map((v) => Math.exp(v - m));
          const sum = exps.reduce((a, b) => a + b, 0);
          const probs = exps.map((e) => e / sum);

          ctx.fillStyle = pal.bg;
          ctx.fillRect(0, 0, W, H);

          const baseY = H - 36;
          const maxH = H - 64;
          ctx.strokeStyle = pal.border;
          ctx.beginPath(); ctx.moveTo(24, baseY); ctx.lineTo(W - 24, baseY); ctx.stroke();

          const colors = [pal.accent, pal.blue, pal.green];
          probs.forEach((pr, idx) => {
            const x = 64 + idx * 96;
            const bh = pr * maxH;
            ctx.fillStyle = colors[idx];
            ctx.fillRect(x, baseY - bh, 56, bh);
            ctx.fillStyle = pal.text;
            ctx.font = "600 12px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(`${(pr * 100).toFixed(1)}%`, x + 28, baseY - bh - 6);
            ctx.fillStyle = pal.secondary;
            ctx.fillText(`Class ${idx + 1}`, x + 28, baseY + 16);
          });

          const entropy = -probs.reduce((acc, pr) => acc + (pr > 1e-9 ? pr * Math.log2(pr) : 0), 0);
          metricsEl.innerHTML = `
            <div class="course-lab-metric"><span>Shifted z₁..z₃</span><strong>[${z.map((v) => (v + c).toFixed(0)).join(", ")}]</strong></div>
            <div class="course-lab-metric"><span>Output Entropy</span><strong>${entropy.toFixed(2)} bits</strong></div>
          `;
        }

        [z1In, z2In, z3In, tIn, cIn].forEach((el) => el.addEventListener("input", update));
        update();
      },
    },
  };

  function resolveArgs(courseIdOrLessonId, maybeLessonId) {
    if (maybeLessonId === undefined) {
      return { courseId: "math-for-neural-networks", lessonId: courseIdOrLessonId };
    }
    return { courseId: courseIdOrLessonId || "math-for-neural-networks", lessonId: maybeLessonId };
  }

  function isCpuCourse(courseId) {
    return courseId === "build-a-computer-from-scratch";
  }

  function hasLab(courseIdOrLessonId, maybeLessonId) {
    const { courseId, lessonId } = resolveArgs(courseIdOrLessonId, maybeLessonId);
    if (isCpuCourse(courseId)) {
      return Boolean(window.SuntubeCpuLabs && window.SuntubeCpuLabs.hasLab(lessonId));
    }
    if (courseId === "math-for-neural-networks") {
      return Boolean(LABS[lessonId]);
    }
    return false;
  }

  function renderLabMarkup(courseIdOrLessonId, maybeLessonId, opts) {
    const { courseId, lessonId } = resolveArgs(courseIdOrLessonId, maybeLessonId);
    if (isCpuCourse(courseId)) {
      return window.SuntubeCpuLabs ? window.SuntubeCpuLabs.renderLabMarkup(lessonId, opts) : "";
    }
    if (courseId !== "math-for-neural-networks") return "";
    const lab = LABS[lessonId];
    if (!lab) return "";
    return `
      <section class="course-lab-card" data-lab-lesson="${lessonId}">
        <div class="course-lab-head">
          <div class="course-lab-kicker">Interactive Micro-Lab</div>
          <h4>${lab.title}</h4>
          <p>${lab.desc}</p>
        </div>
        <div class="course-lab-body">
          ${lab.render()}
        </div>
      </section>
    `;
  }

  function mountLab(rootEl, courseIdOrLessonId, maybeLessonId, opts) {
    if (!rootEl) return;
    const { courseId, lessonId } = resolveArgs(courseIdOrLessonId, maybeLessonId);
    if (isCpuCourse(courseId)) {
      if (window.SuntubeCpuLabs) window.SuntubeCpuLabs.mountLab(rootEl, lessonId, opts);
      return;
    }
    if (courseId !== "math-for-neural-networks") return;
    const lab = LABS[lessonId];
    if (!lab) return;
    const card = rootEl.querySelector(`.course-lab-card[data-lab-lesson="${lessonId}"]`);
    if (card) lab.mount(card);
  }

  if (typeof window !== "undefined") {
    window.SuntubeCourseLabs = {
      hasLab,
      renderLabMarkup,
      mountLab,
    };
  }
})();
