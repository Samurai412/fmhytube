/* ==========================================================================
   suntube — Infinite Handwritten Canvas (Pan + Zoom + Stroke Eraser)
   ========================================================================== */

(() => {
  "use strict";

  const MIN_ZOOM = 0.25;
  const MAX_ZOOM = 4.0;
  const GRID_STEP = 28;

  const ICON_PEN = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19l7-7 3 3-7 7-3-3z"></path><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"></path><path d="M2 2l7.586 7.586"></path></svg>`;
  const ICON_ERASER = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 20H7L3 16c-.8-.8-.8-2 0-2.8L13.4 2.8c.8-.8 2-.8 2.8 0L21 7.6c.8.8.8 2 0 2.8L11.4 20"></path></svg>`;
  const ICON_HAND = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 11V6a2 2 0 0 0-4 0v4"></path><path d="M14 10V4a2 2 0 0 0-4 0v6"></path><path d="M10 10.5V6a2 2 0 0 0-4 0v8"></path><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"></path></svg>`;
  const ICON_UNDO = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7v6h6"></path><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"></path></svg>`;
  const ICON_REDO = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 7v6h-6"></path><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"></path></svg>`;
  const ICON_TRASH = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path></svg>`;
  const ICON_DOWNLOAD = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>`;
  const ICON_EXPAND = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>`;

  function getThemeColors() {
    const cs = getComputedStyle(document.documentElement);
    const get = (v, fb) => (cs.getPropertyValue(v) || "").trim() || fb;
    return {
      bg: get("--bg-canvas", "#09090b"),
      ink: get("--text-primary", "#f4f4f5"),
      accent: get("--accent", "#e5a93c"),
      blue: "#60a5fa",
      red: "#f87171",
      dot: "rgba(128, 128, 140, 0.28)",
    };
  }

  function resolveStrokeColor(colorKey, pal) {
    if (colorKey === "accent") return pal.accent;
    if (colorKey === "blue") return pal.blue;
    if (colorKey === "red") return pal.red;
    return pal.ink;
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function drawStroke(ctx, stroke, pal) {
    const pts = stroke.points;
    if (!pts || pts.length === 0) return;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = resolveStrokeColor(stroke.color, pal);
    ctx.fillStyle = ctx.strokeStyle;

    const baseWidth = stroke.width || 2.8;

    if (pts.length === 1) {
      const [x, y, p = 0.5] = pts[0];
      const r = (baseWidth * (0.7 + 0.6 * p)) / 2;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.8, r), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const prevMidX = i === 1 ? p0[0] : (pts[i - 2][0] + p0[0]) / 2;
      const prevMidY = i === 1 ? p0[1] : (pts[i - 2][1] + p0[1]) / 2;
      const curMidX = (p0[0] + p1[0]) / 2;
      const curMidY = (p0[1] + p1[1]) / 2;

      const pressure = typeof p1[2] === "number" && p1[2] > 0 ? p1[2] : 0.5;
      ctx.lineWidth = Math.max(0.8, baseWidth * (0.72 + 0.56 * pressure));

      ctx.beginPath();
      ctx.moveTo(prevMidX, prevMidY);
      ctx.quadraticCurveTo(p0[0], p0[1], curMidX, curMidY);
      ctx.stroke();
    }

    const last = pts[pts.length - 1];
    const prev = pts[pts.length - 2];
    ctx.beginPath();
    ctx.moveTo((prev[0] + last[0]) / 2, (prev[1] + last[1]) / 2);
    ctx.lineTo(last[0], last[1]);
    ctx.stroke();

    ctx.restore();
  }

  function computeBounds(strokes) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const s of strokes || []) {
      for (const pt of s.points || []) {
        if (pt[0] < minX) minX = pt[0];
        if (pt[1] < minY) minY = pt[1];
        if (pt[0] > maxX) maxX = pt[0];
        if (pt[1] > maxY) maxY = pt[1];
      }
    }
    if (!Number.isFinite(minX)) {
      return { minX: 0, minY: 0, maxX: 640, maxY: 360, w: 640, h: 360, empty: true };
    }
    const pad = 40;
    const x0 = Math.floor(minX - pad);
    const y0 = Math.floor(minY - pad);
    const w = Math.max(320, Math.ceil(maxX - minX + pad * 2));
    const h = Math.max(200, Math.ceil(maxY - minY + pad * 2));
    return { minX: x0, minY: y0, maxX: x0 + w, maxY: y0 + h, w, h, empty: false };
  }

  function renderBoundedCanvas(canvas, strokes, showGrid = true) {
    if (!canvas) return;
    const b = computeBounds(strokes);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(b.w * dpr);
    canvas.height = Math.round(b.h * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pal = getThemeColors();
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, b.w, b.h);

    ctx.save();
    ctx.translate(-b.minX, -b.minY);
    if (showGrid) {
      ctx.fillStyle = pal.dot;
      const startX = Math.floor(b.minX / GRID_STEP) * GRID_STEP;
      const startY = Math.floor(b.minY / GRID_STEP) * GRID_STEP;
      for (let x = startX; x <= b.maxX; x += GRID_STEP) {
        for (let y = startY; y <= b.maxY; y += GRID_STEP) {
          ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
        }
      }
    }
    for (const s of strokes || []) {
      drawStroke(ctx, s, pal);
    }
    ctx.restore();
    return b;
  }

  function downloadPng(strokes, filename, showGrid = true) {
    const off = document.createElement("canvas");
    renderBoundedCanvas(off, strokes, showGrid);
    const url = off.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = filename || "handwritten-notes.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function renderStaticPreview(canvas, strokes) {
    const b = renderBoundedCanvas(canvas, strokes, true);
    if (b) {
      canvas.style.aspectRatio = `${b.w} / ${b.h}`;
    }
  }

  function strokeHitTest(stroke, wx, wy, radius) {
    const pts = stroke.points || [];
    const r2 = radius * radius;
    for (let i = 0; i < pts.length; i++) {
      const dx = pts[i][0] - wx;
      const dy = pts[i][1] - wy;
      if (dx * dx + dy * dy <= r2) return true;
    }
    return false;
  }

  function mount(container, opts = {}) {
    if (!container) return null;

    let strokes = Array.isArray(opts.initialStrokes)
      ? opts.initialStrokes.map((s) => ({ ...s, points: (s.points || []).map((p) => [...p]) }))
      : [];
    let redoStack = [];
    let activeTool = "pen"; // "pen" | "eraser" | "hand"
    let activeColor = "ink";
    let activeWidth = 2.8;
    let isFullscreen = false;

    // Infinite camera state
    let camX = 0;
    let camY = 0;
    let zoom = 1;
    let spaceHeld = false;

    let mode = null; // "draw" | "erase" | "pan"
    let currentStroke = null;
    let erasedDuringDrag = false;
    let panStartX = 0;
    let panStartY = 0;
    let panCamStartX = 0;
    let panCamStartY = 0;

    container.innerHTML = `
      <div class="course-sketch-wrap">
        <div class="course-sketch-topbar">
          <div class="course-sketch-pill">
            <button type="button" class="course-sketch-btn is-active" data-sk-tool="pen" title="Pen (draw)">${ICON_PEN}</button>
            <button type="button" class="course-sketch-btn" data-sk-tool="eraser" title="Stroke Eraser">${ICON_ERASER}</button>
            <button type="button" class="course-sketch-btn" data-sk-tool="hand" title="Pan canvas (or hold Space)">${ICON_HAND}</button>
            <span class="course-sketch-sep" aria-hidden="true"></span>
            <button type="button" class="course-sketch-swatch is-active" data-sk-color="ink" title="Ink"></button>
            <button type="button" class="course-sketch-swatch is-amber" data-sk-color="accent" title="Amber"></button>
            <button type="button" class="course-sketch-swatch is-blue" data-sk-color="blue" title="Blue"></button>
            <button type="button" class="course-sketch-swatch is-red" data-sk-color="red" title="Red"></button>
            <span class="course-sketch-sep" aria-hidden="true"></span>
            <button type="button" class="course-sketch-btn" data-sk-width="1.8" title="Fine"><span class="course-sketch-size-dot is-s"></span></button>
            <button type="button" class="course-sketch-btn is-active" data-sk-width="2.8" title="Medium"><span class="course-sketch-size-dot is-m"></span></button>
            <button type="button" class="course-sketch-btn" data-sk-width="5.0" title="Bold"><span class="course-sketch-size-dot is-l"></span></button>
          </div>

          <div class="course-sketch-pill">
            <button type="button" class="course-sketch-btn" data-sk-action="undo" title="Undo">${ICON_UNDO}</button>
            <button type="button" class="course-sketch-btn" data-sk-action="redo" title="Redo">${ICON_REDO}</button>
            <button type="button" class="course-sketch-btn" data-sk-action="clear" title="Clear all">${ICON_TRASH}</button>
            <button type="button" class="course-sketch-btn" data-sk-action="png" title="Export PNG">${ICON_DOWNLOAD}</button>
            <button type="button" class="course-sketch-btn" data-sk-action="expand" title="Fullscreen whiteboard">${ICON_EXPAND}</button>
          </div>
        </div>

        <div class="course-sketch-canvas-box">
          <canvas class="course-sketch-canvas"></canvas>
          <div class="course-sketch-hud">
            <button type="button" class="course-sketch-hud-btn" data-sk-zoom="-1" title="Zoom out">−</button>
            <button type="button" class="course-sketch-hud-btn is-pct" data-sk-zoom="reset" title="Reset zoom to 100%">100%</button>
            <button type="button" class="course-sketch-hud-btn" data-sk-zoom="1" title="Zoom in">+</button>
            <button type="button" class="course-sketch-hud-btn" data-sk-zoom="fit" title="Fit notes to view">Fit</button>
          </div>
        </div>
      </div>
    `;

    const wrapEl = container.querySelector(".course-sketch-wrap");
    const boxEl = container.querySelector(".course-sketch-canvas-box");
    const canvas = container.querySelector(".course-sketch-canvas");
    const pctBtn = container.querySelector('[data-sk-zoom="reset"]');

    function updateCursor() {
      if (mode === "pan" || spaceHeld || activeTool === "hand") {
        canvas.style.cursor = mode === "pan" ? "grabbing" : "grab";
      } else if (activeTool === "eraser") {
        canvas.style.cursor = "cell";
      } else {
        canvas.style.cursor = "crosshair";
      }
    }

    function updateZoomLabel() {
      if (pctBtn) pctBtn.textContent = `${Math.round(zoom * 100)}%`;
    }

    function redraw() {
      const w = boxEl.clientWidth || 300;
      const h = boxEl.clientHeight || 300;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pxW = Math.round(w * dpr);
      const pxH = Math.round(h * dpr);
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
      }

      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const pal = getThemeColors();
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(camX, camY);
      ctx.scale(zoom, zoom);

      // Infinite dot grid across visible world bounds
      const worldLeft = -camX / zoom;
      const worldTop = -camY / zoom;
      const worldRight = (w - camX) / zoom;
      const worldBottom = (h - camY) / zoom;

      const step = zoom < 0.5 ? GRID_STEP * 2 : GRID_STEP;
      const startX = Math.floor(worldLeft / step) * step;
      const startY = Math.floor(worldTop / step) * step;
      const dotSize = 1.5 / zoom;

      ctx.fillStyle = pal.dot;
      for (let x = startX; x <= worldRight; x += step) {
        for (let y = startY; y <= worldBottom; y += step) {
          ctx.fillRect(x - dotSize / 2, y - dotSize / 2, dotSize, dotSize);
        }
      }

      for (const s of strokes) {
        drawStroke(ctx, s, pal);
      }

      ctx.restore();
    }

    function notifyChange() {
      if (typeof opts.onChange === "function") {
        opts.onChange(strokes);
      }
    }

    function screenToWorld(e) {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const wx = (sx - camX) / zoom;
      const wy = (sy - camY) / zoom;
      const p = e.pointerType === "pen" && typeof e.pressure === "number" && e.pressure > 0 ? e.pressure : 0.5;
      return { sx, sy, wx: round1(wx), wy: round1(wy), p: round1(p) };
    }

    function zoomAt(factor, pivotSx, pivotSy) {
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom * factor));
      const ratio = nextZoom / zoom;
      camX = pivotSx - (pivotSx - camX) * ratio;
      camY = pivotSy - (pivotSy - camY) * ratio;
      zoom = nextZoom;
      updateZoomLabel();
      redraw();
    }

    function fitToView() {
      const w = boxEl.clientWidth || 380;
      const h = boxEl.clientHeight || 420;
      const b = computeBounds(strokes);
      if (b.empty) {
        camX = 0;
        camY = 0;
        zoom = 1;
      } else {
        const scale = Math.min(w / b.w, h / b.h, 1.5);
        zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, scale));
        camX = (w - b.w * zoom) / 2 - b.minX * zoom;
        camY = (h - b.h * zoom) / 2 - b.minY * zoom;
      }
      updateZoomLabel();
      redraw();
    }

    canvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);

      // Middle click, Space+drag, or Hand tool => Pan
      if (e.button === 1 || spaceHeld || activeTool === "hand") {
        mode = "pan";
        panStartX = e.clientX;
        panStartY = e.clientY;
        panCamStartX = camX;
        panCamStartY = camY;
        updateCursor();
        return;
      }

      if (e.button !== 0 && e.pointerType === "mouse") return;
      const pt = screenToWorld(e);

      if (activeTool === "eraser") {
        mode = "erase";
        erasedDuringDrag = false;
        const radius = 14 / zoom;
        const before = strokes.length;
        strokes = strokes.filter((s) => !strokeHitTest(s, pt.wx, pt.wy, radius));
        if (strokes.length !== before) {
          erasedDuringDrag = true;
          redoStack = [];
          redraw();
        }
        return;
      }

      mode = "draw";
      redoStack = [];
      currentStroke = {
        tool: "pen",
        color: activeColor,
        width: activeWidth,
        points: [[pt.wx, pt.wy, pt.p]],
      };
      strokes.push(currentStroke);
      redraw();
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!mode) return;
      e.preventDefault();

      if (mode === "pan") {
        camX = panCamStartX + (e.clientX - panStartX);
        camY = panCamStartY + (e.clientY - panStartY);
        redraw();
        return;
      }

      const pt = screenToWorld(e);

      if (mode === "erase") {
        const radius = 14 / zoom;
        const before = strokes.length;
        strokes = strokes.filter((s) => !strokeHitTest(s, pt.wx, pt.wy, radius));
        if (strokes.length !== before) {
          erasedDuringDrag = true;
          redraw();
        }
        return;
      }

      if (mode === "draw" && currentStroke) {
        const pts = currentStroke.points;
        const last = pts[pts.length - 1];
        if (!last || Math.hypot(pt.wx - last[0], pt.wy - last[1]) >= 1.2 / zoom) {
          pts.push([pt.wx, pt.wy, pt.p]);
          redraw();
        }
      }
    });

    function finishPointer() {
      if (!mode) return;
      const finishedMode = mode;
      mode = null;
      currentStroke = null;
      updateCursor();
      if (finishedMode === "draw" || (finishedMode === "erase" && erasedDuringDrag)) {
        notifyChange();
      }
      erasedDuringDrag = false;
    }

    canvas.addEventListener("pointerup", finishPointer);
    canvas.addEventListener("pointercancel", finishPointer);

    // Wheel: Ctrl/Cmd + wheel zooms toward cursor; plain wheel pans infinitely
    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        if (e.ctrlKey || e.metaKey) {
          const factor = e.deltaY < 0 ? 1.12 : 0.89;
          zoomAt(factor, sx, sy);
        } else {
          camX -= e.deltaX;
          camY -= e.deltaY;
          redraw();
        }
      },
      { passive: false }
    );

    // Toolbar events
    container.querySelectorAll("[data-sk-tool]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTool = btn.getAttribute("data-sk-tool") || "pen";
        container.querySelectorAll("[data-sk-tool]").forEach((b) => b.classList.toggle("is-active", b === btn));
        updateCursor();
      });
    });

    container.querySelectorAll("[data-sk-color]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeColor = btn.getAttribute("data-sk-color") || "ink";
        activeTool = "pen";
        container.querySelectorAll("[data-sk-tool]").forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-sk-tool") === "pen"));
        container.querySelectorAll("[data-sk-color]").forEach((b) => b.classList.toggle("is-active", b === btn));
        updateCursor();
      });
    });

    container.querySelectorAll("[data-sk-width]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeWidth = parseFloat(btn.getAttribute("data-sk-width") || "2.8");
        container.querySelectorAll("[data-sk-width]").forEach((b) => b.classList.toggle("is-active", b === btn));
      });
    });

    container.querySelector('[data-sk-action="undo"]')?.addEventListener("click", () => {
      if (strokes.length === 0) return;
      redoStack.push(strokes.pop());
      redraw();
      notifyChange();
    });

    container.querySelector('[data-sk-action="redo"]')?.addEventListener("click", () => {
      if (redoStack.length === 0) return;
      strokes.push(redoStack.pop());
      redraw();
      notifyChange();
    });

    container.querySelector('[data-sk-action="clear"]')?.addEventListener("click", () => {
      if (strokes.length === 0) return;
      redoStack = [];
      strokes = [];
      redraw();
      notifyChange();
    });

    container.querySelector('[data-sk-action="png"]')?.addEventListener("click", () => {
      downloadPng(strokes, opts.filename || "lesson-notes.png", true);
    });

    container.querySelectorAll("[data-sk-zoom]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const act = btn.getAttribute("data-sk-zoom");
        const w = boxEl.clientWidth || 380;
        const h = boxEl.clientHeight || 420;
        if (act === "1") zoomAt(1.25, w / 2, h / 2);
        else if (act === "-1") zoomAt(0.8, w / 2, h / 2);
        else if (act === "reset") {
          zoom = 1;
          updateZoomLabel();
          redraw();
        } else if (act === "fit") {
          fitToView();
        }
      });
    });

    const expandBtn = container.querySelector('[data-sk-action="expand"]');
    const toggleFullscreen = (force) => {
      isFullscreen = typeof force === "boolean" ? force : !isFullscreen;
      if (wrapEl) wrapEl.classList.toggle("is-fullscreen", isFullscreen);
      if (expandBtn) expandBtn.classList.toggle("is-active", isFullscreen);
      requestAnimationFrame(() => redraw());
    };

    expandBtn?.addEventListener("click", () => toggleFullscreen());

    document.addEventListener("keydown", (e) => {
      if (!document.body.contains(wrapEl)) return;
      if (e.code === "Space" && !e.repeat) {
        const tag = (document.activeElement?.tagName || "").toUpperCase();
        if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
          spaceHeld = true;
          updateCursor();
        }
      }
      if (e.key === "Escape" && isFullscreen) {
        toggleFullscreen(false);
      }
    });

    document.addEventListener("keyup", (e) => {
      if (e.code === "Space" && spaceHeld) {
        spaceHeld = false;
        updateCursor();
      }
    });

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => redraw());
      ro.observe(boxEl);
    }

    updateCursor();
    updateZoomLabel();
    redraw();

    return {
      setStrokes(nextStrokes) {
        strokes = Array.isArray(nextStrokes)
          ? nextStrokes.map((s) => ({ ...s, points: (s.points || []).map((p) => [...p]) }))
          : [];
        redraw();
      },
      redraw,
    };
  }

  if (typeof window !== "undefined") {
    window.SuntubeCourseSketch = {
      mount,
      renderStaticPreview,
      downloadPng,
    };
  }
})();
