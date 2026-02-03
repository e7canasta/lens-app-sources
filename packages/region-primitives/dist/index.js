import { useRef as N, useState as G, useEffect as I, useCallback as R } from "react";
class q {
  config;
  result;
  constructor(t) {
    this.config = t, this.result = this.calculate();
  }
  /**
   * Update configuration (e.g., on resize)
   */
  update(t) {
    this.config = { ...this.config, ...t }, this.result = this.calculate();
  }
  /**
   * Transform point from frame space to display space
   */
  frameToDisplay(t) {
    const { scale: i, offsetX: e, offsetY: s } = this.result;
    return {
      x: t.x * i + e,
      y: t.y * i + s
    };
  }
  /**
   * Transform point from display space to frame space
   */
  displayToFrame(t) {
    const { scale: i, offsetX: e, offsetY: s } = this.result;
    return {
      x: (t.x - e) / i,
      y: (t.y - s) / i
    };
  }
  /**
   * Transform bounds from frame space to display space
   */
  boundsFrameToDisplay(t) {
    const i = this.frameToDisplay({ x: t.x, y: t.y }), { scale: e } = this.result;
    return {
      x: i.x,
      y: i.y,
      width: t.width * e,
      height: t.height * e
    };
  }
  /**
   * Transform radius from frame space to display space
   */
  radiusFrameToDisplay(t) {
    return t * this.result.scale;
  }
  /**
   * Get current scale factor
   */
  getScale() {
    return this.result.scale;
  }
  /**
   * Get current offsets
   */
  getOffset() {
    return { x: this.result.offsetX, y: this.result.offsetY };
  }
  calculate() {
    const { frame: t, display: i, objectFit: e } = this.config;
    if (e === "fill")
      return {
        scale: i.width / t.width,
        // Non-uniform but we use X
        offsetX: 0,
        offsetY: 0,
        visibleArea: { x: 0, y: 0, width: i.width, height: i.height }
      };
    const s = t.width / t.height, o = i.width / i.height;
    let r, a = 0, n = 0;
    return e === "contain" ? o > s ? (r = i.height / t.height, a = (i.width - t.width * r) / 2) : (r = i.width / t.width, n = (i.height - t.height * r) / 2) : e === "cover" ? o > s ? (r = i.width / t.width, n = (i.height - t.height * r) / 2) : (r = i.height / t.height, a = (i.width - t.width * r) / 2) : (r = 1, a = (i.width - t.width) / 2, n = (i.height - t.height) / 2), {
      scale: r,
      offsetX: a,
      offsetY: n,
      visibleArea: {
        x: a,
        y: n,
        width: t.width * r,
        height: t.height * r
      }
    };
  }
}
class P {
  regions = /* @__PURE__ */ new Map();
  effects = [];
  handlers = /* @__PURE__ */ new Map();
  pendingRender = !1;
  /**
   * Add a region
   */
  add(t) {
    this.regions.set(t.id, t), this.emit("add", t), this.scheduleRender();
  }
  /**
   * Add multiple regions at once
   */
  addBatch(t) {
    for (const i of t)
      this.regions.set(i.id, i);
    this.emit("add", t), this.scheduleRender();
  }
  /**
   * Update an existing region
   */
  update(t, i) {
    const e = this.regions.get(t);
    if (!e) return;
    const s = { ...e, ...i, id: t };
    this.regions.set(t, s), this.emit("update", s), this.scheduleRender();
  }
  /**
   * Remove a region by ID
   */
  remove(t) {
    this.regions.delete(t) && (this.emit("remove", t), this.scheduleRender());
  }
  /**
   * Clear all regions
   */
  clear() {
    this.regions.clear(), this.emit("clear"), this.scheduleRender();
  }
  /**
   * Get a region by ID
   */
  get(t) {
    return this.regions.get(t);
  }
  /**
   * Get all regions as array
   */
  getAll() {
    return Array.from(this.regions.values());
  }
  /**
   * Get region count
   */
  count() {
    return this.regions.size;
  }
  /**
   * Set effects to apply during rendering
   */
  setEffects(t) {
    this.effects = t, this.scheduleRender();
  }
  /**
   * Get current effects
   */
  getEffects() {
    return this.effects;
  }
  /**
   * Subscribe to events
   */
  on(t, i) {
    return this.handlers.has(t) || this.handlers.set(t, /* @__PURE__ */ new Set()), this.handlers.get(t).add(i), () => {
      this.handlers.get(t)?.delete(i);
    };
  }
  /**
   * Emit an event
   */
  emit(t, i) {
    const e = this.handlers.get(t);
    if (e)
      for (const s of e)
        s(t, i);
  }
  /**
   * Schedule a render on next animation frame
   */
  scheduleRender() {
    this.pendingRender || (this.pendingRender = !0, requestAnimationFrame(() => {
      this.pendingRender = !1, this.emit("render", {
        regions: this.getAll(),
        effects: this.effects
      });
    }));
  }
  /**
   * Force immediate render
   */
  forceRender() {
    this.emit("render", {
      regions: this.getAll(),
      effects: this.effects
    });
  }
  /**
   * Cleanup
   */
  dispose() {
    this.regions.clear(), this.handlers.clear(), this.effects = [];
  }
}
const v = {
  blurRadius: 25,
  falloffDistance: 0.8,
  colorScheme: "thermal",
  baseHue: 0,
  // Red base
  minOpacity: 0.3,
  maxOpacity: 0.95,
  pulse: !0
};
function U(u, t = {}) {
  const i = { ...v, ...t };
  if (i.colorScheme === "monochrome") {
    const e = 1 - u / 200;
    return `rgba(255, 255, 255, ${Math.max(0, Math.min(1, e))})`;
  }
  if (i.colorScheme === "custom") {
    const e = 50 + (1 - u / 200) * 30, s = 70 + (1 - u / 200) * 30;
    return `hsl(${i.baseHue}, ${s}%, ${e}%)`;
  }
  return u < 30 ? "rgba(255, 30, 0, 0.95)" : u < 60 ? "rgba(255, 60, 0, 0.9)" : u < 100 ? "rgba(255, 120, 0, 0.85)" : u < 140 ? "rgba(255, 180, 0, 0.8)" : u < 180 ? "rgba(255, 220, 0, 0.75)" : u < 200 ? "rgba(180, 255, 30, 0.7)" : "rgba(30, 180, 255, 0.4)";
}
function X(u, t = 1, i = {}) {
  const e = { ...v, ...i }, s = Math.max(0, 1 - u / 200), o = t * s;
  return Math.max(
    e.minOpacity,
    Math.min(e.maxOpacity, o)
  );
}
function L(u = 1) {
  return 0.8 + u * 0.4;
}
function z(u, t, i = 0.7) {
  const e = "http://www.w3.org/2000/svg", s = document.createElementNS(e, "radialGradient");
  s.setAttribute("id", u);
  const o = t.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!o)
    return console.warn("[Thermal] Invalid color format:", t), s;
  const [, r, a, n, d = "1"] = o, l = parseFloat(d), h = document.createElementNS(e, "stop");
  h.setAttribute("offset", "0%"), h.setAttribute("stop-color", `rgb(${r}, ${a}, ${n})`), h.setAttribute("stop-opacity", String(l));
  const p = document.createElementNS(e, "stop");
  p.setAttribute("offset", `${i * 100}%`), p.setAttribute("stop-color", `rgb(${r}, ${a}, ${n})`), p.setAttribute("stop-opacity", String(l * 0.5));
  const f = document.createElementNS(e, "stop");
  return f.setAttribute("offset", "100%"), f.setAttribute("stop-color", `rgb(${r}, ${a}, ${n})`), f.setAttribute("stop-opacity", "0"), s.appendChild(h), s.appendChild(p), s.appendChild(f), s;
}
function Y(u, t = 20) {
  const i = "http://www.w3.org/2000/svg", e = document.createElementNS(i, "filter");
  e.setAttribute("id", u), e.setAttribute("x", "-50%"), e.setAttribute("y", "-50%"), e.setAttribute("width", "200%"), e.setAttribute("height", "200%");
  const s = document.createElementNS(i, "feGaussianBlur");
  return s.setAttribute("in", "SourceGraphic"), s.setAttribute("stdDeviation", String(t)), e.appendChild(s), e;
}
function O(u) {
  return u ? Date.now() - u : 0;
}
const c = "http://www.w3.org/2000/svg";
class H {
  container = null;
  svg = null;
  transform = null;
  dimensions = { width: 0, height: 0 };
  mount(t) {
    this.container = t, this.svg = document.createElementNS(c, "svg"), this.svg.setAttribute("class", "region-overlay"), this.svg.style.position = "absolute", this.svg.style.top = "0", this.svg.style.left = "0", this.svg.style.width = "100%", this.svg.style.height = "100%", this.svg.style.pointerEvents = "none", this.svg.style.overflow = "visible", t.appendChild(this.svg);
  }
  unmount() {
    this.svg && this.container && this.container.removeChild(this.svg), this.svg = null, this.container = null;
  }
  setTransform(t) {
    this.transform = t;
  }
  setDimensions(t) {
    this.dimensions = t, this.svg && this.svg.setAttribute("viewBox", `0 0 ${t.width} ${t.height}`);
  }
  render(t, i) {
    if (!this.svg || !this.transform) return;
    this.clear();
    const e = i.find(
      (a) => (a.type === "blur" || a.grayscale) && a.inverse
    ), s = i.some((a) => a.type === "grayscale-outside"), o = document.createElementNS(c, "defs");
    this.createFilterDefs(o, i), e && t.length > 0 && this.createBackdropMask(o, t), s && this.createLegacyMask(o, t), this.svg.appendChild(o), e && t.length > 0 && this.renderBackdropOverlay(e);
    const r = document.createElementNS(c, "g");
    r.setAttribute("class", "regions");
    for (const a of t) {
      const n = this.renderRegion(a, i);
      n && r.appendChild(n);
    }
    this.svg.appendChild(r);
  }
  clear() {
    this.svg && (this.svg.innerHTML = "");
  }
  renderRegion(t, i) {
    if (!this.transform) return null;
    let e = null;
    switch (t.type) {
      case "rect":
        e = this.renderRect(t);
        break;
      case "circle":
        e = this.renderCircle(t);
        break;
      case "polygon":
        e = this.renderPolygon(t);
        break;
    }
    return e && (e.setAttribute("data-region-id", t.id), this.applyEffects(e, t, i)), e;
  }
  renderRect(t) {
    const i = document.createElementNS(c, "rect"), e = this.transform.boundsFrameToDisplay(t.bounds);
    return i.setAttribute("x", String(e.x)), i.setAttribute("y", String(e.y)), i.setAttribute("width", String(e.width)), i.setAttribute("height", String(e.height)), i;
  }
  renderCircle(t) {
    const i = document.createElementNS(c, "circle"), e = this.transform.frameToDisplay(t.center), s = this.transform.radiusFrameToDisplay(t.radius);
    return i.setAttribute("cx", String(e.x)), i.setAttribute("cy", String(e.y)), i.setAttribute("r", String(s)), i;
  }
  renderPolygon(t) {
    const i = document.createElementNS(c, "polygon"), e = t.points.map((s) => this.transform.frameToDisplay(s)).map((s) => `${s.x},${s.y}`).join(" ");
    return i.setAttribute("points", e), i;
  }
  applyEffects(t, i, e) {
    t.setAttribute("fill", "none"), t.setAttribute("stroke", "rgba(59, 130, 246, 0.8)"), t.setAttribute("stroke-width", "2");
    for (const s of e)
      switch (s.type) {
        case "thermal-glow":
          this.applyThermalGlow(t, i, s);
          break;
        case "stroke":
          t.setAttribute("stroke", s.color || "rgba(59, 130, 246, 0.8)"), t.setAttribute("stroke-width", String(s.strokeWidth || 2));
          break;
        case "fill":
          t.setAttribute("fill", s.color || "rgba(59, 130, 246, 0.3)"), t.setAttribute("fill-opacity", String(s.fillOpacity || 0.3));
          break;
        case "highlight":
          t.setAttribute("stroke", s.color || "rgba(255, 255, 0, 0.9)"), t.setAttribute("stroke-width", String(s.strokeWidth || 3)), t.setAttribute("filter", "url(#glow-filter)");
          break;
        case "color-splash":
          t.setAttribute("fill", s.color || "rgba(255, 0, 255, 0.7)"), t.setAttribute("fill-opacity", String(s.fillOpacity || 0.7)), t.setAttribute("stroke", s.color || "rgba(255, 0, 255, 1)"), t.setAttribute("stroke-width", String(s.strokeWidth || 2)), t.setAttribute("filter", "url(#glow-filter)");
          break;
        case "blur":
          s.inverse || (t.setAttribute("stroke", s.color || "rgba(255, 255, 255, 0.3)"), t.setAttribute("stroke-width", String(s.strokeWidth || 2)), t.setAttribute("fill", "rgba(255, 255, 255, 0.1)"), s.grayscale ? t.setAttribute("filter", "url(#blur-grayscale-saturate-filter)") : t.setAttribute("filter", "url(#blur-saturate-filter)"));
          break;
      }
  }
  /**
   * Apply thermal glow effect to region
   * Smooth, thermal-vision-style visualization with color temperature mapping
   */
  applyThermalGlow(t, i, e) {
    if (!this.svg) return;
    const s = O(i.timestamp), o = i.confidence || 1, r = {
      blurRadius: e.thermalBlurRadius || v.blurRadius,
      falloffDistance: e.thermalFalloff || v.falloffDistance,
      colorScheme: e.thermalColorScheme || v.colorScheme,
      baseHue: e.thermalBaseHue || v.baseHue,
      pulse: e.thermalPulse || v.pulse
    }, a = U(s, r), n = X(s, o, r), d = L(o), l = `thermal-gradient-${i.id}`;
    let h = this.svg.querySelector("defs");
    h || (h = document.createElementNS(c, "defs"), this.svg.insertBefore(h, this.svg.firstChild));
    const p = z(
      l,
      a,
      r.falloffDistance || v.falloffDistance
    );
    if (h.appendChild(p), t.setAttribute("fill", `url(#${l})`), t.setAttribute("fill-opacity", String(n)), t.setAttribute("stroke", "none"), t.setAttribute("filter", "url(#thermal-blur-filter)"), d !== 1) {
      const f = t.getAttribute("transform") || "";
      t.setAttribute("transform", `${f} scale(${d})`);
    }
    r.pulse && t.classList.add("thermal-pulse");
  }
  /**
   * Create SVG filter definitions for visual effects on region overlays
   */
  createFilterDefs(t, i) {
    const e = document.createElementNS(c, "filter");
    e.setAttribute("id", "glow-filter"), e.setAttribute("x", "-50%"), e.setAttribute("y", "-50%"), e.setAttribute("width", "200%"), e.setAttribute("height", "200%");
    const s = document.createElementNS(c, "feGaussianBlur");
    s.setAttribute("in", "SourceGraphic"), s.setAttribute("stdDeviation", "4"), s.setAttribute("result", "blur"), e.appendChild(s);
    const o = document.createElementNS(c, "feMerge"), r = document.createElementNS(c, "feMergeNode");
    r.setAttribute("in", "blur");
    const a = document.createElementNS(c, "feMergeNode");
    a.setAttribute("in", "SourceGraphic"), o.appendChild(r), o.appendChild(a), e.appendChild(o), t.appendChild(e);
    const n = i.find((y) => y.type === "blur" && !y.inverse);
    if (n) {
      const y = document.createElementNS(c, "filter");
      y.setAttribute("id", "blur-filter"), y.setAttribute("x", "-50%"), y.setAttribute("y", "-50%"), y.setAttribute("width", "200%"), y.setAttribute("height", "200%");
      const k = document.createElementNS(c, "feGaussianBlur");
      k.setAttribute("in", "SourceGraphic"), k.setAttribute("stdDeviation", String(n.blurRadius || 5)), y.appendChild(k), t.appendChild(y);
    }
    const d = document.createElementNS(c, "filter");
    d.setAttribute("id", "grayscale-filter");
    const l = document.createElementNS(c, "feColorMatrix");
    l.setAttribute("type", "matrix"), l.setAttribute(
      "values",
      "0.299 0.587 0.114 0 0 0.299 0.587 0.114 0 0 0.299 0.587 0.114 0 0 0 0 0 1 0"
    ), d.appendChild(l), t.appendChild(d);
    const h = document.createElementNS(c, "filter");
    h.setAttribute("id", "blur-grayscale-filter"), h.setAttribute("x", "-50%"), h.setAttribute("y", "-50%"), h.setAttribute("width", "200%"), h.setAttribute("height", "200%");
    const p = document.createElementNS(c, "feGaussianBlur");
    p.setAttribute("in", "SourceGraphic"), p.setAttribute("stdDeviation", "5"), p.setAttribute("result", "blur"), h.appendChild(p);
    const f = document.createElementNS(c, "feColorMatrix");
    f.setAttribute("in", "blur"), f.setAttribute("type", "matrix"), f.setAttribute(
      "values",
      "0.299 0.587 0.114 0 0 0.299 0.587 0.114 0 0 0.299 0.587 0.114 0 0 0 0 0 1 0"
    ), h.appendChild(f), t.appendChild(h);
    const g = document.createElementNS(c, "filter");
    g.setAttribute("id", "blur-grayscale-saturate-filter"), g.setAttribute("x", "-50%"), g.setAttribute("y", "-50%"), g.setAttribute("width", "200%"), g.setAttribute("height", "200%");
    const m = document.createElementNS(c, "feGaussianBlur");
    m.setAttribute("in", "SourceGraphic"), m.setAttribute("stdDeviation", "8"), m.setAttribute("result", "blurred"), g.appendChild(m);
    const b = document.createElementNS(c, "feColorMatrix");
    b.setAttribute("in", "blurred"), b.setAttribute("type", "matrix"), b.setAttribute(
      "values",
      "0.299 0.587 0.114 0 0 0.299 0.587 0.114 0 0 0.299 0.587 0.114 0 0 0 0 0 1 0"
    ), b.setAttribute("result", "grayscaled"), g.appendChild(b);
    const x = document.createElementNS(c, "feComponentTransfer"), S = document.createElementNS(c, "feFuncR");
    S.setAttribute("type", "linear"), S.setAttribute("slope", "1.2"), S.setAttribute("intercept", "-0.1"), x.appendChild(S);
    const A = document.createElementNS(c, "feFuncG");
    A.setAttribute("type", "linear"), A.setAttribute("slope", "1.2"), A.setAttribute("intercept", "-0.1"), x.appendChild(A);
    const E = document.createElementNS(c, "feFuncB");
    E.setAttribute("type", "linear"), E.setAttribute("slope", "1.2"), E.setAttribute("intercept", "-0.1"), x.appendChild(E), g.appendChild(x), t.appendChild(g);
    const w = document.createElementNS(c, "filter");
    w.setAttribute("id", "blur-saturate-filter"), w.setAttribute("x", "-50%"), w.setAttribute("y", "-50%"), w.setAttribute("width", "200%"), w.setAttribute("height", "200%");
    const T = document.createElementNS(c, "feGaussianBlur");
    T.setAttribute("in", "SourceGraphic"), T.setAttribute("stdDeviation", "8"), T.setAttribute("result", "blurred"), w.appendChild(T);
    const C = document.createElementNS(c, "feComponentTransfer"), M = document.createElementNS(c, "feFuncR");
    M.setAttribute("type", "linear"), M.setAttribute("slope", "1.3"), M.setAttribute("intercept", "-0.15"), C.appendChild(M);
    const _ = document.createElementNS(c, "feFuncG");
    _.setAttribute("type", "linear"), _.setAttribute("slope", "1.3"), _.setAttribute("intercept", "-0.15"), C.appendChild(_);
    const D = document.createElementNS(c, "feFuncB");
    D.setAttribute("type", "linear"), D.setAttribute("slope", "1.3"), D.setAttribute("intercept", "-0.15"), C.appendChild(D), w.appendChild(C), t.appendChild(w);
    const F = i.find((y) => y.type === "thermal-glow");
    if (F) {
      const y = F.thermalBlurRadius || v.blurRadius, k = Y("thermal-blur-filter", y);
      t.appendChild(k);
    }
  }
  /**
   * Create inverse mask for backdrop-filter effects
   * White = show effect, Black (regions) = transparent (no effect)
   */
  createBackdropMask(t, i) {
    const e = document.createElementNS(c, "mask");
    e.setAttribute("id", "backdrop-mask");
    const s = document.createElementNS(c, "rect");
    s.setAttribute("x", "0"), s.setAttribute("y", "0"), s.setAttribute("width", "100%"), s.setAttribute("height", "100%"), s.setAttribute("fill", "white"), e.appendChild(s);
    for (const o of i) {
      const r = this.renderRegionShape(o);
      r && (r.setAttribute("fill", "black"), r.setAttribute("stroke", "none"), e.appendChild(r));
    }
    t.appendChild(e);
  }
  /**
   * Render the backdrop-filter overlay rect
   * Uses CSS backdrop-filter for GPU-accelerated blur/grayscale
   */
  renderBackdropOverlay(t) {
    if (!this.svg) return;
    const { width: i, height: e } = this.dimensions, s = document.createElementNS(c, "foreignObject");
    s.setAttribute("x", "0"), s.setAttribute("y", "0"), s.setAttribute("width", String(i)), s.setAttribute("height", String(e)), s.setAttribute("class", "backdrop-container");
    const o = document.createElement("div");
    o.style.width = "100%", o.style.height = "100%", o.style.pointerEvents = "none";
    const r = [];
    if (t.type === "blur") {
      const n = t.blurRadius || 8;
      r.push(`blur(${n}px)`);
    }
    if (t.grayscale && r.push("grayscale(1)"), r.length > 0) {
      const n = r.join(" ");
      o.style.backdropFilter = n, o.style.webkitBackdropFilter = n;
    }
    const a = "url(#backdrop-mask)";
    o.style.mask = a, o.style.webkitMask = a, s.appendChild(o), this.svg.appendChild(s);
  }
  /**
   * Create legacy mask for grayscale-outside effect
   */
  createLegacyMask(t, i) {
    const e = document.createElementNS(c, "mask");
    e.setAttribute("id", "roi-mask");
    const s = document.createElementNS(c, "rect");
    s.setAttribute("x", "0"), s.setAttribute("y", "0"), s.setAttribute("width", "100%"), s.setAttribute("height", "100%"), s.setAttribute("fill", "white"), e.appendChild(s);
    for (const o of i) {
      const r = this.renderRegionShape(o);
      r && (r.setAttribute("fill", "black"), r.setAttribute("stroke", "none"), e.appendChild(r));
    }
    t.appendChild(e);
  }
  /**
   * Render just the shape without effects (for masks)
   */
  renderRegionShape(t) {
    if (!this.transform) return null;
    switch (t.type) {
      case "rect":
        return this.renderRect(t);
      case "circle":
        return this.renderCircle(t);
      case "polygon":
        return this.renderPolygon(t);
      default:
        return null;
    }
  }
  /**
   * Get the SVG mask ID for use with CSS
   */
  getMaskId() {
    return "roi-mask";
  }
  /**
   * Get the backdrop mask ID
   */
  getBackdropMaskId() {
    return "backdrop-mask";
  }
}
class Q {
  container = null;
  canvas = null;
  ctx = null;
  transform = null;
  videoElement = null;
  animationFrameId = null;
  mount(t) {
    this.container = t;
    const i = t.querySelector("video");
    i && (this.videoElement = i), this.canvas = document.createElement("canvas"), this.canvas.style.position = "absolute", this.canvas.style.top = "0", this.canvas.style.left = "0", this.canvas.style.width = "100%", this.canvas.style.height = "100%", this.canvas.style.pointerEvents = "none", this.canvas.style.zIndex = "1", this.canvas.className = "lens-canvas-overlay", this.ctx = this.canvas.getContext("2d", {
      willReadFrequently: !0
      // Optimize for getImageData
    }), t.appendChild(this.canvas);
  }
  unmount() {
    this.animationFrameId && cancelAnimationFrame(this.animationFrameId), this.canvas && this.container && this.container.removeChild(this.canvas), this.canvas = null, this.ctx = null, this.container = null;
  }
  setTransform(t) {
    this.transform = t;
  }
  setDimensions(t) {
    this.canvas && (this.canvas.width = t.width * 0.5, this.canvas.height = t.height * 0.5, this.canvas.style.width = `${t.width}px`, this.canvas.style.height = `${t.height}px`);
  }
  render(t, i) {
    if (!this.ctx || !this.videoElement || !this.transform) return;
    const { width: e, height: s } = this.canvas;
    this.ctx.clearRect(0, 0, e, s), this.ctx.drawImage(this.videoElement, 0, 0, e, s);
    const o = this.ctx.getImageData(0, 0, e, s);
    for (const r of t)
      for (const a of i)
        (a.type === "blur" || a.type === "pixelate") && this.applyPixelEffect(o, r, a);
    this.ctx.putImageData(o, 0, 0);
  }
  clear() {
    this.ctx && this.canvas && this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
  applyPixelEffect(t, i, e) {
    if (!this.ctx || !this.transform) return;
    const { width: s, height: o, data: r } = t, a = this.createPath2DFromRegion(i), n = this.getRegionBounds(i);
    if (!n) return;
    const d = Math.max(0, Math.floor(n.x)), l = Math.max(0, Math.floor(n.y)), h = Math.min(s, Math.ceil(n.x + n.width)), p = Math.min(o, Math.ceil(n.y + n.height));
    for (let f = l; f < p; f++)
      for (let g = d; g < h; g++)
        if (this.ctx.isPointInPath(a, g, f)) {
          const m = (f * s + g) * 4;
          if (e.type === "blur") {
            const b = this.getBlurredPixel(
              r,
              g,
              f,
              s,
              o,
              e.blurRadius || 5
            );
            r[m] = b.r, r[m + 1] = b.g, r[m + 2] = b.b;
          } else if (e.type === "pixelate") {
            const b = e.pixelBlockSize || 10, x = Math.floor(g / b) * b, A = (Math.floor(f / b) * b * s + x) * 4;
            r[m] = r[A], r[m + 1] = r[A + 1], r[m + 2] = r[A + 2];
          }
        }
  }
  /**
   * Get bounding box for a region in display space
   */
  getRegionBounds(t) {
    if (!this.transform) return null;
    switch (t.type) {
      case "rect":
        return this.transform.boundsFrameToDisplay(t.bounds);
      case "circle": {
        const i = this.transform.frameToDisplay(t.center), e = this.transform.radiusFrameToDisplay(t.radius);
        return {
          x: i.x - e,
          y: i.y - e,
          width: e * 2,
          height: e * 2
        };
      }
      case "polygon": {
        const i = t.points.map((d) => this.transform.frameToDisplay(d));
        if (i.length === 0) return null;
        const e = i.map((d) => d.x), s = i.map((d) => d.y), o = Math.min(...e), r = Math.min(...s), a = Math.max(...e), n = Math.max(...s);
        return {
          x: o,
          y: r,
          width: a - o,
          height: n - r
        };
      }
    }
  }
  createPath2DFromRegion(t) {
    if (!this.transform) throw new Error("Transform not set");
    const i = new Path2D();
    switch (t.type) {
      case "rect": {
        const e = this.transform.boundsFrameToDisplay(t.bounds);
        i.rect(e.x, e.y, e.width, e.height);
        break;
      }
      case "circle": {
        const e = this.transform.frameToDisplay(t.center), s = this.transform.radiusFrameToDisplay(t.radius);
        i.arc(e.x, e.y, s, 0, Math.PI * 2);
        break;
      }
      case "polygon": {
        const e = t.points.map((s) => this.transform.frameToDisplay(s));
        if (e.length > 0) {
          i.moveTo(e[0].x, e[0].y);
          for (let s = 1; s < e.length; s++)
            i.lineTo(e[s].x, e[s].y);
          i.closePath();
        }
        break;
      }
    }
    return i;
  }
  getBlurredPixel(t, i, e, s, o, r) {
    let a = 0, n = 0, d = 0, l = 0;
    for (let h = -r; h <= r; h++)
      for (let p = -r; p <= r; p++) {
        const f = i + p, g = e + h;
        if (f >= 0 && f < s && g >= 0 && g < o) {
          const m = (g * s + f) * 4;
          a += t[m], n += t[m + 1], d += t[m + 2], l++;
        }
      }
    return {
      r: Math.round(a / l),
      g: Math.round(n / l),
      b: Math.round(d / l)
    };
  }
}
function $() {
  return `
// Canvas Worker (Inline)
(function() {
    'use strict';

    const ctx = self;

    ctx.onmessage = function(e) {
        const { type, imageData, regions, effects, inverse } = e.data;

        if (type !== 'process') {
            return;
        }

        // Process image data
        const processedData = processImageData(imageData, regions, effects, inverse || false);

        // Send back to main thread (transfer ArrayBuffer for zero-copy)
        ctx.postMessage({
            type: 'processed',
            imageData: processedData
        }, [processedData.data.buffer]);
    };

    function processImageData(imageData, regions, effects, inverse) {
        const { width, height, data } = imageData;

        // Create a mask to track which pixels are inside regions
        const insideRegionMask = new Uint8Array(width * height);

        // Build mask for all regions
        for (const region of regions) {
            markRegionPixels(insideRegionMask, region, width, height);
        }

        // Apply effects
        for (const effect of effects) {
            if (effect.type === 'blur') {
                applyBlur(data, width, height, insideRegionMask, effect.blurRadius || 5, inverse);
            } else if (effect.type === 'pixelate') {
                applyPixelate(data, width, height, insideRegionMask, effect.pixelBlockSize || 10, inverse);
            }
        }

        return imageData;
    }

    function markRegionPixels(mask, region, width, height) {
        if (region.type === 'rect' && region.bounds) {
            const { x, y, width: w, height: h } = region.bounds;
            const minX = Math.max(0, Math.floor(x));
            const minY = Math.max(0, Math.floor(y));
            const maxX = Math.min(width, Math.ceil(x + w));
            const maxY = Math.min(height, Math.ceil(y + h));

            for (let py = minY; py < maxY; py++) {
                for (let px = minX; px < maxX; px++) {
                    mask[py * width + px] = 1;
                }
            }
        } else if (region.type === 'circle' && region.center && region.radius) {
            const { x: cx, y: cy } = region.center;
            const r = region.radius;
            const minX = Math.max(0, Math.floor(cx - r));
            const minY = Math.max(0, Math.floor(cy - r));
            const maxX = Math.min(width, Math.ceil(cx + r));
            const maxY = Math.min(height, Math.ceil(cy + r));

            for (let py = minY; py < maxY; py++) {
                for (let px = minX; px < maxX; px++) {
                    const dx = px - cx;
                    const dy = py - cy;
                    if (dx * dx + dy * dy <= r * r) {
                        mask[py * width + px] = 1;
                    }
                }
            }
        } else if (region.type === 'polygon' && region.points && region.points.length > 0) {
            const xs = region.points.map(p => p.x);
            const ys = region.points.map(p => p.y);
            const minX = Math.max(0, Math.floor(Math.min(...xs)));
            const minY = Math.max(0, Math.floor(Math.min(...ys)));
            const maxX = Math.min(width, Math.ceil(Math.max(...xs)));
            const maxY = Math.min(height, Math.ceil(Math.max(...ys)));

            for (let py = minY; py < maxY; py++) {
                for (let px = minX; px < maxX; px++) {
                    if (isPointInPolygon(px, py, region.points)) {
                        mask[py * width + px] = 1;
                    }
                }
            }
        }
    }

    function isPointInPolygon(x, y, points) {
        let inside = false;
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
            const xi = points[i].x, yi = points[i].y;
            const xj = points[j].x, yj = points[j].y;

            const intersect = ((yi > y) !== (yj > y)) &&
                (x < (xj - xi) * (y - yi) / (yj - yi) + xi);

            if (intersect) inside = !inside;
        }
        return inside;
    }

    function applyBlur(data, width, height, mask, radius, inverse) {
        const original = new Uint8ClampedArray(data);

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const idx = y * width + x;
                const insideRegion = mask[idx] === 1;
                const shouldBlur = inverse ? !insideRegion : insideRegion;

                if (shouldBlur) {
                    const blurred = getBlurredPixel(original, x, y, width, height, radius);
                    const i = idx * 4;
                    data[i] = blurred.r;
                    data[i + 1] = blurred.g;
                    data[i + 2] = blurred.b;
                }
            }
        }
    }

    function getBlurredPixel(data, x, y, width, height, radius) {
        let r = 0, g = 0, b = 0, count = 0;

        for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
                const nx = x + dx;
                const ny = y + dy;

                if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
                    const i = (ny * width + nx) * 4;
                    r += data[i];
                    g += data[i + 1];
                    b += data[i + 2];
                    count++;
                }
            }
        }

        return {
            r: Math.round(r / count),
            g: Math.round(g / count),
            b: Math.round(b / count)
        };
    }

    function applyPixelate(data, width, height, mask, blockSize, inverse) {
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const idx = y * width + x;
                const insideRegion = mask[idx] === 1;
                const shouldPixelate = inverse ? !insideRegion : insideRegion;

                if (shouldPixelate) {
                    const blockX = Math.floor(x / blockSize) * blockSize;
                    const blockY = Math.floor(y / blockSize) * blockSize;
                    const blockIndex = (blockY * width + blockX) * 4;
                    const i = idx * 4;

                    data[i] = data[blockIndex];
                    data[i + 1] = data[blockIndex + 1];
                    data[i + 2] = data[blockIndex + 2];
                }
            }
        }
    }

    console.log('Canvas worker initialized (inline)');
})();
`;
}
class K {
  container = null;
  canvas = null;
  ctx = null;
  transform = null;
  videoElement = null;
  worker = null;
  processing = !1;
  pendingRender = null;
  mount(t) {
    this.container = t;
    const i = t.querySelector("video");
    i && (this.videoElement = i), this.canvas = document.createElement("canvas"), this.canvas.style.position = "absolute", this.canvas.style.top = "0", this.canvas.style.left = "0", this.canvas.style.width = "100%", this.canvas.style.height = "100%", this.canvas.style.pointerEvents = "none", this.canvas.style.zIndex = "1", this.canvas.className = "lens-canvas-overlay", this.ctx = this.canvas.getContext("2d", {
      willReadFrequently: !0
    }), t.appendChild(this.canvas), this.initWorker();
  }
  unmount() {
    this.worker && (this.worker.terminate(), this.worker = null), this.canvas && this.container && this.container.removeChild(this.canvas), this.canvas = null, this.ctx = null, this.container = null;
  }
  setTransform(t) {
    this.transform = t;
  }
  setDimensions(t) {
    this.canvas && (this.canvas.width = t.width * 0.5, this.canvas.height = t.height * 0.5, this.canvas.style.width = `${t.width}px`, this.canvas.style.height = `${t.height}px`);
  }
  render(t, i) {
    if (this.processing) {
      this.pendingRender = { regions: t, effects: i };
      return;
    }
    this.processFrame(t, i);
  }
  clear() {
    this.ctx && this.canvas && this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
  initWorker() {
    try {
      const t = $(), i = new Blob([t], { type: "application/javascript" }), e = URL.createObjectURL(i);
      this.worker = new Worker(e), this.worker.onmessage = (s) => {
        this.handleWorkerResponse(s.data);
      }, this.worker.onerror = (s) => {
        console.error("Canvas worker error:", s), this.processing = !1;
      };
    } catch (t) {
      console.error("Failed to create worker:", t);
    }
  }
  processFrame(t, i) {
    if (!this.ctx || !this.videoElement || !this.transform || !this.worker)
      return;
    const { width: e, height: s } = this.canvas;
    this.ctx.drawImage(this.videoElement, 0, 0, e, s);
    const o = this.ctx.getImageData(0, 0, e, s), r = i.filter((l) => l.type === "blur" || l.type === "pixelate");
    if (r.length === 0)
      return;
    const a = t.map((l) => this.transformRegion(l)), n = r.some((l) => l.inverse === !0), d = {
      type: "process",
      imageData: o,
      regions: a,
      effects: r.map((l) => ({
        type: l.type,
        blurRadius: l.blurRadius,
        pixelBlockSize: l.pixelBlockSize
      })),
      inverse: n
    };
    this.processing = !0, this.worker.postMessage(d, [o.data.buffer]);
  }
  handleWorkerResponse(t) {
    if (!this.ctx || !this.canvas) {
      this.processing = !1;
      return;
    }
    if (t.type === "processed" && this.ctx.putImageData(t.imageData, 0, 0), this.processing = !1, this.pendingRender) {
      const { regions: i, effects: e } = this.pendingRender;
      this.pendingRender = null, this.processFrame(i, e);
    }
  }
  transformRegion(t) {
    if (!this.transform)
      throw new Error("Transform not set");
    switch (t.type) {
      case "rect":
        return { type: "rect", bounds: this.transform.boundsFrameToDisplay(t.bounds) };
      case "circle": {
        const i = this.transform.frameToDisplay(t.center), e = this.transform.radiusFrameToDisplay(t.radius);
        return { type: "circle", center: i, radius: e };
      }
      case "polygon":
        return { type: "polygon", points: t.points.map((e) => this.transform.frameToDisplay(e)) };
    }
  }
}
const W = `// Vertex Shader
// Creates a fullscreen quad covering the entire viewport

attribute vec2 a_position;
varying vec2 v_texCoord;

void main() {
    // Position: fullscreen quad (-1 to 1)
    gl_Position = vec4(a_position, 0.0, 1.0);

    // Texture coordinates: map from [-1,1] to [0,1]
    v_texCoord = a_position * 0.5 + 0.5;
}
`, j = `// Fragment Shader
// Applies blur/pixelate/grayscale effects to regions
// Supports composing multiple effects in a single pass

precision mediump float;

// Inputs from vertex shader
varying vec2 v_texCoord;

// Uniforms
uniform sampler2D u_videoTexture;
uniform vec2 u_resolution;

// Effect configuration
uniform int u_effectType;      // 0=none, 1=blur, 2=pixelate
uniform float u_blurRadius;
uniform float u_pixelBlockSize;
uniform bool u_inverse;        // If true, apply effect OUTSIDE regions

// Grayscale configuration (can combine with blur/pixelate)
uniform bool u_grayscale;         // Enable grayscale effect
uniform bool u_grayscaleInverse;  // If true, grayscale OUTSIDE regions (color inside)

// Regions (max 32 for performance)
#define MAX_REGIONS 32
uniform int u_regionCount;
uniform int u_regionTypes[MAX_REGIONS];     // 0=rect, 1=circle, 2=polygon
uniform vec4 u_regionBounds[MAX_REGIONS];   // For rect/polygon: (x, y, width, height), for circle: (cx, cy, radius, 0)

// Helper: Check if point is inside rectangle
bool isInsideRect(vec2 uv, vec4 bounds) {
    return uv.x >= bounds.x && uv.x <= bounds.x + bounds.z &&
           uv.y >= bounds.y && uv.y <= bounds.y + bounds.w;
}

// Helper: Check if point is inside circle
bool isInsideCircle(vec2 uv, vec4 circleData) {
    vec2 center = circleData.xy;
    float radius = circleData.z;
    float dist = distance(uv, center);
    return dist <= radius;
}

// Helper: Point-in-polygon test (using bounding box approximation for WebGL 1.0 compatibility)
// Full polygon testing requires dynamic indexing not supported in WebGL 1.0
// So we use the polygon's bounding box stored in u_regionBounds
bool isInsidePolygonBounds(vec2 point, vec4 bounds) {
    // Polygon bounding box is stored in bounds
    return point.x >= bounds.x && point.x <= bounds.x + bounds.z &&
           point.y >= bounds.y && point.y <= bounds.y + bounds.w;
}

// Check if current pixel is inside any region
bool isInsideAnyRegion(vec2 uv) {
    for (int i = 0; i < MAX_REGIONS; i++) {
        if (i >= u_regionCount) break;

        int type = u_regionTypes[i];

        if (type == 0) {
            // Rectangle
            if (isInsideRect(uv, u_regionBounds[i])) return true;
        } else if (type == 1) {
            // Circle
            if (isInsideCircle(uv, u_regionBounds[i])) return true;
        } else if (type == 2) {
            // Polygon (using bounding box approximation)
            if (isInsidePolygonBounds(uv, u_regionBounds[i])) return true;
        }
    }

    return false;
}

// Gaussian blur with variable radius
vec4 gaussianBlur(vec2 uv, float radius) {
    vec4 color = vec4(0.0);
    float total = 0.0;

    // Gaussian kernel weights (approximation)
    float sigma = radius / 2.0;
    float twoSigmaSquare = 2.0 * sigma * sigma;

    // Sample in radius range
    int iRadius = int(ceil(radius));
    vec2 texelSize = 1.0 / u_resolution;

    for (int y = -8; y <= 8; y++) {
        for (int x = -8; x <= 8; x++) {
            if (abs(float(x)) > radius || abs(float(y)) > radius) continue;

            vec2 offset = vec2(float(x), float(y)) * texelSize;
            float distance = length(vec2(float(x), float(y)));

            // Gaussian weight
            float weight = exp(-(distance * distance) / twoSigmaSquare);

            color += texture2D(u_videoTexture, uv + offset) * weight;
            total += weight;
        }
    }

    return color / total;
}

// Box blur (faster, simpler)
vec4 boxBlur(vec2 uv, float radius) {
    vec4 color = vec4(0.0);
    float count = 0.0;

    int iRadius = int(ceil(radius));
    vec2 texelSize = 1.0 / u_resolution;

    for (int y = -8; y <= 8; y++) {
        for (int x = -8; x <= 8; x++) {
            if (abs(float(x)) > radius || abs(float(y)) > radius) continue;

            vec2 offset = vec2(float(x), float(y)) * texelSize;
            color += texture2D(u_videoTexture, uv + offset);
            count += 1.0;
        }
    }

    return color / count;
}

// Pixelate effect
vec4 pixelate(vec2 uv, float blockSize) {
    vec2 blockCount = u_resolution / blockSize;
    vec2 blockUv = floor(uv * blockCount) / blockCount;
    return texture2D(u_videoTexture, blockUv);
}

// Grayscale conversion (ITU-R BT.601 luma coefficients)
// This is the standard for video - same as CSS grayscale(1)
vec3 toGrayscale(vec3 color) {
    float gray = dot(color, vec3(0.299, 0.587, 0.114));
    return vec3(gray);
}

void main() {
    vec2 uv = v_texCoord;

    // Flip Y coordinate (video texture is often inverted)
    uv.y = 1.0 - uv.y;

    // Check if pixel is inside any region
    bool insideRegion = isInsideAnyRegion(uv);

    // Determine if we should apply blur/pixelate effect
    // If inverse: apply outside regions
    // If not inverse: apply inside regions
    bool shouldApplyEffect = u_inverse ? !insideRegion : insideRegion;

    // Get base color (with optional blur/pixelate)
    vec4 color;

    if (shouldApplyEffect) {
        // Apply blur/pixelate effect
        if (u_effectType == 1) {
            // Blur
            color = gaussianBlur(uv, u_blurRadius);
        } else if (u_effectType == 2) {
            // Pixelate
            color = pixelate(uv, u_pixelBlockSize);
        } else {
            // No blur/pixelate
            color = texture2D(u_videoTexture, uv);
        }
    } else {
        // No blur/pixelate, pass through
        color = texture2D(u_videoTexture, uv);
    }

    // Apply grayscale if enabled (composable with blur/pixelate)
    if (u_grayscale) {
        // Grayscale has its own inverse logic, independent of blur/pixelate
        bool shouldApplyGrayscale = u_grayscaleInverse ? !insideRegion : insideRegion;
        if (shouldApplyGrayscale) {
            color.rgb = toGrayscale(color.rgb);
        }
    }

    gl_FragColor = color;
}
`, B = 32;
class J {
  container = null;
  canvas = null;
  gl = null;
  transform = null;
  videoElement = null;
  // WebGL resources
  program = null;
  videoTexture = null;
  positionBuffer = null;
  // Uniform locations
  uniforms = {};
  mount(t) {
    this.container = t;
    const i = t.querySelector("video");
    i && (this.videoElement = i), this.canvas = document.createElement("canvas"), this.canvas.style.position = "absolute", this.canvas.style.top = "0", this.canvas.style.left = "0", this.canvas.style.width = "100%", this.canvas.style.height = "100%", this.canvas.style.pointerEvents = "none", this.canvas.style.zIndex = "1", this.canvas.className = "lens-canvas-overlay", t.appendChild(this.canvas), this.initWebGL();
  }
  unmount() {
    this.gl && (this.videoTexture && this.gl.deleteTexture(this.videoTexture), this.positionBuffer && this.gl.deleteBuffer(this.positionBuffer), this.program && this.gl.deleteProgram(this.program)), this.canvas && this.container && this.container.removeChild(this.canvas), this.canvas = null, this.gl = null, this.container = null;
  }
  setTransform(t) {
    this.transform = t;
  }
  setDimensions(t) {
    this.canvas && (this.canvas.width = t.width, this.canvas.height = t.height, this.gl && this.gl.viewport(0, 0, t.width, t.height));
  }
  render(t, i) {
    if (!this.gl || !this.videoElement || !this.transform || !this.program)
      return;
    const e = i.filter(
      (o) => o.type === "blur" || o.type === "pixelate" || o.grayscale
    );
    if (e.length === 0)
      return;
    const s = e[0];
    this.updateVideoTexture(), this.updateUniforms(t, s), this.gl.drawArrays(this.gl.TRIANGLES, 0, 6);
  }
  clear() {
    this.gl && this.gl.clear(this.gl.COLOR_BUFFER_BIT);
  }
  initWebGL() {
    if (!this.canvas) return;
    if (this.gl = this.canvas.getContext("webgl") || this.canvas.getContext("experimental-webgl"), !this.gl) {
      console.error("WebGL not supported");
      return;
    }
    const t = this.compileShader(this.gl.VERTEX_SHADER, W), i = this.compileShader(this.gl.FRAGMENT_SHADER, j);
    if (!t || !i) {
      console.error("Failed to compile shaders");
      return;
    }
    if (this.program = this.gl.createProgram(), !this.program) {
      console.error("Failed to create program");
      return;
    }
    if (this.gl.attachShader(this.program, t), this.gl.attachShader(this.program, i), this.gl.linkProgram(this.program), !this.gl.getProgramParameter(this.program, this.gl.LINK_STATUS)) {
      console.error("Program link error:", this.gl.getProgramInfoLog(this.program));
      return;
    }
    this.gl.useProgram(this.program), this.uniforms.videoTexture = this.gl.getUniformLocation(this.program, "u_videoTexture"), this.uniforms.resolution = this.gl.getUniformLocation(this.program, "u_resolution"), this.uniforms.effectType = this.gl.getUniformLocation(this.program, "u_effectType"), this.uniforms.blurRadius = this.gl.getUniformLocation(this.program, "u_blurRadius"), this.uniforms.pixelBlockSize = this.gl.getUniformLocation(this.program, "u_pixelBlockSize"), this.uniforms.inverse = this.gl.getUniformLocation(this.program, "u_inverse"), this.uniforms.grayscale = this.gl.getUniformLocation(this.program, "u_grayscale"), this.uniforms.grayscaleInverse = this.gl.getUniformLocation(this.program, "u_grayscaleInverse"), this.uniforms.regionCount = this.gl.getUniformLocation(this.program, "u_regionCount"), this.uniforms.regionTypes = this.gl.getUniformLocation(this.program, "u_regionTypes[0]"), this.uniforms.regionBounds = this.gl.getUniformLocation(this.program, "u_regionBounds[0]"), this.createQuad(), this.createVideoTexture(), console.log("WebGL initialized successfully");
  }
  compileShader(t, i) {
    if (!this.gl) return null;
    const e = this.gl.createShader(t);
    return e ? (this.gl.shaderSource(e, i), this.gl.compileShader(e), this.gl.getShaderParameter(e, this.gl.COMPILE_STATUS) ? e : (console.error("Shader compile error:", this.gl.getShaderInfoLog(e)), this.gl.deleteShader(e), null)) : null;
  }
  createQuad() {
    if (!this.gl || !this.program) return;
    const t = new Float32Array([
      -1,
      -1,
      // Bottom-left
      1,
      -1,
      // Bottom-right
      -1,
      1,
      // Top-left
      -1,
      1,
      // Top-left
      1,
      -1,
      // Bottom-right
      1,
      1
      // Top-right
    ]);
    this.positionBuffer = this.gl.createBuffer(), this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.positionBuffer), this.gl.bufferData(this.gl.ARRAY_BUFFER, t, this.gl.STATIC_DRAW);
    const i = this.gl.getAttribLocation(this.program, "a_position");
    this.gl.enableVertexAttribArray(i), this.gl.vertexAttribPointer(i, 2, this.gl.FLOAT, !1, 0, 0);
  }
  createVideoTexture() {
    this.gl && (this.videoTexture = this.gl.createTexture(), this.gl.bindTexture(this.gl.TEXTURE_2D, this.videoTexture), this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.CLAMP_TO_EDGE), this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, this.gl.CLAMP_TO_EDGE), this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR), this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR));
  }
  updateVideoTexture() {
    !this.gl || !this.videoElement || !this.videoTexture || (this.gl.bindTexture(this.gl.TEXTURE_2D, this.videoTexture), this.gl.texImage2D(
      this.gl.TEXTURE_2D,
      0,
      this.gl.RGB,
      this.gl.RGB,
      this.gl.UNSIGNED_BYTE,
      this.videoElement
    ));
  }
  updateUniforms(t, i) {
    if (!this.gl || !this.transform) return;
    const { width: e, height: s } = this.canvas;
    if (this.uniforms.resolution && this.gl.uniform2f(this.uniforms.resolution, e, s), this.uniforms.effectType) {
      const n = i.type === "blur" ? 1 : i.type === "pixelate" ? 2 : 0;
      this.gl.uniform1i(this.uniforms.effectType, n);
    }
    this.uniforms.blurRadius && this.gl.uniform1f(this.uniforms.blurRadius, i.blurRadius || 5), this.uniforms.pixelBlockSize && this.gl.uniform1f(this.uniforms.pixelBlockSize, i.pixelBlockSize || 10), this.uniforms.inverse && this.gl.uniform1i(this.uniforms.inverse, i.inverse ? 1 : 0), this.uniforms.grayscale && this.gl.uniform1i(this.uniforms.grayscale, i.grayscale ? 1 : 0), this.uniforms.grayscaleInverse && this.gl.uniform1i(this.uniforms.grayscaleInverse, i.grayscaleInverse ? 1 : 0);
    const o = Math.min(t.length, B);
    this.uniforms.regionCount && this.gl.uniform1i(this.uniforms.regionCount, o);
    const r = new Int32Array(B), a = new Float32Array(B * 4);
    for (let n = 0; n < o; n++) {
      const d = t[n];
      if (d.type === "rect") {
        r[n] = 0;
        const l = this.transform.boundsFrameToDisplay(d.bounds);
        a[n * 4 + 0] = l.x / e, a[n * 4 + 1] = l.y / s, a[n * 4 + 2] = l.width / e, a[n * 4 + 3] = l.height / s;
      } else if (d.type === "circle") {
        r[n] = 1;
        const l = this.transform.frameToDisplay(d.center), h = this.transform.radiusFrameToDisplay(d.radius);
        a[n * 4 + 0] = l.x / e, a[n * 4 + 1] = l.y / s, a[n * 4 + 2] = h / e, a[n * 4 + 3] = 0;
      } else if (d.type === "polygon") {
        r[n] = 2;
        const l = d.points.map((h) => this.transform.frameToDisplay(h));
        if (l.length > 0) {
          const h = l.map((x) => x.x), p = l.map((x) => x.y), f = Math.min(...h), g = Math.min(...p), m = Math.max(...h), b = Math.max(...p);
          a[n * 4 + 0] = f / e, a[n * 4 + 1] = g / s, a[n * 4 + 2] = (m - f) / e, a[n * 4 + 3] = (b - g) / s;
        }
      }
    }
    this.uniforms.regionTypes && this.gl.uniform1iv(this.uniforms.regionTypes, r), this.uniforms.regionBounds && this.gl.uniform4fv(this.uniforms.regionBounds, a), this.uniforms.videoTexture && this.gl.uniform1i(this.uniforms.videoTexture, 0);
  }
}
function Z(u = {}) {
  const t = N(null), [i, e] = G(u.initialRegions || []);
  t.current || (t.current = new P(), u.initialRegions && t.current.addBatch(u.initialRegions), u.effects && t.current.setEffects(u.effects));
  const s = t.current;
  I(() => {
    const l = () => {
      e(s.getAll());
    }, h = s.on("add", l), p = s.on("update", l), f = s.on("remove", l), g = s.on("clear", l);
    return () => {
      h(), p(), f(), g();
    };
  }, [s]), I(() => () => {
    s.dispose();
  }, [s]);
  const o = R((l) => {
    s.add(l);
  }, [s]), r = R((l, h) => {
    s.update(l, h);
  }, [s]), a = R((l) => {
    s.remove(l);
  }, [s]), n = R(() => {
    s.clear();
  }, [s]), d = R((l) => {
    s.setEffects(l);
  }, [s]);
  return {
    engine: s,
    regions: i,
    add: o,
    update: r,
    remove: a,
    clear: n,
    setEffects: d
  };
}
export {
  Q as CanvasAdapter,
  K as CanvasWorkerAdapter,
  q as CoordinateTransform,
  v as DEFAULT_THERMAL_CONFIG,
  P as RegionEngine,
  H as SVGAdapter,
  J as WebGLAdapter,
  Y as createThermalBlurFilter,
  z as createThermalGradient,
  O as getRegionAge,
  U as getThermalColor,
  X as getThermalOpacity,
  L as getThermalRadiusMultiplier,
  Z as useRegionEngine
};
