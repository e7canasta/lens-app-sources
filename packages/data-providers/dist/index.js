import { useState as Ft, useRef as La, useEffect as Ua, useCallback as Mr } from "react";
class Ni {
  config;
  state = "idle";
  eventHandlers = /* @__PURE__ */ new Map();
  constructor(o) {
    this.config = o;
  }
  /**
   * State Management
   */
  getState() {
    return this.state;
  }
  getConfig() {
    return this.config;
  }
  setState(o) {
    const s = this.state;
    this.state = o, this.emit("state-change", { state: o, previousState: s });
  }
  /**
   * Event System
   */
  on(o, s) {
    return this.eventHandlers.has(o) || this.eventHandlers.set(o, /* @__PURE__ */ new Set()), this.eventHandlers.get(o).add(s), () => {
      this.eventHandlers.get(o)?.delete(s);
    };
  }
  emit(o, s) {
    const a = this.eventHandlers.get(o);
    if (a)
      for (const l of a)
        l(s);
  }
  /**
   * Error Handling & Reconnection
   */
  async handleError(o) {
    this.setState("error"), this.emit("error", o), this.config.retry?.enabled && await this.attemptReconnect();
  }
  async attemptReconnect() {
    const { maxAttempts: o = 3, backoffMs: s = 1e3 } = this.config.retry || {};
    for (let a = 1; a <= o; a++) {
      this.emit("reconnecting", { attempt: a, maxAttempts: o }), await new Promise((l) => setTimeout(l, s * a));
      try {
        await this.stop(), await this.start();
        return;
      } catch (l) {
        a === o && await this.handleError(l);
      }
    }
  }
  /**
   * Cleanup
   */
  async dispose() {
    await this.stop(), this.eventHandlers.clear(), this.setState("disposed");
  }
}
class Da {
  /**
   * Transform provider data point into Region array
   */
  transform(o) {
    try {
      const s = this.extractRegionsData(o.data);
      if (!s)
        return [];
      const a = [];
      for (const l of s) {
        const e = this.transformRegion(l);
        e && a.push(e);
      }
      return a;
    } catch (s) {
      return console.error("RegionDataAdapter: Failed to transform data", s), [];
    }
  }
  /**
   * Extract regions array from provider data
   */
  extractRegionsData(o) {
    return o ? Array.isArray(o) ? o : typeof o == "object" && o !== null ? "regions" in o && Array.isArray(o.regions) ? o.regions : [o] : null : null;
  }
  /**
   * Transform single region data into Region object
   */
  transformRegion(o) {
    const s = this.validateRegionData(o);
    if (!s.valid)
      return console.warn("Invalid region data:", s.errors?.join(", ")), null;
    switch (o.type) {
      case "rect":
        return o.bounds ? {
          id: o.id,
          type: "rect",
          bounds: o.bounds,
          label: o.label,
          metadata: o.metadata
        } : null;
      case "circle":
        return !o.center || !o.radius ? null : {
          id: o.id,
          type: "circle",
          center: o.center,
          radius: o.radius,
          label: o.label,
          metadata: o.metadata
        };
      case "polygon":
        return !o.points || o.points.length < 3 ? null : {
          id: o.id,
          type: "polygon",
          points: o.points,
          label: o.label,
          metadata: o.metadata
        };
      default:
        return null;
    }
  }
  /**
   * Validate region data structure
   */
  validateRegionData(o) {
    const s = [];
    switch (o.id || s.push("Missing required field: id"), (!o.type || !["rect", "circle", "polygon"].includes(o.type)) && s.push("Invalid or missing type field"), o.type) {
      case "rect":
        o.bounds ? this.isValidBounds(o.bounds) || s.push("Invalid bounds format") : s.push("rect type requires bounds");
        break;
      case "circle":
        o.center ? this.isValidPoint(o.center) || s.push("Invalid center format") : s.push("circle type requires center"), (typeof o.radius != "number" || o.radius <= 0) && s.push("circle type requires positive radius");
        break;
      case "polygon":
        o.points ? !Array.isArray(o.points) || o.points.length < 3 ? s.push("polygon requires at least 3 points") : o.points.every((a) => this.isValidPoint(a)) || s.push("Invalid point format in polygon") : s.push("polygon type requires points array");
        break;
    }
    return {
      valid: s.length === 0,
      errors: s.length > 0 ? s : void 0
    };
  }
  /**
   * Validate Point structure
   */
  isValidPoint(o) {
    return typeof o == "object" && o !== null && "x" in o && "y" in o && typeof o.x == "number" && typeof o.y == "number";
  }
  /**
   * Validate Bounds structure
   */
  isValidBounds(o) {
    return typeof o == "object" && o !== null && "x" in o && "y" in o && "width" in o && "height" in o && typeof o.x == "number" && typeof o.y == "number" && typeof o.width == "number" && typeof o.height == "number";
  }
}
class Fa {
  videoRef;
  maxLatencyMs;
  timeOffset;
  constructor(o) {
    this.videoRef = o.videoRef, this.maxLatencyMs = o.maxLatencyMs ?? 500, this.timeOffset = o.timeOffset ?? 0;
  }
  /**
   * Get current video time in milliseconds
   */
  getCurrentTime() {
    const o = this.videoRef.current;
    return o ? o.currentTime * 1e3 : 0;
  }
  /**
   * Map provider timestamp to video timeline
   *
   * For live streams: provider timestamp is usually wall-clock time,
   * so we calculate offset from current time
   *
   * For recorded streams: provider timestamp should match video timeline
   */
  mapToVideoTime(o) {
    return o - this.timeOffset;
  }
  /**
   * Check if data point is within acceptable latency threshold
   */
  isInSync(o, s) {
    const a = s ?? this.maxLatencyMs, l = this.getCurrentTime(), e = this.mapToVideoTime(o.timestamp);
    return Math.abs(l - e) <= a;
  }
  /**
   * Calculate current latency in milliseconds
   */
  getLatency(o) {
    const s = this.getCurrentTime(), a = this.mapToVideoTime(o.timestamp);
    return Math.abs(s - a);
  }
  /**
   * Update time offset (useful for live stream calibration)
   */
  setTimeOffset(o) {
    this.timeOffset = o;
  }
  /**
   * Get current time offset
   */
  getTimeOffset() {
    return this.timeOffset;
  }
  /**
   * Update max latency threshold
   */
  setMaxLatency(o) {
    this.maxLatencyMs = o;
  }
  /**
   * Get max latency threshold
   */
  getMaxLatency() {
    return this.maxLatencyMs;
  }
  /**
   * Auto-calibrate time offset based on data point
   * Assumes dataPoint.timestamp represents "now" in provider's clock
   */
  calibrate(o) {
    const s = this.getCurrentTime(), a = o.timestamp;
    this.timeOffset = a - s, console.log(`TimeSyncManager: Calibrated offset to ${this.timeOffset}ms`);
  }
}
class Wa {
  providers = /* @__PURE__ */ new Map();
  adapter;
  timeSync;
  regionEngine;
  config;
  regionsByProvider = /* @__PURE__ */ new Map();
  // provider id -> region ids
  unsubscribers = /* @__PURE__ */ new Map();
  calibrated = !1;
  // Track if time sync has been calibrated
  lastCalibrationTime = 0;
  // Track last calibration timestamp
  RECALIBRATION_INTERVAL_MS = 1e4;
  // Recalibrate every 10 seconds
  lastWarningTime = /* @__PURE__ */ new Map();
  // provider id -> last warning timestamp
  WARNING_THROTTLE_MS = 5e3;
  // Only show warning every 5 seconds per provider
  constructor(o, s) {
    this.regionEngine = o, this.config = s, this.timeSync = s.timeSyncManager, this.adapter = new Da();
  }
  /**
   * Provider Registry
   */
  registerProvider(o) {
    const s = o.getConfig().id;
    if (this.providers.has(s)) {
      console.warn(`Provider ${s} already registered`);
      return;
    }
    this.providers.set(s, o), this.regionsByProvider.set(s, /* @__PURE__ */ new Set());
    const a = [];
    a.push(
      o.on("data", (l) => {
        this.handleProviderData(s, l);
      })
    ), a.push(
      o.on("error", (l) => {
        console.error(`Provider ${s} error:`, l);
      })
    ), a.push(
      o.on("state-change", ({ state: l }) => {
        console.log(`Provider ${s} state changed to:`, l), (l === "idle" || l === "error" || l === "disposed") && this.removeProviderRegions(s);
      })
    ), this.unsubscribers.set(s, a), o.getConfig().autoStart && o.start().catch((l) => {
      console.error(`Failed to auto-start provider ${s}:`, l);
    });
  }
  unregisterProvider(o) {
    const s = this.providers.get(o);
    if (!s) return;
    const a = this.unsubscribers.get(o);
    a && (a.forEach((l) => l()), this.unsubscribers.delete(o)), this.removeProviderRegions(o), s.dispose().catch((l) => {
      console.error(`Error disposing provider ${o}:`, l);
    }), this.providers.delete(o), this.regionsByProvider.delete(o);
  }
  getProvider(o) {
    return this.providers.get(o);
  }
  getAllProviders() {
    return Array.from(this.providers.values());
  }
  /**
   * Lifecycle Control
   */
  async startAll() {
    const o = Array.from(this.providers.values()).map(
      (s) => s.start().catch((a) => {
        console.error(`Failed to start provider ${s.getConfig().id}:`, a);
      })
    );
    await Promise.all(o);
  }
  async stopAll() {
    const o = Array.from(this.providers.values()).map(
      (s) => s.stop().catch((a) => {
        console.error(`Failed to stop provider ${s.getConfig().id}:`, a);
      })
    );
    await Promise.all(o), this.regionEngine.clear(), this.regionsByProvider.forEach((s) => s.clear());
  }
  async pauseAll() {
    const o = Array.from(this.providers.values()).map(
      (s) => s.pause().catch((a) => {
        console.error(`Failed to pause provider ${s.getConfig().id}:`, a);
      })
    );
    await Promise.all(o);
  }
  async dispose() {
    const o = Array.from(this.providers.keys());
    for (const s of o)
      this.unregisterProvider(s);
  }
  /**
   * Data Handling
   */
  handleProviderData(o, s) {
    const a = Date.now();
    if (!this.calibrated || a - this.lastCalibrationTime > this.RECALIBRATION_INTERVAL_MS) {
      const n = !this.calibrated;
      this.timeSync.calibrate(s), this.calibrated = !0, this.lastCalibrationTime = a, n && console.log(`DataOrchestrator: Initial calibration with data from ${o}`);
    }
    if (this.timeSync.isInSync(s, this.config.maxLatencyMs)) {
      const n = this.timeSync.getLatency(s);
      n > 100 && console.log(`[LATENCY] Provider ${o}: ${n.toFixed(0)}ms (within threshold)`);
    } else {
      const n = this.timeSync.getLatency(s), t = Date.now(), i = this.lastWarningTime.get(o) || 0;
      t - i > this.WARNING_THROTTLE_MS && (console.warn(
        `[LATENCY] Provider ${o} data REJECTED (${n.toFixed(0)}ms > ${this.config.maxLatencyMs}ms) - video: ${this.timeSync.getCurrentTime().toFixed(0)}ms, data: ${s.timestamp.toFixed(0)}ms`
      ), this.lastWarningTime.set(o, t));
      return;
    }
    const e = this.adapter.transform(s);
    if (e.length === 0)
      return;
    const r = this.regionsByProvider.get(o);
    if (r) {
      r.forEach((n) => {
        this.regionEngine.remove(n);
      }), r.clear();
      for (const n of e)
        this.regionEngine.add(n), r.add(n.id);
    }
  }
  removeProviderRegions(o) {
    const s = this.regionsByProvider.get(o);
    s && (s.forEach((a) => {
      this.regionEngine.remove(a);
    }), s.clear());
  }
  /**
   * Utility Methods
   */
  getActiveProvidersCount() {
    return Array.from(this.providers.values()).filter(
      (o) => o.getState() === "active"
    ).length;
  }
  getRegionCount() {
    return this.regionEngine.count();
  }
}
class Xu extends Ni {
  intervalId = null;
  frameCount = 0;
  startTime = 0;
  async start() {
    if (this.state === "active") {
      console.warn("MockProvider already running");
      return;
    }
    this.setState("connecting"), await new Promise((l) => setTimeout(l, 100));
    const o = this.config.intervalMs ?? 100, s = this.config.regionCount ?? 3, a = this.config.animate ?? !0;
    this.startTime = Date.now(), this.intervalId = setInterval(() => {
      const l = this.generateRegions(s, a);
      let e;
      this.config.videoRef?.current ? e = this.config.videoRef.current.currentTime * 1e3 : e = Date.now() - this.startTime;
      const r = {
        id: `mock-${this.frameCount}`,
        timestamp: e,
        confidence: 1,
        data: { regions: l }
      };
      this.emit("data", r), this.frameCount++;
    }, o), this.setState("active");
  }
  async stop() {
    this.intervalId && (clearInterval(this.intervalId), this.intervalId = null), this.frameCount = 0, this.startTime = 0, this.setState("idle");
  }
  async pause() {
    this.intervalId && (clearInterval(this.intervalId), this.intervalId = null), this.setState("paused");
  }
  async resume() {
    if (this.state !== "paused") {
      console.warn("Cannot resume: provider not paused");
      return;
    }
    await this.start();
  }
  /**
   * Generate mock regions
   */
  generateRegions(o, s) {
    const { width: a, height: l } = this.config.frameDimensions ?? { width: 1920, height: 1080 }, e = [], r = ["person", "bed", "cell phone", "laptop", "chair", "table", "tv", "book"];
    for (let n = 0; n < o; n++) {
      const t = s ? this.frameCount * 0.02 : 0, i = n / o * Math.PI * 2, u = a / 2 + Math.cos(t + i) * (a * 0.25), d = l / 2 + Math.sin(t + i) * (l * 0.25), p = n % 3, b = n % r.length, f = r[b], m = {
        semanticClass: f,
        semanticLayer: "inference",
        classId: b,
        confidence: 0.85 + Math.random() * 0.15
      };
      if (p === 0) {
        const S = 150 + Math.sin(t * 2) * 30, h = 200 + Math.cos(t * 2) * 40;
        e.push({
          id: `mock-rect-${n}`,
          type: "rect",
          bounds: {
            x: u - S / 2,
            y: d - h / 2,
            width: S,
            height: h
          },
          label: f,
          confidence: m.confidence,
          color: this.getColor(n),
          metadata: m
        });
      } else if (p === 1) {
        const S = 80 + Math.sin(t * 1.5) * 20;
        e.push({
          id: `mock-circle-${n}`,
          type: "circle",
          center: { x: u, y: d },
          radius: S,
          label: f,
          confidence: m.confidence,
          color: this.getColor(n),
          metadata: m
        });
      } else {
        const S = 100 + Math.sin(t * 1.8) * 25, h = s ? t * 0.5 : 0;
        e.push({
          id: `mock-polygon-${n}`,
          type: "polygon",
          points: [
            {
              x: u + Math.cos(h) * S,
              y: d + Math.sin(h) * S
            },
            {
              x: u + Math.cos(h + Math.PI * 2 / 3) * S,
              y: d + Math.sin(h + Math.PI * 2 / 3) * S
            },
            {
              x: u + Math.cos(h + Math.PI * 4 / 3) * S,
              y: d + Math.sin(h + Math.PI * 4 / 3) * S
            }
          ],
          label: f,
          confidence: m.confidence,
          color: this.getColor(n),
          metadata: m
        });
      }
    }
    return e;
  }
  /**
   * Get color for region based on index
   */
  getColor(o) {
    const s = [
      "rgba(255, 0, 255, 0.7)",
      // Magenta
      "rgba(0, 255, 255, 0.7)",
      // Cyan
      "rgba(255, 255, 0, 0.7)",
      // Yellow
      "rgba(255, 128, 0, 0.7)",
      // Orange
      "rgba(128, 255, 0, 0.7)"
      // Lime
    ];
    return s[o % s.length];
  }
}
class Zu extends Ni {
  ws = null;
  heartbeatIntervalId = null;
  lastEmitTime = 0;
  reconnectAttempts = 0;
  async start() {
    if (this.state === "active" || this.state === "connecting") {
      console.warn("WebSocketProvider already running or connecting");
      return;
    }
    this.setState("connecting");
    try {
      await this.connect(), this.setState("active"), this.reconnectAttempts = 0;
    } catch (o) {
      await this.handleError(o);
    }
  }
  async stop() {
    this.disconnect(), this.setState("idle"), this.reconnectAttempts = 0;
  }
  async pause() {
    this.setState("paused");
  }
  async resume() {
    if (this.state !== "paused") {
      console.warn("Cannot resume: provider not paused");
      return;
    }
    this.setState("active");
  }
  /**
   * WebSocket Connection
   */
  async connect() {
    return new Promise((o, s) => {
      try {
        const { url: a, protocols: l } = this.config;
        this.ws = new WebSocket(a, l), this.ws.onopen = () => {
          console.log(`WebSocketProvider connected to ${a}`), this.config.authToken && this.send({
            type: "auth",
            token: this.config.authToken
          }), this.startHeartbeat(), o();
        }, this.ws.onmessage = (e) => {
          this.handleMessage(e);
        }, this.ws.onerror = (e) => {
          console.error("WebSocket error:", e), s(new Error("WebSocket connection failed"));
        }, this.ws.onclose = () => {
          console.log("WebSocket closed"), this.disconnect(), this.state === "active" && this.handleError(new Error("WebSocket connection lost"));
        };
      } catch (a) {
        s(a);
      }
    });
  }
  disconnect() {
    this.heartbeatIntervalId && (clearInterval(this.heartbeatIntervalId), this.heartbeatIntervalId = null), this.ws && (this.ws.close(), this.ws = null);
  }
  /**
   * Message Handling
   */
  handleMessage(o) {
    if (this.state !== "active")
      return;
    const s = this.config.throttleMs ?? 33, a = Date.now();
    if (!(a - this.lastEmitTime < s)) {
      this.lastEmitTime = a;
      try {
        const l = JSON.parse(o.data);
        if (l.type === "pong")
          return;
        if (l.type === "auth-success") {
          console.log("WebSocketProvider: Authentication successful");
          return;
        }
        if (l.type === "error") {
          console.error("WebSocketProvider: Server error:", l.error);
          return;
        }
        const e = {
          id: `ws-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          timestamp: l.timestamp ?? Date.now(),
          confidence: l.confidence,
          data: l.regions ?? l
          // Support both { regions: [...] } and direct array
        };
        this.emit("data", e);
      } catch (l) {
        console.error("Failed to parse WebSocket message:", l);
      }
    }
  }
  /**
   * Sending Messages
   */
  send(o) {
    this.ws && this.ws.readyState === WebSocket.OPEN && this.ws.send(JSON.stringify(o));
  }
  /**
   * Heartbeat
   */
  startHeartbeat() {
    const o = this.config.heartbeatMs ?? 3e4;
    this.heartbeatIntervalId = setInterval(() => {
      this.send({ type: "ping" });
    }, o);
  }
  /**
   * Override error handler to track reconnection attempts
   */
  async handleError(o) {
    this.reconnectAttempts++, console.log(
      `WebSocketProvider: Reconnection attempt ${this.reconnectAttempts}/${this.config.retry?.maxAttempts ?? 3}`
    ), await super.handleError(o);
  }
}
var Bi = Object.defineProperty, $a = Object.getOwnPropertyDescriptor, qa = Object.getOwnPropertyNames, za = Object.prototype.hasOwnProperty, ze = (g, o) => () => (g && (o = g(g = 0)), o), de = (g, o) => () => (o || g((o = { exports: {} }).exports, o), o.exports), Ct = (g, o) => {
  for (var s in o) Bi(g, s, { get: o[s], enumerable: !0 });
}, Ha = (g, o, s, a) => {
  if (o && typeof o == "object" || typeof o == "function") for (let l of qa(o)) !za.call(g, l) && l !== s && Bi(g, l, { get: () => o[l], enumerable: !(a = $a(o, l)) || a.enumerable });
  return g;
}, Oe = (g) => Ha(Bi({}, "__esModule", { value: !0 }), g), le = ze(() => {
}), Re = {};
Ct(Re, { _debugEnd: () => mn, _debugProcess: () => yn, _events: () => Cn, _eventsCount: () => Mn, _exiting: () => tn, _fatalExceptions: () => pn, _getActiveHandles: () => hs, _getActiveRequests: () => fs, _kill: () => on, _linkedBinding: () => us, _maxListeners: () => Rn, _preload_modules: () => Pn, _rawDebug: () => Xr, _startProfilerIdleNotifier: () => bn, _stopProfilerIdleNotifier: () => vn, _tickCallback: () => gn, abort: () => En, addListener: () => jn, allowedNodeEnvironmentFlags: () => fn, arch: () => Ur, argv: () => Wr, argv0: () => kn, assert: () => ps, binding: () => Vr, browser: () => Jr, chdir: () => Qr, config: () => rn, cpuUsage: () => Wt, cwd: () => Gr, debugPort: () => Tn, default: () => Ui, dlopen: () => cs, domain: () => en, emit: () => Dn, emitWarning: () => Hr, env: () => Fr, execArgv: () => $r, execPath: () => xn, exit: () => un, features: () => hn, hasUncaughtExceptionCaptureCallback: () => ds, hrtime: () => er, kill: () => ln, listeners: () => ys, memoryUsage: () => an, moduleLoadList: () => Zr, nextTick: () => as, off: () => Bn, on: () => rt, once: () => Nn, openStdin: () => cn, pid: () => An, platform: () => Dr, ppid: () => In, prependListener: () => Fn, prependOnceListener: () => Wn, reallyExit: () => nn, release: () => Yr, removeAllListeners: () => Un, removeListener: () => Ln, resourceUsage: () => sn, setSourceMapsEnabled: () => On, setUncaughtExceptionCaptureCallback: () => dn, stderr: () => _n, stdin: () => Sn, stdout: () => wn, title: () => Lr, umask: () => Kr, uptime: () => gs, version: () => qr, versions: () => zr });
function Li(g) {
  throw new Error("Node.js process " + g + " is not supported by JSPM core outside of Node.js");
}
function Va() {
  !St || !wt || (St = !1, wt.length ? Ze = wt.concat(Ze) : Ht = -1, Ze.length && ss());
}
function ss() {
  if (!St) {
    var g = setTimeout(Va, 0);
    St = !0;
    for (var o = Ze.length; o; ) {
      for (wt = Ze, Ze = []; ++Ht < o; ) wt && wt[Ht].run();
      Ht = -1, o = Ze.length;
    }
    wt = null, St = !1, clearTimeout(g);
  }
}
function as(g) {
  var o = new Array(arguments.length - 1);
  if (arguments.length > 1) for (var s = 1; s < arguments.length; s++) o[s - 1] = arguments[s];
  Ze.push(new ls(g, o)), Ze.length === 1 && !St && setTimeout(ss, 0);
}
function ls(g, o) {
  this.fun = g, this.array = o;
}
function Ue() {
}
function us(g) {
  Li("_linkedBinding");
}
function cs(g) {
  Li("dlopen");
}
function fs() {
  return [];
}
function hs() {
  return [];
}
function ps(g, o) {
  if (!g) throw new Error(o || "assertion error");
}
function ds() {
  return !1;
}
function gs() {
  return it.now() / 1e3;
}
function er(g) {
  var o = Math.floor((Date.now() - it.now()) * 1e-3), s = it.now() * 1e-3, a = Math.floor(s) + o, l = Math.floor(s % 1 * 1e9);
  return g && (a = a - g[0], l = l - g[1], l < 0 && (a--, l += tr)), [a, l];
}
function rt() {
  return Ui;
}
function ys(g) {
  return [];
}
var Ze, St, wt, Ht, Lr, Ur, Dr, Fr, Wr, $r, qr, zr, Hr, Vr, Kr, Gr, Qr, Yr, Jr, Xr, Zr, en, tn, rn, nn, on, Wt, sn, an, ln, un, cn, fn, hn, pn, dn, gn, yn, mn, bn, vn, wn, _n, Sn, En, An, In, xn, Tn, kn, Pn, On, it, jr, tr, Rn, Cn, Mn, jn, Nn, Bn, Ln, Un, Dn, Fn, Wn, Ui, Ka = ze(() => {
  le(), ce(), ue(), Ze = [], St = !1, Ht = -1, ls.prototype.run = function() {
    this.fun.apply(null, this.array);
  }, Lr = "browser", Ur = "x64", Dr = "browser", Fr = { PATH: "/usr/bin", LANG: typeof navigator < "u" ? navigator.language + ".UTF-8" : void 0, PWD: "/", HOME: "/home", TMP: "/tmp" }, Wr = ["/usr/bin/node"], $r = [], qr = "v16.8.0", zr = {}, Hr = function(g, o) {
    console.warn((o ? o + ": " : "") + g);
  }, Vr = function(g) {
    Li("binding");
  }, Kr = function(g) {
    return 0;
  }, Gr = function() {
    return "/";
  }, Qr = function(g) {
  }, Yr = { name: "node", sourceUrl: "", headersUrl: "", libUrl: "" }, Jr = !0, Xr = Ue, Zr = [], en = {}, tn = !1, rn = {}, nn = Ue, on = Ue, Wt = function() {
    return {};
  }, sn = Wt, an = Wt, ln = Ue, un = Ue, cn = Ue, fn = {}, hn = { inspector: !1, debug: !1, uv: !1, ipv6: !1, tls_alpn: !1, tls_sni: !1, tls_ocsp: !1, tls: !1, cached_builtins: !0 }, pn = Ue, dn = Ue, gn = Ue, yn = Ue, mn = Ue, bn = Ue, vn = Ue, wn = void 0, _n = void 0, Sn = void 0, En = Ue, An = 2, In = 1, xn = "/bin/usr/node", Tn = 9229, kn = "node", Pn = [], On = Ue, it = { now: typeof performance < "u" ? performance.now.bind(performance) : void 0, timing: typeof performance < "u" ? performance.timing : void 0 }, it.now === void 0 && (jr = Date.now(), it.timing && it.timing.navigationStart && (jr = it.timing.navigationStart), it.now = () => Date.now() - jr), tr = 1e9, er.bigint = function(g) {
    var o = er(g);
    return typeof BigInt > "u" ? o[0] * tr + o[1] : BigInt(o[0] * tr) + BigInt(o[1]);
  }, Rn = 10, Cn = {}, Mn = 0, jn = rt, Nn = rt, Bn = rt, Ln = rt, Un = rt, Dn = Ue, Fn = rt, Wn = rt, Ui = { version: qr, versions: zr, arch: Ur, platform: Dr, browser: Jr, release: Yr, _rawDebug: Xr, moduleLoadList: Zr, binding: Vr, _linkedBinding: us, _events: Cn, _eventsCount: Mn, _maxListeners: Rn, on: rt, addListener: jn, once: Nn, off: Bn, removeListener: Ln, removeAllListeners: Un, emit: Dn, prependListener: Fn, prependOnceListener: Wn, listeners: ys, domain: en, _exiting: tn, config: rn, dlopen: cs, uptime: gs, _getActiveRequests: fs, _getActiveHandles: hs, reallyExit: nn, _kill: on, cpuUsage: Wt, resourceUsage: sn, memoryUsage: an, kill: ln, exit: un, openStdin: cn, allowedNodeEnvironmentFlags: fn, assert: ps, features: hn, _fatalExceptions: pn, setUncaughtExceptionCaptureCallback: dn, hasUncaughtExceptionCaptureCallback: ds, emitWarning: Hr, nextTick: as, _tickCallback: gn, _debugProcess: yn, _debugEnd: mn, _startProfilerIdleNotifier: bn, _stopProfilerIdleNotifier: vn, stdout: wn, stdin: Sn, stderr: _n, abort: En, umask: Kr, chdir: Qr, cwd: Gr, env: Fr, title: Lr, argv: Wr, execArgv: $r, pid: An, ppid: In, execPath: xn, debugPort: Tn, hrtime: er, argv0: kn, _preload_modules: Pn, setSourceMapsEnabled: On };
}), ue = ze(() => {
  Ka();
});
function Ga() {
  if ($n) return Pt;
  $n = !0, Pt.byteLength = n, Pt.toByteArray = i, Pt.fromByteArray = p;
  for (var g = [], o = [], s = typeof Uint8Array < "u" ? Uint8Array : Array, a = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", l = 0, e = a.length; l < e; ++l) g[l] = a[l], o[a.charCodeAt(l)] = l;
  o[45] = 62, o[95] = 63;
  function r(b) {
    var f = b.length;
    if (f % 4 > 0) throw new Error("Invalid string. Length must be a multiple of 4");
    var y = b.indexOf("=");
    y === -1 && (y = f);
    var m = y === f ? 0 : 4 - y % 4;
    return [y, m];
  }
  function n(b) {
    var f = r(b), y = f[0], m = f[1];
    return (y + m) * 3 / 4 - m;
  }
  function t(b, f, y) {
    return (f + y) * 3 / 4 - y;
  }
  function i(b) {
    var f, y = r(b), m = y[0], S = y[1], h = new s(t(b, m, S)), _ = 0, I = S > 0 ? m - 4 : m, v;
    for (v = 0; v < I; v += 4) f = o[b.charCodeAt(v)] << 18 | o[b.charCodeAt(v + 1)] << 12 | o[b.charCodeAt(v + 2)] << 6 | o[b.charCodeAt(v + 3)], h[_++] = f >> 16 & 255, h[_++] = f >> 8 & 255, h[_++] = f & 255;
    return S === 2 && (f = o[b.charCodeAt(v)] << 2 | o[b.charCodeAt(v + 1)] >> 4, h[_++] = f & 255), S === 1 && (f = o[b.charCodeAt(v)] << 10 | o[b.charCodeAt(v + 1)] << 4 | o[b.charCodeAt(v + 2)] >> 2, h[_++] = f >> 8 & 255, h[_++] = f & 255), h;
  }
  function u(b) {
    return g[b >> 18 & 63] + g[b >> 12 & 63] + g[b >> 6 & 63] + g[b & 63];
  }
  function d(b, f, y) {
    for (var m, S = [], h = f; h < y; h += 3) m = (b[h] << 16 & 16711680) + (b[h + 1] << 8 & 65280) + (b[h + 2] & 255), S.push(u(m));
    return S.join("");
  }
  function p(b) {
    for (var f, y = b.length, m = y % 3, S = [], h = 16383, _ = 0, I = y - m; _ < I; _ += h) S.push(d(b, _, _ + h > I ? I : _ + h));
    return m === 1 ? (f = b[y - 1], S.push(g[f >> 2] + g[f << 4 & 63] + "==")) : m === 2 && (f = (b[y - 2] << 8) + b[y - 1], S.push(g[f >> 10] + g[f >> 4 & 63] + g[f << 2 & 63] + "=")), S.join("");
  }
  return Pt;
}
function Qa() {
  return qn ? $t : (qn = !0, $t.read = function(g, o, s, a, l) {
    var e, r, n = l * 8 - a - 1, t = (1 << n) - 1, i = t >> 1, u = -7, d = s ? l - 1 : 0, p = s ? -1 : 1, b = g[o + d];
    for (d += p, e = b & (1 << -u) - 1, b >>= -u, u += n; u > 0; e = e * 256 + g[o + d], d += p, u -= 8) ;
    for (r = e & (1 << -u) - 1, e >>= -u, u += a; u > 0; r = r * 256 + g[o + d], d += p, u -= 8) ;
    if (e === 0) e = 1 - i;
    else {
      if (e === t) return r ? NaN : (b ? -1 : 1) * (1 / 0);
      r = r + Math.pow(2, a), e = e - i;
    }
    return (b ? -1 : 1) * r * Math.pow(2, e - a);
  }, $t.write = function(g, o, s, a, l, e) {
    var r, n, t, i = e * 8 - l - 1, u = (1 << i) - 1, d = u >> 1, p = l === 23 ? Math.pow(2, -24) - Math.pow(2, -77) : 0, b = a ? 0 : e - 1, f = a ? 1 : -1, y = o < 0 || o === 0 && 1 / o < 0 ? 1 : 0;
    for (o = Math.abs(o), isNaN(o) || o === 1 / 0 ? (n = isNaN(o) ? 1 : 0, r = u) : (r = Math.floor(Math.log(o) / Math.LN2), o * (t = Math.pow(2, -r)) < 1 && (r--, t *= 2), r + d >= 1 ? o += p / t : o += p * Math.pow(2, 1 - d), o * t >= 2 && (r++, t /= 2), r + d >= u ? (n = 0, r = u) : r + d >= 1 ? (n = (o * t - 1) * Math.pow(2, l), r = r + d) : (n = o * Math.pow(2, d - 1) * Math.pow(2, l), r = 0)); l >= 8; g[s + b] = n & 255, b += f, n /= 256, l -= 8) ;
    for (r = r << l | n, i += l; i > 0; g[s + b] = r & 255, b += f, r /= 256, i -= 8) ;
    g[s + b - f] |= y * 128;
  }, $t);
}
function Ya() {
  if (zn) return pt;
  zn = !0;
  let g = Ga(), o = Qa(), s = typeof Symbol == "function" && typeof Symbol.for == "function" ? /* @__PURE__ */ Symbol.for("nodejs.util.inspect.custom") : null;
  pt.Buffer = r, pt.SlowBuffer = S, pt.INSPECT_MAX_BYTES = 50;
  let a = 2147483647;
  pt.kMaxLength = a, r.TYPED_ARRAY_SUPPORT = l(), !r.TYPED_ARRAY_SUPPORT && typeof console < "u" && typeof console.error == "function" && console.error("This browser lacks typed array (Uint8Array) support which is required by `buffer` v5.x. Use `buffer` v4.x if you require old browser support.");
  function l() {
    try {
      let c = new Uint8Array(1), w = { foo: function() {
        return 42;
      } };
      return Object.setPrototypeOf(w, Uint8Array.prototype), Object.setPrototypeOf(c, w), c.foo() === 42;
    } catch {
      return !1;
    }
  }
  Object.defineProperty(r.prototype, "parent", { enumerable: !0, get: function() {
    if (r.isBuffer(this)) return this.buffer;
  } }), Object.defineProperty(r.prototype, "offset", { enumerable: !0, get: function() {
    if (r.isBuffer(this)) return this.byteOffset;
  } });
  function e(c) {
    if (c > a) throw new RangeError('The value "' + c + '" is invalid for option "size"');
    let w = new Uint8Array(c);
    return Object.setPrototypeOf(w, r.prototype), w;
  }
  function r(c, w, x) {
    if (typeof c == "number") {
      if (typeof w == "string") throw new TypeError('The "string" argument must be of type string. Received type number');
      return u(c);
    }
    return n(c, w, x);
  }
  r.poolSize = 8192;
  function n(c, w, x) {
    if (typeof c == "string") return d(c, w);
    if (ArrayBuffer.isView(c)) return b(c);
    if (c == null) throw new TypeError("The first argument must be one of type string, Buffer, ArrayBuffer, Array, or Array-like Object. Received type " + typeof c);
    if (q(c, ArrayBuffer) || c && q(c.buffer, ArrayBuffer) || typeof SharedArrayBuffer < "u" && (q(c, SharedArrayBuffer) || c && q(c.buffer, SharedArrayBuffer))) return f(c, w, x);
    if (typeof c == "number") throw new TypeError('The "value" argument must not be of type number. Received type number');
    let L = c.valueOf && c.valueOf();
    if (L != null && L !== c) return r.from(L, w, x);
    let X = y(c);
    if (X) return X;
    if (typeof Symbol < "u" && Symbol.toPrimitive != null && typeof c[Symbol.toPrimitive] == "function") return r.from(c[Symbol.toPrimitive]("string"), w, x);
    throw new TypeError("The first argument must be one of type string, Buffer, ArrayBuffer, Array, or Array-like Object. Received type " + typeof c);
  }
  r.from = function(c, w, x) {
    return n(c, w, x);
  }, Object.setPrototypeOf(r.prototype, Uint8Array.prototype), Object.setPrototypeOf(r, Uint8Array);
  function t(c) {
    if (typeof c != "number") throw new TypeError('"size" argument must be of type number');
    if (c < 0) throw new RangeError('The value "' + c + '" is invalid for option "size"');
  }
  function i(c, w, x) {
    return t(c), c <= 0 ? e(c) : w !== void 0 ? typeof x == "string" ? e(c).fill(w, x) : e(c).fill(w) : e(c);
  }
  r.alloc = function(c, w, x) {
    return i(c, w, x);
  };
  function u(c) {
    return t(c), e(c < 0 ? 0 : m(c) | 0);
  }
  r.allocUnsafe = function(c) {
    return u(c);
  }, r.allocUnsafeSlow = function(c) {
    return u(c);
  };
  function d(c, w) {
    if ((typeof w != "string" || w === "") && (w = "utf8"), !r.isEncoding(w)) throw new TypeError("Unknown encoding: " + w);
    let x = h(c, w) | 0, L = e(x), X = L.write(c, w);
    return X !== x && (L = L.slice(0, X)), L;
  }
  function p(c) {
    let w = c.length < 0 ? 0 : m(c.length) | 0, x = e(w);
    for (let L = 0; L < w; L += 1) x[L] = c[L] & 255;
    return x;
  }
  function b(c) {
    if (q(c, Uint8Array)) {
      let w = new Uint8Array(c);
      return f(w.buffer, w.byteOffset, w.byteLength);
    }
    return p(c);
  }
  function f(c, w, x) {
    if (w < 0 || c.byteLength < w) throw new RangeError('"offset" is outside of buffer bounds');
    if (c.byteLength < w + (x || 0)) throw new RangeError('"length" is outside of buffer bounds');
    let L;
    return w === void 0 && x === void 0 ? L = new Uint8Array(c) : x === void 0 ? L = new Uint8Array(c, w) : L = new Uint8Array(c, w, x), Object.setPrototypeOf(L, r.prototype), L;
  }
  function y(c) {
    if (r.isBuffer(c)) {
      let w = m(c.length) | 0, x = e(w);
      return x.length === 0 || c.copy(x, 0, 0, w), x;
    }
    if (c.length !== void 0) return typeof c.length != "number" || ge(c.length) ? e(0) : p(c);
    if (c.type === "Buffer" && Array.isArray(c.data)) return p(c.data);
  }
  function m(c) {
    if (c >= a) throw new RangeError("Attempt to allocate Buffer larger than maximum size: 0x" + a.toString(16) + " bytes");
    return c | 0;
  }
  function S(c) {
    return +c != c && (c = 0), r.alloc(+c);
  }
  r.isBuffer = function(c) {
    return c != null && c._isBuffer === !0 && c !== r.prototype;
  }, r.compare = function(c, w) {
    if (q(c, Uint8Array) && (c = r.from(c, c.offset, c.byteLength)), q(w, Uint8Array) && (w = r.from(w, w.offset, w.byteLength)), !r.isBuffer(c) || !r.isBuffer(w)) throw new TypeError('The "buf1", "buf2" arguments must be one of type Buffer or Uint8Array');
    if (c === w) return 0;
    let x = c.length, L = w.length;
    for (let X = 0, fe = Math.min(x, L); X < fe; ++X) if (c[X] !== w[X]) {
      x = c[X], L = w[X];
      break;
    }
    return x < L ? -1 : L < x ? 1 : 0;
  }, r.isEncoding = function(c) {
    switch (String(c).toLowerCase()) {
      case "hex":
      case "utf8":
      case "utf-8":
      case "ascii":
      case "latin1":
      case "binary":
      case "base64":
      case "ucs2":
      case "ucs-2":
      case "utf16le":
      case "utf-16le":
        return !0;
      default:
        return !1;
    }
  }, r.concat = function(c, w) {
    if (!Array.isArray(c)) throw new TypeError('"list" argument must be an Array of Buffers');
    if (c.length === 0) return r.alloc(0);
    let x;
    if (w === void 0) for (w = 0, x = 0; x < c.length; ++x) w += c[x].length;
    let L = r.allocUnsafe(w), X = 0;
    for (x = 0; x < c.length; ++x) {
      let fe = c[x];
      if (q(fe, Uint8Array)) X + fe.length > L.length ? (r.isBuffer(fe) || (fe = r.from(fe)), fe.copy(L, X)) : Uint8Array.prototype.set.call(L, fe, X);
      else if (r.isBuffer(fe)) fe.copy(L, X);
      else throw new TypeError('"list" argument must be an Array of Buffers');
      X += fe.length;
    }
    return L;
  };
  function h(c, w) {
    if (r.isBuffer(c)) return c.length;
    if (ArrayBuffer.isView(c) || q(c, ArrayBuffer)) return c.byteLength;
    if (typeof c != "string") throw new TypeError('The "string" argument must be one of type string, Buffer, or ArrayBuffer. Received type ' + typeof c);
    let x = c.length, L = arguments.length > 2 && arguments[2] === !0;
    if (!L && x === 0) return 0;
    let X = !1;
    for (; ; ) switch (w) {
      case "ascii":
      case "latin1":
      case "binary":
        return x;
      case "utf8":
      case "utf-8":
        return W(c).length;
      case "ucs2":
      case "ucs-2":
      case "utf16le":
      case "utf-16le":
        return x * 2;
      case "hex":
        return x >>> 1;
      case "base64":
        return pe(c).length;
      default:
        if (X) return L ? -1 : W(c).length;
        w = ("" + w).toLowerCase(), X = !0;
    }
  }
  r.byteLength = h;
  function _(c, w, x) {
    let L = !1;
    if ((w === void 0 || w < 0) && (w = 0), w > this.length || ((x === void 0 || x > this.length) && (x = this.length), x <= 0) || (x >>>= 0, w >>>= 0, x <= w)) return "";
    for (c || (c = "utf8"); ; ) switch (c) {
      case "hex":
        return V(this, w, x);
      case "utf8":
      case "utf-8":
        return $(this, w, x);
      case "ascii":
        return ae(this, w, x);
      case "latin1":
      case "binary":
        return Q(this, w, x);
      case "base64":
        return k(this, w, x);
      case "ucs2":
      case "ucs-2":
      case "utf16le":
      case "utf-16le":
        return re(this, w, x);
      default:
        if (L) throw new TypeError("Unknown encoding: " + c);
        c = (c + "").toLowerCase(), L = !0;
    }
  }
  r.prototype._isBuffer = !0;
  function I(c, w, x) {
    let L = c[w];
    c[w] = c[x], c[x] = L;
  }
  r.prototype.swap16 = function() {
    let c = this.length;
    if (c % 2 !== 0) throw new RangeError("Buffer size must be a multiple of 16-bits");
    for (let w = 0; w < c; w += 2) I(this, w, w + 1);
    return this;
  }, r.prototype.swap32 = function() {
    let c = this.length;
    if (c % 4 !== 0) throw new RangeError("Buffer size must be a multiple of 32-bits");
    for (let w = 0; w < c; w += 4) I(this, w, w + 3), I(this, w + 1, w + 2);
    return this;
  }, r.prototype.swap64 = function() {
    let c = this.length;
    if (c % 8 !== 0) throw new RangeError("Buffer size must be a multiple of 64-bits");
    for (let w = 0; w < c; w += 8) I(this, w, w + 7), I(this, w + 1, w + 6), I(this, w + 2, w + 5), I(this, w + 3, w + 4);
    return this;
  }, r.prototype.toString = function() {
    let c = this.length;
    return c === 0 ? "" : arguments.length === 0 ? $(this, 0, c) : _.apply(this, arguments);
  }, r.prototype.toLocaleString = r.prototype.toString, r.prototype.equals = function(c) {
    if (!r.isBuffer(c)) throw new TypeError("Argument must be a Buffer");
    return this === c ? !0 : r.compare(this, c) === 0;
  }, r.prototype.inspect = function() {
    let c = "", w = pt.INSPECT_MAX_BYTES;
    return c = this.toString("hex", 0, w).replace(/(.{2})/g, "$1 ").trim(), this.length > w && (c += " ... "), "<Buffer " + c + ">";
  }, s && (r.prototype[s] = r.prototype.inspect), r.prototype.compare = function(c, w, x, L, X) {
    if (q(c, Uint8Array) && (c = r.from(c, c.offset, c.byteLength)), !r.isBuffer(c)) throw new TypeError('The "target" argument must be one of type Buffer or Uint8Array. Received type ' + typeof c);
    if (w === void 0 && (w = 0), x === void 0 && (x = c ? c.length : 0), L === void 0 && (L = 0), X === void 0 && (X = this.length), w < 0 || x > c.length || L < 0 || X > this.length) throw new RangeError("out of range index");
    if (L >= X && w >= x) return 0;
    if (L >= X) return -1;
    if (w >= x) return 1;
    if (w >>>= 0, x >>>= 0, L >>>= 0, X >>>= 0, this === c) return 0;
    let fe = X - L, Se = x - w, H = Math.min(fe, Se), ie = this.slice(L, X), Ie = c.slice(w, x);
    for (let xe = 0; xe < H; ++xe) if (ie[xe] !== Ie[xe]) {
      fe = ie[xe], Se = Ie[xe];
      break;
    }
    return fe < Se ? -1 : Se < fe ? 1 : 0;
  };
  function v(c, w, x, L, X) {
    if (c.length === 0) return -1;
    if (typeof x == "string" ? (L = x, x = 0) : x > 2147483647 ? x = 2147483647 : x < -2147483648 && (x = -2147483648), x = +x, ge(x) && (x = X ? 0 : c.length - 1), x < 0 && (x = c.length + x), x >= c.length) {
      if (X) return -1;
      x = c.length - 1;
    } else if (x < 0) if (X) x = 0;
    else return -1;
    if (typeof w == "string" && (w = r.from(w, L)), r.isBuffer(w)) return w.length === 0 ? -1 : A(c, w, x, L, X);
    if (typeof w == "number") return w = w & 255, typeof Uint8Array.prototype.indexOf == "function" ? X ? Uint8Array.prototype.indexOf.call(c, w, x) : Uint8Array.prototype.lastIndexOf.call(c, w, x) : A(c, [w], x, L, X);
    throw new TypeError("val must be string, number or Buffer");
  }
  function A(c, w, x, L, X) {
    let fe = 1, Se = c.length, H = w.length;
    if (L !== void 0 && (L = String(L).toLowerCase(), L === "ucs2" || L === "ucs-2" || L === "utf16le" || L === "utf-16le")) {
      if (c.length < 2 || w.length < 2) return -1;
      fe = 2, Se /= 2, H /= 2, x /= 2;
    }
    function ie(xe, Te) {
      return fe === 1 ? xe[Te] : xe.readUInt16BE(Te * fe);
    }
    let Ie;
    if (X) {
      let xe = -1;
      for (Ie = x; Ie < Se; Ie++) if (ie(c, Ie) === ie(w, xe === -1 ? 0 : Ie - xe)) {
        if (xe === -1 && (xe = Ie), Ie - xe + 1 === H) return xe * fe;
      } else xe !== -1 && (Ie -= Ie - xe), xe = -1;
    } else for (x + H > Se && (x = Se - H), Ie = x; Ie >= 0; Ie--) {
      let xe = !0;
      for (let Te = 0; Te < H; Te++) if (ie(c, Ie + Te) !== ie(w, Te)) {
        xe = !1;
        break;
      }
      if (xe) return Ie;
    }
    return -1;
  }
  r.prototype.includes = function(c, w, x) {
    return this.indexOf(c, w, x) !== -1;
  }, r.prototype.indexOf = function(c, w, x) {
    return v(this, c, w, x, !0);
  }, r.prototype.lastIndexOf = function(c, w, x) {
    return v(this, c, w, x, !1);
  };
  function E(c, w, x, L) {
    x = Number(x) || 0;
    let X = c.length - x;
    L ? (L = Number(L), L > X && (L = X)) : L = X;
    let fe = w.length;
    L > fe / 2 && (L = fe / 2);
    let Se;
    for (Se = 0; Se < L; ++Se) {
      let H = parseInt(w.substr(Se * 2, 2), 16);
      if (ge(H)) return Se;
      c[x + Se] = H;
    }
    return Se;
  }
  function T(c, w, x, L) {
    return be(W(w, c.length - x), c, x, L);
  }
  function C(c, w, x, L) {
    return be(ee(w), c, x, L);
  }
  function O(c, w, x, L) {
    return be(pe(w), c, x, L);
  }
  function U(c, w, x, L) {
    return be(he(w, c.length - x), c, x, L);
  }
  r.prototype.write = function(c, w, x, L) {
    if (w === void 0) L = "utf8", x = this.length, w = 0;
    else if (x === void 0 && typeof w == "string") L = w, x = this.length, w = 0;
    else if (isFinite(w)) w = w >>> 0, isFinite(x) ? (x = x >>> 0, L === void 0 && (L = "utf8")) : (L = x, x = void 0);
    else throw new Error("Buffer.write(string, encoding, offset[, length]) is no longer supported");
    let X = this.length - w;
    if ((x === void 0 || x > X) && (x = X), c.length > 0 && (x < 0 || w < 0) || w > this.length) throw new RangeError("Attempt to write outside buffer bounds");
    L || (L = "utf8");
    let fe = !1;
    for (; ; ) switch (L) {
      case "hex":
        return E(this, c, w, x);
      case "utf8":
      case "utf-8":
        return T(this, c, w, x);
      case "ascii":
      case "latin1":
      case "binary":
        return C(this, c, w, x);
      case "base64":
        return O(this, c, w, x);
      case "ucs2":
      case "ucs-2":
      case "utf16le":
      case "utf-16le":
        return U(this, c, w, x);
      default:
        if (fe) throw new TypeError("Unknown encoding: " + L);
        L = ("" + L).toLowerCase(), fe = !0;
    }
  }, r.prototype.toJSON = function() {
    return { type: "Buffer", data: Array.prototype.slice.call(this._arr || this, 0) };
  };
  function k(c, w, x) {
    return w === 0 && x === c.length ? g.fromByteArray(c) : g.fromByteArray(c.slice(w, x));
  }
  function $(c, w, x) {
    x = Math.min(c.length, x);
    let L = [], X = w;
    for (; X < x; ) {
      let fe = c[X], Se = null, H = fe > 239 ? 4 : fe > 223 ? 3 : fe > 191 ? 2 : 1;
      if (X + H <= x) {
        let ie, Ie, xe, Te;
        switch (H) {
          case 1:
            fe < 128 && (Se = fe);
            break;
          case 2:
            ie = c[X + 1], (ie & 192) === 128 && (Te = (fe & 31) << 6 | ie & 63, Te > 127 && (Se = Te));
            break;
          case 3:
            ie = c[X + 1], Ie = c[X + 2], (ie & 192) === 128 && (Ie & 192) === 128 && (Te = (fe & 15) << 12 | (ie & 63) << 6 | Ie & 63, Te > 2047 && (Te < 55296 || Te > 57343) && (Se = Te));
            break;
          case 4:
            ie = c[X + 1], Ie = c[X + 2], xe = c[X + 3], (ie & 192) === 128 && (Ie & 192) === 128 && (xe & 192) === 128 && (Te = (fe & 15) << 18 | (ie & 63) << 12 | (Ie & 63) << 6 | xe & 63, Te > 65535 && Te < 1114112 && (Se = Te));
        }
      }
      Se === null ? (Se = 65533, H = 1) : Se > 65535 && (Se -= 65536, L.push(Se >>> 10 & 1023 | 55296), Se = 56320 | Se & 1023), L.push(Se), X += H;
    }
    return B(L);
  }
  let D = 4096;
  function B(c) {
    let w = c.length;
    if (w <= D) return String.fromCharCode.apply(String, c);
    let x = "", L = 0;
    for (; L < w; ) x += String.fromCharCode.apply(String, c.slice(L, L += D));
    return x;
  }
  function ae(c, w, x) {
    let L = "";
    x = Math.min(c.length, x);
    for (let X = w; X < x; ++X) L += String.fromCharCode(c[X] & 127);
    return L;
  }
  function Q(c, w, x) {
    let L = "";
    x = Math.min(c.length, x);
    for (let X = w; X < x; ++X) L += String.fromCharCode(c[X]);
    return L;
  }
  function V(c, w, x) {
    let L = c.length;
    (!w || w < 0) && (w = 0), (!x || x < 0 || x > L) && (x = L);
    let X = "";
    for (let fe = w; fe < x; ++fe) X += ve[c[fe]];
    return X;
  }
  function re(c, w, x) {
    let L = c.slice(w, x), X = "";
    for (let fe = 0; fe < L.length - 1; fe += 2) X += String.fromCharCode(L[fe] + L[fe + 1] * 256);
    return X;
  }
  r.prototype.slice = function(c, w) {
    let x = this.length;
    c = ~~c, w = w === void 0 ? x : ~~w, c < 0 ? (c += x, c < 0 && (c = 0)) : c > x && (c = x), w < 0 ? (w += x, w < 0 && (w = 0)) : w > x && (w = x), w < c && (w = c);
    let L = this.subarray(c, w);
    return Object.setPrototypeOf(L, r.prototype), L;
  };
  function F(c, w, x) {
    if (c % 1 !== 0 || c < 0) throw new RangeError("offset is not uint");
    if (c + w > x) throw new RangeError("Trying to access beyond buffer length");
  }
  r.prototype.readUintLE = r.prototype.readUIntLE = function(c, w, x) {
    c = c >>> 0, w = w >>> 0, x || F(c, w, this.length);
    let L = this[c], X = 1, fe = 0;
    for (; ++fe < w && (X *= 256); ) L += this[c + fe] * X;
    return L;
  }, r.prototype.readUintBE = r.prototype.readUIntBE = function(c, w, x) {
    c = c >>> 0, w = w >>> 0, x || F(c, w, this.length);
    let L = this[c + --w], X = 1;
    for (; w > 0 && (X *= 256); ) L += this[c + --w] * X;
    return L;
  }, r.prototype.readUint8 = r.prototype.readUInt8 = function(c, w) {
    return c = c >>> 0, w || F(c, 1, this.length), this[c];
  }, r.prototype.readUint16LE = r.prototype.readUInt16LE = function(c, w) {
    return c = c >>> 0, w || F(c, 2, this.length), this[c] | this[c + 1] << 8;
  }, r.prototype.readUint16BE = r.prototype.readUInt16BE = function(c, w) {
    return c = c >>> 0, w || F(c, 2, this.length), this[c] << 8 | this[c + 1];
  }, r.prototype.readUint32LE = r.prototype.readUInt32LE = function(c, w) {
    return c = c >>> 0, w || F(c, 4, this.length), (this[c] | this[c + 1] << 8 | this[c + 2] << 16) + this[c + 3] * 16777216;
  }, r.prototype.readUint32BE = r.prototype.readUInt32BE = function(c, w) {
    return c = c >>> 0, w || F(c, 4, this.length), this[c] * 16777216 + (this[c + 1] << 16 | this[c + 2] << 8 | this[c + 3]);
  }, r.prototype.readBigUInt64LE = se(function(c) {
    c = c >>> 0, Y(c, "offset");
    let w = this[c], x = this[c + 7];
    (w === void 0 || x === void 0) && ye(c, this.length - 8);
    let L = w + this[++c] * 2 ** 8 + this[++c] * 2 ** 16 + this[++c] * 2 ** 24, X = this[++c] + this[++c] * 2 ** 8 + this[++c] * 2 ** 16 + x * 2 ** 24;
    return BigInt(L) + (BigInt(X) << BigInt(32));
  }), r.prototype.readBigUInt64BE = se(function(c) {
    c = c >>> 0, Y(c, "offset");
    let w = this[c], x = this[c + 7];
    (w === void 0 || x === void 0) && ye(c, this.length - 8);
    let L = w * 2 ** 24 + this[++c] * 2 ** 16 + this[++c] * 2 ** 8 + this[++c], X = this[++c] * 2 ** 24 + this[++c] * 2 ** 16 + this[++c] * 2 ** 8 + x;
    return (BigInt(L) << BigInt(32)) + BigInt(X);
  }), r.prototype.readIntLE = function(c, w, x) {
    c = c >>> 0, w = w >>> 0, x || F(c, w, this.length);
    let L = this[c], X = 1, fe = 0;
    for (; ++fe < w && (X *= 256); ) L += this[c + fe] * X;
    return X *= 128, L >= X && (L -= Math.pow(2, 8 * w)), L;
  }, r.prototype.readIntBE = function(c, w, x) {
    c = c >>> 0, w = w >>> 0, x || F(c, w, this.length);
    let L = w, X = 1, fe = this[c + --L];
    for (; L > 0 && (X *= 256); ) fe += this[c + --L] * X;
    return X *= 128, fe >= X && (fe -= Math.pow(2, 8 * w)), fe;
  }, r.prototype.readInt8 = function(c, w) {
    return c = c >>> 0, w || F(c, 1, this.length), this[c] & 128 ? (255 - this[c] + 1) * -1 : this[c];
  }, r.prototype.readInt16LE = function(c, w) {
    c = c >>> 0, w || F(c, 2, this.length);
    let x = this[c] | this[c + 1] << 8;
    return x & 32768 ? x | 4294901760 : x;
  }, r.prototype.readInt16BE = function(c, w) {
    c = c >>> 0, w || F(c, 2, this.length);
    let x = this[c + 1] | this[c] << 8;
    return x & 32768 ? x | 4294901760 : x;
  }, r.prototype.readInt32LE = function(c, w) {
    return c = c >>> 0, w || F(c, 4, this.length), this[c] | this[c + 1] << 8 | this[c + 2] << 16 | this[c + 3] << 24;
  }, r.prototype.readInt32BE = function(c, w) {
    return c = c >>> 0, w || F(c, 4, this.length), this[c] << 24 | this[c + 1] << 16 | this[c + 2] << 8 | this[c + 3];
  }, r.prototype.readBigInt64LE = se(function(c) {
    c = c >>> 0, Y(c, "offset");
    let w = this[c], x = this[c + 7];
    (w === void 0 || x === void 0) && ye(c, this.length - 8);
    let L = this[c + 4] + this[c + 5] * 2 ** 8 + this[c + 6] * 2 ** 16 + (x << 24);
    return (BigInt(L) << BigInt(32)) + BigInt(w + this[++c] * 2 ** 8 + this[++c] * 2 ** 16 + this[++c] * 2 ** 24);
  }), r.prototype.readBigInt64BE = se(function(c) {
    c = c >>> 0, Y(c, "offset");
    let w = this[c], x = this[c + 7];
    (w === void 0 || x === void 0) && ye(c, this.length - 8);
    let L = (w << 24) + this[++c] * 2 ** 16 + this[++c] * 2 ** 8 + this[++c];
    return (BigInt(L) << BigInt(32)) + BigInt(this[++c] * 2 ** 24 + this[++c] * 2 ** 16 + this[++c] * 2 ** 8 + x);
  }), r.prototype.readFloatLE = function(c, w) {
    return c = c >>> 0, w || F(c, 4, this.length), o.read(this, c, !0, 23, 4);
  }, r.prototype.readFloatBE = function(c, w) {
    return c = c >>> 0, w || F(c, 4, this.length), o.read(this, c, !1, 23, 4);
  }, r.prototype.readDoubleLE = function(c, w) {
    return c = c >>> 0, w || F(c, 8, this.length), o.read(this, c, !0, 52, 8);
  }, r.prototype.readDoubleBE = function(c, w) {
    return c = c >>> 0, w || F(c, 8, this.length), o.read(this, c, !1, 52, 8);
  };
  function Z(c, w, x, L, X, fe) {
    if (!r.isBuffer(c)) throw new TypeError('"buffer" argument must be a Buffer instance');
    if (w > X || w < fe) throw new RangeError('"value" argument is out of bounds');
    if (x + L > c.length) throw new RangeError("Index out of range");
  }
  r.prototype.writeUintLE = r.prototype.writeUIntLE = function(c, w, x, L) {
    if (c = +c, w = w >>> 0, x = x >>> 0, !L) {
      let Se = Math.pow(2, 8 * x) - 1;
      Z(this, c, w, x, Se, 0);
    }
    let X = 1, fe = 0;
    for (this[w] = c & 255; ++fe < x && (X *= 256); ) this[w + fe] = c / X & 255;
    return w + x;
  }, r.prototype.writeUintBE = r.prototype.writeUIntBE = function(c, w, x, L) {
    if (c = +c, w = w >>> 0, x = x >>> 0, !L) {
      let Se = Math.pow(2, 8 * x) - 1;
      Z(this, c, w, x, Se, 0);
    }
    let X = x - 1, fe = 1;
    for (this[w + X] = c & 255; --X >= 0 && (fe *= 256); ) this[w + X] = c / fe & 255;
    return w + x;
  }, r.prototype.writeUint8 = r.prototype.writeUInt8 = function(c, w, x) {
    return c = +c, w = w >>> 0, x || Z(this, c, w, 1, 255, 0), this[w] = c & 255, w + 1;
  }, r.prototype.writeUint16LE = r.prototype.writeUInt16LE = function(c, w, x) {
    return c = +c, w = w >>> 0, x || Z(this, c, w, 2, 65535, 0), this[w] = c & 255, this[w + 1] = c >>> 8, w + 2;
  }, r.prototype.writeUint16BE = r.prototype.writeUInt16BE = function(c, w, x) {
    return c = +c, w = w >>> 0, x || Z(this, c, w, 2, 65535, 0), this[w] = c >>> 8, this[w + 1] = c & 255, w + 2;
  }, r.prototype.writeUint32LE = r.prototype.writeUInt32LE = function(c, w, x) {
    return c = +c, w = w >>> 0, x || Z(this, c, w, 4, 4294967295, 0), this[w + 3] = c >>> 24, this[w + 2] = c >>> 16, this[w + 1] = c >>> 8, this[w] = c & 255, w + 4;
  }, r.prototype.writeUint32BE = r.prototype.writeUInt32BE = function(c, w, x) {
    return c = +c, w = w >>> 0, x || Z(this, c, w, 4, 4294967295, 0), this[w] = c >>> 24, this[w + 1] = c >>> 16, this[w + 2] = c >>> 8, this[w + 3] = c & 255, w + 4;
  };
  function R(c, w, x, L, X) {
    G(w, L, X, c, x, 7);
    let fe = Number(w & BigInt(4294967295));
    c[x++] = fe, fe = fe >> 8, c[x++] = fe, fe = fe >> 8, c[x++] = fe, fe = fe >> 8, c[x++] = fe;
    let Se = Number(w >> BigInt(32) & BigInt(4294967295));
    return c[x++] = Se, Se = Se >> 8, c[x++] = Se, Se = Se >> 8, c[x++] = Se, Se = Se >> 8, c[x++] = Se, x;
  }
  function J(c, w, x, L, X) {
    G(w, L, X, c, x, 7);
    let fe = Number(w & BigInt(4294967295));
    c[x + 7] = fe, fe = fe >> 8, c[x + 6] = fe, fe = fe >> 8, c[x + 5] = fe, fe = fe >> 8, c[x + 4] = fe;
    let Se = Number(w >> BigInt(32) & BigInt(4294967295));
    return c[x + 3] = Se, Se = Se >> 8, c[x + 2] = Se, Se = Se >> 8, c[x + 1] = Se, Se = Se >> 8, c[x] = Se, x + 8;
  }
  r.prototype.writeBigUInt64LE = se(function(c, w = 0) {
    return R(this, c, w, BigInt(0), BigInt("0xffffffffffffffff"));
  }), r.prototype.writeBigUInt64BE = se(function(c, w = 0) {
    return J(this, c, w, BigInt(0), BigInt("0xffffffffffffffff"));
  }), r.prototype.writeIntLE = function(c, w, x, L) {
    if (c = +c, w = w >>> 0, !L) {
      let H = Math.pow(2, 8 * x - 1);
      Z(this, c, w, x, H - 1, -H);
    }
    let X = 0, fe = 1, Se = 0;
    for (this[w] = c & 255; ++X < x && (fe *= 256); ) c < 0 && Se === 0 && this[w + X - 1] !== 0 && (Se = 1), this[w + X] = (c / fe >> 0) - Se & 255;
    return w + x;
  }, r.prototype.writeIntBE = function(c, w, x, L) {
    if (c = +c, w = w >>> 0, !L) {
      let H = Math.pow(2, 8 * x - 1);
      Z(this, c, w, x, H - 1, -H);
    }
    let X = x - 1, fe = 1, Se = 0;
    for (this[w + X] = c & 255; --X >= 0 && (fe *= 256); ) c < 0 && Se === 0 && this[w + X + 1] !== 0 && (Se = 1), this[w + X] = (c / fe >> 0) - Se & 255;
    return w + x;
  }, r.prototype.writeInt8 = function(c, w, x) {
    return c = +c, w = w >>> 0, x || Z(this, c, w, 1, 127, -128), c < 0 && (c = 255 + c + 1), this[w] = c & 255, w + 1;
  }, r.prototype.writeInt16LE = function(c, w, x) {
    return c = +c, w = w >>> 0, x || Z(this, c, w, 2, 32767, -32768), this[w] = c & 255, this[w + 1] = c >>> 8, w + 2;
  }, r.prototype.writeInt16BE = function(c, w, x) {
    return c = +c, w = w >>> 0, x || Z(this, c, w, 2, 32767, -32768), this[w] = c >>> 8, this[w + 1] = c & 255, w + 2;
  }, r.prototype.writeInt32LE = function(c, w, x) {
    return c = +c, w = w >>> 0, x || Z(this, c, w, 4, 2147483647, -2147483648), this[w] = c & 255, this[w + 1] = c >>> 8, this[w + 2] = c >>> 16, this[w + 3] = c >>> 24, w + 4;
  }, r.prototype.writeInt32BE = function(c, w, x) {
    return c = +c, w = w >>> 0, x || Z(this, c, w, 4, 2147483647, -2147483648), c < 0 && (c = 4294967295 + c + 1), this[w] = c >>> 24, this[w + 1] = c >>> 16, this[w + 2] = c >>> 8, this[w + 3] = c & 255, w + 4;
  }, r.prototype.writeBigInt64LE = se(function(c, w = 0) {
    return R(this, c, w, -BigInt("0x8000000000000000"), BigInt("0x7fffffffffffffff"));
  }), r.prototype.writeBigInt64BE = se(function(c, w = 0) {
    return J(this, c, w, -BigInt("0x8000000000000000"), BigInt("0x7fffffffffffffff"));
  });
  function me(c, w, x, L, X, fe) {
    if (x + L > c.length) throw new RangeError("Index out of range");
    if (x < 0) throw new RangeError("Index out of range");
  }
  function te(c, w, x, L, X) {
    return w = +w, x = x >>> 0, X || me(c, w, x, 4), o.write(c, w, x, L, 23, 4), x + 4;
  }
  r.prototype.writeFloatLE = function(c, w, x) {
    return te(this, c, w, !0, x);
  }, r.prototype.writeFloatBE = function(c, w, x) {
    return te(this, c, w, !1, x);
  };
  function we(c, w, x, L, X) {
    return w = +w, x = x >>> 0, X || me(c, w, x, 8), o.write(c, w, x, L, 52, 8), x + 8;
  }
  r.prototype.writeDoubleLE = function(c, w, x) {
    return we(this, c, w, !0, x);
  }, r.prototype.writeDoubleBE = function(c, w, x) {
    return we(this, c, w, !1, x);
  }, r.prototype.copy = function(c, w, x, L) {
    if (!r.isBuffer(c)) throw new TypeError("argument should be a Buffer");
    if (x || (x = 0), !L && L !== 0 && (L = this.length), w >= c.length && (w = c.length), w || (w = 0), L > 0 && L < x && (L = x), L === x || c.length === 0 || this.length === 0) return 0;
    if (w < 0) throw new RangeError("targetStart out of bounds");
    if (x < 0 || x >= this.length) throw new RangeError("Index out of range");
    if (L < 0) throw new RangeError("sourceEnd out of bounds");
    L > this.length && (L = this.length), c.length - w < L - x && (L = c.length - w + x);
    let X = L - x;
    return this === c && typeof Uint8Array.prototype.copyWithin == "function" ? this.copyWithin(w, x, L) : Uint8Array.prototype.set.call(c, this.subarray(x, L), w), X;
  }, r.prototype.fill = function(c, w, x, L) {
    if (typeof c == "string") {
      if (typeof w == "string" ? (L = w, w = 0, x = this.length) : typeof x == "string" && (L = x, x = this.length), L !== void 0 && typeof L != "string") throw new TypeError("encoding must be a string");
      if (typeof L == "string" && !r.isEncoding(L)) throw new TypeError("Unknown encoding: " + L);
      if (c.length === 1) {
        let fe = c.charCodeAt(0);
        (L === "utf8" && fe < 128 || L === "latin1") && (c = fe);
      }
    } else typeof c == "number" ? c = c & 255 : typeof c == "boolean" && (c = Number(c));
    if (w < 0 || this.length < w || this.length < x) throw new RangeError("Out of range index");
    if (x <= w) return this;
    w = w >>> 0, x = x === void 0 ? this.length : x >>> 0, c || (c = 0);
    let X;
    if (typeof c == "number") for (X = w; X < x; ++X) this[X] = c;
    else {
      let fe = r.isBuffer(c) ? c : r.from(c, L), Se = fe.length;
      if (Se === 0) throw new TypeError('The value "' + c + '" is invalid for argument "value"');
      for (X = 0; X < x - w; ++X) this[X + w] = fe[X % Se];
    }
    return this;
  };
  let K = {};
  function N(c, w, x) {
    K[c] = class extends x {
      constructor() {
        super(), Object.defineProperty(this, "message", { value: w.apply(this, arguments), writable: !0, configurable: !0 }), this.name = `${this.name} [${c}]`, this.stack, delete this.name;
      }
      get code() {
        return c;
      }
      set code(L) {
        Object.defineProperty(this, "code", { configurable: !0, enumerable: !0, value: L, writable: !0 });
      }
      toString() {
        return `${this.name} [${c}]: ${this.message}`;
      }
    };
  }
  N("ERR_BUFFER_OUT_OF_BOUNDS", function(c) {
    return c ? `${c} is outside of buffer bounds` : "Attempt to access memory outside buffer bounds";
  }, RangeError), N("ERR_INVALID_ARG_TYPE", function(c, w) {
    return `The "${c}" argument must be of type number. Received type ${typeof w}`;
  }, TypeError), N("ERR_OUT_OF_RANGE", function(c, w, x) {
    let L = `The value of "${c}" is out of range.`, X = x;
    return Number.isInteger(x) && Math.abs(x) > 2 ** 32 ? X = ne(String(x)) : typeof x == "bigint" && (X = String(x), (x > BigInt(2) ** BigInt(32) || x < -(BigInt(2) ** BigInt(32))) && (X = ne(X)), X += "n"), L += ` It must be ${w}. Received ${X}`, L;
  }, RangeError);
  function ne(c) {
    let w = "", x = c.length, L = c[0] === "-" ? 1 : 0;
    for (; x >= L + 4; x -= 3) w = `_${c.slice(x - 3, x)}${w}`;
    return `${c.slice(0, x)}${w}`;
  }
  function z(c, w, x) {
    Y(w, "offset"), (c[w] === void 0 || c[w + x] === void 0) && ye(w, c.length - (x + 1));
  }
  function G(c, w, x, L, X, fe) {
    if (c > x || c < w) {
      let Se = typeof w == "bigint" ? "n" : "", H;
      throw w === 0 || w === BigInt(0) ? H = `>= 0${Se} and < 2${Se} ** ${(fe + 1) * 8}${Se}` : H = `>= -(2${Se} ** ${(fe + 1) * 8 - 1}${Se}) and < 2 ** ${(fe + 1) * 8 - 1}${Se}`, new K.ERR_OUT_OF_RANGE("value", H, c);
    }
    z(L, X, fe);
  }
  function Y(c, w) {
    if (typeof c != "number") throw new K.ERR_INVALID_ARG_TYPE(w, "number", c);
  }
  function ye(c, w, x) {
    throw Math.floor(c) !== c ? (Y(c, x), new K.ERR_OUT_OF_RANGE("offset", "an integer", c)) : w < 0 ? new K.ERR_BUFFER_OUT_OF_BOUNDS() : new K.ERR_OUT_OF_RANGE("offset", `>= 0 and <= ${w}`, c);
  }
  let oe = /[^+/0-9A-Za-z-_]/g;
  function M(c) {
    if (c = c.split("=")[0], c = c.trim().replace(oe, ""), c.length < 2) return "";
    for (; c.length % 4 !== 0; ) c = c + "=";
    return c;
  }
  function W(c, w) {
    w = w || 1 / 0;
    let x, L = c.length, X = null, fe = [];
    for (let Se = 0; Se < L; ++Se) {
      if (x = c.charCodeAt(Se), x > 55295 && x < 57344) {
        if (!X) {
          if (x > 56319) {
            (w -= 3) > -1 && fe.push(239, 191, 189);
            continue;
          } else if (Se + 1 === L) {
            (w -= 3) > -1 && fe.push(239, 191, 189);
            continue;
          }
          X = x;
          continue;
        }
        if (x < 56320) {
          (w -= 3) > -1 && fe.push(239, 191, 189), X = x;
          continue;
        }
        x = (X - 55296 << 10 | x - 56320) + 65536;
      } else X && (w -= 3) > -1 && fe.push(239, 191, 189);
      if (X = null, x < 128) {
        if ((w -= 1) < 0) break;
        fe.push(x);
      } else if (x < 2048) {
        if ((w -= 2) < 0) break;
        fe.push(x >> 6 | 192, x & 63 | 128);
      } else if (x < 65536) {
        if ((w -= 3) < 0) break;
        fe.push(x >> 12 | 224, x >> 6 & 63 | 128, x & 63 | 128);
      } else if (x < 1114112) {
        if ((w -= 4) < 0) break;
        fe.push(x >> 18 | 240, x >> 12 & 63 | 128, x >> 6 & 63 | 128, x & 63 | 128);
      } else throw new Error("Invalid code point");
    }
    return fe;
  }
  function ee(c) {
    let w = [];
    for (let x = 0; x < c.length; ++x) w.push(c.charCodeAt(x) & 255);
    return w;
  }
  function he(c, w) {
    let x, L, X, fe = [];
    for (let Se = 0; Se < c.length && !((w -= 2) < 0); ++Se) x = c.charCodeAt(Se), L = x >> 8, X = x % 256, fe.push(X), fe.push(L);
    return fe;
  }
  function pe(c) {
    return g.toByteArray(M(c));
  }
  function be(c, w, x, L) {
    let X;
    for (X = 0; X < L && !(X + x >= w.length || X >= c.length); ++X) w[X + x] = c[X];
    return X;
  }
  function q(c, w) {
    return c instanceof w || c != null && c.constructor != null && c.constructor.name != null && c.constructor.name === w.name;
  }
  function ge(c) {
    return c !== c;
  }
  let ve = (function() {
    let c = "0123456789abcdef", w = new Array(256);
    for (let x = 0; x < 16; ++x) {
      let L = x * 16;
      for (let X = 0; X < 16; ++X) w[L + X] = c[x] + c[X];
    }
    return w;
  })();
  function se(c) {
    return typeof BigInt > "u" ? ke : c;
  }
  function ke() {
    throw new Error("BigInt not supported");
  }
  return pt;
}
var Pt, $n, $t, qn, pt, zn, Ja = ze(() => {
  le(), ce(), ue(), Pt = {}, $n = !1, $t = {}, qn = !1, pt = {}, zn = !1;
}), Ne = {};
Ct(Ne, { Buffer: () => Ir, INSPECT_MAX_BYTES: () => ms, default: () => nt, kMaxLength: () => bs });
var nt, Ir, ms, bs, Be = ze(() => {
  le(), ce(), ue(), Ja(), nt = Ya(), nt.Buffer, nt.SlowBuffer, nt.INSPECT_MAX_BYTES, nt.kMaxLength, Ir = nt.Buffer, ms = nt.INSPECT_MAX_BYTES, bs = nt.kMaxLength;
}), ce = ze(() => {
  Be();
}), Me = de((g, o) => {
  le(), ce(), ue();
  var s = class extends Error {
    constructor(a) {
      if (!Array.isArray(a)) throw new TypeError(`Expected input to be an Array, got ${typeof a}`);
      let l = "";
      for (let e = 0; e < a.length; e++) l += `    ${a[e].stack}
`;
      super(l), this.name = "AggregateError", this.errors = a;
    }
  };
  o.exports = { AggregateError: s, ArrayIsArray(a) {
    return Array.isArray(a);
  }, ArrayPrototypeIncludes(a, l) {
    return a.includes(l);
  }, ArrayPrototypeIndexOf(a, l) {
    return a.indexOf(l);
  }, ArrayPrototypeJoin(a, l) {
    return a.join(l);
  }, ArrayPrototypeMap(a, l) {
    return a.map(l);
  }, ArrayPrototypePop(a, l) {
    return a.pop(l);
  }, ArrayPrototypePush(a, l) {
    return a.push(l);
  }, ArrayPrototypeSlice(a, l, e) {
    return a.slice(l, e);
  }, Error, FunctionPrototypeCall(a, l, ...e) {
    return a.call(l, ...e);
  }, FunctionPrototypeSymbolHasInstance(a, l) {
    return Function.prototype[Symbol.hasInstance].call(a, l);
  }, MathFloor: Math.floor, Number, NumberIsInteger: Number.isInteger, NumberIsNaN: Number.isNaN, NumberMAX_SAFE_INTEGER: Number.MAX_SAFE_INTEGER, NumberMIN_SAFE_INTEGER: Number.MIN_SAFE_INTEGER, NumberParseInt: Number.parseInt, ObjectDefineProperties(a, l) {
    return Object.defineProperties(a, l);
  }, ObjectDefineProperty(a, l, e) {
    return Object.defineProperty(a, l, e);
  }, ObjectGetOwnPropertyDescriptor(a, l) {
    return Object.getOwnPropertyDescriptor(a, l);
  }, ObjectKeys(a) {
    return Object.keys(a);
  }, ObjectSetPrototypeOf(a, l) {
    return Object.setPrototypeOf(a, l);
  }, Promise, PromisePrototypeCatch(a, l) {
    return a.catch(l);
  }, PromisePrototypeThen(a, l, e) {
    return a.then(l, e);
  }, PromiseReject(a) {
    return Promise.reject(a);
  }, PromiseResolve(a) {
    return Promise.resolve(a);
  }, ReflectApply: Reflect.apply, RegExpPrototypeTest(a, l) {
    return a.test(l);
  }, SafeSet: Set, String, StringPrototypeSlice(a, l, e) {
    return a.slice(l, e);
  }, StringPrototypeToLowerCase(a) {
    return a.toLowerCase();
  }, StringPrototypeToUpperCase(a) {
    return a.toUpperCase();
  }, StringPrototypeTrim(a) {
    return a.trim();
  }, Symbol, SymbolFor: Symbol.for, SymbolAsyncIterator: Symbol.asyncIterator, SymbolHasInstance: Symbol.hasInstance, SymbolIterator: Symbol.iterator, SymbolDispose: Symbol.dispose || /* @__PURE__ */ Symbol("Symbol.dispose"), SymbolAsyncDispose: Symbol.asyncDispose || /* @__PURE__ */ Symbol("Symbol.asyncDispose"), TypedArrayPrototypeSet(a, l, e) {
    return a.set(l, e);
  }, Boolean, Uint8Array };
}), vs = de((g, o) => {
  le(), ce(), ue(), o.exports = { format(s, ...a) {
    return s.replace(/%([sdifj])/g, function(...[l, e]) {
      let r = a.shift();
      return e === "f" ? r.toFixed(6) : e === "j" ? JSON.stringify(r) : e === "s" && typeof r == "object" ? `${r.constructor !== Object ? r.constructor.name : ""} {}`.trim() : r.toString();
    });
  }, inspect(s) {
    switch (typeof s) {
      case "string":
        if (s.includes("'")) if (s.includes('"')) {
          if (!s.includes("`") && !s.includes("${")) return `\`${s}\``;
        } else return `"${s}"`;
        return `'${s}'`;
      case "number":
        return isNaN(s) ? "NaN" : Object.is(s, -0) ? String(s) : s;
      case "bigint":
        return `${String(s)}n`;
      case "boolean":
      case "undefined":
        return String(s);
      case "object":
        return "{}";
    }
  } };
}), $e = de((g, o) => {
  le(), ce(), ue();
  var { format: s, inspect: a } = vs(), { AggregateError: l } = Me(), e = globalThis.AggregateError || l, r = /* @__PURE__ */ Symbol("kIsNodeError"), n = ["string", "function", "number", "object", "Function", "Object", "boolean", "bigint", "symbol"], t = /^([A-Z][a-z0-9]*)+$/, i = "__node_internal_", u = {};
  function d(h, _) {
    if (!h) throw new u.ERR_INTERNAL_ASSERTION(_);
  }
  function p(h) {
    let _ = "", I = h.length, v = h[0] === "-" ? 1 : 0;
    for (; I >= v + 4; I -= 3) _ = `_${h.slice(I - 3, I)}${_}`;
    return `${h.slice(0, I)}${_}`;
  }
  function b(h, _, I) {
    if (typeof _ == "function") return d(_.length <= I.length, `Code: ${h}; The provided arguments length (${I.length}) does not match the required ones (${_.length}).`), _(...I);
    let v = (_.match(/%[dfijoOs]/g) || []).length;
    return d(v === I.length, `Code: ${h}; The provided arguments length (${I.length}) does not match the required ones (${v}).`), I.length === 0 ? _ : s(_, ...I);
  }
  function f(h, _, I) {
    I || (I = Error);
    class v extends I {
      constructor(...E) {
        super(b(h, _, E));
      }
      toString() {
        return `${this.name} [${h}]: ${this.message}`;
      }
    }
    Object.defineProperties(v.prototype, { name: { value: I.name, writable: !0, enumerable: !1, configurable: !0 }, toString: { value() {
      return `${this.name} [${h}]: ${this.message}`;
    }, writable: !0, enumerable: !1, configurable: !0 } }), v.prototype.code = h, v.prototype[r] = !0, u[h] = v;
  }
  function y(h) {
    let _ = i + h.name;
    return Object.defineProperty(h, "name", { value: _ }), h;
  }
  function m(h, _) {
    if (h && _ && h !== _) {
      if (Array.isArray(_.errors)) return _.errors.push(h), _;
      let I = new e([_, h], _.message);
      return I.code = _.code, I;
    }
    return h || _;
  }
  var S = class extends Error {
    constructor(h = "The operation was aborted", _ = void 0) {
      if (_ !== void 0 && typeof _ != "object") throw new u.ERR_INVALID_ARG_TYPE("options", "Object", _);
      super(h, _), this.code = "ABORT_ERR", this.name = "AbortError";
    }
  };
  f("ERR_ASSERTION", "%s", Error), f("ERR_INVALID_ARG_TYPE", (h, _, I) => {
    d(typeof h == "string", "'name' must be a string"), Array.isArray(_) || (_ = [_]);
    let v = "The ";
    h.endsWith(" argument") ? v += `${h} ` : v += `"${h}" ${h.includes(".") ? "property" : "argument"} `, v += "must be ";
    let A = [], E = [], T = [];
    for (let O of _) d(typeof O == "string", "All expected entries have to be of type string"), n.includes(O) ? A.push(O.toLowerCase()) : t.test(O) ? E.push(O) : (d(O !== "object", 'The value "object" should be written as "Object"'), T.push(O));
    if (E.length > 0) {
      let O = A.indexOf("object");
      O !== -1 && (A.splice(A, O, 1), E.push("Object"));
    }
    if (A.length > 0) {
      switch (A.length) {
        case 1:
          v += `of type ${A[0]}`;
          break;
        case 2:
          v += `one of type ${A[0]} or ${A[1]}`;
          break;
        default: {
          let O = A.pop();
          v += `one of type ${A.join(", ")}, or ${O}`;
        }
      }
      (E.length > 0 || T.length > 0) && (v += " or ");
    }
    if (E.length > 0) {
      switch (E.length) {
        case 1:
          v += `an instance of ${E[0]}`;
          break;
        case 2:
          v += `an instance of ${E[0]} or ${E[1]}`;
          break;
        default: {
          let O = E.pop();
          v += `an instance of ${E.join(", ")}, or ${O}`;
        }
      }
      T.length > 0 && (v += " or ");
    }
    switch (T.length) {
      case 0:
        break;
      case 1:
        T[0].toLowerCase() !== T[0] && (v += "an "), v += `${T[0]}`;
        break;
      case 2:
        v += `one of ${T[0]} or ${T[1]}`;
        break;
      default: {
        let O = T.pop();
        v += `one of ${T.join(", ")}, or ${O}`;
      }
    }
    if (I == null) v += `. Received ${I}`;
    else if (typeof I == "function" && I.name) v += `. Received function ${I.name}`;
    else if (typeof I == "object") {
      var C;
      if ((C = I.constructor) !== null && C !== void 0 && C.name) v += `. Received an instance of ${I.constructor.name}`;
      else {
        let O = a(I, { depth: -1 });
        v += `. Received ${O}`;
      }
    } else {
      let O = a(I, { colors: !1 });
      O.length > 25 && (O = `${O.slice(0, 25)}...`), v += `. Received type ${typeof I} (${O})`;
    }
    return v;
  }, TypeError), f("ERR_INVALID_ARG_VALUE", (h, _, I = "is invalid") => {
    let v = a(_);
    return v.length > 128 && (v = v.slice(0, 128) + "..."), `The ${h.includes(".") ? "property" : "argument"} '${h}' ${I}. Received ${v}`;
  }, TypeError), f("ERR_INVALID_RETURN_VALUE", (h, _, I) => {
    var v;
    let A = I != null && (v = I.constructor) !== null && v !== void 0 && v.name ? `instance of ${I.constructor.name}` : `type ${typeof I}`;
    return `Expected ${h} to be returned from the "${_}" function but got ${A}.`;
  }, TypeError), f("ERR_MISSING_ARGS", (...h) => {
    d(h.length > 0, "At least one arg needs to be specified");
    let _, I = h.length;
    switch (h = (Array.isArray(h) ? h : [h]).map((v) => `"${v}"`).join(" or "), I) {
      case 1:
        _ += `The ${h[0]} argument`;
        break;
      case 2:
        _ += `The ${h[0]} and ${h[1]} arguments`;
        break;
      default:
        {
          let v = h.pop();
          _ += `The ${h.join(", ")}, and ${v} arguments`;
        }
        break;
    }
    return `${_} must be specified`;
  }, TypeError), f("ERR_OUT_OF_RANGE", (h, _, I) => {
    d(_, 'Missing "range" argument');
    let v;
    if (Number.isInteger(I) && Math.abs(I) > 2 ** 32) v = p(String(I));
    else if (typeof I == "bigint") {
      v = String(I);
      let A = BigInt(2) ** BigInt(32);
      (I > A || I < -A) && (v = p(v)), v += "n";
    } else v = a(I);
    return `The value of "${h}" is out of range. It must be ${_}. Received ${v}`;
  }, RangeError), f("ERR_MULTIPLE_CALLBACK", "Callback called multiple times", Error), f("ERR_METHOD_NOT_IMPLEMENTED", "The %s method is not implemented", Error), f("ERR_STREAM_ALREADY_FINISHED", "Cannot call %s after a stream was finished", Error), f("ERR_STREAM_CANNOT_PIPE", "Cannot pipe, not readable", Error), f("ERR_STREAM_DESTROYED", "Cannot call %s after a stream was destroyed", Error), f("ERR_STREAM_NULL_VALUES", "May not write null values to stream", TypeError), f("ERR_STREAM_PREMATURE_CLOSE", "Premature close", Error), f("ERR_STREAM_PUSH_AFTER_EOF", "stream.push() after EOF", Error), f("ERR_STREAM_UNSHIFT_AFTER_END_EVENT", "stream.unshift() after end event", Error), f("ERR_STREAM_WRITE_AFTER_END", "write after end", Error), f("ERR_UNKNOWN_ENCODING", "Unknown encoding: %s", TypeError), o.exports = { AbortError: S, aggregateTwoErrors: y(m), hideStackFrames: y, codes: u };
}), Kt = de((g, o) => {
  le(), ce(), ue();
  var { AbortController: s, AbortSignal: a } = typeof self < "u" ? self : typeof window < "u" ? window : void 0;
  o.exports = s, o.exports.AbortSignal = a, o.exports.default = s;
}), yt = {};
Ct(yt, { EventEmitter: () => ws, default: () => Ot, defaultMaxListeners: () => _s, init: () => Ss, listenerCount: () => Es, on: () => As, once: () => Is });
function Xa() {
  if (Hn) return qt;
  Hn = !0;
  var g = typeof Reflect == "object" ? Reflect : null, o = g && typeof g.apply == "function" ? g.apply : function(I, v, A) {
    return Function.prototype.apply.call(I, v, A);
  }, s;
  g && typeof g.ownKeys == "function" ? s = g.ownKeys : Object.getOwnPropertySymbols ? s = function(I) {
    return Object.getOwnPropertyNames(I).concat(Object.getOwnPropertySymbols(I));
  } : s = function(I) {
    return Object.getOwnPropertyNames(I);
  };
  function a(I) {
    console && console.warn && console.warn(I);
  }
  var l = Number.isNaN || function(I) {
    return I !== I;
  };
  function e() {
    e.init.call(this);
  }
  qt = e, qt.once = S, e.EventEmitter = e, e.prototype._events = void 0, e.prototype._eventsCount = 0, e.prototype._maxListeners = void 0;
  var r = 10;
  function n(I) {
    if (typeof I != "function") throw new TypeError('The "listener" argument must be of type Function. Received type ' + typeof I);
  }
  Object.defineProperty(e, "defaultMaxListeners", { enumerable: !0, get: function() {
    return r;
  }, set: function(I) {
    if (typeof I != "number" || I < 0 || l(I)) throw new RangeError('The value of "defaultMaxListeners" is out of range. It must be a non-negative number. Received ' + I + ".");
    r = I;
  } }), e.init = function() {
    (this._events === void 0 || this._events === Object.getPrototypeOf(this)._events) && (this._events = /* @__PURE__ */ Object.create(null), this._eventsCount = 0), this._maxListeners = this._maxListeners || void 0;
  }, e.prototype.setMaxListeners = function(I) {
    if (typeof I != "number" || I < 0 || l(I)) throw new RangeError('The value of "n" is out of range. It must be a non-negative number. Received ' + I + ".");
    return this._maxListeners = I, this;
  };
  function t(I) {
    return I._maxListeners === void 0 ? e.defaultMaxListeners : I._maxListeners;
  }
  e.prototype.getMaxListeners = function() {
    return t(this);
  }, e.prototype.emit = function(I) {
    for (var v = [], A = 1; A < arguments.length; A++) v.push(arguments[A]);
    var E = I === "error", T = this._events;
    if (T !== void 0) E = E && T.error === void 0;
    else if (!E) return !1;
    if (E) {
      var C;
      if (v.length > 0 && (C = v[0]), C instanceof Error) throw C;
      var O = new Error("Unhandled error." + (C ? " (" + C.message + ")" : ""));
      throw O.context = C, O;
    }
    var U = T[I];
    if (U === void 0) return !1;
    if (typeof U == "function") o(U, this, v);
    else for (var k = U.length, $ = f(U, k), A = 0; A < k; ++A) o($[A], this, v);
    return !0;
  };
  function i(I, v, A, E) {
    var T, C, O;
    if (n(A), C = I._events, C === void 0 ? (C = I._events = /* @__PURE__ */ Object.create(null), I._eventsCount = 0) : (C.newListener !== void 0 && (I.emit("newListener", v, A.listener ? A.listener : A), C = I._events), O = C[v]), O === void 0) O = C[v] = A, ++I._eventsCount;
    else if (typeof O == "function" ? O = C[v] = E ? [A, O] : [O, A] : E ? O.unshift(A) : O.push(A), T = t(I), T > 0 && O.length > T && !O.warned) {
      O.warned = !0;
      var U = new Error("Possible EventEmitter memory leak detected. " + O.length + " " + String(v) + " listeners added. Use emitter.setMaxListeners() to increase limit");
      U.name = "MaxListenersExceededWarning", U.emitter = I, U.type = v, U.count = O.length, a(U);
    }
    return I;
  }
  e.prototype.addListener = function(I, v) {
    return i(this, I, v, !1);
  }, e.prototype.on = e.prototype.addListener, e.prototype.prependListener = function(I, v) {
    return i(this, I, v, !0);
  };
  function u() {
    if (!this.fired) return this.target.removeListener(this.type, this.wrapFn), this.fired = !0, arguments.length === 0 ? this.listener.call(this.target) : this.listener.apply(this.target, arguments);
  }
  function d(I, v, A) {
    var E = { fired: !1, wrapFn: void 0, target: I, type: v, listener: A }, T = u.bind(E);
    return T.listener = A, E.wrapFn = T, T;
  }
  e.prototype.once = function(I, v) {
    return n(v), this.on(I, d(this, I, v)), this;
  }, e.prototype.prependOnceListener = function(I, v) {
    return n(v), this.prependListener(I, d(this, I, v)), this;
  }, e.prototype.removeListener = function(I, v) {
    var A, E, T, C, O;
    if (n(v), E = this._events, E === void 0) return this;
    if (A = E[I], A === void 0) return this;
    if (A === v || A.listener === v) --this._eventsCount === 0 ? this._events = /* @__PURE__ */ Object.create(null) : (delete E[I], E.removeListener && this.emit("removeListener", I, A.listener || v));
    else if (typeof A != "function") {
      for (T = -1, C = A.length - 1; C >= 0; C--) if (A[C] === v || A[C].listener === v) {
        O = A[C].listener, T = C;
        break;
      }
      if (T < 0) return this;
      T === 0 ? A.shift() : y(A, T), A.length === 1 && (E[I] = A[0]), E.removeListener !== void 0 && this.emit("removeListener", I, O || v);
    }
    return this;
  }, e.prototype.off = e.prototype.removeListener, e.prototype.removeAllListeners = function(I) {
    var v, A, E;
    if (A = this._events, A === void 0) return this;
    if (A.removeListener === void 0) return arguments.length === 0 ? (this._events = /* @__PURE__ */ Object.create(null), this._eventsCount = 0) : A[I] !== void 0 && (--this._eventsCount === 0 ? this._events = /* @__PURE__ */ Object.create(null) : delete A[I]), this;
    if (arguments.length === 0) {
      var T = Object.keys(A), C;
      for (E = 0; E < T.length; ++E) C = T[E], C !== "removeListener" && this.removeAllListeners(C);
      return this.removeAllListeners("removeListener"), this._events = /* @__PURE__ */ Object.create(null), this._eventsCount = 0, this;
    }
    if (v = A[I], typeof v == "function") this.removeListener(I, v);
    else if (v !== void 0) for (E = v.length - 1; E >= 0; E--) this.removeListener(I, v[E]);
    return this;
  };
  function p(I, v, A) {
    var E = I._events;
    if (E === void 0) return [];
    var T = E[v];
    return T === void 0 ? [] : typeof T == "function" ? A ? [T.listener || T] : [T] : A ? m(T) : f(T, T.length);
  }
  e.prototype.listeners = function(I) {
    return p(this, I, !0);
  }, e.prototype.rawListeners = function(I) {
    return p(this, I, !1);
  }, e.listenerCount = function(I, v) {
    return typeof I.listenerCount == "function" ? I.listenerCount(v) : b.call(I, v);
  }, e.prototype.listenerCount = b;
  function b(I) {
    var v = this._events;
    if (v !== void 0) {
      var A = v[I];
      if (typeof A == "function") return 1;
      if (A !== void 0) return A.length;
    }
    return 0;
  }
  e.prototype.eventNames = function() {
    return this._eventsCount > 0 ? s(this._events) : [];
  };
  function f(I, v) {
    for (var A = new Array(v), E = 0; E < v; ++E) A[E] = I[E];
    return A;
  }
  function y(I, v) {
    for (; v + 1 < I.length; v++) I[v] = I[v + 1];
    I.pop();
  }
  function m(I) {
    for (var v = new Array(I.length), A = 0; A < v.length; ++A) v[A] = I[A].listener || I[A];
    return v;
  }
  function S(I, v) {
    return new Promise(function(A, E) {
      function T(O) {
        I.removeListener(v, C), E(O);
      }
      function C() {
        typeof I.removeListener == "function" && I.removeListener("error", T), A([].slice.call(arguments));
      }
      _(I, v, C, { once: !0 }), v !== "error" && h(I, T, { once: !0 });
    });
  }
  function h(I, v, A) {
    typeof I.on == "function" && _(I, "error", v, A);
  }
  function _(I, v, A, E) {
    if (typeof I.on == "function") E.once ? I.once(v, A) : I.on(v, A);
    else if (typeof I.addEventListener == "function") I.addEventListener(v, function T(C) {
      E.once && I.removeEventListener(v, T), A(C);
    });
    else throw new TypeError('The "emitter" argument must be of type EventEmitter. Received type ' + typeof I);
  }
  return qt;
}
var qt, Hn, Ot, ws, _s, Ss, Es, As, Is, At = ze(() => {
  le(), ce(), ue(), qt = {}, Hn = !1, Ot = Xa(), Ot.once, Ot.once = function(g, o) {
    return new Promise((s, a) => {
      function l(...r) {
        e !== void 0 && g.removeListener("error", e), s(r);
      }
      let e;
      o !== "error" && (e = (r) => {
        g.removeListener(name, l), a(r);
      }, g.once("error", e)), g.once(o, l);
    });
  }, Ot.on = function(g, o) {
    let s = [], a = [], l = null, e = !1, r = { async next() {
      let i = s.shift();
      if (i) return createIterResult(i, !1);
      if (l) {
        let u = Promise.reject(l);
        return l = null, u;
      }
      return e ? createIterResult(void 0, !0) : new Promise((u, d) => a.push({ resolve: u, reject: d }));
    }, async return() {
      g.removeListener(o, n), g.removeListener("error", t), e = !0;
      for (let i of a) i.resolve(createIterResult(void 0, !0));
      return createIterResult(void 0, !0);
    }, throw(i) {
      l = i, g.removeListener(o, n), g.removeListener("error", t);
    }, [Symbol.asyncIterator]() {
      return this;
    } };
    return g.on(o, n), g.on("error", t), r;
    function n(...i) {
      let u = a.shift();
      u ? u.resolve(createIterResult(i, !1)) : s.push(i);
    }
    function t(i) {
      e = !0;
      let u = a.shift();
      u ? u.reject(i) : l = i, r.return();
    }
  }, { EventEmitter: ws, defaultMaxListeners: _s, init: Ss, listenerCount: Es, on: As, once: Is } = Ot;
}), qe = de((g, o) => {
  le(), ce(), ue();
  var s = (Be(), Oe(Ne)), { format: a, inspect: l } = vs(), { codes: { ERR_INVALID_ARG_TYPE: e } } = $e(), { kResistStopPropagation: r, AggregateError: n, SymbolDispose: t } = Me(), i = globalThis.AbortSignal || Kt().AbortSignal, u = globalThis.AbortController || Kt().AbortController, d = Object.getPrototypeOf(async function() {
  }).constructor, p = globalThis.Blob || s.Blob, b = typeof p < "u" ? function(m) {
    return m instanceof p;
  } : function(m) {
    return !1;
  }, f = (m, S) => {
    if (m !== void 0 && (m === null || typeof m != "object" || !("aborted" in m))) throw new e(S, "AbortSignal", m);
  }, y = (m, S) => {
    if (typeof m != "function") throw new e(S, "Function", m);
  };
  o.exports = { AggregateError: n, kEmptyObject: Object.freeze({}), once(m) {
    let S = !1;
    return function(...h) {
      S || (S = !0, m.apply(this, h));
    };
  }, createDeferredPromise: function() {
    let m, S;
    return { promise: new Promise((h, _) => {
      m = h, S = _;
    }), resolve: m, reject: S };
  }, promisify(m) {
    return new Promise((S, h) => {
      m((_, ...I) => _ ? h(_) : S(...I));
    });
  }, debuglog() {
    return function() {
    };
  }, format: a, inspect: l, types: { isAsyncFunction(m) {
    return m instanceof d;
  }, isArrayBufferView(m) {
    return ArrayBuffer.isView(m);
  } }, isBlob: b, deprecate(m, S) {
    return m;
  }, addAbortListener: (At(), Oe(yt)).addAbortListener || function(m, S) {
    if (m === void 0) throw new e("signal", "AbortSignal", m);
    f(m, "signal"), y(S, "listener");
    let h;
    return m.aborted ? queueMicrotask(() => S()) : (m.addEventListener("abort", S, { __proto__: null, once: !0, [r]: !0 }), h = () => {
      m.removeEventListener("abort", S);
    }), { __proto__: null, [t]() {
      var _;
      (_ = h) === null || _ === void 0 || _();
    } };
  }, AbortSignalAny: i.any || function(m) {
    if (m.length === 1) return m[0];
    let S = new u(), h = () => S.abort();
    return m.forEach((_) => {
      f(_, "signals"), _.addEventListener("abort", h, { once: !0 });
    }), S.signal.addEventListener("abort", () => {
      m.forEach((_) => _.removeEventListener("abort", h));
    }, { once: !0 }), S.signal;
  } }, o.exports.promisify.custom = /* @__PURE__ */ Symbol.for("nodejs.util.promisify.custom");
}), Gt = de((g, o) => {
  le(), ce(), ue();
  var { ArrayIsArray: s, ArrayPrototypeIncludes: a, ArrayPrototypeJoin: l, ArrayPrototypeMap: e, NumberIsInteger: r, NumberIsNaN: n, NumberMAX_SAFE_INTEGER: t, NumberMIN_SAFE_INTEGER: i, NumberParseInt: u, ObjectPrototypeHasOwnProperty: d, RegExpPrototypeExec: p, String: b, StringPrototypeToUpperCase: f, StringPrototypeTrim: y } = Me(), { hideStackFrames: m, codes: { ERR_SOCKET_BAD_PORT: S, ERR_INVALID_ARG_TYPE: h, ERR_INVALID_ARG_VALUE: _, ERR_OUT_OF_RANGE: I, ERR_UNKNOWN_SIGNAL: v } } = $e(), { normalizeEncoding: A } = qe(), { isAsyncFunction: E, isArrayBufferView: T } = qe().types, C = {};
  function O(q) {
    return q === (q | 0);
  }
  function U(q) {
    return q === q >>> 0;
  }
  var k = /^[0-7]+$/, $ = "must be a 32-bit unsigned integer or an octal string";
  function D(q, ge, ve) {
    if (typeof q > "u" && (q = ve), typeof q == "string") {
      if (p(k, q) === null) throw new _(ge, q, $);
      q = u(q, 8);
    }
    return Q(q, ge), q;
  }
  var B = m((q, ge, ve = i, se = t) => {
    if (typeof q != "number") throw new h(ge, "number", q);
    if (!r(q)) throw new I(ge, "an integer", q);
    if (q < ve || q > se) throw new I(ge, `>= ${ve} && <= ${se}`, q);
  }), ae = m((q, ge, ve = -2147483648, se = 2147483647) => {
    if (typeof q != "number") throw new h(ge, "number", q);
    if (!r(q)) throw new I(ge, "an integer", q);
    if (q < ve || q > se) throw new I(ge, `>= ${ve} && <= ${se}`, q);
  }), Q = m((q, ge, ve = !1) => {
    if (typeof q != "number") throw new h(ge, "number", q);
    if (!r(q)) throw new I(ge, "an integer", q);
    let se = ve ? 1 : 0, ke = 4294967295;
    if (q < se || q > ke) throw new I(ge, `>= ${se} && <= ${ke}`, q);
  });
  function V(q, ge) {
    if (typeof q != "string") throw new h(ge, "string", q);
  }
  function re(q, ge, ve = void 0, se) {
    if (typeof q != "number") throw new h(ge, "number", q);
    if (ve != null && q < ve || se != null && q > se || (ve != null || se != null) && n(q)) throw new I(ge, `${ve != null ? `>= ${ve}` : ""}${ve != null && se != null ? " && " : ""}${se != null ? `<= ${se}` : ""}`, q);
  }
  var F = m((q, ge, ve) => {
    if (!a(ve, q)) {
      let se = "must be one of: " + l(e(ve, (ke) => typeof ke == "string" ? `'${ke}'` : b(ke)), ", ");
      throw new _(ge, q, se);
    }
  });
  function Z(q, ge) {
    if (typeof q != "boolean") throw new h(ge, "boolean", q);
  }
  function R(q, ge, ve) {
    return q == null || !d(q, ge) ? ve : q[ge];
  }
  var J = m((q, ge, ve = null) => {
    let se = R(ve, "allowArray", !1), ke = R(ve, "allowFunction", !1);
    if (!R(ve, "nullable", !1) && q === null || !se && s(q) || typeof q != "object" && (!ke || typeof q != "function")) throw new h(ge, "Object", q);
  }), me = m((q, ge) => {
    if (q != null && typeof q != "object" && typeof q != "function") throw new h(ge, "a dictionary", q);
  }), te = m((q, ge, ve = 0) => {
    if (!s(q)) throw new h(ge, "Array", q);
    if (q.length < ve) {
      let se = `must be longer than ${ve}`;
      throw new _(ge, q, se);
    }
  });
  function we(q, ge) {
    te(q, ge);
    for (let ve = 0; ve < q.length; ve++) V(q[ve], `${ge}[${ve}]`);
  }
  function K(q, ge) {
    te(q, ge);
    for (let ve = 0; ve < q.length; ve++) Z(q[ve], `${ge}[${ve}]`);
  }
  function N(q, ge) {
    te(q, ge);
    for (let ve = 0; ve < q.length; ve++) {
      let se = q[ve], ke = `${ge}[${ve}]`;
      if (se == null) throw new h(ke, "AbortSignal", se);
      ye(se, ke);
    }
  }
  function ne(q, ge = "signal") {
    if (V(q, ge), C[q] === void 0) throw C[f(q)] !== void 0 ? new v(q + " (signals must use all capital letters)") : new v(q);
  }
  var z = m((q, ge = "buffer") => {
    if (!T(q)) throw new h(ge, ["Buffer", "TypedArray", "DataView"], q);
  });
  function G(q, ge) {
    let ve = A(ge), se = q.length;
    if (ve === "hex" && se % 2 !== 0) throw new _("encoding", ge, `is invalid for data of length ${se}`);
  }
  function Y(q, ge = "Port", ve = !0) {
    if (typeof q != "number" && typeof q != "string" || typeof q == "string" && y(q).length === 0 || +q !== +q >>> 0 || q > 65535 || q === 0 && !ve) throw new S(ge, q, ve);
    return q | 0;
  }
  var ye = m((q, ge) => {
    if (q !== void 0 && (q === null || typeof q != "object" || !("aborted" in q))) throw new h(ge, "AbortSignal", q);
  }), oe = m((q, ge) => {
    if (typeof q != "function") throw new h(ge, "Function", q);
  }), M = m((q, ge) => {
    if (typeof q != "function" || E(q)) throw new h(ge, "Function", q);
  }), W = m((q, ge) => {
    if (q !== void 0) throw new h(ge, "undefined", q);
  });
  function ee(q, ge, ve) {
    if (!a(ve, q)) throw new h(ge, `('${l(ve, "|")}')`, q);
  }
  var he = /^(?:<[^>]*>)(?:\s*;\s*[^;"\s]+(?:=(")?[^;"\s]*\1)?)*$/;
  function pe(q, ge) {
    if (typeof q > "u" || !p(he, q)) throw new _(ge, q, 'must be an array or string of format "</styles.css>; rel=preload; as=style"');
  }
  function be(q) {
    if (typeof q == "string") return pe(q, "hints"), q;
    if (s(q)) {
      let ge = q.length, ve = "";
      if (ge === 0) return ve;
      for (let se = 0; se < ge; se++) {
        let ke = q[se];
        pe(ke, "hints"), ve += ke, se !== ge - 1 && (ve += ", ");
      }
      return ve;
    }
    throw new _("hints", q, 'must be an array or string of format "</styles.css>; rel=preload; as=style"');
  }
  o.exports = { isInt32: O, isUint32: U, parseFileMode: D, validateArray: te, validateStringArray: we, validateBooleanArray: K, validateAbortSignalArray: N, validateBoolean: Z, validateBuffer: z, validateDictionary: me, validateEncoding: G, validateFunction: oe, validateInt32: ae, validateInteger: B, validateNumber: re, validateObject: J, validateOneOf: F, validatePlainFunction: M, validatePort: Y, validateSignalName: ne, validateString: V, validateUint32: Q, validateUndefined: W, validateUnion: ee, validateAbortSignal: ye, validateLinkHeaderValue: be };
}), It = de((g, o) => {
  le(), ce(), ue();
  var s = o.exports = {}, a, l;
  function e() {
    throw new Error("setTimeout has not been defined");
  }
  function r() {
    throw new Error("clearTimeout has not been defined");
  }
  (function() {
    try {
      typeof setTimeout == "function" ? a = setTimeout : a = e;
    } catch {
      a = e;
    }
    try {
      typeof clearTimeout == "function" ? l = clearTimeout : l = r;
    } catch {
      l = r;
    }
  })();
  function n(S) {
    if (a === setTimeout) return setTimeout(S, 0);
    if ((a === e || !a) && setTimeout) return a = setTimeout, setTimeout(S, 0);
    try {
      return a(S, 0);
    } catch {
      try {
        return a.call(null, S, 0);
      } catch {
        return a.call(this, S, 0);
      }
    }
  }
  function t(S) {
    if (l === clearTimeout) return clearTimeout(S);
    if ((l === r || !l) && clearTimeout) return l = clearTimeout, clearTimeout(S);
    try {
      return l(S);
    } catch {
      try {
        return l.call(null, S);
      } catch {
        return l.call(this, S);
      }
    }
  }
  var i = [], u = !1, d, p = -1;
  function b() {
    !u || !d || (u = !1, d.length ? i = d.concat(i) : p = -1, i.length && f());
  }
  function f() {
    if (!u) {
      var S = n(b);
      u = !0;
      for (var h = i.length; h; ) {
        for (d = i, i = []; ++p < h; ) d && d[p].run();
        p = -1, h = i.length;
      }
      d = null, u = !1, t(S);
    }
  }
  s.nextTick = function(S) {
    var h = new Array(arguments.length - 1);
    if (arguments.length > 1) for (var _ = 1; _ < arguments.length; _++) h[_ - 1] = arguments[_];
    i.push(new y(S, h)), i.length === 1 && !u && n(f);
  };
  function y(S, h) {
    this.fun = S, this.array = h;
  }
  y.prototype.run = function() {
    this.fun.apply(null, this.array);
  }, s.title = "browser", s.browser = !0, s.env = {}, s.argv = [], s.version = "", s.versions = {};
  function m() {
  }
  s.on = m, s.addListener = m, s.once = m, s.off = m, s.removeListener = m, s.removeAllListeners = m, s.emit = m, s.prependListener = m, s.prependOnceListener = m, s.listeners = function(S) {
    return [];
  }, s.binding = function(S) {
    throw new Error("process.binding is not supported");
  }, s.cwd = function() {
    return "/";
  }, s.chdir = function(S) {
    throw new Error("process.chdir is not supported");
  }, s.umask = function() {
    return 0;
  };
}), lt = de((g, o) => {
  le(), ce(), ue();
  var { SymbolAsyncIterator: s, SymbolIterator: a, SymbolFor: l } = Me(), e = l("nodejs.stream.destroyed"), r = l("nodejs.stream.errored"), n = l("nodejs.stream.readable"), t = l("nodejs.stream.writable"), i = l("nodejs.stream.disturbed"), u = l("nodejs.webstream.isClosedPromise"), d = l("nodejs.webstream.controllerErrorFunction");
  function p(R, J = !1) {
    var me;
    return !!(R && typeof R.pipe == "function" && typeof R.on == "function" && (!J || typeof R.pause == "function" && typeof R.resume == "function") && (!R._writableState || ((me = R._readableState) === null || me === void 0 ? void 0 : me.readable) !== !1) && (!R._writableState || R._readableState));
  }
  function b(R) {
    var J;
    return !!(R && typeof R.write == "function" && typeof R.on == "function" && (!R._readableState || ((J = R._writableState) === null || J === void 0 ? void 0 : J.writable) !== !1));
  }
  function f(R) {
    return !!(R && typeof R.pipe == "function" && R._readableState && typeof R.on == "function" && typeof R.write == "function");
  }
  function y(R) {
    return R && (R._readableState || R._writableState || typeof R.write == "function" && typeof R.on == "function" || typeof R.pipe == "function" && typeof R.on == "function");
  }
  function m(R) {
    return !!(R && !y(R) && typeof R.pipeThrough == "function" && typeof R.getReader == "function" && typeof R.cancel == "function");
  }
  function S(R) {
    return !!(R && !y(R) && typeof R.getWriter == "function" && typeof R.abort == "function");
  }
  function h(R) {
    return !!(R && !y(R) && typeof R.readable == "object" && typeof R.writable == "object");
  }
  function _(R) {
    return m(R) || S(R) || h(R);
  }
  function I(R, J) {
    return R == null ? !1 : J === !0 ? typeof R[s] == "function" : J === !1 ? typeof R[a] == "function" : typeof R[s] == "function" || typeof R[a] == "function";
  }
  function v(R) {
    if (!y(R)) return null;
    let J = R._writableState, me = R._readableState, te = J || me;
    return !!(R.destroyed || R[e] || te != null && te.destroyed);
  }
  function A(R) {
    if (!b(R)) return null;
    if (R.writableEnded === !0) return !0;
    let J = R._writableState;
    return J != null && J.errored ? !1 : typeof J?.ended != "boolean" ? null : J.ended;
  }
  function E(R, J) {
    if (!b(R)) return null;
    if (R.writableFinished === !0) return !0;
    let me = R._writableState;
    return me != null && me.errored ? !1 : typeof me?.finished != "boolean" ? null : !!(me.finished || J === !1 && me.ended === !0 && me.length === 0);
  }
  function T(R) {
    if (!p(R)) return null;
    if (R.readableEnded === !0) return !0;
    let J = R._readableState;
    return !J || J.errored ? !1 : typeof J?.ended != "boolean" ? null : J.ended;
  }
  function C(R, J) {
    if (!p(R)) return null;
    let me = R._readableState;
    return me != null && me.errored ? !1 : typeof me?.endEmitted != "boolean" ? null : !!(me.endEmitted || J === !1 && me.ended === !0 && me.length === 0);
  }
  function O(R) {
    return R && R[n] != null ? R[n] : typeof R?.readable != "boolean" ? null : v(R) ? !1 : p(R) && R.readable && !C(R);
  }
  function U(R) {
    return R && R[t] != null ? R[t] : typeof R?.writable != "boolean" ? null : v(R) ? !1 : b(R) && R.writable && !A(R);
  }
  function k(R, J) {
    return y(R) ? v(R) ? !0 : !(J?.readable !== !1 && O(R) || J?.writable !== !1 && U(R)) : null;
  }
  function $(R) {
    var J, me;
    return y(R) ? R.writableErrored ? R.writableErrored : (J = (me = R._writableState) === null || me === void 0 ? void 0 : me.errored) !== null && J !== void 0 ? J : null : null;
  }
  function D(R) {
    var J, me;
    return y(R) ? R.readableErrored ? R.readableErrored : (J = (me = R._readableState) === null || me === void 0 ? void 0 : me.errored) !== null && J !== void 0 ? J : null : null;
  }
  function B(R) {
    if (!y(R)) return null;
    if (typeof R.closed == "boolean") return R.closed;
    let J = R._writableState, me = R._readableState;
    return typeof J?.closed == "boolean" || typeof me?.closed == "boolean" ? J?.closed || me?.closed : typeof R._closed == "boolean" && ae(R) ? R._closed : null;
  }
  function ae(R) {
    return typeof R._closed == "boolean" && typeof R._defaultKeepAlive == "boolean" && typeof R._removedConnection == "boolean" && typeof R._removedContLen == "boolean";
  }
  function Q(R) {
    return typeof R._sent100 == "boolean" && ae(R);
  }
  function V(R) {
    var J;
    return typeof R._consuming == "boolean" && typeof R._dumped == "boolean" && ((J = R.req) === null || J === void 0 ? void 0 : J.upgradeOrConnect) === void 0;
  }
  function re(R) {
    if (!y(R)) return null;
    let J = R._writableState, me = R._readableState, te = J || me;
    return !te && Q(R) || !!(te && te.autoDestroy && te.emitClose && te.closed === !1);
  }
  function F(R) {
    var J;
    return !!(R && ((J = R[i]) !== null && J !== void 0 ? J : R.readableDidRead || R.readableAborted));
  }
  function Z(R) {
    var J, me, te, we, K, N, ne, z, G, Y;
    return !!(R && ((J = (me = (te = (we = (K = (N = R[r]) !== null && N !== void 0 ? N : R.readableErrored) !== null && K !== void 0 ? K : R.writableErrored) !== null && we !== void 0 ? we : (ne = R._readableState) === null || ne === void 0 ? void 0 : ne.errorEmitted) !== null && te !== void 0 ? te : (z = R._writableState) === null || z === void 0 ? void 0 : z.errorEmitted) !== null && me !== void 0 ? me : (G = R._readableState) === null || G === void 0 ? void 0 : G.errored) !== null && J !== void 0 ? J : !((Y = R._writableState) === null || Y === void 0) && Y.errored));
  }
  o.exports = { isDestroyed: v, kIsDestroyed: e, isDisturbed: F, kIsDisturbed: i, isErrored: Z, kIsErrored: r, isReadable: O, kIsReadable: n, kIsClosedPromise: u, kControllerErrorFunction: d, kIsWritable: t, isClosed: B, isDuplexNodeStream: f, isFinished: k, isIterable: I, isReadableNodeStream: p, isReadableStream: m, isReadableEnded: T, isReadableFinished: C, isReadableErrored: D, isNodeStream: y, isWebStream: _, isWritable: U, isWritableNodeStream: b, isWritableStream: S, isWritableEnded: A, isWritableFinished: E, isWritableErrored: $, isServerRequest: V, isServerResponse: Q, willEmitClose: re, isTransformStream: h };
}), mt = de((g, o) => {
  le(), ce(), ue();
  var s = It(), { AbortError: a, codes: l } = $e(), { ERR_INVALID_ARG_TYPE: e, ERR_STREAM_PREMATURE_CLOSE: r } = l, { kEmptyObject: n, once: t } = qe(), { validateAbortSignal: i, validateFunction: u, validateObject: d, validateBoolean: p } = Gt(), { Promise: b, PromisePrototypeThen: f, SymbolDispose: y } = Me(), { isClosed: m, isReadable: S, isReadableNodeStream: h, isReadableStream: _, isReadableFinished: I, isReadableErrored: v, isWritable: A, isWritableNodeStream: E, isWritableStream: T, isWritableFinished: C, isWritableErrored: O, isNodeStream: U, willEmitClose: k, kIsClosedPromise: $ } = lt(), D;
  function B(F) {
    return F.setHeader && typeof F.abort == "function";
  }
  var ae = () => {
  };
  function Q(F, Z, R) {
    var J, me;
    if (arguments.length === 2 ? (R = Z, Z = n) : Z == null ? Z = n : d(Z, "options"), u(R, "callback"), i(Z.signal, "options.signal"), R = t(R), _(F) || T(F)) return V(F, Z, R);
    if (!U(F)) throw new e("stream", ["ReadableStream", "WritableStream", "Stream"], F);
    let te = (J = Z.readable) !== null && J !== void 0 ? J : h(F), we = (me = Z.writable) !== null && me !== void 0 ? me : E(F), K = F._writableState, N = F._readableState, ne = () => {
      F.writable || Y();
    }, z = k(F) && h(F) === te && E(F) === we, G = C(F, !1), Y = () => {
      G = !0, F.destroyed && (z = !1), !(z && (!F.readable || te)) && (!te || ye) && R.call(F);
    }, ye = I(F, !1), oe = () => {
      ye = !0, F.destroyed && (z = !1), !(z && (!F.writable || we)) && (!we || G) && R.call(F);
    }, M = (q) => {
      R.call(F, q);
    }, W = m(F), ee = () => {
      W = !0;
      let q = O(F) || v(F);
      if (q && typeof q != "boolean") return R.call(F, q);
      if (te && !ye && h(F, !0) && !I(F, !1)) return R.call(F, new r());
      if (we && !G && !C(F, !1)) return R.call(F, new r());
      R.call(F);
    }, he = () => {
      W = !0;
      let q = O(F) || v(F);
      if (q && typeof q != "boolean") return R.call(F, q);
      R.call(F);
    }, pe = () => {
      F.req.on("finish", Y);
    };
    B(F) ? (F.on("complete", Y), z || F.on("abort", ee), F.req ? pe() : F.on("request", pe)) : we && !K && (F.on("end", ne), F.on("close", ne)), !z && typeof F.aborted == "boolean" && F.on("aborted", ee), F.on("end", oe), F.on("finish", Y), Z.error !== !1 && F.on("error", M), F.on("close", ee), W ? s.nextTick(ee) : K != null && K.errorEmitted || N != null && N.errorEmitted ? z || s.nextTick(he) : (!te && (!z || S(F)) && (G || A(F) === !1) || !we && (!z || A(F)) && (ye || S(F) === !1) || N && F.req && F.aborted) && s.nextTick(he);
    let be = () => {
      R = ae, F.removeListener("aborted", ee), F.removeListener("complete", Y), F.removeListener("abort", ee), F.removeListener("request", pe), F.req && F.req.removeListener("finish", Y), F.removeListener("end", ne), F.removeListener("close", ne), F.removeListener("finish", Y), F.removeListener("end", oe), F.removeListener("error", M), F.removeListener("close", ee);
    };
    if (Z.signal && !W) {
      let q = () => {
        let ge = R;
        be(), ge.call(F, new a(void 0, { cause: Z.signal.reason }));
      };
      if (Z.signal.aborted) s.nextTick(q);
      else {
        D = D || qe().addAbortListener;
        let ge = D(Z.signal, q), ve = R;
        R = t((...se) => {
          ge[y](), ve.apply(F, se);
        });
      }
    }
    return be;
  }
  function V(F, Z, R) {
    let J = !1, me = ae;
    if (Z.signal) if (me = () => {
      J = !0, R.call(F, new a(void 0, { cause: Z.signal.reason }));
    }, Z.signal.aborted) s.nextTick(me);
    else {
      D = D || qe().addAbortListener;
      let we = D(Z.signal, me), K = R;
      R = t((...N) => {
        we[y](), K.apply(F, N);
      });
    }
    let te = (...we) => {
      J || s.nextTick(() => R.apply(F, we));
    };
    return f(F[$].promise, te, te), ae;
  }
  function re(F, Z) {
    var R;
    let J = !1;
    return Z === null && (Z = n), (R = Z) !== null && R !== void 0 && R.cleanup && (p(Z.cleanup, "cleanup"), J = Z.cleanup), new b((me, te) => {
      let we = Q(F, Z, (K) => {
        J && we(), K ? te(K) : me();
      });
    });
  }
  o.exports = Q, o.exports.finished = re;
}), Mt = de((g, o) => {
  le(), ce(), ue();
  var s = It(), { aggregateTwoErrors: a, codes: { ERR_MULTIPLE_CALLBACK: l }, AbortError: e } = $e(), { Symbol: r } = Me(), { kIsDestroyed: n, isDestroyed: t, isFinished: i, isServerRequest: u } = lt(), d = r("kDestroy"), p = r("kConstruct");
  function b(k, $, D) {
    k && (k.stack, $ && !$.errored && ($.errored = k), D && !D.errored && (D.errored = k));
  }
  function f(k, $) {
    let D = this._readableState, B = this._writableState, ae = B || D;
    return B != null && B.destroyed || D != null && D.destroyed ? (typeof $ == "function" && $(), this) : (b(k, B, D), B && (B.destroyed = !0), D && (D.destroyed = !0), ae.constructed ? y(this, k, $) : this.once(d, function(Q) {
      y(this, a(Q, k), $);
    }), this);
  }
  function y(k, $, D) {
    let B = !1;
    function ae(Q) {
      if (B) return;
      B = !0;
      let V = k._readableState, re = k._writableState;
      b(Q, re, V), re && (re.closed = !0), V && (V.closed = !0), typeof D == "function" && D(Q), Q ? s.nextTick(m, k, Q) : s.nextTick(S, k);
    }
    try {
      k._destroy($ || null, ae);
    } catch (Q) {
      ae(Q);
    }
  }
  function m(k, $) {
    h(k, $), S(k);
  }
  function S(k) {
    let $ = k._readableState, D = k._writableState;
    D && (D.closeEmitted = !0), $ && ($.closeEmitted = !0), (D != null && D.emitClose || $ != null && $.emitClose) && k.emit("close");
  }
  function h(k, $) {
    let D = k._readableState, B = k._writableState;
    B != null && B.errorEmitted || D != null && D.errorEmitted || (B && (B.errorEmitted = !0), D && (D.errorEmitted = !0), k.emit("error", $));
  }
  function _() {
    let k = this._readableState, $ = this._writableState;
    k && (k.constructed = !0, k.closed = !1, k.closeEmitted = !1, k.destroyed = !1, k.errored = null, k.errorEmitted = !1, k.reading = !1, k.ended = k.readable === !1, k.endEmitted = k.readable === !1), $ && ($.constructed = !0, $.destroyed = !1, $.closed = !1, $.closeEmitted = !1, $.errored = null, $.errorEmitted = !1, $.finalCalled = !1, $.prefinished = !1, $.ended = $.writable === !1, $.ending = $.writable === !1, $.finished = $.writable === !1);
  }
  function I(k, $, D) {
    let B = k._readableState, ae = k._writableState;
    if (ae != null && ae.destroyed || B != null && B.destroyed) return this;
    B != null && B.autoDestroy || ae != null && ae.autoDestroy ? k.destroy($) : $ && ($.stack, ae && !ae.errored && (ae.errored = $), B && !B.errored && (B.errored = $), D ? s.nextTick(h, k, $) : h(k, $));
  }
  function v(k, $) {
    if (typeof k._construct != "function") return;
    let D = k._readableState, B = k._writableState;
    D && (D.constructed = !1), B && (B.constructed = !1), k.once(p, $), !(k.listenerCount(p) > 1) && s.nextTick(A, k);
  }
  function A(k) {
    let $ = !1;
    function D(B) {
      if ($) {
        I(k, B ?? new l());
        return;
      }
      $ = !0;
      let ae = k._readableState, Q = k._writableState, V = Q || ae;
      ae && (ae.constructed = !0), Q && (Q.constructed = !0), V.destroyed ? k.emit(d, B) : B ? I(k, B, !0) : s.nextTick(E, k);
    }
    try {
      k._construct((B) => {
        s.nextTick(D, B);
      });
    } catch (B) {
      s.nextTick(D, B);
    }
  }
  function E(k) {
    k.emit(p);
  }
  function T(k) {
    return k?.setHeader && typeof k.abort == "function";
  }
  function C(k) {
    k.emit("close");
  }
  function O(k, $) {
    k.emit("error", $), s.nextTick(C, k);
  }
  function U(k, $) {
    !k || t(k) || (!$ && !i(k) && ($ = new e()), u(k) ? (k.socket = null, k.destroy($)) : T(k) ? k.abort() : T(k.req) ? k.req.abort() : typeof k.destroy == "function" ? k.destroy($) : typeof k.close == "function" ? k.close() : $ ? s.nextTick(O, k, $) : s.nextTick(C, k), k.destroyed || (k[n] = !0));
  }
  o.exports = { construct: v, destroyer: U, destroy: f, undestroy: _, errorOrDestroy: I };
}), Di = de((g, o) => {
  le(), ce(), ue();
  var { ArrayIsArray: s, ObjectSetPrototypeOf: a } = Me(), { EventEmitter: l } = (At(), Oe(yt));
  function e(n) {
    l.call(this, n);
  }
  a(e.prototype, l.prototype), a(e, l), e.prototype.pipe = function(n, t) {
    let i = this;
    function u(S) {
      n.writable && n.write(S) === !1 && i.pause && i.pause();
    }
    i.on("data", u);
    function d() {
      i.readable && i.resume && i.resume();
    }
    n.on("drain", d), !n._isStdio && (!t || t.end !== !1) && (i.on("end", b), i.on("close", f));
    let p = !1;
    function b() {
      p || (p = !0, n.end());
    }
    function f() {
      p || (p = !0, typeof n.destroy == "function" && n.destroy());
    }
    function y(S) {
      m(), l.listenerCount(this, "error") === 0 && this.emit("error", S);
    }
    r(i, "error", y), r(n, "error", y);
    function m() {
      i.removeListener("data", u), n.removeListener("drain", d), i.removeListener("end", b), i.removeListener("close", f), i.removeListener("error", y), n.removeListener("error", y), i.removeListener("end", m), i.removeListener("close", m), n.removeListener("close", m);
    }
    return i.on("end", m), i.on("close", m), n.on("close", m), n.emit("pipe", i), n;
  };
  function r(n, t, i) {
    if (typeof n.prependListener == "function") return n.prependListener(t, i);
    !n._events || !n._events[t] ? n.on(t, i) : s(n._events[t]) ? n._events[t].unshift(i) : n._events[t] = [i, n._events[t]];
  }
  o.exports = { Stream: e, prependListener: r };
}), Tr = de((g, o) => {
  le(), ce(), ue();
  var { SymbolDispose: s } = Me(), { AbortError: a, codes: l } = $e(), { isNodeStream: e, isWebStream: r, kControllerErrorFunction: n } = lt(), t = mt(), { ERR_INVALID_ARG_TYPE: i } = l, u, d = (p, b) => {
    if (typeof p != "object" || !("aborted" in p)) throw new i(b, "AbortSignal", p);
  };
  o.exports.addAbortSignal = function(p, b) {
    if (d(p, "signal"), !e(b) && !r(b)) throw new i("stream", ["ReadableStream", "WritableStream", "Stream"], b);
    return o.exports.addAbortSignalNoValidate(p, b);
  }, o.exports.addAbortSignalNoValidate = function(p, b) {
    if (typeof p != "object" || !("aborted" in p)) return b;
    let f = e(b) ? () => {
      b.destroy(new a(void 0, { cause: p.reason }));
    } : () => {
      b[n](new a(void 0, { cause: p.reason }));
    };
    if (p.aborted) f();
    else {
      u = u || qe().addAbortListener;
      let y = u(p, f);
      t(b, y[s]);
    }
    return b;
  };
}), Za = de((g, o) => {
  le(), ce(), ue();
  var { StringPrototypeSlice: s, SymbolIterator: a, TypedArrayPrototypeSet: l, Uint8Array: e } = Me(), { Buffer: r } = (Be(), Oe(Ne)), { inspect: n } = qe();
  o.exports = class {
    constructor() {
      this.head = null, this.tail = null, this.length = 0;
    }
    push(t) {
      let i = { data: t, next: null };
      this.length > 0 ? this.tail.next = i : this.head = i, this.tail = i, ++this.length;
    }
    unshift(t) {
      let i = { data: t, next: this.head };
      this.length === 0 && (this.tail = i), this.head = i, ++this.length;
    }
    shift() {
      if (this.length === 0) return;
      let t = this.head.data;
      return this.length === 1 ? this.head = this.tail = null : this.head = this.head.next, --this.length, t;
    }
    clear() {
      this.head = this.tail = null, this.length = 0;
    }
    join(t) {
      if (this.length === 0) return "";
      let i = this.head, u = "" + i.data;
      for (; (i = i.next) !== null; ) u += t + i.data;
      return u;
    }
    concat(t) {
      if (this.length === 0) return r.alloc(0);
      let i = r.allocUnsafe(t >>> 0), u = this.head, d = 0;
      for (; u; ) l(i, u.data, d), d += u.data.length, u = u.next;
      return i;
    }
    consume(t, i) {
      let u = this.head.data;
      if (t < u.length) {
        let d = u.slice(0, t);
        return this.head.data = u.slice(t), d;
      }
      return t === u.length ? this.shift() : i ? this._getString(t) : this._getBuffer(t);
    }
    first() {
      return this.head.data;
    }
    *[a]() {
      for (let t = this.head; t; t = t.next) yield t.data;
    }
    _getString(t) {
      let i = "", u = this.head, d = 0;
      do {
        let p = u.data;
        if (t > p.length) i += p, t -= p.length;
        else {
          t === p.length ? (i += p, ++d, u.next ? this.head = u.next : this.head = this.tail = null) : (i += s(p, 0, t), this.head = u, u.data = s(p, t));
          break;
        }
        ++d;
      } while ((u = u.next) !== null);
      return this.length -= d, i;
    }
    _getBuffer(t) {
      let i = r.allocUnsafe(t), u = t, d = this.head, p = 0;
      do {
        let b = d.data;
        if (t > b.length) l(i, b, u - t), t -= b.length;
        else {
          t === b.length ? (l(i, b, u - t), ++p, d.next ? this.head = d.next : this.head = this.tail = null) : (l(i, new e(b.buffer, b.byteOffset, t), u - t), this.head = d, d.data = b.slice(t));
          break;
        }
        ++p;
      } while ((d = d.next) !== null);
      return this.length -= p, i;
    }
    [/* @__PURE__ */ Symbol.for("nodejs.util.inspect.custom")](t, i) {
      return n(this, { ...i, depth: 0, customInspect: !1 });
    }
  };
}), kr = de((g, o) => {
  le(), ce(), ue();
  var { MathFloor: s, NumberIsInteger: a } = Me(), { validateInteger: l } = Gt(), { ERR_INVALID_ARG_VALUE: e } = $e().codes, r = 16 * 1024, n = 16;
  function t(p, b, f) {
    return p.highWaterMark != null ? p.highWaterMark : b ? p[f] : null;
  }
  function i(p) {
    return p ? n : r;
  }
  function u(p, b) {
    l(b, "value", 0), p ? n = b : r = b;
  }
  function d(p, b, f, y) {
    let m = t(b, y, f);
    if (m != null) {
      if (!a(m) || m < 0) {
        let S = y ? `options.${f}` : "options.highWaterMark";
        throw new e(S, m);
      }
      return s(m);
    }
    return i(p.objectMode);
  }
  o.exports = { getHighWaterMark: d, getDefaultHighWaterMark: i, setDefaultHighWaterMark: u };
}), el = de((g, o) => {
  le(), ce(), ue();
  var s = (Be(), Oe(Ne)), a = s.Buffer;
  function l(r, n) {
    for (var t in r) n[t] = r[t];
  }
  a.from && a.alloc && a.allocUnsafe && a.allocUnsafeSlow ? o.exports = s : (l(s, g), g.Buffer = e);
  function e(r, n, t) {
    return a(r, n, t);
  }
  e.prototype = Object.create(a.prototype), l(a, e), e.from = function(r, n, t) {
    if (typeof r == "number") throw new TypeError("Argument must not be a number");
    return a(r, n, t);
  }, e.alloc = function(r, n, t) {
    if (typeof r != "number") throw new TypeError("Argument must be a number");
    var i = a(r);
    return n !== void 0 ? typeof t == "string" ? i.fill(n, t) : i.fill(n) : i.fill(0), i;
  }, e.allocUnsafe = function(r) {
    if (typeof r != "number") throw new TypeError("Argument must be a number");
    return a(r);
  }, e.allocUnsafeSlow = function(r) {
    if (typeof r != "number") throw new TypeError("Argument must be a number");
    return s.SlowBuffer(r);
  };
}), tl = de((g) => {
  le(), ce(), ue();
  var o = el().Buffer, s = o.isEncoding || function(h) {
    switch (h = "" + h, h && h.toLowerCase()) {
      case "hex":
      case "utf8":
      case "utf-8":
      case "ascii":
      case "binary":
      case "base64":
      case "ucs2":
      case "ucs-2":
      case "utf16le":
      case "utf-16le":
      case "raw":
        return !0;
      default:
        return !1;
    }
  };
  function a(h) {
    if (!h) return "utf8";
    for (var _; ; ) switch (h) {
      case "utf8":
      case "utf-8":
        return "utf8";
      case "ucs2":
      case "ucs-2":
      case "utf16le":
      case "utf-16le":
        return "utf16le";
      case "latin1":
      case "binary":
        return "latin1";
      case "base64":
      case "ascii":
      case "hex":
        return h;
      default:
        if (_) return;
        h = ("" + h).toLowerCase(), _ = !0;
    }
  }
  function l(h) {
    var _ = a(h);
    if (typeof _ != "string" && (o.isEncoding === s || !s(h))) throw new Error("Unknown encoding: " + h);
    return _ || h;
  }
  g.StringDecoder = e;
  function e(h) {
    this.encoding = l(h);
    var _;
    switch (this.encoding) {
      case "utf16le":
        this.text = p, this.end = b, _ = 4;
        break;
      case "utf8":
        this.fillLast = i, _ = 4;
        break;
      case "base64":
        this.text = f, this.end = y, _ = 3;
        break;
      default:
        this.write = m, this.end = S;
        return;
    }
    this.lastNeed = 0, this.lastTotal = 0, this.lastChar = o.allocUnsafe(_);
  }
  e.prototype.write = function(h) {
    if (h.length === 0) return "";
    var _, I;
    if (this.lastNeed) {
      if (_ = this.fillLast(h), _ === void 0) return "";
      I = this.lastNeed, this.lastNeed = 0;
    } else I = 0;
    return I < h.length ? _ ? _ + this.text(h, I) : this.text(h, I) : _ || "";
  }, e.prototype.end = d, e.prototype.text = u, e.prototype.fillLast = function(h) {
    if (this.lastNeed <= h.length) return h.copy(this.lastChar, this.lastTotal - this.lastNeed, 0, this.lastNeed), this.lastChar.toString(this.encoding, 0, this.lastTotal);
    h.copy(this.lastChar, this.lastTotal - this.lastNeed, 0, h.length), this.lastNeed -= h.length;
  };
  function r(h) {
    return h <= 127 ? 0 : h >> 5 === 6 ? 2 : h >> 4 === 14 ? 3 : h >> 3 === 30 ? 4 : h >> 6 === 2 ? -1 : -2;
  }
  function n(h, _, I) {
    var v = _.length - 1;
    if (v < I) return 0;
    var A = r(_[v]);
    return A >= 0 ? (A > 0 && (h.lastNeed = A - 1), A) : --v < I || A === -2 ? 0 : (A = r(_[v]), A >= 0 ? (A > 0 && (h.lastNeed = A - 2), A) : --v < I || A === -2 ? 0 : (A = r(_[v]), A >= 0 ? (A > 0 && (A === 2 ? A = 0 : h.lastNeed = A - 3), A) : 0));
  }
  function t(h, _, I) {
    if ((_[0] & 192) !== 128) return h.lastNeed = 0, "�";
    if (h.lastNeed > 1 && _.length > 1) {
      if ((_[1] & 192) !== 128) return h.lastNeed = 1, "�";
      if (h.lastNeed > 2 && _.length > 2 && (_[2] & 192) !== 128) return h.lastNeed = 2, "�";
    }
  }
  function i(h) {
    var _ = this.lastTotal - this.lastNeed, I = t(this, h);
    if (I !== void 0) return I;
    if (this.lastNeed <= h.length) return h.copy(this.lastChar, _, 0, this.lastNeed), this.lastChar.toString(this.encoding, 0, this.lastTotal);
    h.copy(this.lastChar, _, 0, h.length), this.lastNeed -= h.length;
  }
  function u(h, _) {
    var I = n(this, h, _);
    if (!this.lastNeed) return h.toString("utf8", _);
    this.lastTotal = I;
    var v = h.length - (I - this.lastNeed);
    return h.copy(this.lastChar, 0, v), h.toString("utf8", _, v);
  }
  function d(h) {
    var _ = h && h.length ? this.write(h) : "";
    return this.lastNeed ? _ + "�" : _;
  }
  function p(h, _) {
    if ((h.length - _) % 2 === 0) {
      var I = h.toString("utf16le", _);
      if (I) {
        var v = I.charCodeAt(I.length - 1);
        if (v >= 55296 && v <= 56319) return this.lastNeed = 2, this.lastTotal = 4, this.lastChar[0] = h[h.length - 2], this.lastChar[1] = h[h.length - 1], I.slice(0, -1);
      }
      return I;
    }
    return this.lastNeed = 1, this.lastTotal = 2, this.lastChar[0] = h[h.length - 1], h.toString("utf16le", _, h.length - 1);
  }
  function b(h) {
    var _ = h && h.length ? this.write(h) : "";
    if (this.lastNeed) {
      var I = this.lastTotal - this.lastNeed;
      return _ + this.lastChar.toString("utf16le", 0, I);
    }
    return _;
  }
  function f(h, _) {
    var I = (h.length - _) % 3;
    return I === 0 ? h.toString("base64", _) : (this.lastNeed = 3 - I, this.lastTotal = 3, I === 1 ? this.lastChar[0] = h[h.length - 1] : (this.lastChar[0] = h[h.length - 2], this.lastChar[1] = h[h.length - 1]), h.toString("base64", _, h.length - I));
  }
  function y(h) {
    var _ = h && h.length ? this.write(h) : "";
    return this.lastNeed ? _ + this.lastChar.toString("base64", 0, 3 - this.lastNeed) : _;
  }
  function m(h) {
    return h.toString(this.encoding);
  }
  function S(h) {
    return h && h.length ? this.write(h) : "";
  }
}), xs = de((g, o) => {
  le(), ce(), ue();
  var s = It(), { PromisePrototypeThen: a, SymbolAsyncIterator: l, SymbolIterator: e } = Me(), { Buffer: r } = (Be(), Oe(Ne)), { ERR_INVALID_ARG_TYPE: n, ERR_STREAM_NULL_VALUES: t } = $e().codes;
  function i(u, d, p) {
    let b;
    if (typeof d == "string" || d instanceof r) return new u({ objectMode: !0, ...p, read() {
      this.push(d), this.push(null);
    } });
    let f;
    if (d && d[l]) f = !0, b = d[l]();
    else if (d && d[e]) f = !1, b = d[e]();
    else throw new n("iterable", ["Iterable"], d);
    let y = new u({ objectMode: !0, highWaterMark: 1, ...p }), m = !1;
    y._read = function() {
      m || (m = !0, h());
    }, y._destroy = function(_, I) {
      a(S(_), () => s.nextTick(I, _), (v) => s.nextTick(I, v || _));
    };
    async function S(_) {
      let I = _ != null, v = typeof b.throw == "function";
      if (I && v) {
        let { value: A, done: E } = await b.throw(_);
        if (await A, E) return;
      }
      if (typeof b.return == "function") {
        let { value: A } = await b.return();
        await A;
      }
    }
    async function h() {
      for (; ; ) {
        try {
          let { value: _, done: I } = f ? await b.next() : b.next();
          if (I) y.push(null);
          else {
            let v = _ && typeof _.then == "function" ? await _ : _;
            if (v === null) throw m = !1, new t();
            if (y.push(v)) continue;
            m = !1;
          }
        } catch (_) {
          y.destroy(_);
        }
        break;
      }
    }
    return y;
  }
  o.exports = i;
}), Pr = de((g, o) => {
  le(), ce(), ue();
  var s = It(), { ArrayPrototypeIndexOf: a, NumberIsInteger: l, NumberIsNaN: e, NumberParseInt: r, ObjectDefineProperties: n, ObjectKeys: t, ObjectSetPrototypeOf: i, Promise: u, SafeSet: d, SymbolAsyncDispose: p, SymbolAsyncIterator: b, Symbol: f } = Me();
  o.exports = se, se.ReadableState = ve;
  var { EventEmitter: y } = (At(), Oe(yt)), { Stream: m, prependListener: S } = Di(), { Buffer: h } = (Be(), Oe(Ne)), { addAbortSignal: _ } = Tr(), I = mt(), v = qe().debuglog("stream", (P) => {
    v = P;
  }), A = Za(), E = Mt(), { getHighWaterMark: T, getDefaultHighWaterMark: C } = kr(), { aggregateTwoErrors: O, codes: { ERR_INVALID_ARG_TYPE: U, ERR_METHOD_NOT_IMPLEMENTED: k, ERR_OUT_OF_RANGE: $, ERR_STREAM_PUSH_AFTER_EOF: D, ERR_STREAM_UNSHIFT_AFTER_END_EVENT: B }, AbortError: ae } = $e(), { validateObject: Q } = Gt(), V = f("kPaused"), { StringDecoder: re } = tl(), F = xs();
  i(se.prototype, m.prototype), i(se, m);
  var Z = () => {
  }, { errorOrDestroy: R } = E, J = 1, me = 2, te = 4, we = 8, K = 16, N = 32, ne = 64, z = 128, G = 256, Y = 512, ye = 1024, oe = 2048, M = 4096, W = 8192, ee = 16384, he = 32768, pe = 65536, be = 1 << 17, q = 1 << 18;
  function ge(P) {
    return { enumerable: !1, get() {
      return (this.state & P) !== 0;
    }, set(j) {
      j ? this.state |= P : this.state &= ~P;
    } };
  }
  n(ve.prototype, { objectMode: ge(J), ended: ge(me), endEmitted: ge(te), reading: ge(we), constructed: ge(K), sync: ge(N), needReadable: ge(ne), emittedReadable: ge(z), readableListening: ge(G), resumeScheduled: ge(Y), errorEmitted: ge(ye), emitClose: ge(oe), autoDestroy: ge(M), destroyed: ge(W), closed: ge(ee), closeEmitted: ge(he), multiAwaitDrain: ge(pe), readingMore: ge(be), dataEmitted: ge(q) });
  function ve(P, j, _e) {
    typeof _e != "boolean" && (_e = j instanceof st()), this.state = oe | M | K | N, P && P.objectMode && (this.state |= J), _e && P && P.readableObjectMode && (this.state |= J), this.highWaterMark = P ? T(this, P, "readableHighWaterMark", _e) : C(!1), this.buffer = new A(), this.length = 0, this.pipes = [], this.flowing = null, this[V] = null, P && P.emitClose === !1 && (this.state &= ~oe), P && P.autoDestroy === !1 && (this.state &= ~M), this.errored = null, this.defaultEncoding = P && P.defaultEncoding || "utf8", this.awaitDrainWriters = null, this.decoder = null, this.encoding = null, P && P.encoding && (this.decoder = new re(P.encoding), this.encoding = P.encoding);
  }
  function se(P) {
    if (!(this instanceof se)) return new se(P);
    let j = this instanceof st();
    this._readableState = new ve(P, this, j), P && (typeof P.read == "function" && (this._read = P.read), typeof P.destroy == "function" && (this._destroy = P.destroy), typeof P.construct == "function" && (this._construct = P.construct), P.signal && !j && _(P.signal, this)), m.call(this, P), E.construct(this, () => {
      this._readableState.needReadable && H(this, this._readableState);
    });
  }
  se.prototype.destroy = E.destroy, se.prototype._undestroy = E.undestroy, se.prototype._destroy = function(P, j) {
    j(P);
  }, se.prototype[y.captureRejectionSymbol] = function(P) {
    this.destroy(P);
  }, se.prototype[p] = function() {
    let P;
    return this.destroyed || (P = this.readableEnded ? null : new ae(), this.destroy(P)), new u((j, _e) => I(this, (Ee) => Ee && Ee !== P ? _e(Ee) : j(null)));
  }, se.prototype.push = function(P, j) {
    return ke(this, P, j, !1);
  }, se.prototype.unshift = function(P, j) {
    return ke(this, P, j, !0);
  };
  function ke(P, j, _e, Ee) {
    v("readableAddChunk", j);
    let Ae = P._readableState, je;
    if ((Ae.state & J) === 0 && (typeof j == "string" ? (_e = _e || Ae.defaultEncoding, Ae.encoding !== _e && (Ee && Ae.encoding ? j = h.from(j, _e).toString(Ae.encoding) : (j = h.from(j, _e), _e = ""))) : j instanceof h ? _e = "" : m._isUint8Array(j) ? (j = m._uint8ArrayToBuffer(j), _e = "") : j != null && (je = new U("chunk", ["string", "Buffer", "Uint8Array"], j))), je) R(P, je);
    else if (j === null) Ae.state &= ~we, X(P, Ae);
    else if ((Ae.state & J) !== 0 || j && j.length > 0) if (Ee) if ((Ae.state & te) !== 0) R(P, new B());
    else {
      if (Ae.destroyed || Ae.errored) return !1;
      c(P, Ae, j, !0);
    }
    else if (Ae.ended) R(P, new D());
    else {
      if (Ae.destroyed || Ae.errored) return !1;
      Ae.state &= ~we, Ae.decoder && !_e ? (j = Ae.decoder.write(j), Ae.objectMode || j.length !== 0 ? c(P, Ae, j, !1) : H(P, Ae)) : c(P, Ae, j, !1);
    }
    else Ee || (Ae.state &= ~we, H(P, Ae));
    return !Ae.ended && (Ae.length < Ae.highWaterMark || Ae.length === 0);
  }
  function c(P, j, _e, Ee) {
    j.flowing && j.length === 0 && !j.sync && P.listenerCount("data") > 0 ? ((j.state & pe) !== 0 ? j.awaitDrainWriters.clear() : j.awaitDrainWriters = null, j.dataEmitted = !0, P.emit("data", _e)) : (j.length += j.objectMode ? 1 : _e.length, Ee ? j.buffer.unshift(_e) : j.buffer.push(_e), (j.state & ne) !== 0 && fe(P)), H(P, j);
  }
  se.prototype.isPaused = function() {
    let P = this._readableState;
    return P[V] === !0 || P.flowing === !1;
  }, se.prototype.setEncoding = function(P) {
    let j = new re(P);
    this._readableState.decoder = j, this._readableState.encoding = this._readableState.decoder.encoding;
    let _e = this._readableState.buffer, Ee = "";
    for (let Ae of _e) Ee += j.write(Ae);
    return _e.clear(), Ee !== "" && _e.push(Ee), this._readableState.length = Ee.length, this;
  };
  var w = 1073741824;
  function x(P) {
    if (P > w) throw new $("size", "<= 1GiB", P);
    return P--, P |= P >>> 1, P |= P >>> 2, P |= P >>> 4, P |= P >>> 8, P |= P >>> 16, P++, P;
  }
  function L(P, j) {
    return P <= 0 || j.length === 0 && j.ended ? 0 : (j.state & J) !== 0 ? 1 : e(P) ? j.flowing && j.length ? j.buffer.first().length : j.length : P <= j.length ? P : j.ended ? j.length : 0;
  }
  se.prototype.read = function(P) {
    v("read", P), P === void 0 ? P = NaN : l(P) || (P = r(P, 10));
    let j = this._readableState, _e = P;
    if (P > j.highWaterMark && (j.highWaterMark = x(P)), P !== 0 && (j.state &= ~z), P === 0 && j.needReadable && ((j.highWaterMark !== 0 ? j.length >= j.highWaterMark : j.length > 0) || j.ended)) return v("read: emitReadable", j.length, j.ended), j.length === 0 && j.ended ? Ye(this) : fe(this), null;
    if (P = L(P, j), P === 0 && j.ended) return j.length === 0 && Ye(this), null;
    let Ee = (j.state & ne) !== 0;
    if (v("need readable", Ee), (j.length === 0 || j.length - P < j.highWaterMark) && (Ee = !0, v("length less than watermark", Ee)), j.ended || j.reading || j.destroyed || j.errored || !j.constructed) Ee = !1, v("reading, ended or constructing", Ee);
    else if (Ee) {
      v("do read"), j.state |= we | N, j.length === 0 && (j.state |= ne);
      try {
        this._read(j.highWaterMark);
      } catch (je) {
        R(this, je);
      }
      j.state &= ~N, j.reading || (P = L(_e, j));
    }
    let Ae;
    return P > 0 ? Ae = Tt(P, j) : Ae = null, Ae === null ? (j.needReadable = j.length <= j.highWaterMark, P = 0) : (j.length -= P, j.multiAwaitDrain ? j.awaitDrainWriters.clear() : j.awaitDrainWriters = null), j.length === 0 && (j.ended || (j.needReadable = !0), _e !== P && j.ended && Ye(this)), Ae !== null && !j.errorEmitted && !j.closeEmitted && (j.dataEmitted = !0, this.emit("data", Ae)), Ae;
  };
  function X(P, j) {
    if (v("onEofChunk"), !j.ended) {
      if (j.decoder) {
        let _e = j.decoder.end();
        _e && _e.length && (j.buffer.push(_e), j.length += j.objectMode ? 1 : _e.length);
      }
      j.ended = !0, j.sync ? fe(P) : (j.needReadable = !1, j.emittedReadable = !0, Se(P));
    }
  }
  function fe(P) {
    let j = P._readableState;
    v("emitReadable", j.needReadable, j.emittedReadable), j.needReadable = !1, j.emittedReadable || (v("emitReadable", j.flowing), j.emittedReadable = !0, s.nextTick(Se, P));
  }
  function Se(P) {
    let j = P._readableState;
    v("emitReadable_", j.destroyed, j.length, j.ended), !j.destroyed && !j.errored && (j.length || j.ended) && (P.emit("readable"), j.emittedReadable = !1), j.needReadable = !j.flowing && !j.ended && j.length <= j.highWaterMark, Ge(P);
  }
  function H(P, j) {
    !j.readingMore && j.constructed && (j.readingMore = !0, s.nextTick(ie, P, j));
  }
  function ie(P, j) {
    for (; !j.reading && !j.ended && (j.length < j.highWaterMark || j.flowing && j.length === 0); ) {
      let _e = j.length;
      if (v("maybeReadMore read 0"), P.read(0), _e === j.length) break;
    }
    j.readingMore = !1;
  }
  se.prototype._read = function(P) {
    throw new k("_read()");
  }, se.prototype.pipe = function(P, j) {
    let _e = this, Ee = this._readableState;
    Ee.pipes.length === 1 && (Ee.multiAwaitDrain || (Ee.multiAwaitDrain = !0, Ee.awaitDrainWriters = new d(Ee.awaitDrainWriters ? [Ee.awaitDrainWriters] : []))), Ee.pipes.push(P), v("pipe count=%d opts=%j", Ee.pipes.length, j);
    let Ae = (!j || j.end !== !1) && P !== s.stdout && P !== s.stderr ? We : vt;
    Ee.endEmitted ? s.nextTick(Ae) : _e.once("end", Ae), P.on("unpipe", je);
    function je(Xe, tt) {
      v("onunpipe"), Xe === _e && tt && tt.hasUnpiped === !1 && (tt.hasUnpiped = !0, Ut());
    }
    function We() {
      v("onend"), P.end();
    }
    let Ve, Lt = !1;
    function Ut() {
      v("cleanup"), P.removeListener("close", Je), P.removeListener("finish", ft), Ve && P.removeListener("drain", Ve), P.removeListener("error", bt), P.removeListener("unpipe", je), _e.removeListener("end", We), _e.removeListener("end", vt), _e.removeListener("data", Jt), Lt = !0, Ve && Ee.awaitDrainWriters && (!P._writableState || P._writableState.needDrain) && Ve();
    }
    function Dt() {
      Lt || (Ee.pipes.length === 1 && Ee.pipes[0] === P ? (v("false write response, pause", 0), Ee.awaitDrainWriters = P, Ee.multiAwaitDrain = !1) : Ee.pipes.length > 1 && Ee.pipes.includes(P) && (v("false write response, pause", Ee.awaitDrainWriters.size), Ee.awaitDrainWriters.add(P)), _e.pause()), Ve || (Ve = Ie(_e, P), P.on("drain", Ve));
    }
    _e.on("data", Jt);
    function Jt(Xe) {
      v("ondata");
      let tt = P.write(Xe);
      v("dest.write", tt), tt === !1 && Dt();
    }
    function bt(Xe) {
      if (v("onerror", Xe), vt(), P.removeListener("error", bt), P.listenerCount("error") === 0) {
        let tt = P._writableState || P._readableState;
        tt && !tt.errorEmitted ? R(P, Xe) : P.emit("error", Xe);
      }
    }
    S(P, "error", bt);
    function Je() {
      P.removeListener("finish", ft), vt();
    }
    P.once("close", Je);
    function ft() {
      v("onfinish"), P.removeListener("close", Je), vt();
    }
    P.once("finish", ft);
    function vt() {
      v("unpipe"), _e.unpipe(P);
    }
    return P.emit("pipe", _e), P.writableNeedDrain === !0 ? Dt() : Ee.flowing || (v("pipe resume"), _e.resume()), P;
  };
  function Ie(P, j) {
    return function() {
      let _e = P._readableState;
      _e.awaitDrainWriters === j ? (v("pipeOnDrain", 1), _e.awaitDrainWriters = null) : _e.multiAwaitDrain && (v("pipeOnDrain", _e.awaitDrainWriters.size), _e.awaitDrainWriters.delete(j)), (!_e.awaitDrainWriters || _e.awaitDrainWriters.size === 0) && P.listenerCount("data") && P.resume();
    };
  }
  se.prototype.unpipe = function(P) {
    let j = this._readableState, _e = { hasUnpiped: !1 };
    if (j.pipes.length === 0) return this;
    if (!P) {
      let Ae = j.pipes;
      j.pipes = [], this.pause();
      for (let je = 0; je < Ae.length; je++) Ae[je].emit("unpipe", this, { hasUnpiped: !1 });
      return this;
    }
    let Ee = a(j.pipes, P);
    return Ee === -1 ? this : (j.pipes.splice(Ee, 1), j.pipes.length === 0 && this.pause(), P.emit("unpipe", this, _e), this);
  }, se.prototype.on = function(P, j) {
    let _e = m.prototype.on.call(this, P, j), Ee = this._readableState;
    return P === "data" ? (Ee.readableListening = this.listenerCount("readable") > 0, Ee.flowing !== !1 && this.resume()) : P === "readable" && !Ee.endEmitted && !Ee.readableListening && (Ee.readableListening = Ee.needReadable = !0, Ee.flowing = !1, Ee.emittedReadable = !1, v("on readable", Ee.length, Ee.reading), Ee.length ? fe(this) : Ee.reading || s.nextTick(Te, this)), _e;
  }, se.prototype.addListener = se.prototype.on, se.prototype.removeListener = function(P, j) {
    let _e = m.prototype.removeListener.call(this, P, j);
    return P === "readable" && s.nextTick(xe, this), _e;
  }, se.prototype.off = se.prototype.removeListener, se.prototype.removeAllListeners = function(P) {
    let j = m.prototype.removeAllListeners.apply(this, arguments);
    return (P === "readable" || P === void 0) && s.nextTick(xe, this), j;
  };
  function xe(P) {
    let j = P._readableState;
    j.readableListening = P.listenerCount("readable") > 0, j.resumeScheduled && j[V] === !1 ? j.flowing = !0 : P.listenerCount("data") > 0 ? P.resume() : j.readableListening || (j.flowing = null);
  }
  function Te(P) {
    v("readable nexttick read 0"), P.read(0);
  }
  se.prototype.resume = function() {
    let P = this._readableState;
    return P.flowing || (v("resume"), P.flowing = !P.readableListening, Pe(this, P)), P[V] = !1, this;
  };
  function Pe(P, j) {
    j.resumeScheduled || (j.resumeScheduled = !0, s.nextTick(Ke, P, j));
  }
  function Ke(P, j) {
    v("resume", j.reading), j.reading || P.read(0), j.resumeScheduled = !1, P.emit("resume"), Ge(P), j.flowing && !j.reading && P.read(0);
  }
  se.prototype.pause = function() {
    return v("call pause flowing=%j", this._readableState.flowing), this._readableState.flowing !== !1 && (v("pause"), this._readableState.flowing = !1, this.emit("pause")), this._readableState[V] = !0, this;
  };
  function Ge(P) {
    let j = P._readableState;
    for (v("flow", j.flowing); j.flowing && P.read() !== null; ) ;
  }
  se.prototype.wrap = function(P) {
    let j = !1;
    P.on("data", (Ee) => {
      !this.push(Ee) && P.pause && (j = !0, P.pause());
    }), P.on("end", () => {
      this.push(null);
    }), P.on("error", (Ee) => {
      R(this, Ee);
    }), P.on("close", () => {
      this.destroy();
    }), P.on("destroy", () => {
      this.destroy();
    }), this._read = () => {
      j && P.resume && (j = !1, P.resume());
    };
    let _e = t(P);
    for (let Ee = 1; Ee < _e.length; Ee++) {
      let Ae = _e[Ee];
      this[Ae] === void 0 && typeof P[Ae] == "function" && (this[Ae] = P[Ae].bind(P));
    }
    return this;
  }, se.prototype[b] = function() {
    return Le(this);
  }, se.prototype.iterator = function(P) {
    return P !== void 0 && Q(P, "options"), Le(this, P);
  };
  function Le(P, j) {
    typeof P.read != "function" && (P = se.wrap(P, { objectMode: !0 }));
    let _e = Qe(P, j);
    return _e.stream = P, _e;
  }
  async function* Qe(P, j) {
    let _e = Z;
    function Ee(We) {
      this === P ? (_e(), _e = Z) : _e = We;
    }
    P.on("readable", Ee);
    let Ae, je = I(P, { writable: !1 }, (We) => {
      Ae = We ? O(Ae, We) : null, _e(), _e = Z;
    });
    try {
      for (; ; ) {
        let We = P.destroyed ? null : P.read();
        if (We !== null) yield We;
        else {
          if (Ae) throw Ae;
          if (Ae === null) return;
          await new u(Ee);
        }
      }
    } catch (We) {
      throw Ae = O(Ae, We), Ae;
    } finally {
      (Ae || j?.destroyOnReturn !== !1) && (Ae === void 0 || P._readableState.autoDestroy) ? E.destroyer(P, null) : (P.off("readable", Ee), je());
    }
  }
  n(se.prototype, { readable: { __proto__: null, get() {
    let P = this._readableState;
    return !!P && P.readable !== !1 && !P.destroyed && !P.errorEmitted && !P.endEmitted;
  }, set(P) {
    this._readableState && (this._readableState.readable = !!P);
  } }, readableDidRead: { __proto__: null, enumerable: !1, get: function() {
    return this._readableState.dataEmitted;
  } }, readableAborted: { __proto__: null, enumerable: !1, get: function() {
    return !!(this._readableState.readable !== !1 && (this._readableState.destroyed || this._readableState.errored) && !this._readableState.endEmitted);
  } }, readableHighWaterMark: { __proto__: null, enumerable: !1, get: function() {
    return this._readableState.highWaterMark;
  } }, readableBuffer: { __proto__: null, enumerable: !1, get: function() {
    return this._readableState && this._readableState.buffer;
  } }, readableFlowing: { __proto__: null, enumerable: !1, get: function() {
    return this._readableState.flowing;
  }, set: function(P) {
    this._readableState && (this._readableState.flowing = P);
  } }, readableLength: { __proto__: null, enumerable: !1, get() {
    return this._readableState.length;
  } }, readableObjectMode: { __proto__: null, enumerable: !1, get() {
    return this._readableState ? this._readableState.objectMode : !1;
  } }, readableEncoding: { __proto__: null, enumerable: !1, get() {
    return this._readableState ? this._readableState.encoding : null;
  } }, errored: { __proto__: null, enumerable: !1, get() {
    return this._readableState ? this._readableState.errored : null;
  } }, closed: { __proto__: null, get() {
    return this._readableState ? this._readableState.closed : !1;
  } }, destroyed: { __proto__: null, enumerable: !1, get() {
    return this._readableState ? this._readableState.destroyed : !1;
  }, set(P) {
    this._readableState && (this._readableState.destroyed = P);
  } }, readableEnded: { __proto__: null, enumerable: !1, get() {
    return this._readableState ? this._readableState.endEmitted : !1;
  } } }), n(ve.prototype, { pipesCount: { __proto__: null, get() {
    return this.pipes.length;
  } }, paused: { __proto__: null, get() {
    return this[V] !== !1;
  }, set(P) {
    this[V] = !!P;
  } } }), se._fromList = Tt;
  function Tt(P, j) {
    if (j.length === 0) return null;
    let _e;
    return j.objectMode ? _e = j.buffer.shift() : !P || P >= j.length ? (j.decoder ? _e = j.buffer.join("") : j.buffer.length === 1 ? _e = j.buffer.first() : _e = j.buffer.concat(j.length), j.buffer.clear()) : _e = j.buffer.consume(P, j.decoder), _e;
  }
  function Ye(P) {
    let j = P._readableState;
    v("endReadable", j.endEmitted), j.endEmitted || (j.ended = !0, s.nextTick(He, j, P));
  }
  function He(P, j) {
    if (v("endReadableNT", P.endEmitted, P.length), !P.errored && !P.closeEmitted && !P.endEmitted && P.length === 0) {
      if (P.endEmitted = !0, j.emit("end"), j.writable && j.allowHalfOpen === !1) s.nextTick(Yt, j);
      else if (P.autoDestroy) {
        let _e = j._writableState;
        (!_e || _e.autoDestroy && (_e.finished || _e.writable === !1)) && j.destroy();
      }
    }
  }
  function Yt(P) {
    P.writable && !P.writableEnded && !P.destroyed && P.end();
  }
  se.from = function(P, j) {
    return F(se, P, j);
  };
  var kt;
  function Bt() {
    return kt === void 0 && (kt = {}), kt;
  }
  se.fromWeb = function(P, j) {
    return Bt().newStreamReadableFromReadableStream(P, j);
  }, se.toWeb = function(P, j) {
    return Bt().newReadableStreamFromStreamReadable(P, j);
  }, se.wrap = function(P, j) {
    var _e, Ee;
    return new se({ objectMode: (_e = (Ee = P.readableObjectMode) !== null && Ee !== void 0 ? Ee : P.objectMode) !== null && _e !== void 0 ? _e : !0, ...j, destroy(Ae, je) {
      E.destroyer(P, Ae), je(Ae);
    } }).wrap(P);
  };
}), Fi = de((g, o) => {
  le(), ce(), ue();
  var s = It(), { ArrayPrototypeSlice: a, Error: l, FunctionPrototypeSymbolHasInstance: e, ObjectDefineProperty: r, ObjectDefineProperties: n, ObjectSetPrototypeOf: t, StringPrototypeToLowerCase: i, Symbol: u, SymbolHasInstance: d } = Me();
  o.exports = Q, Q.WritableState = B;
  var { EventEmitter: p } = (At(), Oe(yt)), b = Di().Stream, { Buffer: f } = (Be(), Oe(Ne)), y = Mt(), { addAbortSignal: m } = Tr(), { getHighWaterMark: S, getDefaultHighWaterMark: h } = kr(), { ERR_INVALID_ARG_TYPE: _, ERR_METHOD_NOT_IMPLEMENTED: I, ERR_MULTIPLE_CALLBACK: v, ERR_STREAM_CANNOT_PIPE: A, ERR_STREAM_DESTROYED: E, ERR_STREAM_ALREADY_FINISHED: T, ERR_STREAM_NULL_VALUES: C, ERR_STREAM_WRITE_AFTER_END: O, ERR_UNKNOWN_ENCODING: U } = $e().codes, { errorOrDestroy: k } = y;
  t(Q.prototype, b.prototype), t(Q, b);
  function $() {
  }
  var D = u("kOnFinished");
  function B(M, W, ee) {
    typeof ee != "boolean" && (ee = W instanceof st()), this.objectMode = !!(M && M.objectMode), ee && (this.objectMode = this.objectMode || !!(M && M.writableObjectMode)), this.highWaterMark = M ? S(this, M, "writableHighWaterMark", ee) : h(!1), this.finalCalled = !1, this.needDrain = !1, this.ending = !1, this.ended = !1, this.finished = !1, this.destroyed = !1;
    let he = !!(M && M.decodeStrings === !1);
    this.decodeStrings = !he, this.defaultEncoding = M && M.defaultEncoding || "utf8", this.length = 0, this.writing = !1, this.corked = 0, this.sync = !0, this.bufferProcessing = !1, this.onwrite = R.bind(void 0, W), this.writecb = null, this.writelen = 0, this.afterWriteTickInfo = null, ae(this), this.pendingcb = 0, this.constructed = !0, this.prefinished = !1, this.errorEmitted = !1, this.emitClose = !M || M.emitClose !== !1, this.autoDestroy = !M || M.autoDestroy !== !1, this.errored = null, this.closed = !1, this.closeEmitted = !1, this[D] = [];
  }
  function ae(M) {
    M.buffered = [], M.bufferedIndex = 0, M.allBuffers = !0, M.allNoop = !0;
  }
  B.prototype.getBuffer = function() {
    return a(this.buffered, this.bufferedIndex);
  }, r(B.prototype, "bufferedRequestCount", { __proto__: null, get() {
    return this.buffered.length - this.bufferedIndex;
  } });
  function Q(M) {
    let W = this instanceof st();
    if (!W && !e(Q, this)) return new Q(M);
    this._writableState = new B(M, this, W), M && (typeof M.write == "function" && (this._write = M.write), typeof M.writev == "function" && (this._writev = M.writev), typeof M.destroy == "function" && (this._destroy = M.destroy), typeof M.final == "function" && (this._final = M.final), typeof M.construct == "function" && (this._construct = M.construct), M.signal && m(M.signal, this)), b.call(this, M), y.construct(this, () => {
      let ee = this._writableState;
      ee.writing || we(this, ee), z(this, ee);
    });
  }
  r(Q, d, { __proto__: null, value: function(M) {
    return e(this, M) ? !0 : this !== Q ? !1 : M && M._writableState instanceof B;
  } }), Q.prototype.pipe = function() {
    k(this, new A());
  };
  function V(M, W, ee, he) {
    let pe = M._writableState;
    if (typeof ee == "function") he = ee, ee = pe.defaultEncoding;
    else {
      if (!ee) ee = pe.defaultEncoding;
      else if (ee !== "buffer" && !f.isEncoding(ee)) throw new U(ee);
      typeof he != "function" && (he = $);
    }
    if (W === null) throw new C();
    if (!pe.objectMode) if (typeof W == "string") pe.decodeStrings !== !1 && (W = f.from(W, ee), ee = "buffer");
    else if (W instanceof f) ee = "buffer";
    else if (b._isUint8Array(W)) W = b._uint8ArrayToBuffer(W), ee = "buffer";
    else throw new _("chunk", ["string", "Buffer", "Uint8Array"], W);
    let be;
    return pe.ending ? be = new O() : pe.destroyed && (be = new E("write")), be ? (s.nextTick(he, be), k(M, be, !0), be) : (pe.pendingcb++, re(M, pe, W, ee, he));
  }
  Q.prototype.write = function(M, W, ee) {
    return V(this, M, W, ee) === !0;
  }, Q.prototype.cork = function() {
    this._writableState.corked++;
  }, Q.prototype.uncork = function() {
    let M = this._writableState;
    M.corked && (M.corked--, M.writing || we(this, M));
  }, Q.prototype.setDefaultEncoding = function(M) {
    if (typeof M == "string" && (M = i(M)), !f.isEncoding(M)) throw new U(M);
    return this._writableState.defaultEncoding = M, this;
  };
  function re(M, W, ee, he, pe) {
    let be = W.objectMode ? 1 : ee.length;
    W.length += be;
    let q = W.length < W.highWaterMark;
    return q || (W.needDrain = !0), W.writing || W.corked || W.errored || !W.constructed ? (W.buffered.push({ chunk: ee, encoding: he, callback: pe }), W.allBuffers && he !== "buffer" && (W.allBuffers = !1), W.allNoop && pe !== $ && (W.allNoop = !1)) : (W.writelen = be, W.writecb = pe, W.writing = !0, W.sync = !0, M._write(ee, he, W.onwrite), W.sync = !1), q && !W.errored && !W.destroyed;
  }
  function F(M, W, ee, he, pe, be, q) {
    W.writelen = he, W.writecb = q, W.writing = !0, W.sync = !0, W.destroyed ? W.onwrite(new E("write")) : ee ? M._writev(pe, W.onwrite) : M._write(pe, be, W.onwrite), W.sync = !1;
  }
  function Z(M, W, ee, he) {
    --W.pendingcb, he(ee), te(W), k(M, ee);
  }
  function R(M, W) {
    let ee = M._writableState, he = ee.sync, pe = ee.writecb;
    if (typeof pe != "function") {
      k(M, new v());
      return;
    }
    ee.writing = !1, ee.writecb = null, ee.length -= ee.writelen, ee.writelen = 0, W ? (W.stack, ee.errored || (ee.errored = W), M._readableState && !M._readableState.errored && (M._readableState.errored = W), he ? s.nextTick(Z, M, ee, W, pe) : Z(M, ee, W, pe)) : (ee.buffered.length > ee.bufferedIndex && we(M, ee), he ? ee.afterWriteTickInfo !== null && ee.afterWriteTickInfo.cb === pe ? ee.afterWriteTickInfo.count++ : (ee.afterWriteTickInfo = { count: 1, cb: pe, stream: M, state: ee }, s.nextTick(J, ee.afterWriteTickInfo)) : me(M, ee, 1, pe));
  }
  function J({ stream: M, state: W, count: ee, cb: he }) {
    return W.afterWriteTickInfo = null, me(M, W, ee, he);
  }
  function me(M, W, ee, he) {
    for (!W.ending && !M.destroyed && W.length === 0 && W.needDrain && (W.needDrain = !1, M.emit("drain")); ee-- > 0; ) W.pendingcb--, he();
    W.destroyed && te(W), z(M, W);
  }
  function te(M) {
    if (M.writing) return;
    for (let pe = M.bufferedIndex; pe < M.buffered.length; ++pe) {
      var W;
      let { chunk: be, callback: q } = M.buffered[pe], ge = M.objectMode ? 1 : be.length;
      M.length -= ge, q((W = M.errored) !== null && W !== void 0 ? W : new E("write"));
    }
    let ee = M[D].splice(0);
    for (let pe = 0; pe < ee.length; pe++) {
      var he;
      ee[pe]((he = M.errored) !== null && he !== void 0 ? he : new E("end"));
    }
    ae(M);
  }
  function we(M, W) {
    if (W.corked || W.bufferProcessing || W.destroyed || !W.constructed) return;
    let { buffered: ee, bufferedIndex: he, objectMode: pe } = W, be = ee.length - he;
    if (!be) return;
    let q = he;
    if (W.bufferProcessing = !0, be > 1 && M._writev) {
      W.pendingcb -= be - 1;
      let ge = W.allNoop ? $ : (se) => {
        for (let ke = q; ke < ee.length; ++ke) ee[ke].callback(se);
      }, ve = W.allNoop && q === 0 ? ee : a(ee, q);
      ve.allBuffers = W.allBuffers, F(M, W, !0, W.length, ve, "", ge), ae(W);
    } else {
      do {
        let { chunk: ge, encoding: ve, callback: se } = ee[q];
        ee[q++] = null;
        let ke = pe ? 1 : ge.length;
        F(M, W, !1, ke, ge, ve, se);
      } while (q < ee.length && !W.writing);
      q === ee.length ? ae(W) : q > 256 ? (ee.splice(0, q), W.bufferedIndex = 0) : W.bufferedIndex = q;
    }
    W.bufferProcessing = !1;
  }
  Q.prototype._write = function(M, W, ee) {
    if (this._writev) this._writev([{ chunk: M, encoding: W }], ee);
    else throw new I("_write()");
  }, Q.prototype._writev = null, Q.prototype.end = function(M, W, ee) {
    let he = this._writableState;
    typeof M == "function" ? (ee = M, M = null, W = null) : typeof W == "function" && (ee = W, W = null);
    let pe;
    if (M != null) {
      let be = V(this, M, W);
      be instanceof l && (pe = be);
    }
    return he.corked && (he.corked = 1, this.uncork()), pe || (!he.errored && !he.ending ? (he.ending = !0, z(this, he, !0), he.ended = !0) : he.finished ? pe = new T("end") : he.destroyed && (pe = new E("end"))), typeof ee == "function" && (pe || he.finished ? s.nextTick(ee, pe) : he[D].push(ee)), this;
  };
  function K(M) {
    return M.ending && !M.destroyed && M.constructed && M.length === 0 && !M.errored && M.buffered.length === 0 && !M.finished && !M.writing && !M.errorEmitted && !M.closeEmitted;
  }
  function N(M, W) {
    let ee = !1;
    function he(pe) {
      if (ee) {
        k(M, pe ?? v());
        return;
      }
      if (ee = !0, W.pendingcb--, pe) {
        let be = W[D].splice(0);
        for (let q = 0; q < be.length; q++) be[q](pe);
        k(M, pe, W.sync);
      } else K(W) && (W.prefinished = !0, M.emit("prefinish"), W.pendingcb++, s.nextTick(G, M, W));
    }
    W.sync = !0, W.pendingcb++;
    try {
      M._final(he);
    } catch (pe) {
      he(pe);
    }
    W.sync = !1;
  }
  function ne(M, W) {
    !W.prefinished && !W.finalCalled && (typeof M._final == "function" && !W.destroyed ? (W.finalCalled = !0, N(M, W)) : (W.prefinished = !0, M.emit("prefinish")));
  }
  function z(M, W, ee) {
    K(W) && (ne(M, W), W.pendingcb === 0 && (ee ? (W.pendingcb++, s.nextTick((he, pe) => {
      K(pe) ? G(he, pe) : pe.pendingcb--;
    }, M, W)) : K(W) && (W.pendingcb++, G(M, W))));
  }
  function G(M, W) {
    W.pendingcb--, W.finished = !0;
    let ee = W[D].splice(0);
    for (let he = 0; he < ee.length; he++) ee[he]();
    if (M.emit("finish"), W.autoDestroy) {
      let he = M._readableState;
      (!he || he.autoDestroy && (he.endEmitted || he.readable === !1)) && M.destroy();
    }
  }
  n(Q.prototype, { closed: { __proto__: null, get() {
    return this._writableState ? this._writableState.closed : !1;
  } }, destroyed: { __proto__: null, get() {
    return this._writableState ? this._writableState.destroyed : !1;
  }, set(M) {
    this._writableState && (this._writableState.destroyed = M);
  } }, writable: { __proto__: null, get() {
    let M = this._writableState;
    return !!M && M.writable !== !1 && !M.destroyed && !M.errored && !M.ending && !M.ended;
  }, set(M) {
    this._writableState && (this._writableState.writable = !!M);
  } }, writableFinished: { __proto__: null, get() {
    return this._writableState ? this._writableState.finished : !1;
  } }, writableObjectMode: { __proto__: null, get() {
    return this._writableState ? this._writableState.objectMode : !1;
  } }, writableBuffer: { __proto__: null, get() {
    return this._writableState && this._writableState.getBuffer();
  } }, writableEnded: { __proto__: null, get() {
    return this._writableState ? this._writableState.ending : !1;
  } }, writableNeedDrain: { __proto__: null, get() {
    let M = this._writableState;
    return M ? !M.destroyed && !M.ending && M.needDrain : !1;
  } }, writableHighWaterMark: { __proto__: null, get() {
    return this._writableState && this._writableState.highWaterMark;
  } }, writableCorked: { __proto__: null, get() {
    return this._writableState ? this._writableState.corked : 0;
  } }, writableLength: { __proto__: null, get() {
    return this._writableState && this._writableState.length;
  } }, errored: { __proto__: null, enumerable: !1, get() {
    return this._writableState ? this._writableState.errored : null;
  } }, writableAborted: { __proto__: null, enumerable: !1, get: function() {
    return !!(this._writableState.writable !== !1 && (this._writableState.destroyed || this._writableState.errored) && !this._writableState.finished);
  } } });
  var Y = y.destroy;
  Q.prototype.destroy = function(M, W) {
    let ee = this._writableState;
    return !ee.destroyed && (ee.bufferedIndex < ee.buffered.length || ee[D].length) && s.nextTick(te, ee), Y.call(this, M, W), this;
  }, Q.prototype._undestroy = y.undestroy, Q.prototype._destroy = function(M, W) {
    W(M);
  }, Q.prototype[p.captureRejectionSymbol] = function(M) {
    this.destroy(M);
  };
  var ye;
  function oe() {
    return ye === void 0 && (ye = {}), ye;
  }
  Q.fromWeb = function(M, W) {
    return oe().newStreamWritableFromWritableStream(M, W);
  }, Q.toWeb = function(M) {
    return oe().newWritableStreamFromStreamWritable(M);
  };
}), rl = de((g, o) => {
  le(), ce(), ue();
  var s = It(), a = (Be(), Oe(Ne)), { isReadable: l, isWritable: e, isIterable: r, isNodeStream: n, isReadableNodeStream: t, isWritableNodeStream: i, isDuplexNodeStream: u, isReadableStream: d, isWritableStream: p } = lt(), b = mt(), { AbortError: f, codes: { ERR_INVALID_ARG_TYPE: y, ERR_INVALID_RETURN_VALUE: m } } = $e(), { destroyer: S } = Mt(), h = st(), _ = Pr(), I = Fi(), { createDeferredPromise: v } = qe(), A = xs(), E = globalThis.Blob || a.Blob, T = typeof E < "u" ? function(D) {
    return D instanceof E;
  } : function(D) {
    return !1;
  }, C = globalThis.AbortController || Kt().AbortController, { FunctionPrototypeCall: O } = Me(), U = class extends h {
    constructor(D) {
      super(D), D?.readable === !1 && (this._readableState.readable = !1, this._readableState.ended = !0, this._readableState.endEmitted = !0), D?.writable === !1 && (this._writableState.writable = !1, this._writableState.ending = !0, this._writableState.ended = !0, this._writableState.finished = !0);
    }
  };
  o.exports = function D(B, ae) {
    if (u(B)) return B;
    if (t(B)) return $({ readable: B });
    if (i(B)) return $({ writable: B });
    if (n(B)) return $({ writable: !1, readable: !1 });
    if (d(B)) return $({ readable: _.fromWeb(B) });
    if (p(B)) return $({ writable: I.fromWeb(B) });
    if (typeof B == "function") {
      let { value: V, write: re, final: F, destroy: Z } = k(B);
      if (r(V)) return A(U, V, { objectMode: !0, write: re, final: F, destroy: Z });
      let R = V?.then;
      if (typeof R == "function") {
        let J, me = O(R, V, (te) => {
          if (te != null) throw new m("nully", "body", te);
        }, (te) => {
          S(J, te);
        });
        return J = new U({ objectMode: !0, readable: !1, write: re, final(te) {
          F(async () => {
            try {
              await me, s.nextTick(te, null);
            } catch (we) {
              s.nextTick(te, we);
            }
          });
        }, destroy: Z });
      }
      throw new m("Iterable, AsyncIterable or AsyncFunction", ae, V);
    }
    if (T(B)) return D(B.arrayBuffer());
    if (r(B)) return A(U, B, { objectMode: !0, writable: !1 });
    if (d(B?.readable) && p(B?.writable)) return U.fromWeb(B);
    if (typeof B?.writable == "object" || typeof B?.readable == "object") {
      let V = B != null && B.readable ? t(B?.readable) ? B?.readable : D(B.readable) : void 0, re = B != null && B.writable ? i(B?.writable) ? B?.writable : D(B.writable) : void 0;
      return $({ readable: V, writable: re });
    }
    let Q = B?.then;
    if (typeof Q == "function") {
      let V;
      return O(Q, B, (re) => {
        re != null && V.push(re), V.push(null);
      }, (re) => {
        S(V, re);
      }), V = new U({ objectMode: !0, writable: !1, read() {
      } });
    }
    throw new y(ae, ["Blob", "ReadableStream", "WritableStream", "Stream", "Iterable", "AsyncIterable", "Function", "{ readable, writable } pair", "Promise"], B);
  };
  function k(D) {
    let { promise: B, resolve: ae } = v(), Q = new C(), V = Q.signal;
    return { value: D((async function* () {
      for (; ; ) {
        let re = B;
        B = null;
        let { chunk: F, done: Z, cb: R } = await re;
        if (s.nextTick(R), Z) return;
        if (V.aborted) throw new f(void 0, { cause: V.reason });
        ({ promise: B, resolve: ae } = v()), yield F;
      }
    })(), { signal: V }), write(re, F, Z) {
      let R = ae;
      ae = null, R({ chunk: re, done: !1, cb: Z });
    }, final(re) {
      let F = ae;
      ae = null, F({ done: !0, cb: re });
    }, destroy(re, F) {
      Q.abort(), F(re);
    } };
  }
  function $(D) {
    let B = D.readable && typeof D.readable.read != "function" ? _.wrap(D.readable) : D.readable, ae = D.writable, Q = !!l(B), V = !!e(ae), re, F, Z, R, J;
    function me(te) {
      let we = R;
      R = null, we ? we(te) : te && J.destroy(te);
    }
    return J = new U({ readableObjectMode: !!(B != null && B.readableObjectMode), writableObjectMode: !!(ae != null && ae.writableObjectMode), readable: Q, writable: V }), V && (b(ae, (te) => {
      V = !1, te && S(B, te), me(te);
    }), J._write = function(te, we, K) {
      ae.write(te, we) ? K() : re = K;
    }, J._final = function(te) {
      ae.end(), F = te;
    }, ae.on("drain", function() {
      if (re) {
        let te = re;
        re = null, te();
      }
    }), ae.on("finish", function() {
      if (F) {
        let te = F;
        F = null, te();
      }
    })), Q && (b(B, (te) => {
      Q = !1, te && S(B, te), me(te);
    }), B.on("readable", function() {
      if (Z) {
        let te = Z;
        Z = null, te();
      }
    }), B.on("end", function() {
      J.push(null);
    }), J._read = function() {
      for (; ; ) {
        let te = B.read();
        if (te === null) {
          Z = J._read;
          return;
        }
        if (!J.push(te)) return;
      }
    }), J._destroy = function(te, we) {
      !te && R !== null && (te = new f()), Z = null, re = null, F = null, R === null ? we(te) : (R = we, S(ae, te), S(B, te));
    }, J;
  }
}), st = de((g, o) => {
  le(), ce(), ue();
  var { ObjectDefineProperties: s, ObjectGetOwnPropertyDescriptor: a, ObjectKeys: l, ObjectSetPrototypeOf: e } = Me();
  o.exports = t;
  var r = Pr(), n = Fi();
  e(t.prototype, r.prototype), e(t, r);
  {
    let p = l(n.prototype);
    for (let b = 0; b < p.length; b++) {
      let f = p[b];
      t.prototype[f] || (t.prototype[f] = n.prototype[f]);
    }
  }
  function t(p) {
    if (!(this instanceof t)) return new t(p);
    r.call(this, p), n.call(this, p), p ? (this.allowHalfOpen = p.allowHalfOpen !== !1, p.readable === !1 && (this._readableState.readable = !1, this._readableState.ended = !0, this._readableState.endEmitted = !0), p.writable === !1 && (this._writableState.writable = !1, this._writableState.ending = !0, this._writableState.ended = !0, this._writableState.finished = !0)) : this.allowHalfOpen = !0;
  }
  s(t.prototype, { writable: { __proto__: null, ...a(n.prototype, "writable") }, writableHighWaterMark: { __proto__: null, ...a(n.prototype, "writableHighWaterMark") }, writableObjectMode: { __proto__: null, ...a(n.prototype, "writableObjectMode") }, writableBuffer: { __proto__: null, ...a(n.prototype, "writableBuffer") }, writableLength: { __proto__: null, ...a(n.prototype, "writableLength") }, writableFinished: { __proto__: null, ...a(n.prototype, "writableFinished") }, writableCorked: { __proto__: null, ...a(n.prototype, "writableCorked") }, writableEnded: { __proto__: null, ...a(n.prototype, "writableEnded") }, writableNeedDrain: { __proto__: null, ...a(n.prototype, "writableNeedDrain") }, destroyed: { __proto__: null, get() {
    return this._readableState === void 0 || this._writableState === void 0 ? !1 : this._readableState.destroyed && this._writableState.destroyed;
  }, set(p) {
    this._readableState && this._writableState && (this._readableState.destroyed = p, this._writableState.destroyed = p);
  } } });
  var i;
  function u() {
    return i === void 0 && (i = {}), i;
  }
  t.fromWeb = function(p, b) {
    return u().newStreamDuplexFromReadableWritablePair(p, b);
  }, t.toWeb = function(p) {
    return u().newReadableWritablePairFromDuplex(p);
  };
  var d;
  t.from = function(p) {
    return d || (d = rl()), d(p, "body");
  };
}), Ts = de((g, o) => {
  le(), ce(), ue();
  var { ObjectSetPrototypeOf: s, Symbol: a } = Me();
  o.exports = t;
  var { ERR_METHOD_NOT_IMPLEMENTED: l } = $e().codes, e = st(), { getHighWaterMark: r } = kr();
  s(t.prototype, e.prototype), s(t, e);
  var n = a("kCallback");
  function t(d) {
    if (!(this instanceof t)) return new t(d);
    let p = d ? r(this, d, "readableHighWaterMark", !0) : null;
    p === 0 && (d = { ...d, highWaterMark: null, readableHighWaterMark: p, writableHighWaterMark: d.writableHighWaterMark || 0 }), e.call(this, d), this._readableState.sync = !1, this[n] = null, d && (typeof d.transform == "function" && (this._transform = d.transform), typeof d.flush == "function" && (this._flush = d.flush)), this.on("prefinish", u);
  }
  function i(d) {
    typeof this._flush == "function" && !this.destroyed ? this._flush((p, b) => {
      if (p) {
        d ? d(p) : this.destroy(p);
        return;
      }
      b != null && this.push(b), this.push(null), d && d();
    }) : (this.push(null), d && d());
  }
  function u() {
    this._final !== i && i.call(this);
  }
  t.prototype._final = i, t.prototype._transform = function(d, p, b) {
    throw new l("_transform()");
  }, t.prototype._write = function(d, p, b) {
    let f = this._readableState, y = this._writableState, m = f.length;
    this._transform(d, p, (S, h) => {
      if (S) {
        b(S);
        return;
      }
      h != null && this.push(h), y.ended || m === f.length || f.length < f.highWaterMark ? b() : this[n] = b;
    });
  }, t.prototype._read = function() {
    if (this[n]) {
      let d = this[n];
      this[n] = null, d();
    }
  };
}), ks = de((g, o) => {
  le(), ce(), ue();
  var { ObjectSetPrototypeOf: s } = Me();
  o.exports = l;
  var a = Ts();
  s(l.prototype, a.prototype), s(l, a);
  function l(e) {
    if (!(this instanceof l)) return new l(e);
    a.call(this, e);
  }
  l.prototype._transform = function(e, r, n) {
    n(null, e);
  };
}), Wi = de((g, o) => {
  le(), ce(), ue();
  var s = It(), { ArrayIsArray: a, Promise: l, SymbolAsyncIterator: e, SymbolDispose: r } = Me(), n = mt(), { once: t } = qe(), i = Mt(), u = st(), { aggregateTwoErrors: d, codes: { ERR_INVALID_ARG_TYPE: p, ERR_INVALID_RETURN_VALUE: b, ERR_MISSING_ARGS: f, ERR_STREAM_DESTROYED: y, ERR_STREAM_PREMATURE_CLOSE: m }, AbortError: S } = $e(), { validateFunction: h, validateAbortSignal: _ } = Gt(), { isIterable: I, isReadable: v, isReadableNodeStream: A, isNodeStream: E, isTransformStream: T, isWebStream: C, isReadableStream: O, isReadableFinished: U } = lt(), k = globalThis.AbortController || Kt().AbortController, $, D, B;
  function ae(te, we, K) {
    let N = !1;
    te.on("close", () => {
      N = !0;
    });
    let ne = n(te, { readable: we, writable: K }, (z) => {
      N = !z;
    });
    return { destroy: (z) => {
      N || (N = !0, i.destroyer(te, z || new y("pipe")));
    }, cleanup: ne };
  }
  function Q(te) {
    return h(te[te.length - 1], "streams[stream.length - 1]"), te.pop();
  }
  function V(te) {
    if (I(te)) return te;
    if (A(te)) return re(te);
    throw new p("val", ["Readable", "Iterable", "AsyncIterable"], te);
  }
  async function* re(te) {
    D || (D = Pr()), yield* D.prototype[e].call(te);
  }
  async function F(te, we, K, { end: N }) {
    let ne, z = null, G = (oe) => {
      if (oe && (ne = oe), z) {
        let M = z;
        z = null, M();
      }
    }, Y = () => new l((oe, M) => {
      ne ? M(ne) : z = () => {
        ne ? M(ne) : oe();
      };
    });
    we.on("drain", G);
    let ye = n(we, { readable: !1 }, G);
    try {
      we.writableNeedDrain && await Y();
      for await (let oe of te) we.write(oe) || await Y();
      N && (we.end(), await Y()), K();
    } catch (oe) {
      K(ne !== oe ? d(ne, oe) : oe);
    } finally {
      ye(), we.off("drain", G);
    }
  }
  async function Z(te, we, K, { end: N }) {
    T(we) && (we = we.writable);
    let ne = we.getWriter();
    try {
      for await (let z of te) await ne.ready, ne.write(z).catch(() => {
      });
      await ne.ready, N && await ne.close(), K();
    } catch (z) {
      try {
        await ne.abort(z), K(z);
      } catch (G) {
        K(G);
      }
    }
  }
  function R(...te) {
    return J(te, t(Q(te)));
  }
  function J(te, we, K) {
    if (te.length === 1 && a(te[0]) && (te = te[0]), te.length < 2) throw new f("streams");
    let N = new k(), ne = N.signal, z = K?.signal, G = [];
    _(z, "options.signal");
    function Y() {
      pe(new S());
    }
    B = B || qe().addAbortListener;
    let ye;
    z && (ye = B(z, Y));
    let oe, M, W = [], ee = 0;
    function he(ve) {
      pe(ve, --ee === 0);
    }
    function pe(ve, se) {
      var ke;
      if (ve && (!oe || oe.code === "ERR_STREAM_PREMATURE_CLOSE") && (oe = ve), !(!oe && !se)) {
        for (; W.length; ) W.shift()(oe);
        (ke = ye) === null || ke === void 0 || ke[r](), N.abort(), se && (oe || G.forEach((c) => c()), s.nextTick(we, oe, M));
      }
    }
    let be;
    for (let ve = 0; ve < te.length; ve++) {
      let se = te[ve], ke = ve < te.length - 1, c = ve > 0, w = ke || K?.end !== !1, x = ve === te.length - 1;
      if (E(se)) {
        let L = function(X) {
          X && X.name !== "AbortError" && X.code !== "ERR_STREAM_PREMATURE_CLOSE" && he(X);
        };
        if (w) {
          let { destroy: X, cleanup: fe } = ae(se, ke, c);
          W.push(X), v(se) && x && G.push(fe);
        }
        se.on("error", L), v(se) && x && G.push(() => {
          se.removeListener("error", L);
        });
      }
      if (ve === 0) if (typeof se == "function") {
        if (be = se({ signal: ne }), !I(be)) throw new b("Iterable, AsyncIterable or Stream", "source", be);
      } else I(se) || A(se) || T(se) ? be = se : be = u.from(se);
      else if (typeof se == "function") {
        if (T(be)) {
          var q;
          be = V((q = be) === null || q === void 0 ? void 0 : q.readable);
        } else be = V(be);
        if (be = se(be, { signal: ne }), ke) {
          if (!I(be, !0)) throw new b("AsyncIterable", `transform[${ve - 1}]`, be);
        } else {
          var ge;
          $ || ($ = ks());
          let L = new $({ objectMode: !0 }), X = (ge = be) === null || ge === void 0 ? void 0 : ge.then;
          if (typeof X == "function") ee++, X.call(be, (H) => {
            M = H, H != null && L.write(H), w && L.end(), s.nextTick(he);
          }, (H) => {
            L.destroy(H), s.nextTick(he, H);
          });
          else if (I(be, !0)) ee++, F(be, L, he, { end: w });
          else if (O(be) || T(be)) {
            let H = be.readable || be;
            ee++, F(H, L, he, { end: w });
          } else throw new b("AsyncIterable or Promise", "destination", be);
          be = L;
          let { destroy: fe, cleanup: Se } = ae(be, !1, !0);
          W.push(fe), x && G.push(Se);
        }
      } else if (E(se)) {
        if (A(be)) {
          ee += 2;
          let L = me(be, se, he, { end: w });
          v(se) && x && G.push(L);
        } else if (T(be) || O(be)) {
          let L = be.readable || be;
          ee++, F(L, se, he, { end: w });
        } else if (I(be)) ee++, F(be, se, he, { end: w });
        else throw new p("val", ["Readable", "Iterable", "AsyncIterable", "ReadableStream", "TransformStream"], be);
        be = se;
      } else if (C(se)) {
        if (A(be)) ee++, Z(V(be), se, he, { end: w });
        else if (O(be) || I(be)) ee++, Z(be, se, he, { end: w });
        else if (T(be)) ee++, Z(be.readable, se, he, { end: w });
        else throw new p("val", ["Readable", "Iterable", "AsyncIterable", "ReadableStream", "TransformStream"], be);
        be = se;
      } else be = u.from(se);
    }
    return (ne != null && ne.aborted || z != null && z.aborted) && s.nextTick(Y), be;
  }
  function me(te, we, K, { end: N }) {
    let ne = !1;
    if (we.on("close", () => {
      ne || K(new m());
    }), te.pipe(we, { end: !1 }), N) {
      let z = function() {
        ne = !0, we.end();
      };
      U(te) ? s.nextTick(z) : te.once("end", z);
    } else K();
    return n(te, { readable: !0, writable: !1 }, (z) => {
      let G = te._readableState;
      z && z.code === "ERR_STREAM_PREMATURE_CLOSE" && G && G.ended && !G.errored && !G.errorEmitted ? te.once("end", K).once("error", K) : K(z);
    }), n(we, { readable: !1, writable: !0 }, K);
  }
  o.exports = { pipelineImpl: J, pipeline: R };
}), Ps = de((g, o) => {
  le(), ce(), ue();
  var { pipeline: s } = Wi(), a = st(), { destroyer: l } = Mt(), { isNodeStream: e, isReadable: r, isWritable: n, isWebStream: t, isTransformStream: i, isWritableStream: u, isReadableStream: d } = lt(), { AbortError: p, codes: { ERR_INVALID_ARG_VALUE: b, ERR_MISSING_ARGS: f } } = $e(), y = mt();
  o.exports = function(...m) {
    if (m.length === 0) throw new f("streams");
    if (m.length === 1) return a.from(m[0]);
    let S = [...m];
    if (typeof m[0] == "function" && (m[0] = a.from(m[0])), typeof m[m.length - 1] == "function") {
      let k = m.length - 1;
      m[k] = a.from(m[k]);
    }
    for (let k = 0; k < m.length; ++k) if (!(!e(m[k]) && !t(m[k]))) {
      if (k < m.length - 1 && !(r(m[k]) || d(m[k]) || i(m[k]))) throw new b(`streams[${k}]`, S[k], "must be readable");
      if (k > 0 && !(n(m[k]) || u(m[k]) || i(m[k]))) throw new b(`streams[${k}]`, S[k], "must be writable");
    }
    let h, _, I, v, A;
    function E(k) {
      let $ = v;
      v = null, $ ? $(k) : k ? A.destroy(k) : !U && !O && A.destroy();
    }
    let T = m[0], C = s(m, E), O = !!(n(T) || u(T) || i(T)), U = !!(r(C) || d(C) || i(C));
    if (A = new a({ writableObjectMode: !!(T != null && T.writableObjectMode), readableObjectMode: !!(C != null && C.readableObjectMode), writable: O, readable: U }), O) {
      if (e(T)) A._write = function($, D, B) {
        T.write($, D) ? B() : h = B;
      }, A._final = function($) {
        T.end(), _ = $;
      }, T.on("drain", function() {
        if (h) {
          let $ = h;
          h = null, $();
        }
      });
      else if (t(T)) {
        let $ = (i(T) ? T.writable : T).getWriter();
        A._write = async function(D, B, ae) {
          try {
            await $.ready, $.write(D).catch(() => {
            }), ae();
          } catch (Q) {
            ae(Q);
          }
        }, A._final = async function(D) {
          try {
            await $.ready, $.close().catch(() => {
            }), _ = D;
          } catch (B) {
            D(B);
          }
        };
      }
      let k = i(C) ? C.readable : C;
      y(k, () => {
        if (_) {
          let $ = _;
          _ = null, $();
        }
      });
    }
    if (U) {
      if (e(C)) C.on("readable", function() {
        if (I) {
          let k = I;
          I = null, k();
        }
      }), C.on("end", function() {
        A.push(null);
      }), A._read = function() {
        for (; ; ) {
          let k = C.read();
          if (k === null) {
            I = A._read;
            return;
          }
          if (!A.push(k)) return;
        }
      };
      else if (t(C)) {
        let k = (i(C) ? C.readable : C).getReader();
        A._read = async function() {
          for (; ; ) try {
            let { value: $, done: D } = await k.read();
            if (!A.push($)) return;
            if (D) {
              A.push(null);
              return;
            }
          } catch {
            return;
          }
        };
      }
    }
    return A._destroy = function(k, $) {
      !k && v !== null && (k = new p()), I = null, h = null, _ = null, v === null ? $(k) : (v = $, e(C) && l(C, k));
    }, A;
  };
}), nl = de((g, o) => {
  le(), ce(), ue();
  var s = globalThis.AbortController || Kt().AbortController, { codes: { ERR_INVALID_ARG_VALUE: a, ERR_INVALID_ARG_TYPE: l, ERR_MISSING_ARGS: e, ERR_OUT_OF_RANGE: r }, AbortError: n } = $e(), { validateAbortSignal: t, validateInteger: i, validateObject: u } = Gt(), d = Me().Symbol("kWeak"), p = Me().Symbol("kResistStopPropagation"), { finished: b } = mt(), f = Ps(), { addAbortSignalNoValidate: y } = Tr(), { isWritable: m, isNodeStream: S } = lt(), { deprecate: h } = qe(), { ArrayPrototypePush: _, Boolean: I, MathFloor: v, Number: A, NumberIsNaN: E, Promise: T, PromiseReject: C, PromiseResolve: O, PromisePrototypeThen: U, Symbol: k } = Me(), $ = k("kEmpty"), D = k("kEof");
  function B(z, G) {
    if (G != null && u(G, "options"), G?.signal != null && t(G.signal, "options.signal"), S(z) && !m(z)) throw new a("stream", z, "must be writable");
    let Y = f(this, z);
    return G != null && G.signal && y(G.signal, Y), Y;
  }
  function ae(z, G) {
    if (typeof z != "function") throw new l("fn", ["Function", "AsyncFunction"], z);
    G != null && u(G, "options"), G?.signal != null && t(G.signal, "options.signal");
    let Y = 1;
    G?.concurrency != null && (Y = v(G.concurrency));
    let ye = Y - 1;
    return G?.highWaterMark != null && (ye = v(G.highWaterMark)), i(Y, "options.concurrency", 1), i(ye, "options.highWaterMark", 0), ye += Y, (async function* () {
      let oe = qe().AbortSignalAny([G?.signal].filter(I)), M = this, W = [], ee = { signal: oe }, he, pe, be = !1, q = 0;
      function ge() {
        be = !0, ve();
      }
      function ve() {
        q -= 1, se();
      }
      function se() {
        pe && !be && q < Y && W.length < ye && (pe(), pe = null);
      }
      async function ke() {
        try {
          for await (let c of M) {
            if (be) return;
            if (oe.aborted) throw new n();
            try {
              if (c = z(c, ee), c === $) continue;
              c = O(c);
            } catch (w) {
              c = C(w);
            }
            q += 1, U(c, ve, ge), W.push(c), he && (he(), he = null), !be && (W.length >= ye || q >= Y) && await new T((w) => {
              pe = w;
            });
          }
          W.push(D);
        } catch (c) {
          let w = C(c);
          U(w, ve, ge), W.push(w);
        } finally {
          be = !0, he && (he(), he = null);
        }
      }
      ke();
      try {
        for (; ; ) {
          for (; W.length > 0; ) {
            let c = await W[0];
            if (c === D) return;
            if (oe.aborted) throw new n();
            c !== $ && (yield c), W.shift(), se();
          }
          await new T((c) => {
            he = c;
          });
        }
      } finally {
        be = !0, pe && (pe(), pe = null);
      }
    }).call(this);
  }
  function Q(z = void 0) {
    return z != null && u(z, "options"), z?.signal != null && t(z.signal, "options.signal"), (async function* () {
      let G = 0;
      for await (let ye of this) {
        var Y;
        if (z != null && (Y = z.signal) !== null && Y !== void 0 && Y.aborted) throw new n({ cause: z.signal.reason });
        yield [G++, ye];
      }
    }).call(this);
  }
  async function V(z, G = void 0) {
    for await (let Y of R.call(this, z, G)) return !0;
    return !1;
  }
  async function re(z, G = void 0) {
    if (typeof z != "function") throw new l("fn", ["Function", "AsyncFunction"], z);
    return !await V.call(this, async (...Y) => !await z(...Y), G);
  }
  async function F(z, G) {
    for await (let Y of R.call(this, z, G)) return Y;
  }
  async function Z(z, G) {
    if (typeof z != "function") throw new l("fn", ["Function", "AsyncFunction"], z);
    async function Y(ye, oe) {
      return await z(ye, oe), $;
    }
    for await (let ye of ae.call(this, Y, G)) ;
  }
  function R(z, G) {
    if (typeof z != "function") throw new l("fn", ["Function", "AsyncFunction"], z);
    async function Y(ye, oe) {
      return await z(ye, oe) ? ye : $;
    }
    return ae.call(this, Y, G);
  }
  var J = class extends e {
    constructor() {
      super("reduce"), this.message = "Reduce of an empty stream requires an initial value";
    }
  };
  async function me(z, G, Y) {
    var ye;
    if (typeof z != "function") throw new l("reducer", ["Function", "AsyncFunction"], z);
    Y != null && u(Y, "options"), Y?.signal != null && t(Y.signal, "options.signal");
    let oe = arguments.length > 1;
    if (Y != null && (ye = Y.signal) !== null && ye !== void 0 && ye.aborted) {
      let pe = new n(void 0, { cause: Y.signal.reason });
      throw this.once("error", () => {
      }), await b(this.destroy(pe)), pe;
    }
    let M = new s(), W = M.signal;
    if (Y != null && Y.signal) {
      let pe = { once: !0, [d]: this, [p]: !0 };
      Y.signal.addEventListener("abort", () => M.abort(), pe);
    }
    let ee = !1;
    try {
      for await (let pe of this) {
        var he;
        if (ee = !0, Y != null && (he = Y.signal) !== null && he !== void 0 && he.aborted) throw new n();
        oe ? G = await z(G, pe, { signal: W }) : (G = pe, oe = !0);
      }
      if (!ee && !oe) throw new J();
    } finally {
      M.abort();
    }
    return G;
  }
  async function te(z) {
    z != null && u(z, "options"), z?.signal != null && t(z.signal, "options.signal");
    let G = [];
    for await (let ye of this) {
      var Y;
      if (z != null && (Y = z.signal) !== null && Y !== void 0 && Y.aborted) throw new n(void 0, { cause: z.signal.reason });
      _(G, ye);
    }
    return G;
  }
  function we(z, G) {
    let Y = ae.call(this, z, G);
    return (async function* () {
      for await (let ye of Y) yield* ye;
    }).call(this);
  }
  function K(z) {
    if (z = A(z), E(z)) return 0;
    if (z < 0) throw new r("number", ">= 0", z);
    return z;
  }
  function N(z, G = void 0) {
    return G != null && u(G, "options"), G?.signal != null && t(G.signal, "options.signal"), z = K(z), (async function* () {
      var Y;
      if (G != null && (Y = G.signal) !== null && Y !== void 0 && Y.aborted) throw new n();
      for await (let oe of this) {
        var ye;
        if (G != null && (ye = G.signal) !== null && ye !== void 0 && ye.aborted) throw new n();
        z-- <= 0 && (yield oe);
      }
    }).call(this);
  }
  function ne(z, G = void 0) {
    return G != null && u(G, "options"), G?.signal != null && t(G.signal, "options.signal"), z = K(z), (async function* () {
      var Y;
      if (G != null && (Y = G.signal) !== null && Y !== void 0 && Y.aborted) throw new n();
      for await (let oe of this) {
        var ye;
        if (G != null && (ye = G.signal) !== null && ye !== void 0 && ye.aborted) throw new n();
        if (z-- > 0 && (yield oe), z <= 0) return;
      }
    }).call(this);
  }
  o.exports.streamReturningOperators = { asIndexedPairs: h(Q, "readable.asIndexedPairs will be removed in a future version."), drop: N, filter: R, flatMap: we, map: ae, take: ne, compose: B }, o.exports.promiseReturningOperators = { every: re, forEach: Z, reduce: me, toArray: te, some: V, find: F };
}), Os = de((g, o) => {
  le(), ce(), ue();
  var { ArrayPrototypePop: s, Promise: a } = Me(), { isIterable: l, isNodeStream: e, isWebStream: r } = lt(), { pipelineImpl: n } = Wi(), { finished: t } = mt();
  Rs();
  function i(...u) {
    return new a((d, p) => {
      let b, f, y = u[u.length - 1];
      if (y && typeof y == "object" && !e(y) && !l(y) && !r(y)) {
        let m = s(u);
        b = m.signal, f = m.end;
      }
      n(u, (m, S) => {
        m ? p(m) : d(S);
      }, { signal: b, end: f });
    });
  }
  o.exports = { finished: t, pipeline: i };
}), Rs = de((g, o) => {
  le(), ce(), ue();
  var { Buffer: s } = (Be(), Oe(Ne)), { ObjectDefineProperty: a, ObjectKeys: l, ReflectApply: e } = Me(), { promisify: { custom: r } } = qe(), { streamReturningOperators: n, promiseReturningOperators: t } = nl(), { codes: { ERR_ILLEGAL_CONSTRUCTOR: i } } = $e(), u = Ps(), { setDefaultHighWaterMark: d, getDefaultHighWaterMark: p } = kr(), { pipeline: b } = Wi(), { destroyer: f } = Mt(), y = mt(), m = Os(), S = lt(), h = o.exports = Di().Stream;
  h.isDestroyed = S.isDestroyed, h.isDisturbed = S.isDisturbed, h.isErrored = S.isErrored, h.isReadable = S.isReadable, h.isWritable = S.isWritable, h.Readable = Pr();
  for (let I of l(n)) {
    let v = function(...E) {
      if (new.target) throw i();
      return h.Readable.from(e(A, this, E));
    }, A = n[I];
    a(v, "name", { __proto__: null, value: A.name }), a(v, "length", { __proto__: null, value: A.length }), a(h.Readable.prototype, I, { __proto__: null, value: v, enumerable: !1, configurable: !0, writable: !0 });
  }
  for (let I of l(t)) {
    let v = function(...E) {
      if (new.target) throw i();
      return e(A, this, E);
    }, A = t[I];
    a(v, "name", { __proto__: null, value: A.name }), a(v, "length", { __proto__: null, value: A.length }), a(h.Readable.prototype, I, { __proto__: null, value: v, enumerable: !1, configurable: !0, writable: !0 });
  }
  h.Writable = Fi(), h.Duplex = st(), h.Transform = Ts(), h.PassThrough = ks(), h.pipeline = b;
  var { addAbortSignal: _ } = Tr();
  h.addAbortSignal = _, h.finished = y, h.destroy = f, h.compose = u, h.setDefaultHighWaterMark = d, h.getDefaultHighWaterMark = p, a(h, "promises", { __proto__: null, configurable: !0, enumerable: !0, get() {
    return m;
  } }), a(b, r, { __proto__: null, enumerable: !0, get() {
    return m.pipeline;
  } }), a(y, r, { __proto__: null, enumerable: !0, get() {
    return m.finished;
  } }), h.Stream = h, h._isUint8Array = function(I) {
    return I instanceof Uint8Array;
  }, h._uint8ArrayToBuffer = function(I) {
    return s.from(I.buffer, I.byteOffset, I.byteLength);
  };
}), xt = de((g, o) => {
  le(), ce(), ue();
  var s = Rs(), a = Os(), l = s.Readable.destroy;
  o.exports = s.Readable, o.exports._uint8ArrayToBuffer = s._uint8ArrayToBuffer, o.exports._isUint8Array = s._isUint8Array, o.exports.isDisturbed = s.isDisturbed, o.exports.isErrored = s.isErrored, o.exports.isReadable = s.isReadable, o.exports.Readable = s.Readable, o.exports.Writable = s.Writable, o.exports.Duplex = s.Duplex, o.exports.Transform = s.Transform, o.exports.PassThrough = s.PassThrough, o.exports.addAbortSignal = s.addAbortSignal, o.exports.finished = s.finished, o.exports.destroy = s.destroy, o.exports.destroy = l, o.exports.pipeline = s.pipeline, o.exports.compose = s.compose, Object.defineProperty(s, "promises", { configurable: !0, enumerable: !0, get() {
    return a;
  } }), o.exports.Stream = s.Stream, o.exports.default = o.exports;
}), il = de((g, o) => {
  le(), ce(), ue(), typeof Object.create == "function" ? o.exports = function(s, a) {
    a && (s.super_ = a, s.prototype = Object.create(a.prototype, { constructor: { value: s, enumerable: !1, writable: !0, configurable: !0 } }));
  } : o.exports = function(s, a) {
    if (a) {
      s.super_ = a;
      var l = function() {
      };
      l.prototype = a.prototype, s.prototype = new l(), s.prototype.constructor = s;
    }
  };
}), ol = de((g, o) => {
  le(), ce(), ue();
  var { Buffer: s } = (Be(), Oe(Ne)), a = /* @__PURE__ */ Symbol.for("BufferList");
  function l(e) {
    if (!(this instanceof l)) return new l(e);
    l._init.call(this, e);
  }
  l._init = function(e) {
    Object.defineProperty(this, a, { value: !0 }), this._bufs = [], this.length = 0, e && this.append(e);
  }, l.prototype._new = function(e) {
    return new l(e);
  }, l.prototype._offset = function(e) {
    if (e === 0) return [0, 0];
    let r = 0;
    for (let n = 0; n < this._bufs.length; n++) {
      let t = r + this._bufs[n].length;
      if (e < t || n === this._bufs.length - 1) return [n, e - r];
      r = t;
    }
  }, l.prototype._reverseOffset = function(e) {
    let r = e[0], n = e[1];
    for (let t = 0; t < r; t++) n += this._bufs[t].length;
    return n;
  }, l.prototype.getBuffers = function() {
    return this._bufs;
  }, l.prototype.get = function(e) {
    if (e > this.length || e < 0) return;
    let r = this._offset(e);
    return this._bufs[r[0]][r[1]];
  }, l.prototype.slice = function(e, r) {
    return typeof e == "number" && e < 0 && (e += this.length), typeof r == "number" && r < 0 && (r += this.length), this.copy(null, 0, e, r);
  }, l.prototype.copy = function(e, r, n, t) {
    if ((typeof n != "number" || n < 0) && (n = 0), (typeof t != "number" || t > this.length) && (t = this.length), n >= this.length || t <= 0) return e || s.alloc(0);
    let i = !!e, u = this._offset(n), d = t - n, p = d, b = i && r || 0, f = u[1];
    if (n === 0 && t === this.length) {
      if (!i) return this._bufs.length === 1 ? this._bufs[0] : s.concat(this._bufs, this.length);
      for (let y = 0; y < this._bufs.length; y++) this._bufs[y].copy(e, b), b += this._bufs[y].length;
      return e;
    }
    if (p <= this._bufs[u[0]].length - f) return i ? this._bufs[u[0]].copy(e, r, f, f + p) : this._bufs[u[0]].slice(f, f + p);
    i || (e = s.allocUnsafe(d));
    for (let y = u[0]; y < this._bufs.length; y++) {
      let m = this._bufs[y].length - f;
      if (p > m) this._bufs[y].copy(e, b, f), b += m;
      else {
        this._bufs[y].copy(e, b, f, f + p), b += m;
        break;
      }
      p -= m, f && (f = 0);
    }
    return e.length > b ? e.slice(0, b) : e;
  }, l.prototype.shallowSlice = function(e, r) {
    if (e = e || 0, r = typeof r != "number" ? this.length : r, e < 0 && (e += this.length), r < 0 && (r += this.length), e === r) return this._new();
    let n = this._offset(e), t = this._offset(r), i = this._bufs.slice(n[0], t[0] + 1);
    return t[1] === 0 ? i.pop() : i[i.length - 1] = i[i.length - 1].slice(0, t[1]), n[1] !== 0 && (i[0] = i[0].slice(n[1])), this._new(i);
  }, l.prototype.toString = function(e, r, n) {
    return this.slice(r, n).toString(e);
  }, l.prototype.consume = function(e) {
    if (e = Math.trunc(e), Number.isNaN(e) || e <= 0) return this;
    for (; this._bufs.length; ) if (e >= this._bufs[0].length) e -= this._bufs[0].length, this.length -= this._bufs[0].length, this._bufs.shift();
    else {
      this._bufs[0] = this._bufs[0].slice(e), this.length -= e;
      break;
    }
    return this;
  }, l.prototype.duplicate = function() {
    let e = this._new();
    for (let r = 0; r < this._bufs.length; r++) e.append(this._bufs[r]);
    return e;
  }, l.prototype.append = function(e) {
    return this._attach(e, l.prototype._appendBuffer);
  }, l.prototype.prepend = function(e) {
    return this._attach(e, l.prototype._prependBuffer, !0);
  }, l.prototype._attach = function(e, r, n) {
    if (e == null) return this;
    if (e.buffer) r.call(this, s.from(e.buffer, e.byteOffset, e.byteLength));
    else if (Array.isArray(e)) {
      let [t, i] = n ? [e.length - 1, -1] : [0, 1];
      for (let u = t; u >= 0 && u < e.length; u += i) this._attach(e[u], r, n);
    } else if (this._isBufferList(e)) {
      let [t, i] = n ? [e._bufs.length - 1, -1] : [0, 1];
      for (let u = t; u >= 0 && u < e._bufs.length; u += i) this._attach(e._bufs[u], r, n);
    } else typeof e == "number" && (e = e.toString()), r.call(this, s.from(e));
    return this;
  }, l.prototype._appendBuffer = function(e) {
    this._bufs.push(e), this.length += e.length;
  }, l.prototype._prependBuffer = function(e) {
    this._bufs.unshift(e), this.length += e.length;
  }, l.prototype.indexOf = function(e, r, n) {
    if (n === void 0 && typeof r == "string" && (n = r, r = void 0), typeof e == "function" || Array.isArray(e)) throw new TypeError('The "value" argument must be one of type string, Buffer, BufferList, or Uint8Array.');
    if (typeof e == "number" ? e = s.from([e]) : typeof e == "string" ? e = s.from(e, n) : this._isBufferList(e) ? e = e.slice() : Array.isArray(e.buffer) ? e = s.from(e.buffer, e.byteOffset, e.byteLength) : s.isBuffer(e) || (e = s.from(e)), r = Number(r || 0), isNaN(r) && (r = 0), r < 0 && (r = this.length + r), r < 0 && (r = 0), e.length === 0) return r > this.length ? this.length : r;
    let t = this._offset(r), i = t[0], u = t[1];
    for (; i < this._bufs.length; i++) {
      let d = this._bufs[i];
      for (; u < d.length; ) if (d.length - u >= e.length) {
        let p = d.indexOf(e, u);
        if (p !== -1) return this._reverseOffset([i, p]);
        u = d.length - e.length + 1;
      } else {
        let p = this._reverseOffset([i, u]);
        if (this._match(p, e)) return p;
        u++;
      }
      u = 0;
    }
    return -1;
  }, l.prototype._match = function(e, r) {
    if (this.length - e < r.length) return !1;
    for (let n = 0; n < r.length; n++) if (this.get(e + n) !== r[n]) return !1;
    return !0;
  }, (function() {
    let e = { readDoubleBE: 8, readDoubleLE: 8, readFloatBE: 4, readFloatLE: 4, readBigInt64BE: 8, readBigInt64LE: 8, readBigUInt64BE: 8, readBigUInt64LE: 8, readInt32BE: 4, readInt32LE: 4, readUInt32BE: 4, readUInt32LE: 4, readInt16BE: 2, readInt16LE: 2, readUInt16BE: 2, readUInt16LE: 2, readInt8: 1, readUInt8: 1, readIntBE: null, readIntLE: null, readUIntBE: null, readUIntLE: null };
    for (let r in e) (function(n) {
      e[n] === null ? l.prototype[n] = function(t, i) {
        return this.slice(t, t + i)[n](0, i);
      } : l.prototype[n] = function(t = 0) {
        return this.slice(t, t + e[n])[n](0);
      };
    })(r);
  })(), l.prototype._isBufferList = function(e) {
    return e instanceof l || l.isBufferList(e);
  }, l.isBufferList = function(e) {
    return e != null && e[a];
  }, o.exports = l;
}), sl = de((g, o) => {
  le(), ce(), ue();
  var s = xt().Duplex, a = il(), l = ol();
  function e(r) {
    if (!(this instanceof e)) return new e(r);
    if (typeof r == "function") {
      this._callback = r;
      let n = (function(t) {
        this._callback && (this._callback(t), this._callback = null);
      }).bind(this);
      this.on("pipe", function(t) {
        t.on("error", n);
      }), this.on("unpipe", function(t) {
        t.removeListener("error", n);
      }), r = null;
    }
    l._init.call(this, r), s.call(this);
  }
  a(e, s), Object.assign(e.prototype, l.prototype), e.prototype._new = function(r) {
    return new e(r);
  }, e.prototype._write = function(r, n, t) {
    this._appendBuffer(r), typeof t == "function" && t();
  }, e.prototype._read = function(r) {
    if (!this.length) return this.push(null);
    r = Math.min(r, this.length), this.push(this.slice(0, r)), this.consume(r);
  }, e.prototype.end = function(r) {
    s.prototype.end.call(this, r), this._callback && (this._callback(null, this.slice()), this._callback = null);
  }, e.prototype._destroy = function(r, n) {
    this._bufs.length = 0, this.length = 0, n(r);
  }, e.prototype._isBufferList = function(r) {
    return r instanceof e || r instanceof l || e.isBufferList(r);
  }, e.isBufferList = l.isBufferList, o.exports = e, o.exports.BufferListStream = e, o.exports.BufferList = l;
}), al = de((g, o) => {
  le(), ce(), ue();
  var s = class {
    constructor() {
      this.cmd = null, this.retain = !1, this.qos = 0, this.dup = !1, this.length = -1, this.topic = null, this.payload = null;
    }
  };
  o.exports = s;
}), Cs = de((g, o) => {
  le(), ce(), ue();
  var s = o.exports, { Buffer: a } = (Be(), Oe(Ne));
  s.types = { 0: "reserved", 1: "connect", 2: "connack", 3: "publish", 4: "puback", 5: "pubrec", 6: "pubrel", 7: "pubcomp", 8: "subscribe", 9: "suback", 10: "unsubscribe", 11: "unsuback", 12: "pingreq", 13: "pingresp", 14: "disconnect", 15: "auth" }, s.requiredHeaderFlags = { 1: 0, 2: 0, 4: 0, 5: 0, 6: 2, 7: 0, 8: 2, 9: 0, 10: 2, 11: 0, 12: 0, 13: 0, 14: 0, 15: 0 }, s.requiredHeaderFlagsErrors = {};
  for (let e in s.requiredHeaderFlags) {
    let r = s.requiredHeaderFlags[e];
    s.requiredHeaderFlagsErrors[e] = "Invalid header flag bits, must be 0x" + r.toString(16) + " for " + s.types[e] + " packet";
  }
  s.codes = {};
  for (let e in s.types) {
    let r = s.types[e];
    s.codes[r] = e;
  }
  s.CMD_SHIFT = 4, s.CMD_MASK = 240, s.DUP_MASK = 8, s.QOS_MASK = 3, s.QOS_SHIFT = 1, s.RETAIN_MASK = 1, s.VARBYTEINT_MASK = 127, s.VARBYTEINT_FIN_MASK = 128, s.VARBYTEINT_MAX = 268435455, s.SESSIONPRESENT_MASK = 1, s.SESSIONPRESENT_HEADER = a.from([s.SESSIONPRESENT_MASK]), s.CONNACK_HEADER = a.from([s.codes.connack << s.CMD_SHIFT]), s.USERNAME_MASK = 128, s.PASSWORD_MASK = 64, s.WILL_RETAIN_MASK = 32, s.WILL_QOS_MASK = 24, s.WILL_QOS_SHIFT = 3, s.WILL_FLAG_MASK = 4, s.CLEAN_SESSION_MASK = 2, s.CONNECT_HEADER = a.from([s.codes.connect << s.CMD_SHIFT]), s.properties = { sessionExpiryInterval: 17, willDelayInterval: 24, receiveMaximum: 33, maximumPacketSize: 39, topicAliasMaximum: 34, requestResponseInformation: 25, requestProblemInformation: 23, userProperties: 38, authenticationMethod: 21, authenticationData: 22, payloadFormatIndicator: 1, messageExpiryInterval: 2, contentType: 3, responseTopic: 8, correlationData: 9, maximumQoS: 36, retainAvailable: 37, assignedClientIdentifier: 18, reasonString: 31, wildcardSubscriptionAvailable: 40, subscriptionIdentifiersAvailable: 41, sharedSubscriptionAvailable: 42, serverKeepAlive: 19, responseInformation: 26, serverReference: 28, topicAlias: 35, subscriptionIdentifier: 11 }, s.propertiesCodes = {};
  for (let e in s.properties) {
    let r = s.properties[e];
    s.propertiesCodes[r] = e;
  }
  s.propertiesTypes = { sessionExpiryInterval: "int32", willDelayInterval: "int32", receiveMaximum: "int16", maximumPacketSize: "int32", topicAliasMaximum: "int16", requestResponseInformation: "byte", requestProblemInformation: "byte", userProperties: "pair", authenticationMethod: "string", authenticationData: "binary", payloadFormatIndicator: "byte", messageExpiryInterval: "int32", contentType: "string", responseTopic: "string", correlationData: "binary", maximumQoS: "int8", retainAvailable: "byte", assignedClientIdentifier: "string", reasonString: "string", wildcardSubscriptionAvailable: "byte", subscriptionIdentifiersAvailable: "byte", sharedSubscriptionAvailable: "byte", serverKeepAlive: "int16", responseInformation: "string", serverReference: "string", topicAlias: "int16", subscriptionIdentifier: "var" };
  function l(e) {
    return [0, 1, 2].map((r) => [0, 1].map((n) => [0, 1].map((t) => {
      let i = a.alloc(1);
      return i.writeUInt8(s.codes[e] << s.CMD_SHIFT | (n ? s.DUP_MASK : 0) | r << s.QOS_SHIFT | t, 0, !0), i;
    })));
  }
  s.PUBLISH_HEADER = l("publish"), s.SUBSCRIBE_HEADER = l("subscribe"), s.SUBSCRIBE_OPTIONS_QOS_MASK = 3, s.SUBSCRIBE_OPTIONS_NL_MASK = 1, s.SUBSCRIBE_OPTIONS_NL_SHIFT = 2, s.SUBSCRIBE_OPTIONS_RAP_MASK = 1, s.SUBSCRIBE_OPTIONS_RAP_SHIFT = 3, s.SUBSCRIBE_OPTIONS_RH_MASK = 3, s.SUBSCRIBE_OPTIONS_RH_SHIFT = 4, s.SUBSCRIBE_OPTIONS_RH = [0, 16, 32], s.SUBSCRIBE_OPTIONS_NL = 4, s.SUBSCRIBE_OPTIONS_RAP = 8, s.SUBSCRIBE_OPTIONS_QOS = [0, 1, 2], s.UNSUBSCRIBE_HEADER = l("unsubscribe"), s.ACKS = { unsuback: l("unsuback"), puback: l("puback"), pubcomp: l("pubcomp"), pubrel: l("pubrel"), pubrec: l("pubrec") }, s.SUBACK_HEADER = a.from([s.codes.suback << s.CMD_SHIFT]), s.VERSION3 = a.from([3]), s.VERSION4 = a.from([4]), s.VERSION5 = a.from([5]), s.VERSION131 = a.from([131]), s.VERSION132 = a.from([132]), s.QOS = [0, 1, 2].map((e) => a.from([e])), s.EMPTY = { pingreq: a.from([s.codes.pingreq << 4, 0]), pingresp: a.from([s.codes.pingresp << 4, 0]), disconnect: a.from([s.codes.disconnect << 4, 0]) }, s.MQTT5_PUBACK_PUBREC_CODES = { 0: "Success", 16: "No matching subscribers", 128: "Unspecified error", 131: "Implementation specific error", 135: "Not authorized", 144: "Topic Name invalid", 145: "Packet identifier in use", 151: "Quota exceeded", 153: "Payload format invalid" }, s.MQTT5_PUBREL_PUBCOMP_CODES = { 0: "Success", 146: "Packet Identifier not found" }, s.MQTT5_SUBACK_CODES = { 0: "Granted QoS 0", 1: "Granted QoS 1", 2: "Granted QoS 2", 128: "Unspecified error", 131: "Implementation specific error", 135: "Not authorized", 143: "Topic Filter invalid", 145: "Packet Identifier in use", 151: "Quota exceeded", 158: "Shared Subscriptions not supported", 161: "Subscription Identifiers not supported", 162: "Wildcard Subscriptions not supported" }, s.MQTT5_UNSUBACK_CODES = { 0: "Success", 17: "No subscription existed", 128: "Unspecified error", 131: "Implementation specific error", 135: "Not authorized", 143: "Topic Filter invalid", 145: "Packet Identifier in use" }, s.MQTT5_DISCONNECT_CODES = { 0: "Normal disconnection", 4: "Disconnect with Will Message", 128: "Unspecified error", 129: "Malformed Packet", 130: "Protocol Error", 131: "Implementation specific error", 135: "Not authorized", 137: "Server busy", 139: "Server shutting down", 141: "Keep Alive timeout", 142: "Session taken over", 143: "Topic Filter invalid", 144: "Topic Name invalid", 147: "Receive Maximum exceeded", 148: "Topic Alias invalid", 149: "Packet too large", 150: "Message rate too high", 151: "Quota exceeded", 152: "Administrative action", 153: "Payload format invalid", 154: "Retain not supported", 155: "QoS not supported", 156: "Use another server", 157: "Server moved", 158: "Shared Subscriptions not supported", 159: "Connection rate exceeded", 160: "Maximum connect time", 161: "Subscription Identifiers not supported", 162: "Wildcard Subscriptions not supported" }, s.MQTT5_AUTH_CODES = { 0: "Success", 24: "Continue authentication", 25: "Re-authenticate" };
}), ll = de((g, o) => {
  le(), ce(), ue();
  var s = 1e3, a = s * 60, l = a * 60, e = l * 24, r = e * 7, n = e * 365.25;
  o.exports = function(p, b) {
    b = b || {};
    var f = typeof p;
    if (f === "string" && p.length > 0) return t(p);
    if (f === "number" && isFinite(p)) return b.long ? u(p) : i(p);
    throw new Error("val is not a non-empty string or a valid number. val=" + JSON.stringify(p));
  };
  function t(p) {
    if (p = String(p), !(p.length > 100)) {
      var b = /^(-?(?:\d+)?\.?\d+) *(milliseconds?|msecs?|ms|seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w|years?|yrs?|y)?$/i.exec(p);
      if (b) {
        var f = parseFloat(b[1]), y = (b[2] || "ms").toLowerCase();
        switch (y) {
          case "years":
          case "year":
          case "yrs":
          case "yr":
          case "y":
            return f * n;
          case "weeks":
          case "week":
          case "w":
            return f * r;
          case "days":
          case "day":
          case "d":
            return f * e;
          case "hours":
          case "hour":
          case "hrs":
          case "hr":
          case "h":
            return f * l;
          case "minutes":
          case "minute":
          case "mins":
          case "min":
          case "m":
            return f * a;
          case "seconds":
          case "second":
          case "secs":
          case "sec":
          case "s":
            return f * s;
          case "milliseconds":
          case "millisecond":
          case "msecs":
          case "msec":
          case "ms":
            return f;
          default:
            return;
        }
      }
    }
  }
  function i(p) {
    var b = Math.abs(p);
    return b >= e ? Math.round(p / e) + "d" : b >= l ? Math.round(p / l) + "h" : b >= a ? Math.round(p / a) + "m" : b >= s ? Math.round(p / s) + "s" : p + "ms";
  }
  function u(p) {
    var b = Math.abs(p);
    return b >= e ? d(p, b, e, "day") : b >= l ? d(p, b, l, "hour") : b >= a ? d(p, b, a, "minute") : b >= s ? d(p, b, s, "second") : p + " ms";
  }
  function d(p, b, f, y) {
    var m = b >= f * 1.5;
    return Math.round(p / f) + " " + y + (m ? "s" : "");
  }
}), ul = de((g, o) => {
  le(), ce(), ue();
  function s(a) {
    e.debug = e, e.default = e, e.coerce = d, e.disable = i, e.enable = n, e.enabled = u, e.humanize = ll(), e.destroy = p, Object.keys(a).forEach((b) => {
      e[b] = a[b];
    }), e.names = [], e.skips = [], e.formatters = {};
    function l(b) {
      let f = 0;
      for (let y = 0; y < b.length; y++) f = (f << 5) - f + b.charCodeAt(y), f |= 0;
      return e.colors[Math.abs(f) % e.colors.length];
    }
    e.selectColor = l;
    function e(b) {
      let f, y = null, m, S;
      function h(..._) {
        if (!h.enabled) return;
        let I = h, v = Number(/* @__PURE__ */ new Date()), A = v - (f || v);
        I.diff = A, I.prev = f, I.curr = v, f = v, _[0] = e.coerce(_[0]), typeof _[0] != "string" && _.unshift("%O");
        let E = 0;
        _[0] = _[0].replace(/%([a-zA-Z%])/g, (T, C) => {
          if (T === "%%") return "%";
          E++;
          let O = e.formatters[C];
          if (typeof O == "function") {
            let U = _[E];
            T = O.call(I, U), _.splice(E, 1), E--;
          }
          return T;
        }), e.formatArgs.call(I, _), (I.log || e.log).apply(I, _);
      }
      return h.namespace = b, h.useColors = e.useColors(), h.color = e.selectColor(b), h.extend = r, h.destroy = e.destroy, Object.defineProperty(h, "enabled", { enumerable: !0, configurable: !1, get: () => y !== null ? y : (m !== e.namespaces && (m = e.namespaces, S = e.enabled(b)), S), set: (_) => {
        y = _;
      } }), typeof e.init == "function" && e.init(h), h;
    }
    function r(b, f) {
      let y = e(this.namespace + (typeof f > "u" ? ":" : f) + b);
      return y.log = this.log, y;
    }
    function n(b) {
      e.save(b), e.namespaces = b, e.names = [], e.skips = [];
      let f = (typeof b == "string" ? b : "").trim().replace(/\s+/g, ",").split(",").filter(Boolean);
      for (let y of f) y[0] === "-" ? e.skips.push(y.slice(1)) : e.names.push(y);
    }
    function t(b, f) {
      let y = 0, m = 0, S = -1, h = 0;
      for (; y < b.length; ) if (m < f.length && (f[m] === b[y] || f[m] === "*")) f[m] === "*" ? (S = m, h = y, m++) : (y++, m++);
      else if (S !== -1) m = S + 1, h++, y = h;
      else return !1;
      for (; m < f.length && f[m] === "*"; ) m++;
      return m === f.length;
    }
    function i() {
      let b = [...e.names, ...e.skips.map((f) => "-" + f)].join(",");
      return e.enable(""), b;
    }
    function u(b) {
      for (let f of e.skips) if (t(b, f)) return !1;
      for (let f of e.names) if (t(b, f)) return !0;
      return !1;
    }
    function d(b) {
      return b instanceof Error ? b.stack || b.message : b;
    }
    function p() {
      console.warn("Instance method `debug.destroy()` is deprecated and no longer does anything. It will be removed in the next major version of `debug`.");
    }
    return e.enable(e.load()), e;
  }
  o.exports = s;
}), at = de((g, o) => {
  le(), ce(), ue(), g.formatArgs = a, g.save = l, g.load = e, g.useColors = s, g.storage = r(), g.destroy = /* @__PURE__ */ (() => {
    let t = !1;
    return () => {
      t || (t = !0, console.warn("Instance method `debug.destroy()` is deprecated and no longer does anything. It will be removed in the next major version of `debug`."));
    };
  })(), g.colors = ["#0000CC", "#0000FF", "#0033CC", "#0033FF", "#0066CC", "#0066FF", "#0099CC", "#0099FF", "#00CC00", "#00CC33", "#00CC66", "#00CC99", "#00CCCC", "#00CCFF", "#3300CC", "#3300FF", "#3333CC", "#3333FF", "#3366CC", "#3366FF", "#3399CC", "#3399FF", "#33CC00", "#33CC33", "#33CC66", "#33CC99", "#33CCCC", "#33CCFF", "#6600CC", "#6600FF", "#6633CC", "#6633FF", "#66CC00", "#66CC33", "#9900CC", "#9900FF", "#9933CC", "#9933FF", "#99CC00", "#99CC33", "#CC0000", "#CC0033", "#CC0066", "#CC0099", "#CC00CC", "#CC00FF", "#CC3300", "#CC3333", "#CC3366", "#CC3399", "#CC33CC", "#CC33FF", "#CC6600", "#CC6633", "#CC9900", "#CC9933", "#CCCC00", "#CCCC33", "#FF0000", "#FF0033", "#FF0066", "#FF0099", "#FF00CC", "#FF00FF", "#FF3300", "#FF3333", "#FF3366", "#FF3399", "#FF33CC", "#FF33FF", "#FF6600", "#FF6633", "#FF9900", "#FF9933", "#FFCC00", "#FFCC33"];
  function s() {
    if (typeof window < "u" && window.process && (window.process.type === "renderer" || window.process.__nwjs)) return !0;
    if (typeof navigator < "u" && navigator.userAgent && navigator.userAgent.toLowerCase().match(/(edge|trident)\/(\d+)/)) return !1;
    let t;
    return typeof document < "u" && document.documentElement && document.documentElement.style && document.documentElement.style.WebkitAppearance || typeof window < "u" && window.console && (window.console.firebug || window.console.exception && window.console.table) || typeof navigator < "u" && navigator.userAgent && (t = navigator.userAgent.toLowerCase().match(/firefox\/(\d+)/)) && parseInt(t[1], 10) >= 31 || typeof navigator < "u" && navigator.userAgent && navigator.userAgent.toLowerCase().match(/applewebkit\/(\d+)/);
  }
  function a(t) {
    if (t[0] = (this.useColors ? "%c" : "") + this.namespace + (this.useColors ? " %c" : " ") + t[0] + (this.useColors ? "%c " : " ") + "+" + o.exports.humanize(this.diff), !this.useColors) return;
    let i = "color: " + this.color;
    t.splice(1, 0, i, "color: inherit");
    let u = 0, d = 0;
    t[0].replace(/%[a-zA-Z%]/g, (p) => {
      p !== "%%" && (u++, p === "%c" && (d = u));
    }), t.splice(d, 0, i);
  }
  g.log = console.debug || console.log || (() => {
  });
  function l(t) {
    try {
      t ? g.storage.setItem("debug", t) : g.storage.removeItem("debug");
    } catch {
    }
  }
  function e() {
    let t;
    try {
      t = g.storage.getItem("debug") || g.storage.getItem("DEBUG");
    } catch {
    }
    return !t && typeof Re < "u" && "env" in Re && (t = Re.env.DEBUG), t;
  }
  function r() {
    try {
      return localStorage;
    } catch {
    }
  }
  o.exports = ul()(g);
  var { formatters: n } = o.exports;
  n.j = function(t) {
    try {
      return JSON.stringify(t);
    } catch (i) {
      return "[UnexpectedJSONParseError]: " + i.message;
    }
  };
}), cl = de((g, o) => {
  le(), ce(), ue();
  var s = sl(), { EventEmitter: a } = (At(), Oe(yt)), l = al(), e = Cs(), r = at()("mqtt-packet:parser"), n = class Vn extends a {
    constructor() {
      super(), this.parser = this.constructor.parser;
    }
    static parser(i) {
      return this instanceof Vn ? (this.settings = i || {}, this._states = ["_parseHeader", "_parseLength", "_parsePayload", "_newPacket"], this._resetState(), this) : new Vn().parser(i);
    }
    _resetState() {
      r("_resetState: resetting packet, error, _list, and _stateCounter"), this.packet = new l(), this.error = null, this._list = s(), this._stateCounter = 0;
    }
    parse(i) {
      for (this.error && this._resetState(), this._list.append(i), r("parse: current state: %s", this._states[this._stateCounter]); (this.packet.length !== -1 || this._list.length > 0) && this[this._states[this._stateCounter]]() && !this.error; ) this._stateCounter++, r("parse: state complete. _stateCounter is now: %d", this._stateCounter), r("parse: packet.length: %d, buffer list length: %d", this.packet.length, this._list.length), this._stateCounter >= this._states.length && (this._stateCounter = 0);
      return r("parse: exited while loop. packet: %d, buffer list length: %d", this.packet.length, this._list.length), this._list.length;
    }
    _parseHeader() {
      let i = this._list.readUInt8(0), u = i >> e.CMD_SHIFT;
      this.packet.cmd = e.types[u];
      let d = i & 15, p = e.requiredHeaderFlags[u];
      return p != null && d !== p ? this._emitError(new Error(e.requiredHeaderFlagsErrors[u])) : (this.packet.retain = (i & e.RETAIN_MASK) !== 0, this.packet.qos = i >> e.QOS_SHIFT & e.QOS_MASK, this.packet.qos > 2 ? this._emitError(new Error("Packet must not have both QoS bits set to 1")) : (this.packet.dup = (i & e.DUP_MASK) !== 0, r("_parseHeader: packet: %o", this.packet), this._list.consume(1), !0));
    }
    _parseLength() {
      let i = this._parseVarByteNum(!0);
      return i && (this.packet.length = i.value, this._list.consume(i.bytes)), r("_parseLength %d", i.value), !!i;
    }
    _parsePayload() {
      r("_parsePayload: payload %O", this._list);
      let i = !1;
      if (this.packet.length === 0 || this._list.length >= this.packet.length) {
        switch (this._pos = 0, this.packet.cmd) {
          case "connect":
            this._parseConnect();
            break;
          case "connack":
            this._parseConnack();
            break;
          case "publish":
            this._parsePublish();
            break;
          case "puback":
          case "pubrec":
          case "pubrel":
          case "pubcomp":
            this._parseConfirmation();
            break;
          case "subscribe":
            this._parseSubscribe();
            break;
          case "suback":
            this._parseSuback();
            break;
          case "unsubscribe":
            this._parseUnsubscribe();
            break;
          case "unsuback":
            this._parseUnsuback();
            break;
          case "pingreq":
          case "pingresp":
            break;
          case "disconnect":
            this._parseDisconnect();
            break;
          case "auth":
            this._parseAuth();
            break;
          default:
            this._emitError(new Error("Not supported"));
        }
        i = !0;
      }
      return r("_parsePayload complete result: %s", i), i;
    }
    _parseConnect() {
      r("_parseConnect");
      let i, u, d, p, b = {}, f = this.packet, y = this._parseString();
      if (y === null) return this._emitError(new Error("Cannot parse protocolId"));
      if (y !== "MQTT" && y !== "MQIsdp") return this._emitError(new Error("Invalid protocolId"));
      if (f.protocolId = y, this._pos >= this._list.length) return this._emitError(new Error("Packet too short"));
      if (f.protocolVersion = this._list.readUInt8(this._pos), f.protocolVersion >= 128 && (f.bridgeMode = !0, f.protocolVersion = f.protocolVersion - 128), f.protocolVersion !== 3 && f.protocolVersion !== 4 && f.protocolVersion !== 5) return this._emitError(new Error("Invalid protocol version"));
      if (this._pos++, this._pos >= this._list.length) return this._emitError(new Error("Packet too short"));
      if (this._list.readUInt8(this._pos) & 1) return this._emitError(new Error("Connect flag bit 0 must be 0, but got 1"));
      b.username = this._list.readUInt8(this._pos) & e.USERNAME_MASK, b.password = this._list.readUInt8(this._pos) & e.PASSWORD_MASK, b.will = this._list.readUInt8(this._pos) & e.WILL_FLAG_MASK;
      let m = !!(this._list.readUInt8(this._pos) & e.WILL_RETAIN_MASK), S = (this._list.readUInt8(this._pos) & e.WILL_QOS_MASK) >> e.WILL_QOS_SHIFT;
      if (b.will) f.will = {}, f.will.retain = m, f.will.qos = S;
      else {
        if (m) return this._emitError(new Error("Will Retain Flag must be set to zero when Will Flag is set to 0"));
        if (S) return this._emitError(new Error("Will QoS must be set to zero when Will Flag is set to 0"));
      }
      if (f.clean = (this._list.readUInt8(this._pos) & e.CLEAN_SESSION_MASK) !== 0, this._pos++, f.keepalive = this._parseNum(), f.keepalive === -1) return this._emitError(new Error("Packet too short"));
      if (f.protocolVersion === 5) {
        let _ = this._parseProperties();
        Object.getOwnPropertyNames(_).length && (f.properties = _);
      }
      let h = this._parseString();
      if (h === null) return this._emitError(new Error("Packet too short"));
      if (f.clientId = h, r("_parseConnect: packet.clientId: %s", f.clientId), b.will) {
        if (f.protocolVersion === 5) {
          let _ = this._parseProperties();
          Object.getOwnPropertyNames(_).length && (f.will.properties = _);
        }
        if (i = this._parseString(), i === null) return this._emitError(new Error("Cannot parse will topic"));
        if (f.will.topic = i, r("_parseConnect: packet.will.topic: %s", f.will.topic), u = this._parseBuffer(), u === null) return this._emitError(new Error("Cannot parse will payload"));
        f.will.payload = u, r("_parseConnect: packet.will.paylaod: %s", f.will.payload);
      }
      if (b.username) {
        if (p = this._parseString(), p === null) return this._emitError(new Error("Cannot parse username"));
        f.username = p, r("_parseConnect: packet.username: %s", f.username);
      }
      if (b.password) {
        if (d = this._parseBuffer(), d === null) return this._emitError(new Error("Cannot parse password"));
        f.password = d;
      }
      return this.settings = f, r("_parseConnect: complete"), f;
    }
    _parseConnack() {
      r("_parseConnack");
      let i = this.packet;
      if (this._list.length < 1) return null;
      let u = this._list.readUInt8(this._pos++);
      if (u > 1) return this._emitError(new Error("Invalid connack flags, bits 7-1 must be set to 0"));
      if (i.sessionPresent = !!(u & e.SESSIONPRESENT_MASK), this.settings.protocolVersion === 5) this._list.length >= 2 ? i.reasonCode = this._list.readUInt8(this._pos++) : i.reasonCode = 0;
      else {
        if (this._list.length < 2) return null;
        i.returnCode = this._list.readUInt8(this._pos++);
      }
      if (i.returnCode === -1 || i.reasonCode === -1) return this._emitError(new Error("Cannot parse return code"));
      if (this.settings.protocolVersion === 5) {
        let d = this._parseProperties();
        Object.getOwnPropertyNames(d).length && (i.properties = d);
      }
      r("_parseConnack: complete");
    }
    _parsePublish() {
      r("_parsePublish");
      let i = this.packet;
      if (i.topic = this._parseString(), i.topic === null) return this._emitError(new Error("Cannot parse topic"));
      if (!(i.qos > 0 && !this._parseMessageId())) {
        if (this.settings.protocolVersion === 5) {
          let u = this._parseProperties();
          Object.getOwnPropertyNames(u).length && (i.properties = u);
        }
        i.payload = this._list.slice(this._pos, i.length), r("_parsePublish: payload from buffer list: %o", i.payload);
      }
    }
    _parseSubscribe() {
      r("_parseSubscribe");
      let i = this.packet, u, d, p, b, f, y, m;
      if (i.subscriptions = [], !!this._parseMessageId()) {
        if (this.settings.protocolVersion === 5) {
          let S = this._parseProperties();
          Object.getOwnPropertyNames(S).length && (i.properties = S);
        }
        if (i.length <= 0) return this._emitError(new Error("Malformed subscribe, no payload specified"));
        for (; this._pos < i.length; ) {
          if (u = this._parseString(), u === null) return this._emitError(new Error("Cannot parse topic"));
          if (this._pos >= i.length) return this._emitError(new Error("Malformed Subscribe Payload"));
          if (d = this._parseByte(), this.settings.protocolVersion === 5) {
            if (d & 192) return this._emitError(new Error("Invalid subscribe topic flag bits, bits 7-6 must be 0"));
          } else if (d & 252) return this._emitError(new Error("Invalid subscribe topic flag bits, bits 7-2 must be 0"));
          if (p = d & e.SUBSCRIBE_OPTIONS_QOS_MASK, p > 2) return this._emitError(new Error("Invalid subscribe QoS, must be <= 2"));
          if (y = (d >> e.SUBSCRIBE_OPTIONS_NL_SHIFT & e.SUBSCRIBE_OPTIONS_NL_MASK) !== 0, f = (d >> e.SUBSCRIBE_OPTIONS_RAP_SHIFT & e.SUBSCRIBE_OPTIONS_RAP_MASK) !== 0, b = d >> e.SUBSCRIBE_OPTIONS_RH_SHIFT & e.SUBSCRIBE_OPTIONS_RH_MASK, b > 2) return this._emitError(new Error("Invalid retain handling, must be <= 2"));
          m = { topic: u, qos: p }, this.settings.protocolVersion === 5 ? (m.nl = y, m.rap = f, m.rh = b) : this.settings.bridgeMode && (m.rh = 0, m.rap = !0, m.nl = !0), r("_parseSubscribe: push subscription `%s` to subscription", m), i.subscriptions.push(m);
        }
      }
    }
    _parseSuback() {
      r("_parseSuback");
      let i = this.packet;
      if (this.packet.granted = [], !!this._parseMessageId()) {
        if (this.settings.protocolVersion === 5) {
          let u = this._parseProperties();
          Object.getOwnPropertyNames(u).length && (i.properties = u);
        }
        if (i.length <= 0) return this._emitError(new Error("Malformed suback, no payload specified"));
        for (; this._pos < this.packet.length; ) {
          let u = this._list.readUInt8(this._pos++);
          if (this.settings.protocolVersion === 5) {
            if (!e.MQTT5_SUBACK_CODES[u]) return this._emitError(new Error("Invalid suback code"));
          } else if (u > 2 && u !== 128) return this._emitError(new Error("Invalid suback QoS, must be 0, 1, 2 or 128"));
          this.packet.granted.push(u);
        }
      }
    }
    _parseUnsubscribe() {
      r("_parseUnsubscribe");
      let i = this.packet;
      if (i.unsubscriptions = [], !!this._parseMessageId()) {
        if (this.settings.protocolVersion === 5) {
          let u = this._parseProperties();
          Object.getOwnPropertyNames(u).length && (i.properties = u);
        }
        if (i.length <= 0) return this._emitError(new Error("Malformed unsubscribe, no payload specified"));
        for (; this._pos < i.length; ) {
          let u = this._parseString();
          if (u === null) return this._emitError(new Error("Cannot parse topic"));
          r("_parseUnsubscribe: push topic `%s` to unsubscriptions", u), i.unsubscriptions.push(u);
        }
      }
    }
    _parseUnsuback() {
      r("_parseUnsuback");
      let i = this.packet;
      if (!this._parseMessageId()) return this._emitError(new Error("Cannot parse messageId"));
      if ((this.settings.protocolVersion === 3 || this.settings.protocolVersion === 4) && i.length !== 2) return this._emitError(new Error("Malformed unsuback, payload length must be 2"));
      if (i.length <= 0) return this._emitError(new Error("Malformed unsuback, no payload specified"));
      if (this.settings.protocolVersion === 5) {
        let u = this._parseProperties();
        for (Object.getOwnPropertyNames(u).length && (i.properties = u), i.granted = []; this._pos < this.packet.length; ) {
          let d = this._list.readUInt8(this._pos++);
          if (!e.MQTT5_UNSUBACK_CODES[d]) return this._emitError(new Error("Invalid unsuback code"));
          this.packet.granted.push(d);
        }
      }
    }
    _parseConfirmation() {
      r("_parseConfirmation: packet.cmd: `%s`", this.packet.cmd);
      let i = this.packet;
      if (this._parseMessageId(), this.settings.protocolVersion === 5) {
        if (i.length > 2) {
          switch (i.reasonCode = this._parseByte(), this.packet.cmd) {
            case "puback":
            case "pubrec":
              if (!e.MQTT5_PUBACK_PUBREC_CODES[i.reasonCode]) return this._emitError(new Error("Invalid " + this.packet.cmd + " reason code"));
              break;
            case "pubrel":
            case "pubcomp":
              if (!e.MQTT5_PUBREL_PUBCOMP_CODES[i.reasonCode]) return this._emitError(new Error("Invalid " + this.packet.cmd + " reason code"));
              break;
          }
          r("_parseConfirmation: packet.reasonCode `%d`", i.reasonCode);
        } else i.reasonCode = 0;
        if (i.length > 3) {
          let u = this._parseProperties();
          Object.getOwnPropertyNames(u).length && (i.properties = u);
        }
      }
      return !0;
    }
    _parseDisconnect() {
      let i = this.packet;
      if (r("_parseDisconnect"), this.settings.protocolVersion === 5) {
        this._list.length > 0 ? (i.reasonCode = this._parseByte(), e.MQTT5_DISCONNECT_CODES[i.reasonCode] || this._emitError(new Error("Invalid disconnect reason code"))) : i.reasonCode = 0;
        let u = this._parseProperties();
        Object.getOwnPropertyNames(u).length && (i.properties = u);
      }
      return r("_parseDisconnect result: true"), !0;
    }
    _parseAuth() {
      r("_parseAuth");
      let i = this.packet;
      if (this.settings.protocolVersion !== 5) return this._emitError(new Error("Not supported auth packet for this version MQTT"));
      if (i.reasonCode = this._parseByte(), !e.MQTT5_AUTH_CODES[i.reasonCode]) return this._emitError(new Error("Invalid auth reason code"));
      let u = this._parseProperties();
      return Object.getOwnPropertyNames(u).length && (i.properties = u), r("_parseAuth: result: true"), !0;
    }
    _parseMessageId() {
      let i = this.packet;
      return i.messageId = this._parseNum(), i.messageId === null ? (this._emitError(new Error("Cannot parse messageId")), !1) : (r("_parseMessageId: packet.messageId %d", i.messageId), !0);
    }
    _parseString(i) {
      let u = this._parseNum(), d = u + this._pos;
      if (u === -1 || d > this._list.length || d > this.packet.length) return null;
      let p = this._list.toString("utf8", this._pos, d);
      return this._pos += u, r("_parseString: result: %s", p), p;
    }
    _parseStringPair() {
      return r("_parseStringPair"), { name: this._parseString(), value: this._parseString() };
    }
    _parseBuffer() {
      let i = this._parseNum(), u = i + this._pos;
      if (i === -1 || u > this._list.length || u > this.packet.length) return null;
      let d = this._list.slice(this._pos, u);
      return this._pos += i, r("_parseBuffer: result: %o", d), d;
    }
    _parseNum() {
      if (this._list.length - this._pos < 2) return -1;
      let i = this._list.readUInt16BE(this._pos);
      return this._pos += 2, r("_parseNum: result: %s", i), i;
    }
    _parse4ByteNum() {
      if (this._list.length - this._pos < 4) return -1;
      let i = this._list.readUInt32BE(this._pos);
      return this._pos += 4, r("_parse4ByteNum: result: %s", i), i;
    }
    _parseVarByteNum(i) {
      r("_parseVarByteNum");
      let u = 4, d = 0, p = 1, b = 0, f = !1, y, m = this._pos ? this._pos : 0;
      for (; d < u && m + d < this._list.length; ) {
        if (y = this._list.readUInt8(m + d++), b += p * (y & e.VARBYTEINT_MASK), p *= 128, (y & e.VARBYTEINT_FIN_MASK) === 0) {
          f = !0;
          break;
        }
        if (this._list.length <= d) break;
      }
      return !f && d === u && this._list.length >= d && this._emitError(new Error("Invalid variable byte integer")), m && (this._pos += d), f ? i ? f = { bytes: d, value: b } : f = b : f = !1, r("_parseVarByteNum: result: %o", f), f;
    }
    _parseByte() {
      let i;
      return this._pos < this._list.length && (i = this._list.readUInt8(this._pos), this._pos++), r("_parseByte: result: %o", i), i;
    }
    _parseByType(i) {
      switch (r("_parseByType: type: %s", i), i) {
        case "byte":
          return this._parseByte() !== 0;
        case "int8":
          return this._parseByte();
        case "int16":
          return this._parseNum();
        case "int32":
          return this._parse4ByteNum();
        case "var":
          return this._parseVarByteNum();
        case "string":
          return this._parseString();
        case "pair":
          return this._parseStringPair();
        case "binary":
          return this._parseBuffer();
      }
    }
    _parseProperties() {
      r("_parseProperties");
      let i = this._parseVarByteNum(), u = this._pos + i, d = {};
      for (; this._pos < u; ) {
        let p = this._parseByte();
        if (!p) return this._emitError(new Error("Cannot parse property code type")), !1;
        let b = e.propertiesCodes[p];
        if (!b) return this._emitError(new Error("Unknown property")), !1;
        if (b === "userProperties") {
          d[b] || (d[b] = /* @__PURE__ */ Object.create(null));
          let f = this._parseByType(e.propertiesTypes[b]);
          if (d[b][f.name]) if (Array.isArray(d[b][f.name])) d[b][f.name].push(f.value);
          else {
            let y = d[b][f.name];
            d[b][f.name] = [y], d[b][f.name].push(f.value);
          }
          else d[b][f.name] = f.value;
          continue;
        }
        d[b] ? Array.isArray(d[b]) ? d[b].push(this._parseByType(e.propertiesTypes[b])) : (d[b] = [d[b]], d[b].push(this._parseByType(e.propertiesTypes[b]))) : d[b] = this._parseByType(e.propertiesTypes[b]);
      }
      return d;
    }
    _newPacket() {
      return r("_newPacket"), this.packet && (this._list.consume(this.packet.length), r("_newPacket: parser emit packet: packet.cmd: %s, packet.payload: %s, packet.length: %d", this.packet.cmd, this.packet.payload, this.packet.length), this.emit("packet", this.packet)), r("_newPacket: new packet"), this.packet = new l(), this._pos = 0, !0;
    }
    _emitError(i) {
      r("_emitError", i), this.error = i, this.emit("error", i);
    }
  };
  o.exports = n;
}), fl = de((g, o) => {
  le(), ce(), ue();
  var { Buffer: s } = (Be(), Oe(Ne)), a = 65536, l = {}, e = s.isBuffer(s.from([1, 2]).subarray(0, 1));
  function r(u) {
    let d = s.allocUnsafe(2);
    return d.writeUInt8(u >> 8, 0), d.writeUInt8(u & 255, 1), d;
  }
  function n() {
    for (let u = 0; u < a; u++) l[u] = r(u);
  }
  function t(u) {
    let d = 0, p = 0, b = s.allocUnsafe(4);
    do
      d = u % 128 | 0, u = u / 128 | 0, u > 0 && (d = d | 128), b.writeUInt8(d, p++);
    while (u > 0 && p < 4);
    return u > 0 && (p = 0), e ? b.subarray(0, p) : b.slice(0, p);
  }
  function i(u) {
    let d = s.allocUnsafe(4);
    return d.writeUInt32BE(u, 0), d;
  }
  o.exports = { cache: l, generateCache: n, generateNumber: r, genBufVariableByteInt: t, generate4ByteBuffer: i };
}), hl = de((g, o) => {
  le(), ce(), ue(), typeof Re > "u" || !Re.version || Re.version.indexOf("v0.") === 0 || Re.version.indexOf("v1.") === 0 && Re.version.indexOf("v1.8.") !== 0 ? o.exports = { nextTick: s } : o.exports = Re;
  function s(a, l, e, r) {
    if (typeof a != "function") throw new TypeError('"callback" argument must be a function');
    var n = arguments.length, t, i;
    switch (n) {
      case 0:
      case 1:
        return Re.nextTick(a);
      case 2:
        return Re.nextTick(function() {
          a.call(null, l);
        });
      case 3:
        return Re.nextTick(function() {
          a.call(null, l, e);
        });
      case 4:
        return Re.nextTick(function() {
          a.call(null, l, e, r);
        });
      default:
        for (t = new Array(n - 1), i = 0; i < t.length; ) t[i++] = arguments[i];
        return Re.nextTick(function() {
          a.apply(null, t);
        });
    }
  }
}), Ms = de((g, o) => {
  le(), ce(), ue();
  var s = Cs(), { Buffer: a } = (Be(), Oe(Ne)), l = a.allocUnsafe(0), e = a.from([0]), r = fl(), n = hl().nextTick, t = at()("mqtt-packet:writeToStream"), i = r.cache, u = r.generateNumber, d = r.generateCache, p = r.genBufVariableByteInt, b = r.generate4ByteBuffer, f = Q, y = !0;
  function m(K, N, ne) {
    switch (t("generate called"), N.cork && (N.cork(), n(S, N)), y && (y = !1, d()), t("generate: packet.cmd: %s", K.cmd), K.cmd) {
      case "connect":
        return h(K, N);
      case "connack":
        return _(K, N, ne);
      case "publish":
        return I(K, N, ne);
      case "puback":
      case "pubrec":
      case "pubrel":
      case "pubcomp":
        return v(K, N, ne);
      case "subscribe":
        return A(K, N, ne);
      case "suback":
        return E(K, N, ne);
      case "unsubscribe":
        return T(K, N, ne);
      case "unsuback":
        return C(K, N, ne);
      case "pingreq":
      case "pingresp":
        return O(K, N);
      case "disconnect":
        return U(K, N, ne);
      case "auth":
        return k(K, N, ne);
      default:
        return N.destroy(new Error("Unknown command")), !1;
    }
  }
  Object.defineProperty(m, "cacheNumbers", { get() {
    return f === Q;
  }, set(K) {
    K ? ((!i || Object.keys(i).length === 0) && (y = !0), f = Q) : (y = !1, f = V);
  } });
  function S(K) {
    K.uncork();
  }
  function h(K, N, ne) {
    let z = K || {}, G = z.protocolId || "MQTT", Y = z.protocolVersion || 4, ye = z.will, oe = z.clean, M = z.keepalive || 0, W = z.clientId || "", ee = z.username, he = z.password, pe = z.properties;
    oe === void 0 && (oe = !0);
    let be = 0;
    if (typeof G != "string" && !a.isBuffer(G)) return N.destroy(new Error("Invalid protocolId")), !1;
    if (be += G.length + 2, Y !== 3 && Y !== 4 && Y !== 5) return N.destroy(new Error("Invalid protocol version")), !1;
    if (be += 1, (typeof W == "string" || a.isBuffer(W)) && (W || Y >= 4) && (W || oe)) be += a.byteLength(W) + 2;
    else {
      if (Y < 4) return N.destroy(new Error("clientId must be supplied before 3.1.1")), !1;
      if (oe * 1 === 0) return N.destroy(new Error("clientId must be given if cleanSession set to 0")), !1;
    }
    if (typeof M != "number" || M < 0 || M > 65535 || M % 1 !== 0) return N.destroy(new Error("Invalid keepalive")), !1;
    be += 2, be += 1;
    let q, ge;
    if (Y === 5) {
      if (q = Z(N, pe), !q) return !1;
      be += q.length;
    }
    if (ye) {
      if (typeof ye != "object") return N.destroy(new Error("Invalid will")), !1;
      if (!ye.topic || typeof ye.topic != "string") return N.destroy(new Error("Invalid will topic")), !1;
      if (be += a.byteLength(ye.topic) + 2, be += 2, ye.payload) if (ye.payload.length >= 0) typeof ye.payload == "string" ? be += a.byteLength(ye.payload) : be += ye.payload.length;
      else return N.destroy(new Error("Invalid will payload")), !1;
      if (ge = {}, Y === 5) {
        if (ge = Z(N, ye.properties), !ge) return !1;
        be += ge.length;
      }
    }
    let ve = !1;
    if (ee != null) if (we(ee)) ve = !0, be += a.byteLength(ee) + 2;
    else return N.destroy(new Error("Invalid username")), !1;
    if (he != null) {
      if (!ve) return N.destroy(new Error("Username is required to use password")), !1;
      if (we(he)) be += te(he) + 2;
      else return N.destroy(new Error("Invalid password")), !1;
    }
    N.write(s.CONNECT_HEADER), D(N, be), F(N, G), z.bridgeMode && (Y += 128), N.write(Y === 131 ? s.VERSION131 : Y === 132 ? s.VERSION132 : Y === 4 ? s.VERSION4 : Y === 5 ? s.VERSION5 : s.VERSION3);
    let se = 0;
    return se |= ee != null ? s.USERNAME_MASK : 0, se |= he != null ? s.PASSWORD_MASK : 0, se |= ye && ye.retain ? s.WILL_RETAIN_MASK : 0, se |= ye && ye.qos ? ye.qos << s.WILL_QOS_SHIFT : 0, se |= ye ? s.WILL_FLAG_MASK : 0, se |= oe ? s.CLEAN_SESSION_MASK : 0, N.write(a.from([se])), f(N, M), Y === 5 && q.write(), F(N, W), ye && (Y === 5 && ge.write(), B(N, ye.topic), F(N, ye.payload)), ee != null && F(N, ee), he != null && F(N, he), !0;
  }
  function _(K, N, ne) {
    let z = ne ? ne.protocolVersion : 4, G = K || {}, Y = z === 5 ? G.reasonCode : G.returnCode, ye = G.properties, oe = 2;
    if (typeof Y != "number") return N.destroy(new Error("Invalid return code")), !1;
    let M = null;
    if (z === 5) {
      if (M = Z(N, ye), !M) return !1;
      oe += M.length;
    }
    return N.write(s.CONNACK_HEADER), D(N, oe), N.write(G.sessionPresent ? s.SESSIONPRESENT_HEADER : e), N.write(a.from([Y])), M?.write(), !0;
  }
  function I(K, N, ne) {
    t("publish: packet: %o", K);
    let z = ne ? ne.protocolVersion : 4, G = K || {}, Y = G.qos || 0, ye = G.retain ? s.RETAIN_MASK : 0, oe = G.topic, M = G.payload || l, W = G.messageId, ee = G.properties, he = 0;
    if (typeof oe == "string") he += a.byteLength(oe) + 2;
    else if (a.isBuffer(oe)) he += oe.length + 2;
    else return N.destroy(new Error("Invalid topic")), !1;
    if (a.isBuffer(M) ? he += M.length : he += a.byteLength(M), Y && typeof W != "number") return N.destroy(new Error("Invalid messageId")), !1;
    Y && (he += 2);
    let pe = null;
    if (z === 5) {
      if (pe = Z(N, ee), !pe) return !1;
      he += pe.length;
    }
    return N.write(s.PUBLISH_HEADER[Y][G.dup ? 1 : 0][ye ? 1 : 0]), D(N, he), f(N, te(oe)), N.write(oe), Y > 0 && f(N, W), pe?.write(), t("publish: payload: %o", M), N.write(M);
  }
  function v(K, N, ne) {
    let z = ne ? ne.protocolVersion : 4, G = K || {}, Y = G.cmd || "puback", ye = G.messageId, oe = G.dup && Y === "pubrel" ? s.DUP_MASK : 0, M = 0, W = G.reasonCode, ee = G.properties, he = z === 5 ? 3 : 2;
    if (Y === "pubrel" && (M = 1), typeof ye != "number") return N.destroy(new Error("Invalid messageId")), !1;
    let pe = null;
    if (z === 5 && typeof ee == "object") {
      if (pe = R(N, ee, ne, he), !pe) return !1;
      he += pe.length;
    }
    return N.write(s.ACKS[Y][M][oe][0]), he === 3 && (he += W !== 0 ? 1 : -1), D(N, he), f(N, ye), z === 5 && he !== 2 && N.write(a.from([W])), pe !== null ? pe.write() : he === 4 && N.write(a.from([0])), !0;
  }
  function A(K, N, ne) {
    t("subscribe: packet: ");
    let z = ne ? ne.protocolVersion : 4, G = K || {}, Y = G.dup ? s.DUP_MASK : 0, ye = G.messageId, oe = G.subscriptions, M = G.properties, W = 0;
    if (typeof ye != "number") return N.destroy(new Error("Invalid messageId")), !1;
    W += 2;
    let ee = null;
    if (z === 5) {
      if (ee = Z(N, M), !ee) return !1;
      W += ee.length;
    }
    if (typeof oe == "object" && oe.length) for (let pe = 0; pe < oe.length; pe += 1) {
      let be = oe[pe].topic, q = oe[pe].qos;
      if (typeof be != "string") return N.destroy(new Error("Invalid subscriptions - invalid topic")), !1;
      if (typeof q != "number") return N.destroy(new Error("Invalid subscriptions - invalid qos")), !1;
      if (z === 5) {
        if (typeof (oe[pe].nl || !1) != "boolean") return N.destroy(new Error("Invalid subscriptions - invalid No Local")), !1;
        if (typeof (oe[pe].rap || !1) != "boolean") return N.destroy(new Error("Invalid subscriptions - invalid Retain as Published")), !1;
        let ge = oe[pe].rh || 0;
        if (typeof ge != "number" || ge > 2) return N.destroy(new Error("Invalid subscriptions - invalid Retain Handling")), !1;
      }
      W += a.byteLength(be) + 2 + 1;
    }
    else return N.destroy(new Error("Invalid subscriptions")), !1;
    t("subscribe: writing to stream: %o", s.SUBSCRIBE_HEADER), N.write(s.SUBSCRIBE_HEADER[1][Y ? 1 : 0][0]), D(N, W), f(N, ye), ee !== null && ee.write();
    let he = !0;
    for (let pe of oe) {
      let be = pe.topic, q = pe.qos, ge = +pe.nl, ve = +pe.rap, se = pe.rh, ke;
      B(N, be), ke = s.SUBSCRIBE_OPTIONS_QOS[q], z === 5 && (ke |= ge ? s.SUBSCRIBE_OPTIONS_NL : 0, ke |= ve ? s.SUBSCRIBE_OPTIONS_RAP : 0, ke |= se ? s.SUBSCRIBE_OPTIONS_RH[se] : 0), he = N.write(a.from([ke]));
    }
    return he;
  }
  function E(K, N, ne) {
    let z = ne ? ne.protocolVersion : 4, G = K || {}, Y = G.messageId, ye = G.granted, oe = G.properties, M = 0;
    if (typeof Y != "number") return N.destroy(new Error("Invalid messageId")), !1;
    if (M += 2, typeof ye == "object" && ye.length) for (let ee = 0; ee < ye.length; ee += 1) {
      if (typeof ye[ee] != "number") return N.destroy(new Error("Invalid qos vector")), !1;
      M += 1;
    }
    else return N.destroy(new Error("Invalid qos vector")), !1;
    let W = null;
    if (z === 5) {
      if (W = R(N, oe, ne, M), !W) return !1;
      M += W.length;
    }
    return N.write(s.SUBACK_HEADER), D(N, M), f(N, Y), W !== null && W.write(), N.write(a.from(ye));
  }
  function T(K, N, ne) {
    let z = ne ? ne.protocolVersion : 4, G = K || {}, Y = G.messageId, ye = G.dup ? s.DUP_MASK : 0, oe = G.unsubscriptions, M = G.properties, W = 0;
    if (typeof Y != "number") return N.destroy(new Error("Invalid messageId")), !1;
    if (W += 2, typeof oe == "object" && oe.length) for (let pe = 0; pe < oe.length; pe += 1) {
      if (typeof oe[pe] != "string") return N.destroy(new Error("Invalid unsubscriptions")), !1;
      W += a.byteLength(oe[pe]) + 2;
    }
    else return N.destroy(new Error("Invalid unsubscriptions")), !1;
    let ee = null;
    if (z === 5) {
      if (ee = Z(N, M), !ee) return !1;
      W += ee.length;
    }
    N.write(s.UNSUBSCRIBE_HEADER[1][ye ? 1 : 0][0]), D(N, W), f(N, Y), ee !== null && ee.write();
    let he = !0;
    for (let pe = 0; pe < oe.length; pe++) he = B(N, oe[pe]);
    return he;
  }
  function C(K, N, ne) {
    let z = ne ? ne.protocolVersion : 4, G = K || {}, Y = G.messageId, ye = G.dup ? s.DUP_MASK : 0, oe = G.granted, M = G.properties, W = G.cmd, ee = 0, he = 2;
    if (typeof Y != "number") return N.destroy(new Error("Invalid messageId")), !1;
    if (z === 5) if (typeof oe == "object" && oe.length) for (let be = 0; be < oe.length; be += 1) {
      if (typeof oe[be] != "number") return N.destroy(new Error("Invalid qos vector")), !1;
      he += 1;
    }
    else return N.destroy(new Error("Invalid qos vector")), !1;
    let pe = null;
    if (z === 5) {
      if (pe = R(N, M, ne, he), !pe) return !1;
      he += pe.length;
    }
    return N.write(s.ACKS[W][ee][ye][0]), D(N, he), f(N, Y), pe !== null && pe.write(), z === 5 && N.write(a.from(oe)), !0;
  }
  function O(K, N, ne) {
    return N.write(s.EMPTY[K.cmd]);
  }
  function U(K, N, ne) {
    let z = ne ? ne.protocolVersion : 4, G = K || {}, Y = G.reasonCode, ye = G.properties, oe = z === 5 ? 1 : 0, M = null;
    if (z === 5) {
      if (M = R(N, ye, ne, oe), !M) return !1;
      oe += M.length;
    }
    return N.write(a.from([s.codes.disconnect << 4])), D(N, oe), z === 5 && N.write(a.from([Y])), M !== null && M.write(), !0;
  }
  function k(K, N, ne) {
    let z = ne ? ne.protocolVersion : 4, G = K || {}, Y = G.reasonCode, ye = G.properties, oe = z === 5 ? 1 : 0;
    z !== 5 && N.destroy(new Error("Invalid mqtt version for auth packet"));
    let M = R(N, ye, ne, oe);
    return M ? (oe += M.length, N.write(a.from([s.codes.auth << 4])), D(N, oe), N.write(a.from([Y])), M !== null && M.write(), !0) : !1;
  }
  var $ = {};
  function D(K, N) {
    if (N > s.VARBYTEINT_MAX) return K.destroy(new Error(`Invalid variable byte integer: ${N}`)), !1;
    let ne = $[N];
    return ne || (ne = p(N), N < 16384 && ($[N] = ne)), t("writeVarByteInt: writing to stream: %o", ne), K.write(ne);
  }
  function B(K, N) {
    let ne = a.byteLength(N);
    return f(K, ne), t("writeString: %s", N), K.write(N, "utf8");
  }
  function ae(K, N, ne) {
    B(K, N), B(K, ne);
  }
  function Q(K, N) {
    return t("writeNumberCached: number: %d", N), t("writeNumberCached: %o", i[N]), K.write(i[N]);
  }
  function V(K, N) {
    let ne = u(N);
    return t("writeNumberGenerated: %o", ne), K.write(ne);
  }
  function re(K, N) {
    let ne = b(N);
    return t("write4ByteNumber: %o", ne), K.write(ne);
  }
  function F(K, N) {
    typeof N == "string" ? B(K, N) : N ? (f(K, N.length), K.write(N)) : f(K, 0);
  }
  function Z(K, N) {
    if (typeof N != "object" || N.length != null) return { length: 1, write() {
      me(K, {}, 0);
    } };
    let ne = 0;
    function z(G, Y) {
      let ye = s.propertiesTypes[G], oe = 0;
      switch (ye) {
        case "byte": {
          if (typeof Y != "boolean") return K.destroy(new Error(`Invalid ${G}: ${Y}`)), !1;
          oe += 2;
          break;
        }
        case "int8": {
          if (typeof Y != "number" || Y < 0 || Y > 255) return K.destroy(new Error(`Invalid ${G}: ${Y}`)), !1;
          oe += 2;
          break;
        }
        case "binary": {
          if (Y && Y === null) return K.destroy(new Error(`Invalid ${G}: ${Y}`)), !1;
          oe += 1 + a.byteLength(Y) + 2;
          break;
        }
        case "int16": {
          if (typeof Y != "number" || Y < 0 || Y > 65535) return K.destroy(new Error(`Invalid ${G}: ${Y}`)), !1;
          oe += 3;
          break;
        }
        case "int32": {
          if (typeof Y != "number" || Y < 0 || Y > 4294967295) return K.destroy(new Error(`Invalid ${G}: ${Y}`)), !1;
          oe += 5;
          break;
        }
        case "var": {
          if (typeof Y != "number" || Y < 0 || Y > 268435455) return K.destroy(new Error(`Invalid ${G}: ${Y}`)), !1;
          oe += 1 + a.byteLength(p(Y));
          break;
        }
        case "string": {
          if (typeof Y != "string") return K.destroy(new Error(`Invalid ${G}: ${Y}`)), !1;
          oe += 3 + a.byteLength(Y.toString());
          break;
        }
        case "pair": {
          if (typeof Y != "object") return K.destroy(new Error(`Invalid ${G}: ${Y}`)), !1;
          oe += Object.getOwnPropertyNames(Y).reduce((M, W) => {
            let ee = Y[W];
            return Array.isArray(ee) ? M += ee.reduce((he, pe) => (he += 3 + a.byteLength(W.toString()) + 2 + a.byteLength(pe.toString()), he), 0) : M += 3 + a.byteLength(W.toString()) + 2 + a.byteLength(Y[W].toString()), M;
          }, 0);
          break;
        }
        default:
          return K.destroy(new Error(`Invalid property ${G}: ${Y}`)), !1;
      }
      return oe;
    }
    if (N) for (let G in N) {
      let Y = 0, ye = 0, oe = N[G];
      if (oe !== void 0) {
        if (Array.isArray(oe)) for (let M = 0; M < oe.length; M++) {
          if (ye = z(G, oe[M]), !ye) return !1;
          Y += ye;
        }
        else {
          if (ye = z(G, oe), !ye) return !1;
          Y = ye;
        }
        if (!Y) return !1;
        ne += Y;
      }
    }
    return { length: a.byteLength(p(ne)) + ne, write() {
      me(K, N, ne);
    } };
  }
  function R(K, N, ne, z) {
    let G = ["reasonString", "userProperties"], Y = ne && ne.properties && ne.properties.maximumPacketSize ? ne.properties.maximumPacketSize : 0, ye = Z(K, N);
    if (Y) for (; z + ye.length > Y; ) {
      let oe = G.shift();
      if (oe && N[oe]) delete N[oe], ye = Z(K, N);
      else return !1;
    }
    return ye;
  }
  function J(K, N, ne) {
    switch (s.propertiesTypes[N]) {
      case "byte": {
        K.write(a.from([s.properties[N]])), K.write(a.from([+ne]));
        break;
      }
      case "int8": {
        K.write(a.from([s.properties[N]])), K.write(a.from([ne]));
        break;
      }
      case "binary": {
        K.write(a.from([s.properties[N]])), F(K, ne);
        break;
      }
      case "int16": {
        K.write(a.from([s.properties[N]])), f(K, ne);
        break;
      }
      case "int32": {
        K.write(a.from([s.properties[N]])), re(K, ne);
        break;
      }
      case "var": {
        K.write(a.from([s.properties[N]])), D(K, ne);
        break;
      }
      case "string": {
        K.write(a.from([s.properties[N]])), B(K, ne);
        break;
      }
      case "pair": {
        Object.getOwnPropertyNames(ne).forEach((z) => {
          let G = ne[z];
          Array.isArray(G) ? G.forEach((Y) => {
            K.write(a.from([s.properties[N]])), ae(K, z.toString(), Y.toString());
          }) : (K.write(a.from([s.properties[N]])), ae(K, z.toString(), G.toString()));
        });
        break;
      }
      default:
        return K.destroy(new Error(`Invalid property ${N} value: ${ne}`)), !1;
    }
  }
  function me(K, N, ne) {
    D(K, ne);
    for (let z in N) if (Object.prototype.hasOwnProperty.call(N, z) && N[z] != null) {
      let G = N[z];
      if (Array.isArray(G)) for (let Y = 0; Y < G.length; Y++) J(K, z, G[Y]);
      else J(K, z, G);
    }
  }
  function te(K) {
    return K ? K instanceof a ? K.length : a.byteLength(K) : 0;
  }
  function we(K) {
    return typeof K == "string" || K instanceof a;
  }
  o.exports = m;
}), pl = de((g, o) => {
  le(), ce(), ue();
  var s = Ms(), { EventEmitter: a } = (At(), Oe(yt)), { Buffer: l } = (Be(), Oe(Ne));
  function e(n, t) {
    let i = new r();
    return s(n, i, t), i.concat();
  }
  var r = class extends a {
    constructor() {
      super(), this._array = new Array(20), this._i = 0;
    }
    write(n) {
      return this._array[this._i++] = n, !0;
    }
    concat() {
      let n = 0, t = new Array(this._array.length), i = this._array, u = 0, d;
      for (d = 0; d < i.length && i[d] !== void 0; d++) typeof i[d] != "string" ? t[d] = i[d].length : t[d] = l.byteLength(i[d]), n += t[d];
      let p = l.allocUnsafe(n);
      for (d = 0; d < i.length && i[d] !== void 0; d++) typeof i[d] != "string" ? (i[d].copy(p, u), u += t[d]) : (p.write(i[d], u), u += t[d]);
      return p;
    }
    destroy(n) {
      n && this.emit("error", n);
    }
  };
  o.exports = e;
}), dl = de((g) => {
  le(), ce(), ue(), g.parser = cl().parser, g.generate = pl(), g.writeToStream = Ms();
}), gl = de((g, o) => {
  le(), ce(), ue(), o.exports = a;
  function s(e) {
    return e instanceof Ir ? Ir.from(e) : new e.constructor(e.buffer.slice(), e.byteOffset, e.length);
  }
  function a(e) {
    if (e = e || {}, e.circles) return l(e);
    let r = /* @__PURE__ */ new Map();
    if (r.set(Date, (d) => new Date(d)), r.set(Map, (d, p) => new Map(t(Array.from(d), p))), r.set(Set, (d, p) => new Set(t(Array.from(d), p))), e.constructorHandlers) for (let d of e.constructorHandlers) r.set(d[0], d[1]);
    let n = null;
    return e.proto ? u : i;
    function t(d, p) {
      let b = Object.keys(d), f = new Array(b.length);
      for (let y = 0; y < b.length; y++) {
        let m = b[y], S = d[m];
        typeof S != "object" || S === null ? f[m] = S : S.constructor !== Object && (n = r.get(S.constructor)) ? f[m] = n(S, p) : ArrayBuffer.isView(S) ? f[m] = s(S) : f[m] = p(S);
      }
      return f;
    }
    function i(d) {
      if (typeof d != "object" || d === null) return d;
      if (Array.isArray(d)) return t(d, i);
      if (d.constructor !== Object && (n = r.get(d.constructor))) return n(d, i);
      let p = {};
      for (let b in d) {
        if (Object.hasOwnProperty.call(d, b) === !1) continue;
        let f = d[b];
        typeof f != "object" || f === null ? p[b] = f : f.constructor !== Object && (n = r.get(f.constructor)) ? p[b] = n(f, i) : ArrayBuffer.isView(f) ? p[b] = s(f) : p[b] = i(f);
      }
      return p;
    }
    function u(d) {
      if (typeof d != "object" || d === null) return d;
      if (Array.isArray(d)) return t(d, u);
      if (d.constructor !== Object && (n = r.get(d.constructor))) return n(d, u);
      let p = {};
      for (let b in d) {
        let f = d[b];
        typeof f != "object" || f === null ? p[b] = f : f.constructor !== Object && (n = r.get(f.constructor)) ? p[b] = n(f, u) : ArrayBuffer.isView(f) ? p[b] = s(f) : p[b] = u(f);
      }
      return p;
    }
  }
  function l(e) {
    let r = [], n = [], t = /* @__PURE__ */ new Map();
    if (t.set(Date, (b) => new Date(b)), t.set(Map, (b, f) => new Map(u(Array.from(b), f))), t.set(Set, (b, f) => new Set(u(Array.from(b), f))), e.constructorHandlers) for (let b of e.constructorHandlers) t.set(b[0], b[1]);
    let i = null;
    return e.proto ? p : d;
    function u(b, f) {
      let y = Object.keys(b), m = new Array(y.length);
      for (let S = 0; S < y.length; S++) {
        let h = y[S], _ = b[h];
        if (typeof _ != "object" || _ === null) m[h] = _;
        else if (_.constructor !== Object && (i = t.get(_.constructor))) m[h] = i(_, f);
        else if (ArrayBuffer.isView(_)) m[h] = s(_);
        else {
          let I = r.indexOf(_);
          I !== -1 ? m[h] = n[I] : m[h] = f(_);
        }
      }
      return m;
    }
    function d(b) {
      if (typeof b != "object" || b === null) return b;
      if (Array.isArray(b)) return u(b, d);
      if (b.constructor !== Object && (i = t.get(b.constructor))) return i(b, d);
      let f = {};
      r.push(b), n.push(f);
      for (let y in b) {
        if (Object.hasOwnProperty.call(b, y) === !1) continue;
        let m = b[y];
        if (typeof m != "object" || m === null) f[y] = m;
        else if (m.constructor !== Object && (i = t.get(m.constructor))) f[y] = i(m, d);
        else if (ArrayBuffer.isView(m)) f[y] = s(m);
        else {
          let S = r.indexOf(m);
          S !== -1 ? f[y] = n[S] : f[y] = d(m);
        }
      }
      return r.pop(), n.pop(), f;
    }
    function p(b) {
      if (typeof b != "object" || b === null) return b;
      if (Array.isArray(b)) return u(b, p);
      if (b.constructor !== Object && (i = t.get(b.constructor))) return i(b, p);
      let f = {};
      r.push(b), n.push(f);
      for (let y in b) {
        let m = b[y];
        if (typeof m != "object" || m === null) f[y] = m;
        else if (m.constructor !== Object && (i = t.get(m.constructor))) f[y] = i(m, p);
        else if (ArrayBuffer.isView(m)) f[y] = s(m);
        else {
          let S = r.indexOf(m);
          S !== -1 ? f[y] = n[S] : f[y] = p(m);
        }
      }
      return r.pop(), n.pop(), f;
    }
  }
}), yl = de((g, o) => {
  le(), ce(), ue(), o.exports = gl()();
}), js = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "__esModule", { value: !0 }), g.validateTopic = o, g.validateTopics = s;
  function o(a) {
    let l = a.split("/");
    for (let e = 0; e < l.length; e++) if (l[e] !== "+") {
      if (l[e] === "#") return e === l.length - 1;
      if (l[e].indexOf("+") !== -1 || l[e].indexOf("#") !== -1) return !1;
    }
    return !0;
  }
  function s(a) {
    if (a.length === 0) return "empty_topic_list";
    for (let l = 0; l < a.length; l++) if (!o(a[l])) return a[l];
    return null;
  }
}), Ns = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "__esModule", { value: !0 });
  var o = xt(), s = { objectMode: !0 }, a = { clean: !0 }, l = class {
    options;
    _inflights;
    constructor(e) {
      this.options = e || {}, this.options = { ...a, ...e }, this._inflights = /* @__PURE__ */ new Map();
    }
    put(e, r) {
      return this._inflights.set(e.messageId, e), r && r(), this;
    }
    createStream() {
      let e = new o.Readable(s), r = [], n = !1, t = 0;
      return this._inflights.forEach((i, u) => {
        r.push(i);
      }), e._read = () => {
        !n && t < r.length ? e.push(r[t++]) : e.push(null);
      }, e.destroy = (i) => {
        if (!n) return n = !0, setTimeout(() => {
          e.emit("close");
        }, 0), e;
      }, e;
    }
    del(e, r) {
      let n = this._inflights.get(e.messageId);
      return n ? (this._inflights.delete(e.messageId), r(null, n)) : r && r(new Error("missing packet")), this;
    }
    get(e, r) {
      let n = this._inflights.get(e.messageId);
      return n ? r(null, n) : r && r(new Error("missing packet")), this;
    }
    close(e) {
      this.options.clean && (this._inflights = null), e && e();
    }
  };
  g.default = l;
}), ml = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "__esModule", { value: !0 });
  var o = [0, 16, 128, 131, 135, 144, 145, 151, 153], s = (a, l, e) => {
    a.log("handlePublish: packet %o", l), e = typeof e < "u" ? e : a.noop;
    let r = l.topic.toString(), n = l.payload, { qos: t } = l, { messageId: i } = l, { options: u } = a;
    if (a.options.protocolVersion === 5) {
      let d;
      if (l.properties && (d = l.properties.topicAlias), typeof d < "u") if (r.length === 0) if (d > 0 && d <= 65535) {
        let p = a.topicAliasRecv.getTopicByAlias(d);
        if (p) r = p, a.log("handlePublish :: topic complemented by alias. topic: %s - alias: %d", r, d);
        else {
          a.log("handlePublish :: unregistered topic alias. alias: %d", d), a.emit("error", new Error("Received unregistered Topic Alias"));
          return;
        }
      } else {
        a.log("handlePublish :: topic alias out of range. alias: %d", d), a.emit("error", new Error("Received Topic Alias is out of range"));
        return;
      }
      else if (a.topicAliasRecv.put(r, d)) a.log("handlePublish :: registered topic: %s - alias: %d", r, d);
      else {
        a.log("handlePublish :: topic alias out of range. alias: %d", d), a.emit("error", new Error("Received Topic Alias is out of range"));
        return;
      }
    }
    switch (a.log("handlePublish: qos %d", t), t) {
      case 2: {
        u.customHandleAcks(r, n, l, (d, p) => {
          if (typeof d == "number" && (p = d, d = null), d) return a.emit("error", d);
          if (o.indexOf(p) === -1) return a.emit("error", new Error("Wrong reason code for pubrec"));
          p ? a._sendPacket({ cmd: "pubrec", messageId: i, reasonCode: p }, e) : a.incomingStore.put(l, () => {
            a._sendPacket({ cmd: "pubrec", messageId: i }, e);
          });
        });
        break;
      }
      case 1: {
        u.customHandleAcks(r, n, l, (d, p) => {
          if (typeof d == "number" && (p = d, d = null), d) return a.emit("error", d);
          if (o.indexOf(p) === -1) return a.emit("error", new Error("Wrong reason code for puback"));
          p || a.emit("message", r, n, l), a.handleMessage(l, (b) => {
            if (b) return e && e(b);
            a._sendPacket({ cmd: "puback", messageId: i, reasonCode: p }, e);
          });
        });
        break;
      }
      case 0:
        a.emit("message", r, n, l), a.handleMessage(l, e);
        break;
      default:
        a.log("handlePublish: unknown QoS. Doing nothing.");
        break;
    }
  };
  g.default = s;
}), bl = de((g, o) => {
  o.exports = { version: "5.15.0" };
}), jt = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "__esModule", { value: !0 }), g.MQTTJS_VERSION = g.nextTick = g.ErrorWithSubackPacket = g.ErrorWithReasonCode = void 0, g.applyMixin = a;
  var o = class Bs extends Error {
    code;
    constructor(e, r) {
      super(e), this.code = r, Object.setPrototypeOf(this, Bs.prototype), Object.getPrototypeOf(this).name = "ErrorWithReasonCode";
    }
  };
  g.ErrorWithReasonCode = o;
  var s = class Ls extends Error {
    packet;
    constructor(e, r) {
      super(e), this.packet = r, Object.setPrototypeOf(this, Ls.prototype), Object.getPrototypeOf(this).name = "ErrorWithSubackPacket";
    }
  };
  g.ErrorWithSubackPacket = s;
  function a(l, e, r = !1) {
    let n = [e];
    for (; ; ) {
      let t = n[0], i = Object.getPrototypeOf(t);
      if (i?.prototype) n.unshift(i);
      else break;
    }
    for (let t of n) for (let i of Object.getOwnPropertyNames(t.prototype)) (r || i !== "constructor") && Object.defineProperty(l.prototype, i, Object.getOwnPropertyDescriptor(t.prototype, i) ?? /* @__PURE__ */ Object.create(null));
  }
  g.nextTick = typeof Re?.nextTick == "function" ? Re.nextTick : (l) => {
    setTimeout(l, 0);
  }, g.MQTTJS_VERSION = bl().version;
}), Or = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "__esModule", { value: !0 }), g.ReasonCodes = void 0;
  var o = jt();
  g.ReasonCodes = { 0: "", 1: "Unacceptable protocol version", 2: "Identifier rejected", 3: "Server unavailable", 4: "Bad username or password", 5: "Not authorized", 16: "No matching subscribers", 17: "No subscription existed", 128: "Unspecified error", 129: "Malformed Packet", 130: "Protocol Error", 131: "Implementation specific error", 132: "Unsupported Protocol Version", 133: "Client Identifier not valid", 134: "Bad User Name or Password", 135: "Not authorized", 136: "Server unavailable", 137: "Server busy", 138: "Banned", 139: "Server shutting down", 140: "Bad authentication method", 141: "Keep Alive timeout", 142: "Session taken over", 143: "Topic Filter invalid", 144: "Topic Name invalid", 145: "Packet identifier in use", 146: "Packet Identifier not found", 147: "Receive Maximum exceeded", 148: "Topic Alias invalid", 149: "Packet too large", 150: "Message rate too high", 151: "Quota exceeded", 152: "Administrative action", 153: "Payload format invalid", 154: "Retain not supported", 155: "QoS not supported", 156: "Use another server", 157: "Server moved", 158: "Shared Subscriptions not supported", 159: "Connection rate exceeded", 160: "Maximum connect time", 161: "Subscription Identifiers not supported", 162: "Wildcard Subscriptions not supported" };
  var s = (a, l) => {
    let { messageId: e } = l, r = l.cmd, n = null, t = a.outgoing[e] ? a.outgoing[e].cb : null, i = null;
    if (!t) {
      a.log("_handleAck :: Server sent an ack in error. Ignoring.");
      return;
    }
    switch (a.log("_handleAck :: packet type", r), r) {
      case "pubcomp":
      case "puback": {
        let u = l.reasonCode;
        u && u > 0 && u !== 16 ? (i = new o.ErrorWithReasonCode(`Publish error: ${g.ReasonCodes[u]}`, u), a._removeOutgoingAndStoreMessage(e, () => {
          t(i, l);
        })) : a._removeOutgoingAndStoreMessage(e, t);
        break;
      }
      case "pubrec": {
        n = { cmd: "pubrel", qos: 2, messageId: e };
        let u = l.reasonCode;
        u && u > 0 && u !== 16 ? (i = new o.ErrorWithReasonCode(`Publish error: ${g.ReasonCodes[u]}`, u), a._removeOutgoingAndStoreMessage(e, () => {
          t(i, l);
        })) : a._sendPacket(n);
        break;
      }
      case "suback": {
        delete a.outgoing[e], a.messageIdProvider.deallocate(e);
        let u = l.granted;
        for (let d = 0; d < u.length; d++) {
          let p = u[d];
          if ((p & 128) !== 0) {
            i = new Error(`Subscribe error: ${g.ReasonCodes[p]}`), i.code = p;
            let b = a.messageIdToTopic[e];
            b && b.forEach((f) => {
              delete a._resubscribeTopics[f];
            });
          }
        }
        delete a.messageIdToTopic[e], a._invokeStoreProcessingQueue(), t(i, l);
        break;
      }
      case "unsuback": {
        delete a.outgoing[e], a.messageIdProvider.deallocate(e), a._invokeStoreProcessingQueue(), t(null, l);
        break;
      }
      default:
        a.emit("error", new Error("unrecognized packet type"));
    }
    a.disconnecting && Object.keys(a.outgoing).length === 0 && a.emit("outgoingEmpty");
  };
  g.default = s;
}), vl = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "__esModule", { value: !0 });
  var o = jt(), s = Or(), a = (l, e) => {
    let { options: r } = l, n = r.protocolVersion, t = n === 5 ? e.reasonCode : e.returnCode;
    if (n !== 5) {
      let i = new o.ErrorWithReasonCode(`Protocol error: Auth packets are only supported in MQTT 5. Your version:${n}`, t);
      l.emit("error", i);
      return;
    }
    l.handleAuth(e, (i, u) => {
      if (i) {
        l.emit("error", i);
        return;
      }
      if (t === 24) l.reconnecting = !1, l._sendPacket(u);
      else {
        let d = new o.ErrorWithReasonCode(`Connection refused: ${s.ReasonCodes[t]}`, t);
        l.emit("error", d);
      }
    });
  };
  g.default = a;
}), wl = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "__esModule", { value: !0 }), g.LRUCache = void 0;
  var o = typeof performance == "object" && performance && typeof performance.now == "function" ? performance : Date, s = /* @__PURE__ */ new Set(), a = typeof Re == "object" && Re ? Re : {}, l = (b, f, y, m) => {
    typeof a.emitWarning == "function" ? a.emitWarning(b, f, y, m) : console.error(`[${y}] ${f}: ${b}`);
  }, e = globalThis.AbortController, r = globalThis.AbortSignal;
  if (typeof e > "u") {
    r = class {
      onabort;
      _onabort = [];
      reason;
      aborted = !1;
      addEventListener(y, m) {
        this._onabort.push(m);
      }
    }, e = class {
      constructor() {
        f();
      }
      signal = new r();
      abort(y) {
        if (!this.signal.aborted) {
          this.signal.reason = y, this.signal.aborted = !0;
          for (let m of this.signal._onabort) m(y);
          this.signal.onabort?.(y);
        }
      }
    };
    let b = a.env?.LRU_CACHE_IGNORE_AC_WARNING !== "1", f = () => {
      b && (b = !1, l("AbortController is not defined. If using lru-cache in node 14, load an AbortController polyfill from the `node-abort-controller` package. A minimal polyfill is provided for use by LRUCache.fetch(), but it should not be relied upon in other contexts (eg, passing it to other APIs that use AbortController/AbortSignal might have undesirable effects). You may disable this with LRU_CACHE_IGNORE_AC_WARNING=1 in the env.", "NO_ABORT_CONTROLLER", "ENOTSUP", f));
    };
  }
  var n = (b) => !s.has(b), t = (b) => b && b === Math.floor(b) && b > 0 && isFinite(b), i = (b) => t(b) ? b <= Math.pow(2, 8) ? Uint8Array : b <= Math.pow(2, 16) ? Uint16Array : b <= Math.pow(2, 32) ? Uint32Array : b <= Number.MAX_SAFE_INTEGER ? u : null : null, u = class extends Array {
    constructor(b) {
      super(b), this.fill(0);
    }
  }, d = class zt {
    heap;
    length;
    static #l = !1;
    static create(f) {
      let y = i(f);
      if (!y) return [];
      zt.#l = !0;
      let m = new zt(f, y);
      return zt.#l = !1, m;
    }
    constructor(f, y) {
      if (!zt.#l) throw new TypeError("instantiate Stack using Stack.create(n)");
      this.heap = new y(f), this.length = 0;
    }
    push(f) {
      this.heap[this.length++] = f;
    }
    pop() {
      return this.heap[--this.length];
    }
  }, p = class Us {
    #l;
    #f;
    #g;
    #y;
    #O;
    #R;
    ttl;
    ttlResolution;
    ttlAutopurge;
    updateAgeOnGet;
    updateAgeOnHas;
    allowStale;
    noDisposeOnSet;
    noUpdateTTL;
    maxEntrySize;
    sizeCalculation;
    noDeleteOnFetchRejection;
    noDeleteOnStaleGet;
    allowStaleOnFetchAbort;
    allowStaleOnFetchRejection;
    ignoreFetchAbort;
    #i;
    #m;
    #n;
    #r;
    #e;
    #u;
    #h;
    #a;
    #o;
    #b;
    #s;
    #v;
    #w;
    #p;
    #_;
    #x;
    #c;
    static unsafeExposeInternals(f) {
      return { starts: f.#w, ttls: f.#p, sizes: f.#v, keyMap: f.#n, keyList: f.#r, valList: f.#e, next: f.#u, prev: f.#h, get head() {
        return f.#a;
      }, get tail() {
        return f.#o;
      }, free: f.#b, isBackgroundFetch: (y) => f.#t(y), backgroundFetch: (y, m, S, h) => f.#j(y, m, S, h), moveToTail: (y) => f.#P(y), indexes: (y) => f.#S(y), rindexes: (y) => f.#E(y), isStale: (y) => f.#d(y) };
    }
    get max() {
      return this.#l;
    }
    get maxSize() {
      return this.#f;
    }
    get calculatedSize() {
      return this.#m;
    }
    get size() {
      return this.#i;
    }
    get fetchMethod() {
      return this.#O;
    }
    get memoMethod() {
      return this.#R;
    }
    get dispose() {
      return this.#g;
    }
    get disposeAfter() {
      return this.#y;
    }
    constructor(f) {
      let { max: y = 0, ttl: m, ttlResolution: S = 1, ttlAutopurge: h, updateAgeOnGet: _, updateAgeOnHas: I, allowStale: v, dispose: A, disposeAfter: E, noDisposeOnSet: T, noUpdateTTL: C, maxSize: O = 0, maxEntrySize: U = 0, sizeCalculation: k, fetchMethod: $, memoMethod: D, noDeleteOnFetchRejection: B, noDeleteOnStaleGet: ae, allowStaleOnFetchRejection: Q, allowStaleOnFetchAbort: V, ignoreFetchAbort: re } = f;
      if (y !== 0 && !t(y)) throw new TypeError("max option must be a nonnegative integer");
      let F = y ? i(y) : Array;
      if (!F) throw new Error("invalid max value: " + y);
      if (this.#l = y, this.#f = O, this.maxEntrySize = U || this.#f, this.sizeCalculation = k, this.sizeCalculation) {
        if (!this.#f && !this.maxEntrySize) throw new TypeError("cannot set sizeCalculation without setting maxSize or maxEntrySize");
        if (typeof this.sizeCalculation != "function") throw new TypeError("sizeCalculation set to non-function");
      }
      if (D !== void 0 && typeof D != "function") throw new TypeError("memoMethod must be a function if defined");
      if (this.#R = D, $ !== void 0 && typeof $ != "function") throw new TypeError("fetchMethod must be a function if specified");
      if (this.#O = $, this.#x = !!$, this.#n = /* @__PURE__ */ new Map(), this.#r = new Array(y).fill(void 0), this.#e = new Array(y).fill(void 0), this.#u = new F(y), this.#h = new F(y), this.#a = 0, this.#o = 0, this.#b = d.create(y), this.#i = 0, this.#m = 0, typeof A == "function" && (this.#g = A), typeof E == "function" ? (this.#y = E, this.#s = []) : (this.#y = void 0, this.#s = void 0), this.#_ = !!this.#g, this.#c = !!this.#y, this.noDisposeOnSet = !!T, this.noUpdateTTL = !!C, this.noDeleteOnFetchRejection = !!B, this.allowStaleOnFetchRejection = !!Q, this.allowStaleOnFetchAbort = !!V, this.ignoreFetchAbort = !!re, this.maxEntrySize !== 0) {
        if (this.#f !== 0 && !t(this.#f)) throw new TypeError("maxSize must be a positive integer if specified");
        if (!t(this.maxEntrySize)) throw new TypeError("maxEntrySize must be a positive integer if specified");
        this.#W();
      }
      if (this.allowStale = !!v, this.noDeleteOnStaleGet = !!ae, this.updateAgeOnGet = !!_, this.updateAgeOnHas = !!I, this.ttlResolution = t(S) || S === 0 ? S : 1, this.ttlAutopurge = !!h, this.ttl = m || 0, this.ttl) {
        if (!t(this.ttl)) throw new TypeError("ttl must be a positive integer if specified");
        this.#N();
      }
      if (this.#l === 0 && this.ttl === 0 && this.#f === 0) throw new TypeError("At least one of max, maxSize, or ttl is required");
      if (!this.ttlAutopurge && !this.#l && !this.#f) {
        let Z = "LRU_CACHE_UNBOUNDED";
        n(Z) && (s.add(Z), l("TTL caching without ttlAutopurge, max, or maxSize can result in unbounded memory consumption.", "UnboundedCacheWarning", Z, Us));
      }
    }
    getRemainingTTL(f) {
      return this.#n.has(f) ? 1 / 0 : 0;
    }
    #N() {
      let f = new u(this.#l), y = new u(this.#l);
      this.#p = f, this.#w = y, this.#B = (h, _, I = o.now()) => {
        if (y[h] = _ !== 0 ? I : 0, f[h] = _, _ !== 0 && this.ttlAutopurge) {
          let v = setTimeout(() => {
            this.#d(h) && this.#A(this.#r[h], "expire");
          }, _ + 1);
          v.unref && v.unref();
        }
      }, this.#T = (h) => {
        y[h] = f[h] !== 0 ? o.now() : 0;
      }, this.#I = (h, _) => {
        if (f[_]) {
          let I = f[_], v = y[_];
          if (!I || !v) return;
          h.ttl = I, h.start = v, h.now = m || S();
          let A = h.now - v;
          h.remainingTTL = I - A;
        }
      };
      let m = 0, S = () => {
        let h = o.now();
        if (this.ttlResolution > 0) {
          m = h;
          let _ = setTimeout(() => m = 0, this.ttlResolution);
          _.unref && _.unref();
        }
        return h;
      };
      this.getRemainingTTL = (h) => {
        let _ = this.#n.get(h);
        if (_ === void 0) return 0;
        let I = f[_], v = y[_];
        if (!I || !v) return 1 / 0;
        let A = (m || S()) - v;
        return I - A;
      }, this.#d = (h) => {
        let _ = y[h], I = f[h];
        return !!I && !!_ && (m || S()) - _ > I;
      };
    }
    #T = () => {
    };
    #I = () => {
    };
    #B = () => {
    };
    #d = () => !1;
    #W() {
      let f = new u(this.#l);
      this.#m = 0, this.#v = f, this.#k = (y) => {
        this.#m -= f[y], f[y] = 0;
      }, this.#L = (y, m, S, h) => {
        if (this.#t(m)) return 0;
        if (!t(S)) if (h) {
          if (typeof h != "function") throw new TypeError("sizeCalculation must be a function");
          if (S = h(m, y), !t(S)) throw new TypeError("sizeCalculation return invalid (expect positive integer)");
        } else throw new TypeError("invalid size value (must be positive integer). When maxSize or maxEntrySize is used, sizeCalculation or size must be set.");
        return S;
      }, this.#C = (y, m, S) => {
        if (f[y] = m, this.#f) {
          let h = this.#f - f[y];
          for (; this.#m > h; ) this.#M(!0);
        }
        this.#m += f[y], S && (S.entrySize = m, S.totalCalculatedSize = this.#m);
      };
    }
    #k = (f) => {
    };
    #C = (f, y, m) => {
    };
    #L = (f, y, m, S) => {
      if (m || S) throw new TypeError("cannot set size without setting maxSize or maxEntrySize on cache");
      return 0;
    };
    *#S({ allowStale: f = this.allowStale } = {}) {
      if (this.#i) for (let y = this.#o; !(!this.#U(y) || ((f || !this.#d(y)) && (yield y), y === this.#a)); ) y = this.#h[y];
    }
    *#E({ allowStale: f = this.allowStale } = {}) {
      if (this.#i) for (let y = this.#a; !(!this.#U(y) || ((f || !this.#d(y)) && (yield y), y === this.#o)); ) y = this.#u[y];
    }
    #U(f) {
      return f !== void 0 && this.#n.get(this.#r[f]) === f;
    }
    *entries() {
      for (let f of this.#S()) this.#e[f] !== void 0 && this.#r[f] !== void 0 && !this.#t(this.#e[f]) && (yield [this.#r[f], this.#e[f]]);
    }
    *rentries() {
      for (let f of this.#E()) this.#e[f] !== void 0 && this.#r[f] !== void 0 && !this.#t(this.#e[f]) && (yield [this.#r[f], this.#e[f]]);
    }
    *keys() {
      for (let f of this.#S()) {
        let y = this.#r[f];
        y !== void 0 && !this.#t(this.#e[f]) && (yield y);
      }
    }
    *rkeys() {
      for (let f of this.#E()) {
        let y = this.#r[f];
        y !== void 0 && !this.#t(this.#e[f]) && (yield y);
      }
    }
    *values() {
      for (let f of this.#S()) this.#e[f] !== void 0 && !this.#t(this.#e[f]) && (yield this.#e[f]);
    }
    *rvalues() {
      for (let f of this.#E()) this.#e[f] !== void 0 && !this.#t(this.#e[f]) && (yield this.#e[f]);
    }
    [Symbol.iterator]() {
      return this.entries();
    }
    [Symbol.toStringTag] = "LRUCache";
    find(f, y = {}) {
      for (let m of this.#S()) {
        let S = this.#e[m], h = this.#t(S) ? S.__staleWhileFetching : S;
        if (h !== void 0 && f(h, this.#r[m], this)) return this.get(this.#r[m], y);
      }
    }
    forEach(f, y = this) {
      for (let m of this.#S()) {
        let S = this.#e[m], h = this.#t(S) ? S.__staleWhileFetching : S;
        h !== void 0 && f.call(y, h, this.#r[m], this);
      }
    }
    rforEach(f, y = this) {
      for (let m of this.#E()) {
        let S = this.#e[m], h = this.#t(S) ? S.__staleWhileFetching : S;
        h !== void 0 && f.call(y, h, this.#r[m], this);
      }
    }
    purgeStale() {
      let f = !1;
      for (let y of this.#E({ allowStale: !0 })) this.#d(y) && (this.#A(this.#r[y], "expire"), f = !0);
      return f;
    }
    info(f) {
      let y = this.#n.get(f);
      if (y === void 0) return;
      let m = this.#e[y], S = this.#t(m) ? m.__staleWhileFetching : m;
      if (S === void 0) return;
      let h = { value: S };
      if (this.#p && this.#w) {
        let _ = this.#p[y], I = this.#w[y];
        if (_ && I) {
          let v = _ - (o.now() - I);
          h.ttl = v, h.start = Date.now();
        }
      }
      return this.#v && (h.size = this.#v[y]), h;
    }
    dump() {
      let f = [];
      for (let y of this.#S({ allowStale: !0 })) {
        let m = this.#r[y], S = this.#e[y], h = this.#t(S) ? S.__staleWhileFetching : S;
        if (h === void 0 || m === void 0) continue;
        let _ = { value: h };
        if (this.#p && this.#w) {
          _.ttl = this.#p[y];
          let I = o.now() - this.#w[y];
          _.start = Math.floor(Date.now() - I);
        }
        this.#v && (_.size = this.#v[y]), f.unshift([m, _]);
      }
      return f;
    }
    load(f) {
      this.clear();
      for (let [y, m] of f) {
        if (m.start) {
          let S = Date.now() - m.start;
          m.start = o.now() - S;
        }
        this.set(y, m.value, m);
      }
    }
    set(f, y, m = {}) {
      if (y === void 0) return this.delete(f), this;
      let { ttl: S = this.ttl, start: h, noDisposeOnSet: _ = this.noDisposeOnSet, sizeCalculation: I = this.sizeCalculation, status: v } = m, { noUpdateTTL: A = this.noUpdateTTL } = m, E = this.#L(f, y, m.size || 0, I);
      if (this.maxEntrySize && E > this.maxEntrySize) return v && (v.set = "miss", v.maxEntrySizeExceeded = !0), this.#A(f, "set"), this;
      let T = this.#i === 0 ? void 0 : this.#n.get(f);
      if (T === void 0) T = this.#i === 0 ? this.#o : this.#b.length !== 0 ? this.#b.pop() : this.#i === this.#l ? this.#M(!1) : this.#i, this.#r[T] = f, this.#e[T] = y, this.#n.set(f, T), this.#u[this.#o] = T, this.#h[T] = this.#o, this.#o = T, this.#i++, this.#C(T, E, v), v && (v.set = "add"), A = !1;
      else {
        this.#P(T);
        let C = this.#e[T];
        if (y !== C) {
          if (this.#x && this.#t(C)) {
            C.__abortController.abort(new Error("replaced"));
            let { __staleWhileFetching: O } = C;
            O !== void 0 && !_ && (this.#_ && this.#g?.(O, f, "set"), this.#c && this.#s?.push([O, f, "set"]));
          } else _ || (this.#_ && this.#g?.(C, f, "set"), this.#c && this.#s?.push([C, f, "set"]));
          if (this.#k(T), this.#C(T, E, v), this.#e[T] = y, v) {
            v.set = "replace";
            let O = C && this.#t(C) ? C.__staleWhileFetching : C;
            O !== void 0 && (v.oldValue = O);
          }
        } else v && (v.set = "update");
      }
      if (S !== 0 && !this.#p && this.#N(), this.#p && (A || this.#B(T, S, h), v && this.#I(v, T)), !_ && this.#c && this.#s) {
        let C = this.#s, O;
        for (; O = C?.shift(); ) this.#y?.(...O);
      }
      return this;
    }
    pop() {
      try {
        for (; this.#i; ) {
          let f = this.#e[this.#a];
          if (this.#M(!0), this.#t(f)) {
            if (f.__staleWhileFetching) return f.__staleWhileFetching;
          } else if (f !== void 0) return f;
        }
      } finally {
        if (this.#c && this.#s) {
          let f = this.#s, y;
          for (; y = f?.shift(); ) this.#y?.(...y);
        }
      }
    }
    #M(f) {
      let y = this.#a, m = this.#r[y], S = this.#e[y];
      return this.#x && this.#t(S) ? S.__abortController.abort(new Error("evicted")) : (this.#_ || this.#c) && (this.#_ && this.#g?.(S, m, "evict"), this.#c && this.#s?.push([S, m, "evict"])), this.#k(y), f && (this.#r[y] = void 0, this.#e[y] = void 0, this.#b.push(y)), this.#i === 1 ? (this.#a = this.#o = 0, this.#b.length = 0) : this.#a = this.#u[y], this.#n.delete(m), this.#i--, y;
    }
    has(f, y = {}) {
      let { updateAgeOnHas: m = this.updateAgeOnHas, status: S } = y, h = this.#n.get(f);
      if (h !== void 0) {
        let _ = this.#e[h];
        if (this.#t(_) && _.__staleWhileFetching === void 0) return !1;
        if (this.#d(h)) S && (S.has = "stale", this.#I(S, h));
        else return m && this.#T(h), S && (S.has = "hit", this.#I(S, h)), !0;
      } else S && (S.has = "miss");
      return !1;
    }
    peek(f, y = {}) {
      let { allowStale: m = this.allowStale } = y, S = this.#n.get(f);
      if (S === void 0 || !m && this.#d(S)) return;
      let h = this.#e[S];
      return this.#t(h) ? h.__staleWhileFetching : h;
    }
    #j(f, y, m, S) {
      let h = y === void 0 ? void 0 : this.#e[y];
      if (this.#t(h)) return h;
      let _ = new e(), { signal: I } = m;
      I?.addEventListener("abort", () => _.abort(I.reason), { signal: _.signal });
      let v = { signal: _.signal, options: m, context: S }, A = (k, $ = !1) => {
        let { aborted: D } = _.signal, B = m.ignoreFetchAbort && k !== void 0;
        if (m.status && (D && !$ ? (m.status.fetchAborted = !0, m.status.fetchError = _.signal.reason, B && (m.status.fetchAbortIgnored = !0)) : m.status.fetchResolved = !0), D && !B && !$) return T(_.signal.reason);
        let ae = O;
        return this.#e[y] === O && (k === void 0 ? ae.__staleWhileFetching ? this.#e[y] = ae.__staleWhileFetching : this.#A(f, "fetch") : (m.status && (m.status.fetchUpdated = !0), this.set(f, k, v.options))), k;
      }, E = (k) => (m.status && (m.status.fetchRejected = !0, m.status.fetchError = k), T(k)), T = (k) => {
        let { aborted: $ } = _.signal, D = $ && m.allowStaleOnFetchAbort, B = D || m.allowStaleOnFetchRejection, ae = B || m.noDeleteOnFetchRejection, Q = O;
        if (this.#e[y] === O && (!ae || Q.__staleWhileFetching === void 0 ? this.#A(f, "fetch") : D || (this.#e[y] = Q.__staleWhileFetching)), B) return m.status && Q.__staleWhileFetching !== void 0 && (m.status.returnedStale = !0), Q.__staleWhileFetching;
        if (Q.__returned === Q) throw k;
      }, C = (k, $) => {
        let D = this.#O?.(f, h, v);
        D && D instanceof Promise && D.then((B) => k(B === void 0 ? void 0 : B), $), _.signal.addEventListener("abort", () => {
          (!m.ignoreFetchAbort || m.allowStaleOnFetchAbort) && (k(void 0), m.allowStaleOnFetchAbort && (k = (B) => A(B, !0)));
        });
      };
      m.status && (m.status.fetchDispatched = !0);
      let O = new Promise(C).then(A, E), U = Object.assign(O, { __abortController: _, __staleWhileFetching: h, __returned: void 0 });
      return y === void 0 ? (this.set(f, U, { ...v.options, status: void 0 }), y = this.#n.get(f)) : this.#e[y] = U, U;
    }
    #t(f) {
      if (!this.#x) return !1;
      let y = f;
      return !!y && y instanceof Promise && y.hasOwnProperty("__staleWhileFetching") && y.__abortController instanceof e;
    }
    async fetch(f, y = {}) {
      let { allowStale: m = this.allowStale, updateAgeOnGet: S = this.updateAgeOnGet, noDeleteOnStaleGet: h = this.noDeleteOnStaleGet, ttl: _ = this.ttl, noDisposeOnSet: I = this.noDisposeOnSet, size: v = 0, sizeCalculation: A = this.sizeCalculation, noUpdateTTL: E = this.noUpdateTTL, noDeleteOnFetchRejection: T = this.noDeleteOnFetchRejection, allowStaleOnFetchRejection: C = this.allowStaleOnFetchRejection, ignoreFetchAbort: O = this.ignoreFetchAbort, allowStaleOnFetchAbort: U = this.allowStaleOnFetchAbort, context: k, forceRefresh: $ = !1, status: D, signal: B } = y;
      if (!this.#x) return D && (D.fetch = "get"), this.get(f, { allowStale: m, updateAgeOnGet: S, noDeleteOnStaleGet: h, status: D });
      let ae = { allowStale: m, updateAgeOnGet: S, noDeleteOnStaleGet: h, ttl: _, noDisposeOnSet: I, size: v, sizeCalculation: A, noUpdateTTL: E, noDeleteOnFetchRejection: T, allowStaleOnFetchRejection: C, allowStaleOnFetchAbort: U, ignoreFetchAbort: O, status: D, signal: B }, Q = this.#n.get(f);
      if (Q === void 0) {
        D && (D.fetch = "miss");
        let V = this.#j(f, Q, ae, k);
        return V.__returned = V;
      } else {
        let V = this.#e[Q];
        if (this.#t(V)) {
          let R = m && V.__staleWhileFetching !== void 0;
          return D && (D.fetch = "inflight", R && (D.returnedStale = !0)), R ? V.__staleWhileFetching : V.__returned = V;
        }
        let re = this.#d(Q);
        if (!$ && !re) return D && (D.fetch = "hit"), this.#P(Q), S && this.#T(Q), D && this.#I(D, Q), V;
        let F = this.#j(f, Q, ae, k), Z = F.__staleWhileFetching !== void 0 && m;
        return D && (D.fetch = re ? "stale" : "refresh", Z && re && (D.returnedStale = !0)), Z ? F.__staleWhileFetching : F.__returned = F;
      }
    }
    async forceFetch(f, y = {}) {
      let m = await this.fetch(f, y);
      if (m === void 0) throw new Error("fetch() returned undefined");
      return m;
    }
    memo(f, y = {}) {
      let m = this.#R;
      if (!m) throw new Error("no memoMethod provided to constructor");
      let { context: S, forceRefresh: h, ..._ } = y, I = this.get(f, _);
      if (!h && I !== void 0) return I;
      let v = m(f, I, { options: _, context: S });
      return this.set(f, v, _), v;
    }
    get(f, y = {}) {
      let { allowStale: m = this.allowStale, updateAgeOnGet: S = this.updateAgeOnGet, noDeleteOnStaleGet: h = this.noDeleteOnStaleGet, status: _ } = y, I = this.#n.get(f);
      if (I !== void 0) {
        let v = this.#e[I], A = this.#t(v);
        return _ && this.#I(_, I), this.#d(I) ? (_ && (_.get = "stale"), A ? (_ && m && v.__staleWhileFetching !== void 0 && (_.returnedStale = !0), m ? v.__staleWhileFetching : void 0) : (h || this.#A(f, "expire"), _ && m && (_.returnedStale = !0), m ? v : void 0)) : (_ && (_.get = "hit"), A ? v.__staleWhileFetching : (this.#P(I), S && this.#T(I), v));
      } else _ && (_.get = "miss");
    }
    #D(f, y) {
      this.#h[y] = f, this.#u[f] = y;
    }
    #P(f) {
      f !== this.#o && (f === this.#a ? this.#a = this.#u[f] : this.#D(this.#h[f], this.#u[f]), this.#D(this.#o, f), this.#o = f);
    }
    delete(f) {
      return this.#A(f, "delete");
    }
    #A(f, y) {
      let m = !1;
      if (this.#i !== 0) {
        let S = this.#n.get(f);
        if (S !== void 0) if (m = !0, this.#i === 1) this.#F(y);
        else {
          this.#k(S);
          let h = this.#e[S];
          if (this.#t(h) ? h.__abortController.abort(new Error("deleted")) : (this.#_ || this.#c) && (this.#_ && this.#g?.(h, f, y), this.#c && this.#s?.push([h, f, y])), this.#n.delete(f), this.#r[S] = void 0, this.#e[S] = void 0, S === this.#o) this.#o = this.#h[S];
          else if (S === this.#a) this.#a = this.#u[S];
          else {
            let _ = this.#h[S];
            this.#u[_] = this.#u[S];
            let I = this.#u[S];
            this.#h[I] = this.#h[S];
          }
          this.#i--, this.#b.push(S);
        }
      }
      if (this.#c && this.#s?.length) {
        let S = this.#s, h;
        for (; h = S?.shift(); ) this.#y?.(...h);
      }
      return m;
    }
    clear() {
      return this.#F("delete");
    }
    #F(f) {
      for (let y of this.#E({ allowStale: !0 })) {
        let m = this.#e[y];
        if (this.#t(m)) m.__abortController.abort(new Error("deleted"));
        else {
          let S = this.#r[y];
          this.#_ && this.#g?.(m, S, f), this.#c && this.#s?.push([m, S, f]);
        }
      }
      if (this.#n.clear(), this.#e.fill(void 0), this.#r.fill(void 0), this.#p && this.#w && (this.#p.fill(0), this.#w.fill(0)), this.#v && this.#v.fill(0), this.#a = 0, this.#o = 0, this.#b.length = 0, this.#m = 0, this.#i = 0, this.#c && this.#s) {
        let y = this.#s, m;
        for (; m = y?.shift(); ) this.#y?.(...m);
      }
    }
  };
  g.LRUCache = p;
}), ut = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.ContainerIterator = g.Container = g.Base = void 0;
  var o = class {
    constructor(l = 0) {
      this.iteratorType = l;
    }
    equals(l) {
      return this.o === l.o;
    }
  };
  g.ContainerIterator = o;
  var s = class {
    constructor() {
      this.i = 0;
    }
    get length() {
      return this.i;
    }
    size() {
      return this.i;
    }
    empty() {
      return this.i === 0;
    }
  };
  g.Base = s;
  var a = class extends s {
  };
  g.Container = a;
}), _l = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.default = void 0;
  var o = ut(), s = class extends o.Base {
    constructor(l = []) {
      super(), this.S = [];
      let e = this;
      l.forEach(function(r) {
        e.push(r);
      });
    }
    clear() {
      this.i = 0, this.S = [];
    }
    push(l) {
      return this.S.push(l), this.i += 1, this.i;
    }
    pop() {
      if (this.i !== 0) return this.i -= 1, this.S.pop();
    }
    top() {
      return this.S[this.i - 1];
    }
  }, a = s;
  g.default = a;
}), Sl = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.default = void 0;
  var o = ut(), s = class extends o.Base {
    constructor(l = []) {
      super(), this.j = 0, this.q = [];
      let e = this;
      l.forEach(function(r) {
        e.push(r);
      });
    }
    clear() {
      this.q = [], this.i = this.j = 0;
    }
    push(l) {
      let e = this.q.length;
      if (this.j / e > 0.5 && this.j + this.i >= e && e > 4096) {
        let r = this.i;
        for (let n = 0; n < r; ++n) this.q[n] = this.q[this.j + n];
        this.j = 0, this.q[this.i] = l;
      } else this.q[this.j + this.i] = l;
      return ++this.i;
    }
    pop() {
      if (this.i === 0) return;
      let l = this.q[this.j++];
      return this.i -= 1, l;
    }
    front() {
      if (this.i !== 0) return this.q[this.j];
    }
  }, a = s;
  g.default = a;
}), El = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.default = void 0;
  var o = ut(), s = class extends o.Base {
    constructor(l = [], e = function(n, t) {
      return n > t ? -1 : n < t ? 1 : 0;
    }, r = !0) {
      if (super(), this.v = e, Array.isArray(l)) this.C = r ? [...l] : l;
      else {
        this.C = [];
        let t = this;
        l.forEach(function(i) {
          t.C.push(i);
        });
      }
      this.i = this.C.length;
      let n = this.i >> 1;
      for (let t = this.i - 1 >> 1; t >= 0; --t) this.k(t, n);
    }
    m(l) {
      let e = this.C[l];
      for (; l > 0; ) {
        let r = l - 1 >> 1, n = this.C[r];
        if (this.v(n, e) <= 0) break;
        this.C[l] = n, l = r;
      }
      this.C[l] = e;
    }
    k(l, e) {
      let r = this.C[l];
      for (; l < e; ) {
        let n = l << 1 | 1, t = n + 1, i = this.C[n];
        if (t < this.i && this.v(i, this.C[t]) > 0 && (n = t, i = this.C[t]), this.v(i, r) >= 0) break;
        this.C[l] = i, l = n;
      }
      this.C[l] = r;
    }
    clear() {
      this.i = 0, this.C.length = 0;
    }
    push(l) {
      this.C.push(l), this.m(this.i), this.i += 1;
    }
    pop() {
      if (this.i === 0) return;
      let l = this.C[0], e = this.C.pop();
      return this.i -= 1, this.i && (this.C[0] = e, this.k(0, this.i >> 1)), l;
    }
    top() {
      return this.C[0];
    }
    find(l) {
      return this.C.indexOf(l) >= 0;
    }
    remove(l) {
      let e = this.C.indexOf(l);
      return e < 0 ? !1 : (e === 0 ? this.pop() : e === this.i - 1 ? (this.C.pop(), this.i -= 1) : (this.C.splice(e, 1, this.C.pop()), this.i -= 1, this.m(e), this.k(e, this.i >> 1)), !0);
    }
    updateItem(l) {
      let e = this.C.indexOf(l);
      return e < 0 ? !1 : (this.m(e), this.k(e, this.i >> 1), !0);
    }
    toArray() {
      return [...this.C];
    }
  }, a = s;
  g.default = a;
}), $i = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.default = void 0;
  var o = ut(), s = class extends o.Container {
  }, a = s;
  g.default = a;
}), ct = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.throwIteratorAccessError = o;
  function o() {
    throw new RangeError("Iterator access denied!");
  }
}), Ds = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.RandomIterator = void 0;
  var o = ut(), s = ct(), a = class extends o.ContainerIterator {
    constructor(l, e) {
      super(e), this.o = l, this.iteratorType === 0 ? (this.pre = function() {
        return this.o === 0 && (0, s.throwIteratorAccessError)(), this.o -= 1, this;
      }, this.next = function() {
        return this.o === this.container.size() && (0, s.throwIteratorAccessError)(), this.o += 1, this;
      }) : (this.pre = function() {
        return this.o === this.container.size() - 1 && (0, s.throwIteratorAccessError)(), this.o += 1, this;
      }, this.next = function() {
        return this.o === -1 && (0, s.throwIteratorAccessError)(), this.o -= 1, this;
      });
    }
    get pointer() {
      return this.container.getElementByPos(this.o);
    }
    set pointer(l) {
      this.container.setElementByPos(this.o, l);
    }
  };
  g.RandomIterator = a;
}), Al = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.default = void 0;
  var o = a($i()), s = Ds();
  function a(n) {
    return n && n.t ? n : { default: n };
  }
  var l = class Fs extends s.RandomIterator {
    constructor(t, i, u) {
      super(t, u), this.container = i;
    }
    copy() {
      return new Fs(this.o, this.container, this.iteratorType);
    }
  }, e = class extends o.default {
    constructor(n = [], t = !0) {
      if (super(), Array.isArray(n)) this.J = t ? [...n] : n, this.i = n.length;
      else {
        this.J = [];
        let i = this;
        n.forEach(function(u) {
          i.pushBack(u);
        });
      }
    }
    clear() {
      this.i = 0, this.J.length = 0;
    }
    begin() {
      return new l(0, this);
    }
    end() {
      return new l(this.i, this);
    }
    rBegin() {
      return new l(this.i - 1, this, 1);
    }
    rEnd() {
      return new l(-1, this, 1);
    }
    front() {
      return this.J[0];
    }
    back() {
      return this.J[this.i - 1];
    }
    getElementByPos(n) {
      if (n < 0 || n > this.i - 1) throw new RangeError();
      return this.J[n];
    }
    eraseElementByPos(n) {
      if (n < 0 || n > this.i - 1) throw new RangeError();
      return this.J.splice(n, 1), this.i -= 1, this.i;
    }
    eraseElementByValue(n) {
      let t = 0;
      for (let i = 0; i < this.i; ++i) this.J[i] !== n && (this.J[t++] = this.J[i]);
      return this.i = this.J.length = t, this.i;
    }
    eraseElementByIterator(n) {
      let t = n.o;
      return n = n.next(), this.eraseElementByPos(t), n;
    }
    pushBack(n) {
      return this.J.push(n), this.i += 1, this.i;
    }
    popBack() {
      if (this.i !== 0) return this.i -= 1, this.J.pop();
    }
    setElementByPos(n, t) {
      if (n < 0 || n > this.i - 1) throw new RangeError();
      this.J[n] = t;
    }
    insert(n, t, i = 1) {
      if (n < 0 || n > this.i) throw new RangeError();
      return this.J.splice(n, 0, ...new Array(i).fill(t)), this.i += i, this.i;
    }
    find(n) {
      for (let t = 0; t < this.i; ++t) if (this.J[t] === n) return new l(t, this);
      return this.end();
    }
    reverse() {
      this.J.reverse();
    }
    unique() {
      let n = 1;
      for (let t = 1; t < this.i; ++t) this.J[t] !== this.J[t - 1] && (this.J[n++] = this.J[t]);
      return this.i = this.J.length = n, this.i;
    }
    sort(n) {
      this.J.sort(n);
    }
    forEach(n) {
      for (let t = 0; t < this.i; ++t) n(this.J[t], t, this);
    }
    [Symbol.iterator]() {
      return (function* () {
        yield* this.J;
      }).bind(this)();
    }
  }, r = e;
  g.default = r;
}), Il = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.default = void 0;
  var o = l($i()), s = ut(), a = ct();
  function l(t) {
    return t && t.t ? t : { default: t };
  }
  var e = class Ws extends s.ContainerIterator {
    constructor(i, u, d, p) {
      super(p), this.o = i, this.h = u, this.container = d, this.iteratorType === 0 ? (this.pre = function() {
        return this.o.L === this.h && (0, a.throwIteratorAccessError)(), this.o = this.o.L, this;
      }, this.next = function() {
        return this.o === this.h && (0, a.throwIteratorAccessError)(), this.o = this.o.B, this;
      }) : (this.pre = function() {
        return this.o.B === this.h && (0, a.throwIteratorAccessError)(), this.o = this.o.B, this;
      }, this.next = function() {
        return this.o === this.h && (0, a.throwIteratorAccessError)(), this.o = this.o.L, this;
      });
    }
    get pointer() {
      return this.o === this.h && (0, a.throwIteratorAccessError)(), this.o.l;
    }
    set pointer(i) {
      this.o === this.h && (0, a.throwIteratorAccessError)(), this.o.l = i;
    }
    copy() {
      return new Ws(this.o, this.h, this.container, this.iteratorType);
    }
  }, r = class extends o.default {
    constructor(t = []) {
      super(), this.h = {}, this.p = this._ = this.h.L = this.h.B = this.h;
      let i = this;
      t.forEach(function(u) {
        i.pushBack(u);
      });
    }
    V(t) {
      let { L: i, B: u } = t;
      i.B = u, u.L = i, t === this.p && (this.p = u), t === this._ && (this._ = i), this.i -= 1;
    }
    G(t, i) {
      let u = i.B, d = { l: t, L: i, B: u };
      i.B = d, u.L = d, i === this.h && (this.p = d), u === this.h && (this._ = d), this.i += 1;
    }
    clear() {
      this.i = 0, this.p = this._ = this.h.L = this.h.B = this.h;
    }
    begin() {
      return new e(this.p, this.h, this);
    }
    end() {
      return new e(this.h, this.h, this);
    }
    rBegin() {
      return new e(this._, this.h, this, 1);
    }
    rEnd() {
      return new e(this.h, this.h, this, 1);
    }
    front() {
      return this.p.l;
    }
    back() {
      return this._.l;
    }
    getElementByPos(t) {
      if (t < 0 || t > this.i - 1) throw new RangeError();
      let i = this.p;
      for (; t--; ) i = i.B;
      return i.l;
    }
    eraseElementByPos(t) {
      if (t < 0 || t > this.i - 1) throw new RangeError();
      let i = this.p;
      for (; t--; ) i = i.B;
      return this.V(i), this.i;
    }
    eraseElementByValue(t) {
      let i = this.p;
      for (; i !== this.h; ) i.l === t && this.V(i), i = i.B;
      return this.i;
    }
    eraseElementByIterator(t) {
      let i = t.o;
      return i === this.h && (0, a.throwIteratorAccessError)(), t = t.next(), this.V(i), t;
    }
    pushBack(t) {
      return this.G(t, this._), this.i;
    }
    popBack() {
      if (this.i === 0) return;
      let t = this._.l;
      return this.V(this._), t;
    }
    pushFront(t) {
      return this.G(t, this.h), this.i;
    }
    popFront() {
      if (this.i === 0) return;
      let t = this.p.l;
      return this.V(this.p), t;
    }
    setElementByPos(t, i) {
      if (t < 0 || t > this.i - 1) throw new RangeError();
      let u = this.p;
      for (; t--; ) u = u.B;
      u.l = i;
    }
    insert(t, i, u = 1) {
      if (t < 0 || t > this.i) throw new RangeError();
      if (u <= 0) return this.i;
      if (t === 0) for (; u--; ) this.pushFront(i);
      else if (t === this.i) for (; u--; ) this.pushBack(i);
      else {
        let d = this.p;
        for (let b = 1; b < t; ++b) d = d.B;
        let p = d.B;
        for (this.i += u; u--; ) d.B = { l: i, L: d }, d.B.L = d, d = d.B;
        d.B = p, p.L = d;
      }
      return this.i;
    }
    find(t) {
      let i = this.p;
      for (; i !== this.h; ) {
        if (i.l === t) return new e(i, this.h, this);
        i = i.B;
      }
      return this.end();
    }
    reverse() {
      if (this.i <= 1) return;
      let t = this.p, i = this._, u = 0;
      for (; u << 1 < this.i; ) {
        let d = t.l;
        t.l = i.l, i.l = d, t = t.B, i = i.L, u += 1;
      }
    }
    unique() {
      if (this.i <= 1) return this.i;
      let t = this.p;
      for (; t !== this.h; ) {
        let i = t;
        for (; i.B !== this.h && i.l === i.B.l; ) i = i.B, this.i -= 1;
        t.B = i.B, t.B.L = t, t = t.B;
      }
      return this.i;
    }
    sort(t) {
      if (this.i <= 1) return;
      let i = [];
      this.forEach(function(d) {
        i.push(d);
      }), i.sort(t);
      let u = this.p;
      i.forEach(function(d) {
        u.l = d, u = u.B;
      });
    }
    merge(t) {
      let i = this;
      if (this.i === 0) t.forEach(function(u) {
        i.pushBack(u);
      });
      else {
        let u = this.p;
        t.forEach(function(d) {
          for (; u !== i.h && u.l <= d; ) u = u.B;
          i.G(d, u.L);
        });
      }
      return this.i;
    }
    forEach(t) {
      let i = this.p, u = 0;
      for (; i !== this.h; ) t(i.l, u++, this), i = i.B;
    }
    [Symbol.iterator]() {
      return (function* () {
        if (this.i === 0) return;
        let t = this.p;
        for (; t !== this.h; ) yield t.l, t = t.B;
      }).bind(this)();
    }
  }, n = r;
  g.default = n;
}), xl = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.default = void 0;
  var o = a($i()), s = Ds();
  function a(n) {
    return n && n.t ? n : { default: n };
  }
  var l = class $s extends s.RandomIterator {
    constructor(t, i, u) {
      super(t, u), this.container = i;
    }
    copy() {
      return new $s(this.o, this.container, this.iteratorType);
    }
  }, e = class extends o.default {
    constructor(n = [], t = 4096) {
      super(), this.j = 0, this.D = 0, this.R = 0, this.N = 0, this.P = 0, this.A = [];
      let i = (() => {
        if (typeof n.length == "number") return n.length;
        if (typeof n.size == "number") return n.size;
        if (typeof n.size == "function") return n.size();
        throw new TypeError("Cannot get the length or size of the container");
      })();
      this.F = t, this.P = Math.max(Math.ceil(i / this.F), 1);
      for (let p = 0; p < this.P; ++p) this.A.push(new Array(this.F));
      let u = Math.ceil(i / this.F);
      this.j = this.R = (this.P >> 1) - (u >> 1), this.D = this.N = this.F - i % this.F >> 1;
      let d = this;
      n.forEach(function(p) {
        d.pushBack(p);
      });
    }
    T() {
      let n = [], t = Math.max(this.P >> 1, 1);
      for (let i = 0; i < t; ++i) n[i] = new Array(this.F);
      for (let i = this.j; i < this.P; ++i) n[n.length] = this.A[i];
      for (let i = 0; i < this.R; ++i) n[n.length] = this.A[i];
      n[n.length] = [...this.A[this.R]], this.j = t, this.R = n.length - 1;
      for (let i = 0; i < t; ++i) n[n.length] = new Array(this.F);
      this.A = n, this.P = n.length;
    }
    O(n) {
      let t = this.D + n + 1, i = t % this.F, u = i - 1, d = this.j + (t - i) / this.F;
      return i === 0 && (d -= 1), d %= this.P, u < 0 && (u += this.F), { curNodeBucketIndex: d, curNodePointerIndex: u };
    }
    clear() {
      this.A = [new Array(this.F)], this.P = 1, this.j = this.R = this.i = 0, this.D = this.N = this.F >> 1;
    }
    begin() {
      return new l(0, this);
    }
    end() {
      return new l(this.i, this);
    }
    rBegin() {
      return new l(this.i - 1, this, 1);
    }
    rEnd() {
      return new l(-1, this, 1);
    }
    front() {
      if (this.i !== 0) return this.A[this.j][this.D];
    }
    back() {
      if (this.i !== 0) return this.A[this.R][this.N];
    }
    pushBack(n) {
      return this.i && (this.N < this.F - 1 ? this.N += 1 : this.R < this.P - 1 ? (this.R += 1, this.N = 0) : (this.R = 0, this.N = 0), this.R === this.j && this.N === this.D && this.T()), this.i += 1, this.A[this.R][this.N] = n, this.i;
    }
    popBack() {
      if (this.i === 0) return;
      let n = this.A[this.R][this.N];
      return this.i !== 1 && (this.N > 0 ? this.N -= 1 : this.R > 0 ? (this.R -= 1, this.N = this.F - 1) : (this.R = this.P - 1, this.N = this.F - 1)), this.i -= 1, n;
    }
    pushFront(n) {
      return this.i && (this.D > 0 ? this.D -= 1 : this.j > 0 ? (this.j -= 1, this.D = this.F - 1) : (this.j = this.P - 1, this.D = this.F - 1), this.j === this.R && this.D === this.N && this.T()), this.i += 1, this.A[this.j][this.D] = n, this.i;
    }
    popFront() {
      if (this.i === 0) return;
      let n = this.A[this.j][this.D];
      return this.i !== 1 && (this.D < this.F - 1 ? this.D += 1 : this.j < this.P - 1 ? (this.j += 1, this.D = 0) : (this.j = 0, this.D = 0)), this.i -= 1, n;
    }
    getElementByPos(n) {
      if (n < 0 || n > this.i - 1) throw new RangeError();
      let { curNodeBucketIndex: t, curNodePointerIndex: i } = this.O(n);
      return this.A[t][i];
    }
    setElementByPos(n, t) {
      if (n < 0 || n > this.i - 1) throw new RangeError();
      let { curNodeBucketIndex: i, curNodePointerIndex: u } = this.O(n);
      this.A[i][u] = t;
    }
    insert(n, t, i = 1) {
      if (n < 0 || n > this.i) throw new RangeError();
      if (n === 0) for (; i--; ) this.pushFront(t);
      else if (n === this.i) for (; i--; ) this.pushBack(t);
      else {
        let u = [];
        for (let d = n; d < this.i; ++d) u.push(this.getElementByPos(d));
        this.cut(n - 1);
        for (let d = 0; d < i; ++d) this.pushBack(t);
        for (let d = 0; d < u.length; ++d) this.pushBack(u[d]);
      }
      return this.i;
    }
    cut(n) {
      if (n < 0) return this.clear(), 0;
      let { curNodeBucketIndex: t, curNodePointerIndex: i } = this.O(n);
      return this.R = t, this.N = i, this.i = n + 1, this.i;
    }
    eraseElementByPos(n) {
      if (n < 0 || n > this.i - 1) throw new RangeError();
      if (n === 0) this.popFront();
      else if (n === this.i - 1) this.popBack();
      else {
        let t = [];
        for (let u = n + 1; u < this.i; ++u) t.push(this.getElementByPos(u));
        this.cut(n), this.popBack();
        let i = this;
        t.forEach(function(u) {
          i.pushBack(u);
        });
      }
      return this.i;
    }
    eraseElementByValue(n) {
      if (this.i === 0) return 0;
      let t = [];
      for (let u = 0; u < this.i; ++u) {
        let d = this.getElementByPos(u);
        d !== n && t.push(d);
      }
      let i = t.length;
      for (let u = 0; u < i; ++u) this.setElementByPos(u, t[u]);
      return this.cut(i - 1);
    }
    eraseElementByIterator(n) {
      let t = n.o;
      return this.eraseElementByPos(t), n = n.next(), n;
    }
    find(n) {
      for (let t = 0; t < this.i; ++t) if (this.getElementByPos(t) === n) return new l(t, this);
      return this.end();
    }
    reverse() {
      let n = 0, t = this.i - 1;
      for (; n < t; ) {
        let i = this.getElementByPos(n);
        this.setElementByPos(n, this.getElementByPos(t)), this.setElementByPos(t, i), n += 1, t -= 1;
      }
    }
    unique() {
      if (this.i <= 1) return this.i;
      let n = 1, t = this.getElementByPos(0);
      for (let i = 1; i < this.i; ++i) {
        let u = this.getElementByPos(i);
        u !== t && (t = u, this.setElementByPos(n++, u));
      }
      for (; this.i > n; ) this.popBack();
      return this.i;
    }
    sort(n) {
      let t = [];
      for (let i = 0; i < this.i; ++i) t.push(this.getElementByPos(i));
      t.sort(n);
      for (let i = 0; i < this.i; ++i) this.setElementByPos(i, t[i]);
    }
    shrinkToFit() {
      if (this.i === 0) return;
      let n = [];
      this.forEach(function(t) {
        n.push(t);
      }), this.P = Math.max(Math.ceil(this.i / this.F), 1), this.i = this.j = this.R = this.D = this.N = 0, this.A = [];
      for (let t = 0; t < this.P; ++t) this.A.push(new Array(this.F));
      for (let t = 0; t < n.length; ++t) this.pushBack(n[t]);
    }
    forEach(n) {
      for (let t = 0; t < this.i; ++t) n(this.getElementByPos(t), t, this);
    }
    [Symbol.iterator]() {
      return (function* () {
        for (let n = 0; n < this.i; ++n) yield this.getElementByPos(n);
      }).bind(this)();
    }
  }, r = e;
  g.default = r;
}), Tl = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.TreeNodeEnableIndex = g.TreeNode = void 0;
  var o = class {
    constructor(a, l) {
      this.ee = 1, this.u = void 0, this.l = void 0, this.U = void 0, this.W = void 0, this.tt = void 0, this.u = a, this.l = l;
    }
    L() {
      let a = this;
      if (a.ee === 1 && a.tt.tt === a) a = a.W;
      else if (a.U) for (a = a.U; a.W; ) a = a.W;
      else {
        let l = a.tt;
        for (; l.U === a; ) a = l, l = a.tt;
        a = l;
      }
      return a;
    }
    B() {
      let a = this;
      if (a.W) {
        for (a = a.W; a.U; ) a = a.U;
        return a;
      } else {
        let l = a.tt;
        for (; l.W === a; ) a = l, l = a.tt;
        return a.W !== l ? l : a;
      }
    }
    te() {
      let a = this.tt, l = this.W, e = l.U;
      return a.tt === this ? a.tt = l : a.U === this ? a.U = l : a.W = l, l.tt = a, l.U = this, this.tt = l, this.W = e, e && (e.tt = this), l;
    }
    se() {
      let a = this.tt, l = this.U, e = l.W;
      return a.tt === this ? a.tt = l : a.U === this ? a.U = l : a.W = l, l.tt = a, l.W = this, this.tt = l, this.U = e, e && (e.tt = this), l;
    }
  };
  g.TreeNode = o;
  var s = class extends o {
    constructor() {
      super(...arguments), this.rt = 1;
    }
    te() {
      let a = super.te();
      return this.ie(), a.ie(), a;
    }
    se() {
      let a = super.se();
      return this.ie(), a.ie(), a;
    }
    ie() {
      this.rt = 1, this.U && (this.rt += this.U.rt), this.W && (this.rt += this.W.rt);
    }
  };
  g.TreeNodeEnableIndex = s;
}), qs = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.default = void 0;
  var o = Tl(), s = ut(), a = ct(), l = class extends s.Container {
    constructor(r = function(t, i) {
      return t < i ? -1 : t > i ? 1 : 0;
    }, n = !1) {
      super(), this.Y = void 0, this.v = r, n ? (this.re = o.TreeNodeEnableIndex, this.M = function(t, i, u) {
        let d = this.ne(t, i, u);
        if (d) {
          let p = d.tt;
          for (; p !== this.h; ) p.rt += 1, p = p.tt;
          let b = this.he(d);
          if (b) {
            let { parentNode: f, grandParent: y, curNode: m } = b;
            f.ie(), y.ie(), m.ie();
          }
        }
        return this.i;
      }, this.V = function(t) {
        let i = this.fe(t);
        for (; i !== this.h; ) i.rt -= 1, i = i.tt;
      }) : (this.re = o.TreeNode, this.M = function(t, i, u) {
        let d = this.ne(t, i, u);
        return d && this.he(d), this.i;
      }, this.V = this.fe), this.h = new this.re();
    }
    X(r, n) {
      let t = this.h;
      for (; r; ) {
        let i = this.v(r.u, n);
        if (i < 0) r = r.W;
        else if (i > 0) t = r, r = r.U;
        else return r;
      }
      return t;
    }
    Z(r, n) {
      let t = this.h;
      for (; r; ) this.v(r.u, n) <= 0 ? r = r.W : (t = r, r = r.U);
      return t;
    }
    $(r, n) {
      let t = this.h;
      for (; r; ) {
        let i = this.v(r.u, n);
        if (i < 0) t = r, r = r.W;
        else if (i > 0) r = r.U;
        else return r;
      }
      return t;
    }
    rr(r, n) {
      let t = this.h;
      for (; r; ) this.v(r.u, n) < 0 ? (t = r, r = r.W) : r = r.U;
      return t;
    }
    ue(r) {
      for (; ; ) {
        let n = r.tt;
        if (n === this.h) return;
        if (r.ee === 1) {
          r.ee = 0;
          return;
        }
        if (r === n.U) {
          let t = n.W;
          if (t.ee === 1) t.ee = 0, n.ee = 1, n === this.Y ? this.Y = n.te() : n.te();
          else if (t.W && t.W.ee === 1) {
            t.ee = n.ee, n.ee = 0, t.W.ee = 0, n === this.Y ? this.Y = n.te() : n.te();
            return;
          } else t.U && t.U.ee === 1 ? (t.ee = 1, t.U.ee = 0, t.se()) : (t.ee = 1, r = n);
        } else {
          let t = n.U;
          if (t.ee === 1) t.ee = 0, n.ee = 1, n === this.Y ? this.Y = n.se() : n.se();
          else if (t.U && t.U.ee === 1) {
            t.ee = n.ee, n.ee = 0, t.U.ee = 0, n === this.Y ? this.Y = n.se() : n.se();
            return;
          } else t.W && t.W.ee === 1 ? (t.ee = 1, t.W.ee = 0, t.te()) : (t.ee = 1, r = n);
        }
      }
    }
    fe(r) {
      if (this.i === 1) return this.clear(), this.h;
      let n = r;
      for (; n.U || n.W; ) {
        if (n.W) for (n = n.W; n.U; ) n = n.U;
        else n = n.U;
        [r.u, n.u] = [n.u, r.u], [r.l, n.l] = [n.l, r.l], r = n;
      }
      this.h.U === n ? this.h.U = n.tt : this.h.W === n && (this.h.W = n.tt), this.ue(n);
      let t = n.tt;
      return n === t.U ? t.U = void 0 : t.W = void 0, this.i -= 1, this.Y.ee = 0, t;
    }
    oe(r, n) {
      return r === void 0 ? !1 : this.oe(r.U, n) || n(r) ? !0 : this.oe(r.W, n);
    }
    he(r) {
      for (; ; ) {
        let n = r.tt;
        if (n.ee === 0) return;
        let t = n.tt;
        if (n === t.U) {
          let i = t.W;
          if (i && i.ee === 1) {
            if (i.ee = n.ee = 0, t === this.Y) return;
            t.ee = 1, r = t;
            continue;
          } else if (r === n.W) {
            if (r.ee = 0, r.U && (r.U.tt = n), r.W && (r.W.tt = t), n.W = r.U, t.U = r.W, r.U = n, r.W = t, t === this.Y) this.Y = r, this.h.tt = r;
            else {
              let u = t.tt;
              u.U === t ? u.U = r : u.W = r;
            }
            return r.tt = t.tt, n.tt = r, t.tt = r, t.ee = 1, { parentNode: n, grandParent: t, curNode: r };
          } else n.ee = 0, t === this.Y ? this.Y = t.se() : t.se(), t.ee = 1;
        } else {
          let i = t.U;
          if (i && i.ee === 1) {
            if (i.ee = n.ee = 0, t === this.Y) return;
            t.ee = 1, r = t;
            continue;
          } else if (r === n.U) {
            if (r.ee = 0, r.U && (r.U.tt = t), r.W && (r.W.tt = n), t.W = r.U, n.U = r.W, r.U = t, r.W = n, t === this.Y) this.Y = r, this.h.tt = r;
            else {
              let u = t.tt;
              u.U === t ? u.U = r : u.W = r;
            }
            return r.tt = t.tt, n.tt = r, t.tt = r, t.ee = 1, { parentNode: n, grandParent: t, curNode: r };
          } else n.ee = 0, t === this.Y ? this.Y = t.te() : t.te(), t.ee = 1;
        }
        return;
      }
    }
    ne(r, n, t) {
      if (this.Y === void 0) {
        this.i += 1, this.Y = new this.re(r, n), this.Y.ee = 0, this.Y.tt = this.h, this.h.tt = this.Y, this.h.U = this.Y, this.h.W = this.Y;
        return;
      }
      let i, u = this.h.U, d = this.v(u.u, r);
      if (d === 0) {
        u.l = n;
        return;
      } else if (d > 0) u.U = new this.re(r, n), u.U.tt = u, i = u.U, this.h.U = i;
      else {
        let p = this.h.W, b = this.v(p.u, r);
        if (b === 0) {
          p.l = n;
          return;
        } else if (b < 0) p.W = new this.re(r, n), p.W.tt = p, i = p.W, this.h.W = i;
        else {
          if (t !== void 0) {
            let f = t.o;
            if (f !== this.h) {
              let y = this.v(f.u, r);
              if (y === 0) {
                f.l = n;
                return;
              } else if (y > 0) {
                let m = f.L(), S = this.v(m.u, r);
                if (S === 0) {
                  m.l = n;
                  return;
                } else S < 0 && (i = new this.re(r, n), m.W === void 0 ? (m.W = i, i.tt = m) : (f.U = i, i.tt = f));
              }
            }
          }
          if (i === void 0) for (i = this.Y; ; ) {
            let f = this.v(i.u, r);
            if (f > 0) {
              if (i.U === void 0) {
                i.U = new this.re(r, n), i.U.tt = i, i = i.U;
                break;
              }
              i = i.U;
            } else if (f < 0) {
              if (i.W === void 0) {
                i.W = new this.re(r, n), i.W.tt = i, i = i.W;
                break;
              }
              i = i.W;
            } else {
              i.l = n;
              return;
            }
          }
        }
      }
      return this.i += 1, i;
    }
    I(r, n) {
      for (; r; ) {
        let t = this.v(r.u, n);
        if (t < 0) r = r.W;
        else if (t > 0) r = r.U;
        else return r;
      }
      return r || this.h;
    }
    clear() {
      this.i = 0, this.Y = void 0, this.h.tt = void 0, this.h.U = this.h.W = void 0;
    }
    updateKeyByIterator(r, n) {
      let t = r.o;
      if (t === this.h && (0, a.throwIteratorAccessError)(), this.i === 1) return t.u = n, !0;
      if (t === this.h.U) return this.v(t.B().u, n) > 0 ? (t.u = n, !0) : !1;
      if (t === this.h.W) return this.v(t.L().u, n) < 0 ? (t.u = n, !0) : !1;
      let i = t.L().u;
      if (this.v(i, n) >= 0) return !1;
      let u = t.B().u;
      return this.v(u, n) <= 0 ? !1 : (t.u = n, !0);
    }
    eraseElementByPos(r) {
      if (r < 0 || r > this.i - 1) throw new RangeError();
      let n = 0, t = this;
      return this.oe(this.Y, function(i) {
        return r === n ? (t.V(i), !0) : (n += 1, !1);
      }), this.i;
    }
    eraseElementByKey(r) {
      if (this.i === 0) return !1;
      let n = this.I(this.Y, r);
      return n === this.h ? !1 : (this.V(n), !0);
    }
    eraseElementByIterator(r) {
      let n = r.o;
      n === this.h && (0, a.throwIteratorAccessError)();
      let t = n.W === void 0;
      return r.iteratorType === 0 ? t && r.next() : (!t || n.U === void 0) && r.next(), this.V(n), r;
    }
    forEach(r) {
      let n = 0;
      for (let t of this) r(t, n++, this);
    }
    getElementByPos(r) {
      if (r < 0 || r > this.i - 1) throw new RangeError();
      let n, t = 0;
      for (let i of this) {
        if (t === r) {
          n = i;
          break;
        }
        t += 1;
      }
      return n;
    }
    getHeight() {
      if (this.i === 0) return 0;
      let r = function(n) {
        return n ? Math.max(r(n.U), r(n.W)) + 1 : 0;
      };
      return r(this.Y);
    }
  }, e = l;
  g.default = e;
}), zs = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.default = void 0;
  var o = ut(), s = ct(), a = class extends o.ContainerIterator {
    constructor(e, r, n) {
      super(n), this.o = e, this.h = r, this.iteratorType === 0 ? (this.pre = function() {
        return this.o === this.h.U && (0, s.throwIteratorAccessError)(), this.o = this.o.L(), this;
      }, this.next = function() {
        return this.o === this.h && (0, s.throwIteratorAccessError)(), this.o = this.o.B(), this;
      }) : (this.pre = function() {
        return this.o === this.h.W && (0, s.throwIteratorAccessError)(), this.o = this.o.B(), this;
      }, this.next = function() {
        return this.o === this.h && (0, s.throwIteratorAccessError)(), this.o = this.o.L(), this;
      });
    }
    get index() {
      let e = this.o, r = this.h.tt;
      if (e === this.h) return r ? r.rt - 1 : 0;
      let n = 0;
      for (e.U && (n += e.U.rt); e !== r; ) {
        let t = e.tt;
        e === t.W && (n += 1, t.U && (n += t.U.rt)), e = t;
      }
      return n;
    }
  }, l = a;
  g.default = l;
}), kl = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.default = void 0;
  var o = l(qs()), s = l(zs()), a = ct();
  function l(t) {
    return t && t.t ? t : { default: t };
  }
  var e = class Hs extends s.default {
    constructor(i, u, d, p) {
      super(i, u, p), this.container = d;
    }
    get pointer() {
      return this.o === this.h && (0, a.throwIteratorAccessError)(), this.o.u;
    }
    copy() {
      return new Hs(this.o, this.h, this.container, this.iteratorType);
    }
  }, r = class extends o.default {
    constructor(t = [], i, u) {
      super(i, u);
      let d = this;
      t.forEach(function(p) {
        d.insert(p);
      });
    }
    *K(t) {
      t !== void 0 && (yield* this.K(t.U), yield t.u, yield* this.K(t.W));
    }
    begin() {
      return new e(this.h.U || this.h, this.h, this);
    }
    end() {
      return new e(this.h, this.h, this);
    }
    rBegin() {
      return new e(this.h.W || this.h, this.h, this, 1);
    }
    rEnd() {
      return new e(this.h, this.h, this, 1);
    }
    front() {
      return this.h.U ? this.h.U.u : void 0;
    }
    back() {
      return this.h.W ? this.h.W.u : void 0;
    }
    insert(t, i) {
      return this.M(t, void 0, i);
    }
    find(t) {
      let i = this.I(this.Y, t);
      return new e(i, this.h, this);
    }
    lowerBound(t) {
      let i = this.X(this.Y, t);
      return new e(i, this.h, this);
    }
    upperBound(t) {
      let i = this.Z(this.Y, t);
      return new e(i, this.h, this);
    }
    reverseLowerBound(t) {
      let i = this.$(this.Y, t);
      return new e(i, this.h, this);
    }
    reverseUpperBound(t) {
      let i = this.rr(this.Y, t);
      return new e(i, this.h, this);
    }
    union(t) {
      let i = this;
      return t.forEach(function(u) {
        i.insert(u);
      }), this.i;
    }
    [Symbol.iterator]() {
      return this.K(this.Y);
    }
  }, n = r;
  g.default = n;
}), Pl = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.default = void 0;
  var o = l(qs()), s = l(zs()), a = ct();
  function l(t) {
    return t && t.t ? t : { default: t };
  }
  var e = class Vs extends s.default {
    constructor(i, u, d, p) {
      super(i, u, p), this.container = d;
    }
    get pointer() {
      this.o === this.h && (0, a.throwIteratorAccessError)();
      let i = this;
      return new Proxy([], { get(u, d) {
        if (d === "0") return i.o.u;
        if (d === "1") return i.o.l;
      }, set(u, d, p) {
        if (d !== "1") throw new TypeError("props must be 1");
        return i.o.l = p, !0;
      } });
    }
    copy() {
      return new Vs(this.o, this.h, this.container, this.iteratorType);
    }
  }, r = class extends o.default {
    constructor(t = [], i, u) {
      super(i, u);
      let d = this;
      t.forEach(function(p) {
        d.setElement(p[0], p[1]);
      });
    }
    *K(t) {
      t !== void 0 && (yield* this.K(t.U), yield [t.u, t.l], yield* this.K(t.W));
    }
    begin() {
      return new e(this.h.U || this.h, this.h, this);
    }
    end() {
      return new e(this.h, this.h, this);
    }
    rBegin() {
      return new e(this.h.W || this.h, this.h, this, 1);
    }
    rEnd() {
      return new e(this.h, this.h, this, 1);
    }
    front() {
      if (this.i === 0) return;
      let t = this.h.U;
      return [t.u, t.l];
    }
    back() {
      if (this.i === 0) return;
      let t = this.h.W;
      return [t.u, t.l];
    }
    lowerBound(t) {
      let i = this.X(this.Y, t);
      return new e(i, this.h, this);
    }
    upperBound(t) {
      let i = this.Z(this.Y, t);
      return new e(i, this.h, this);
    }
    reverseLowerBound(t) {
      let i = this.$(this.Y, t);
      return new e(i, this.h, this);
    }
    reverseUpperBound(t) {
      let i = this.rr(this.Y, t);
      return new e(i, this.h, this);
    }
    setElement(t, i, u) {
      return this.M(t, i, u);
    }
    find(t) {
      let i = this.I(this.Y, t);
      return new e(i, this.h, this);
    }
    getElementByKey(t) {
      return this.I(this.Y, t).l;
    }
    union(t) {
      let i = this;
      return t.forEach(function(u) {
        i.setElement(u[0], u[1]);
      }), this.i;
    }
    [Symbol.iterator]() {
      return this.K(this.Y);
    }
  }, n = r;
  g.default = n;
}), Ks = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.default = o;
  function o(s) {
    let a = typeof s;
    return a === "object" && s !== null || a === "function";
  }
}), Gs = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.HashContainerIterator = g.HashContainer = void 0;
  var o = ut(), s = l(Ks()), a = ct();
  function l(n) {
    return n && n.t ? n : { default: n };
  }
  var e = class extends o.ContainerIterator {
    constructor(n, t, i) {
      super(i), this.o = n, this.h = t, this.iteratorType === 0 ? (this.pre = function() {
        return this.o.L === this.h && (0, a.throwIteratorAccessError)(), this.o = this.o.L, this;
      }, this.next = function() {
        return this.o === this.h && (0, a.throwIteratorAccessError)(), this.o = this.o.B, this;
      }) : (this.pre = function() {
        return this.o.B === this.h && (0, a.throwIteratorAccessError)(), this.o = this.o.B, this;
      }, this.next = function() {
        return this.o === this.h && (0, a.throwIteratorAccessError)(), this.o = this.o.L, this;
      });
    }
  };
  g.HashContainerIterator = e;
  var r = class extends o.Container {
    constructor() {
      super(), this.H = [], this.g = {}, this.HASH_TAG = /* @__PURE__ */ Symbol("@@HASH_TAG"), Object.setPrototypeOf(this.g, null), this.h = {}, this.h.L = this.h.B = this.p = this._ = this.h;
    }
    V(n) {
      let { L: t, B: i } = n;
      t.B = i, i.L = t, n === this.p && (this.p = i), n === this._ && (this._ = t), this.i -= 1;
    }
    M(n, t, i) {
      i === void 0 && (i = (0, s.default)(n));
      let u;
      if (i) {
        let d = n[this.HASH_TAG];
        if (d !== void 0) return this.H[d].l = t, this.i;
        Object.defineProperty(n, this.HASH_TAG, { value: this.H.length, configurable: !0 }), u = { u: n, l: t, L: this._, B: this.h }, this.H.push(u);
      } else {
        let d = this.g[n];
        if (d) return d.l = t, this.i;
        u = { u: n, l: t, L: this._, B: this.h }, this.g[n] = u;
      }
      return this.i === 0 ? (this.p = u, this.h.B = u) : this._.B = u, this._ = u, this.h.L = u, ++this.i;
    }
    I(n, t) {
      if (t === void 0 && (t = (0, s.default)(n)), t) {
        let i = n[this.HASH_TAG];
        return i === void 0 ? this.h : this.H[i];
      } else return this.g[n] || this.h;
    }
    clear() {
      let n = this.HASH_TAG;
      this.H.forEach(function(t) {
        delete t.u[n];
      }), this.H = [], this.g = {}, Object.setPrototypeOf(this.g, null), this.i = 0, this.p = this._ = this.h.L = this.h.B = this.h;
    }
    eraseElementByKey(n, t) {
      let i;
      if (t === void 0 && (t = (0, s.default)(n)), t) {
        let u = n[this.HASH_TAG];
        if (u === void 0) return !1;
        delete n[this.HASH_TAG], i = this.H[u], delete this.H[u];
      } else {
        if (i = this.g[n], i === void 0) return !1;
        delete this.g[n];
      }
      return this.V(i), !0;
    }
    eraseElementByIterator(n) {
      let t = n.o;
      return t === this.h && (0, a.throwIteratorAccessError)(), this.V(t), n.next();
    }
    eraseElementByPos(n) {
      if (n < 0 || n > this.i - 1) throw new RangeError();
      let t = this.p;
      for (; n--; ) t = t.B;
      return this.V(t), this.i;
    }
  };
  g.HashContainer = r;
}), Ol = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.default = void 0;
  var o = Gs(), s = ct(), a = class Qs extends o.HashContainerIterator {
    constructor(n, t, i, u) {
      super(n, t, u), this.container = i;
    }
    get pointer() {
      return this.o === this.h && (0, s.throwIteratorAccessError)(), this.o.u;
    }
    copy() {
      return new Qs(this.o, this.h, this.container, this.iteratorType);
    }
  }, l = class extends o.HashContainer {
    constructor(r = []) {
      super();
      let n = this;
      r.forEach(function(t) {
        n.insert(t);
      });
    }
    begin() {
      return new a(this.p, this.h, this);
    }
    end() {
      return new a(this.h, this.h, this);
    }
    rBegin() {
      return new a(this._, this.h, this, 1);
    }
    rEnd() {
      return new a(this.h, this.h, this, 1);
    }
    front() {
      return this.p.u;
    }
    back() {
      return this._.u;
    }
    insert(r, n) {
      return this.M(r, void 0, n);
    }
    getElementByPos(r) {
      if (r < 0 || r > this.i - 1) throw new RangeError();
      let n = this.p;
      for (; r--; ) n = n.B;
      return n.u;
    }
    find(r, n) {
      let t = this.I(r, n);
      return new a(t, this.h, this);
    }
    forEach(r) {
      let n = 0, t = this.p;
      for (; t !== this.h; ) r(t.u, n++, this), t = t.B;
    }
    [Symbol.iterator]() {
      return (function* () {
        let r = this.p;
        for (; r !== this.h; ) yield r.u, r = r.B;
      }).bind(this)();
    }
  }, e = l;
  g.default = e;
}), Rl = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), g.default = void 0;
  var o = Gs(), s = l(Ks()), a = ct();
  function l(t) {
    return t && t.t ? t : { default: t };
  }
  var e = class Ys extends o.HashContainerIterator {
    constructor(i, u, d, p) {
      super(i, u, p), this.container = d;
    }
    get pointer() {
      this.o === this.h && (0, a.throwIteratorAccessError)();
      let i = this;
      return new Proxy([], { get(u, d) {
        if (d === "0") return i.o.u;
        if (d === "1") return i.o.l;
      }, set(u, d, p) {
        if (d !== "1") throw new TypeError("props must be 1");
        return i.o.l = p, !0;
      } });
    }
    copy() {
      return new Ys(this.o, this.h, this.container, this.iteratorType);
    }
  }, r = class extends o.HashContainer {
    constructor(t = []) {
      super();
      let i = this;
      t.forEach(function(u) {
        i.setElement(u[0], u[1]);
      });
    }
    begin() {
      return new e(this.p, this.h, this);
    }
    end() {
      return new e(this.h, this.h, this);
    }
    rBegin() {
      return new e(this._, this.h, this, 1);
    }
    rEnd() {
      return new e(this.h, this.h, this, 1);
    }
    front() {
      if (this.i !== 0) return [this.p.u, this.p.l];
    }
    back() {
      if (this.i !== 0) return [this._.u, this._.l];
    }
    setElement(t, i, u) {
      return this.M(t, i, u);
    }
    getElementByKey(t, i) {
      if (i === void 0 && (i = (0, s.default)(t)), i) {
        let d = t[this.HASH_TAG];
        return d !== void 0 ? this.H[d].l : void 0;
      }
      let u = this.g[t];
      return u ? u.l : void 0;
    }
    getElementByPos(t) {
      if (t < 0 || t > this.i - 1) throw new RangeError();
      let i = this.p;
      for (; t--; ) i = i.B;
      return [i.u, i.l];
    }
    find(t, i) {
      let u = this.I(t, i);
      return new e(u, this.h, this);
    }
    forEach(t) {
      let i = 0, u = this.p;
      for (; u !== this.h; ) t([u.u, u.l], i++, this), u = u.B;
    }
    [Symbol.iterator]() {
      return (function* () {
        let t = this.p;
        for (; t !== this.h; ) yield [t.u, t.l], t = t.B;
      }).bind(this)();
    }
  }, n = r;
  g.default = n;
}), Cl = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "t", { value: !0 }), Object.defineProperty(g, "Deque", { enumerable: !0, get: function() {
    return r.default;
  } }), Object.defineProperty(g, "HashMap", { enumerable: !0, get: function() {
    return u.default;
  } }), Object.defineProperty(g, "HashSet", { enumerable: !0, get: function() {
    return i.default;
  } }), Object.defineProperty(g, "LinkList", { enumerable: !0, get: function() {
    return e.default;
  } }), Object.defineProperty(g, "OrderedMap", { enumerable: !0, get: function() {
    return t.default;
  } }), Object.defineProperty(g, "OrderedSet", { enumerable: !0, get: function() {
    return n.default;
  } }), Object.defineProperty(g, "PriorityQueue", { enumerable: !0, get: function() {
    return a.default;
  } }), Object.defineProperty(g, "Queue", { enumerable: !0, get: function() {
    return s.default;
  } }), Object.defineProperty(g, "Stack", { enumerable: !0, get: function() {
    return o.default;
  } }), Object.defineProperty(g, "Vector", { enumerable: !0, get: function() {
    return l.default;
  } });
  var o = d(_l()), s = d(Sl()), a = d(El()), l = d(Al()), e = d(Il()), r = d(xl()), n = d(kl()), t = d(Pl()), i = d(Ol()), u = d(Rl());
  function d(p) {
    return p && p.t ? p : { default: p };
  }
}), Ml = de((g, o) => {
  le(), ce(), ue();
  var s = Cl().OrderedSet, a = at()("number-allocator:trace"), l = at()("number-allocator:error");
  function e(n, t) {
    this.low = n, this.high = t;
  }
  e.prototype.equals = function(n) {
    return this.low === n.low && this.high === n.high;
  }, e.prototype.compare = function(n) {
    return this.low < n.low && this.high < n.low ? -1 : n.low < this.low && n.high < this.low ? 1 : 0;
  };
  function r(n, t) {
    if (!(this instanceof r)) return new r(n, t);
    this.min = n, this.max = t, this.ss = new s([], (i, u) => i.compare(u)), a("Create"), this.clear();
  }
  r.prototype.firstVacant = function() {
    return this.ss.size() === 0 ? null : this.ss.front().low;
  }, r.prototype.alloc = function() {
    if (this.ss.size() === 0) return a("alloc():empty"), null;
    let n = this.ss.begin(), t = n.pointer.low, i = n.pointer.high, u = t;
    return u + 1 <= i ? this.ss.updateKeyByIterator(n, new e(t + 1, i)) : this.ss.eraseElementByPos(0), a("alloc():" + u), u;
  }, r.prototype.use = function(n) {
    let t = new e(n, n), i = this.ss.lowerBound(t);
    if (!i.equals(this.ss.end())) {
      let u = i.pointer.low, d = i.pointer.high;
      return i.pointer.equals(t) ? (this.ss.eraseElementByIterator(i), a("use():" + n), !0) : u > n ? !1 : u === n ? (this.ss.updateKeyByIterator(i, new e(u + 1, d)), a("use():" + n), !0) : d === n ? (this.ss.updateKeyByIterator(i, new e(u, d - 1)), a("use():" + n), !0) : (this.ss.updateKeyByIterator(i, new e(n + 1, d)), this.ss.insert(new e(u, n - 1)), a("use():" + n), !0);
    }
    return a("use():failed"), !1;
  }, r.prototype.free = function(n) {
    if (n < this.min || n > this.max) {
      l("free():" + n + " is out of range");
      return;
    }
    let t = new e(n, n), i = this.ss.upperBound(t);
    if (i.equals(this.ss.end())) {
      if (i.equals(this.ss.begin())) {
        this.ss.insert(t);
        return;
      }
      i.pre();
      let u = i.pointer.high;
      i.pointer.high + 1 === n ? this.ss.updateKeyByIterator(i, new e(u, n)) : this.ss.insert(t);
    } else if (i.equals(this.ss.begin())) if (n + 1 === i.pointer.low) {
      let u = i.pointer.high;
      this.ss.updateKeyByIterator(i, new e(n, u));
    } else this.ss.insert(t);
    else {
      let u = i.pointer.low, d = i.pointer.high;
      i.pre();
      let p = i.pointer.low;
      i.pointer.high + 1 === n ? n + 1 === u ? (this.ss.eraseElementByIterator(i), this.ss.updateKeyByIterator(i, new e(p, d))) : this.ss.updateKeyByIterator(i, new e(p, n)) : n + 1 === u ? (this.ss.eraseElementByIterator(i.next()), this.ss.insert(new e(n, d))) : this.ss.insert(t);
    }
    a("free():" + n);
  }, r.prototype.clear = function() {
    a("clear()"), this.ss.clear(), this.ss.insert(new e(this.min, this.max));
  }, r.prototype.intervalCount = function() {
    return this.ss.size();
  }, r.prototype.dump = function() {
    console.log("length:" + this.ss.size());
    for (let n of this.ss) console.log(n);
  }, o.exports = r;
}), Js = de((g, o) => {
  le(), ce(), ue();
  var s = Ml();
  o.exports.NumberAllocator = s;
}), jl = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "__esModule", { value: !0 });
  var o = wl(), s = Js(), a = class {
    aliasToTopic;
    topicToAlias;
    max;
    numberAllocator;
    length;
    constructor(l) {
      l > 0 && (this.aliasToTopic = new o.LRUCache({ max: l }), this.topicToAlias = {}, this.numberAllocator = new s.NumberAllocator(1, l), this.max = l, this.length = 0);
    }
    put(l, e) {
      if (e === 0 || e > this.max) return !1;
      let r = this.aliasToTopic.get(e);
      return r && delete this.topicToAlias[r], this.aliasToTopic.set(e, l), this.topicToAlias[l] = e, this.numberAllocator.use(e), this.length = this.aliasToTopic.size, !0;
    }
    getTopicByAlias(l) {
      return this.aliasToTopic.get(l);
    }
    getAliasByTopic(l) {
      let e = this.topicToAlias[l];
      return typeof e < "u" && this.aliasToTopic.get(e), e;
    }
    clear() {
      this.aliasToTopic.clear(), this.topicToAlias = {}, this.numberAllocator.clear(), this.length = 0;
    }
    getLruAlias() {
      return this.numberAllocator.firstVacant() || [...this.aliasToTopic.keys()][this.aliasToTopic.size - 1];
    }
  };
  g.default = a;
}), Nl = de((g) => {
  le(), ce(), ue();
  var o = g && g.__importDefault || function(r) {
    return r && r.__esModule ? r : { default: r };
  };
  Object.defineProperty(g, "__esModule", { value: !0 });
  var s = Or(), a = o(jl()), l = jt(), e = (r, n) => {
    r.log("_handleConnack");
    let { options: t } = r, i = t.protocolVersion === 5 ? n.reasonCode : n.returnCode;
    if (clearTimeout(r.connackTimer), delete r.topicAliasSend, n.properties) {
      if (n.properties.topicAliasMaximum) {
        if (n.properties.topicAliasMaximum > 65535) {
          r.emit("error", new Error("topicAliasMaximum from broker is out of range"));
          return;
        }
        n.properties.topicAliasMaximum > 0 && (r.topicAliasSend = new a.default(n.properties.topicAliasMaximum));
      }
      n.properties.serverKeepAlive && t.keepalive && (t.keepalive = n.properties.serverKeepAlive), n.properties.maximumPacketSize && (t.properties || (t.properties = {}), t.properties.maximumPacketSize = n.properties.maximumPacketSize);
    }
    if (i === 0) r.reconnecting = !1, r._onConnect(n);
    else if (i > 0) {
      let u = new l.ErrorWithReasonCode(`Connection refused: ${s.ReasonCodes[i]}`, i);
      r.emit("error", u), r.options.reconnectOnConnackError && r._cleanUp(!0);
    }
  };
  g.default = e;
}), Bl = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "__esModule", { value: !0 });
  var o = (s, a, l) => {
    s.log("handling pubrel packet");
    let e = typeof l < "u" ? l : s.noop, { messageId: r } = a, n = { cmd: "pubcomp", messageId: r };
    s.incomingStore.get(a, (t, i) => {
      t ? s._sendPacket(n, e) : (s.emit("message", i.topic, i.payload, i), s.handleMessage(i, (u) => {
        if (u) return e(u);
        s.incomingStore.del(i, s.noop), s._sendPacket(n, e);
      }));
    });
  };
  g.default = o;
}), Ll = de((g) => {
  le(), ce(), ue();
  var o = g && g.__importDefault || function(t) {
    return t && t.__esModule ? t : { default: t };
  };
  Object.defineProperty(g, "__esModule", { value: !0 });
  var s = o(ml()), a = o(vl()), l = o(Nl()), e = o(Or()), r = o(Bl()), n = (t, i, u) => {
    let { options: d } = t;
    if (d.protocolVersion === 5 && d.properties && d.properties.maximumPacketSize && d.properties.maximumPacketSize < i.length) return t.emit("error", new Error(`exceeding packets size ${i.cmd}`)), t.end({ reasonCode: 149, properties: { reasonString: "Maximum packet size was exceeded" } }), t;
    switch (t.log("_handlePacket :: emitting packetreceive"), t.emit("packetreceive", i), i.cmd) {
      case "publish":
        (0, s.default)(t, i, u);
        break;
      case "puback":
      case "pubrec":
      case "pubcomp":
      case "suback":
      case "unsuback":
        t.reschedulePing(), (0, e.default)(t, i), u();
        break;
      case "pubrel":
        t.reschedulePing(), (0, r.default)(t, i, u);
        break;
      case "connack":
        (0, l.default)(t, i), u();
        break;
      case "auth":
        t.reschedulePing(), (0, a.default)(t, i), u();
        break;
      case "pingresp":
        t.log("_handlePacket :: received pingresp"), t.reschedulePing(!0), u();
        break;
      case "disconnect":
        t.emit("disconnect", i), u();
        break;
      default:
        t.log("_handlePacket :: unknown command"), u();
        break;
    }
  };
  g.default = n;
}), Xs = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "__esModule", { value: !0 });
  var o = class {
    nextId;
    constructor() {
      this.nextId = Math.max(1, Math.floor(Math.random() * 65535));
    }
    allocate() {
      let s = this.nextId++;
      return this.nextId === 65536 && (this.nextId = 1), s;
    }
    getLastAllocated() {
      return this.nextId === 1 ? 65535 : this.nextId - 1;
    }
    register(s) {
      return !0;
    }
    deallocate(s) {
    }
    clear() {
    }
  };
  g.default = o;
}), Ul = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "__esModule", { value: !0 });
  var o = class {
    aliasToTopic;
    max;
    length;
    constructor(s) {
      this.aliasToTopic = {}, this.max = s;
    }
    put(s, a) {
      return a === 0 || a > this.max ? !1 : (this.aliasToTopic[a] = s, this.length = Object.keys(this.aliasToTopic).length, !0);
    }
    getTopicByAlias(s) {
      return this.aliasToTopic[s];
    }
    clear() {
      this.aliasToTopic = {};
    }
  };
  g.default = o;
}), Dl = de((g) => {
  le(), ce(), ue();
  var o = g && g.__importDefault || function(e) {
    return e && e.__esModule ? e : { default: e };
  };
  Object.defineProperty(g, "__esModule", { value: !0 }), g.TypedEventEmitter = void 0;
  var s = o((At(), Oe(yt))), a = jt(), l = class {
  };
  g.TypedEventEmitter = l, (0, a.applyMixin)(l, s.default);
}), Rr = de((g, o) => {
  le(), ce(), ue();
  function s(a) {
    "@babel/helpers - typeof";
    return o.exports = s = typeof Symbol == "function" && typeof Symbol.iterator == "symbol" ? function(l) {
      return typeof l;
    } : function(l) {
      return l && typeof Symbol == "function" && l.constructor === Symbol && l !== Symbol.prototype ? "symbol" : typeof l;
    }, o.exports.__esModule = !0, o.exports.default = o.exports, s(a);
  }
  o.exports = s, o.exports.__esModule = !0, o.exports.default = o.exports;
}), Fl = de((g, o) => {
  le(), ce(), ue();
  var s = Rr().default;
  function a(l, e) {
    if (s(l) != "object" || !l) return l;
    var r = l[Symbol.toPrimitive];
    if (r !== void 0) {
      var n = r.call(l, e || "default");
      if (s(n) != "object") return n;
      throw new TypeError("@@toPrimitive must return a primitive value.");
    }
    return (e === "string" ? String : Number)(l);
  }
  o.exports = a, o.exports.__esModule = !0, o.exports.default = o.exports;
}), Wl = de((g, o) => {
  le(), ce(), ue();
  var s = Rr().default, a = Fl();
  function l(e) {
    var r = a(e, "string");
    return s(r) == "symbol" ? r : r + "";
  }
  o.exports = l, o.exports.__esModule = !0, o.exports.default = o.exports;
}), $l = de((g, o) => {
  le(), ce(), ue();
  var s = Wl();
  function a(l, e, r) {
    return (e = s(e)) in l ? Object.defineProperty(l, e, { value: r, enumerable: !0, configurable: !0, writable: !0 }) : l[e] = r, l;
  }
  o.exports = a, o.exports.__esModule = !0, o.exports.default = o.exports;
}), ql = de((g, o) => {
  le(), ce(), ue();
  function s(a) {
    if (Array.isArray(a)) return a;
  }
  o.exports = s, o.exports.__esModule = !0, o.exports.default = o.exports;
}), zl = de((g, o) => {
  le(), ce(), ue();
  function s(a, l) {
    var e = a == null ? null : typeof Symbol < "u" && a[Symbol.iterator] || a["@@iterator"];
    if (e != null) {
      var r, n, t, i, u = [], d = !0, p = !1;
      try {
        if (t = (e = e.call(a)).next, l === 0) {
          if (Object(e) !== e) return;
          d = !1;
        } else for (; !(d = (r = t.call(e)).done) && (u.push(r.value), u.length !== l); d = !0) ;
      } catch (b) {
        p = !0, n = b;
      } finally {
        try {
          if (!d && e.return != null && (i = e.return(), Object(i) !== i)) return;
        } finally {
          if (p) throw n;
        }
      }
      return u;
    }
  }
  o.exports = s, o.exports.__esModule = !0, o.exports.default = o.exports;
}), Hl = de((g, o) => {
  le(), ce(), ue();
  function s(a, l) {
    (l == null || l > a.length) && (l = a.length);
    for (var e = 0, r = Array(l); e < l; e++) r[e] = a[e];
    return r;
  }
  o.exports = s, o.exports.__esModule = !0, o.exports.default = o.exports;
}), Vl = de((g, o) => {
  le(), ce(), ue();
  var s = Hl();
  function a(l, e) {
    if (l) {
      if (typeof l == "string") return s(l, e);
      var r = {}.toString.call(l).slice(8, -1);
      return r === "Object" && l.constructor && (r = l.constructor.name), r === "Map" || r === "Set" ? Array.from(l) : r === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(r) ? s(l, e) : void 0;
    }
  }
  o.exports = a, o.exports.__esModule = !0, o.exports.default = o.exports;
}), Kl = de((g, o) => {
  le(), ce(), ue();
  function s() {
    throw new TypeError(`Invalid attempt to destructure non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`);
  }
  o.exports = s, o.exports.__esModule = !0, o.exports.default = o.exports;
}), Gl = de((g, o) => {
  le(), ce(), ue();
  var s = ql(), a = zl(), l = Vl(), e = Kl();
  function r(n, t) {
    return s(n) || a(n, t) || l(n, t) || e();
  }
  o.exports = r, o.exports.__esModule = !0, o.exports.default = o.exports;
}), Zs = de((g, o) => {
  le(), ce(), ue(), (function(s, a) {
    typeof g == "object" && typeof o < "u" ? a(g) : typeof define == "function" && define.amd ? define(["exports"], a) : (s = typeof globalThis < "u" ? globalThis : s || self, a(s.fastUniqueNumbers = {}));
  })(g, function(s) {
    var a = function(b) {
      return function(f) {
        var y = b(f);
        return f.add(y), y;
      };
    }, l = function(b) {
      return function(f, y) {
        return b.set(f, y), y;
      };
    }, e = Number.MAX_SAFE_INTEGER === void 0 ? 9007199254740991 : Number.MAX_SAFE_INTEGER, r = 536870912, n = r * 2, t = function(b, f) {
      return function(y) {
        var m = f.get(y), S = m === void 0 ? y.size : m < n ? m + 1 : 0;
        if (!y.has(S)) return b(y, S);
        if (y.size < r) {
          for (; y.has(S); ) S = Math.floor(Math.random() * n);
          return b(y, S);
        }
        if (y.size > e) throw new Error("Congratulations, you created a collection of unique numbers which uses all available integers!");
        for (; y.has(S); ) S = Math.floor(Math.random() * e);
        return b(y, S);
      };
    }, i = /* @__PURE__ */ new WeakMap(), u = l(i), d = t(u, i), p = a(d);
    s.addUniqueNumber = p, s.generateUniqueNumber = d;
  });
}), Ql = de((g, o) => {
  le(), ce(), ue();
  function s(l, e, r, n, t, i, u) {
    try {
      var d = l[i](u), p = d.value;
    } catch (b) {
      return void r(b);
    }
    d.done ? e(p) : Promise.resolve(p).then(n, t);
  }
  function a(l) {
    return function() {
      var e = this, r = arguments;
      return new Promise(function(n, t) {
        var i = l.apply(e, r);
        function u(p) {
          s(i, n, t, u, d, "next", p);
        }
        function d(p) {
          s(i, n, t, u, d, "throw", p);
        }
        u(void 0);
      });
    };
  }
  o.exports = a, o.exports.__esModule = !0, o.exports.default = o.exports;
}), ea = de((g, o) => {
  le(), ce(), ue();
  function s(a, l) {
    this.v = a, this.k = l;
  }
  o.exports = s, o.exports.__esModule = !0, o.exports.default = o.exports;
}), ta = de((g, o) => {
  le(), ce(), ue();
  function s(a, l, e, r) {
    var n = Object.defineProperty;
    try {
      n({}, "", {});
    } catch {
      n = 0;
    }
    o.exports = s = function(t, i, u, d) {
      function p(b, f) {
        s(t, b, function(y) {
          return this._invoke(b, f, y);
        });
      }
      i ? n ? n(t, i, { value: u, enumerable: !d, configurable: !d, writable: !d }) : t[i] = u : (p("next", 0), p("throw", 1), p("return", 2));
    }, o.exports.__esModule = !0, o.exports.default = o.exports, s(a, l, e, r);
  }
  o.exports = s, o.exports.__esModule = !0, o.exports.default = o.exports;
}), ra = de((g, o) => {
  le(), ce(), ue();
  var s = ta();
  function a() {
    var l, e, r = typeof Symbol == "function" ? Symbol : {}, n = r.iterator || "@@iterator", t = r.toStringTag || "@@toStringTag";
    function i(S, h, _, I) {
      var v = h && h.prototype instanceof d ? h : d, A = Object.create(v.prototype);
      return s(A, "_invoke", (function(E, T, C) {
        var O, U, k, $ = 0, D = C || [], B = !1, ae = { p: 0, n: 0, v: l, a: Q, f: Q.bind(l, 4), d: function(V, re) {
          return O = V, U = 0, k = l, ae.n = re, u;
        } };
        function Q(V, re) {
          for (U = V, k = re, e = 0; !B && $ && !F && e < D.length; e++) {
            var F, Z = D[e], R = ae.p, J = Z[2];
            V > 3 ? (F = J === re) && (k = Z[(U = Z[4]) ? 5 : (U = 3, 3)], Z[4] = Z[5] = l) : Z[0] <= R && ((F = V < 2 && R < Z[1]) ? (U = 0, ae.v = re, ae.n = Z[1]) : R < J && (F = V < 3 || Z[0] > re || re > J) && (Z[4] = V, Z[5] = re, ae.n = J, U = 0));
          }
          if (F || V > 1) return u;
          throw B = !0, re;
        }
        return function(V, re, F) {
          if ($ > 1) throw TypeError("Generator is already running");
          for (B && re === 1 && Q(re, F), U = re, k = F; (e = U < 2 ? l : k) || !B; ) {
            O || (U ? U < 3 ? (U > 1 && (ae.n = -1), Q(U, k)) : ae.n = k : ae.v = k);
            try {
              if ($ = 2, O) {
                if (U || (V = "next"), e = O[V]) {
                  if (!(e = e.call(O, k))) throw TypeError("iterator result is not an object");
                  if (!e.done) return e;
                  k = e.value, U < 2 && (U = 0);
                } else U === 1 && (e = O.return) && e.call(O), U < 2 && (k = TypeError("The iterator does not provide a '" + V + "' method"), U = 1);
                O = l;
              } else if ((e = (B = ae.n < 0) ? k : E.call(T, ae)) !== u) break;
            } catch (Z) {
              O = l, U = 1, k = Z;
            } finally {
              $ = 1;
            }
          }
          return { value: e, done: B };
        };
      })(S, _, I), !0), A;
    }
    var u = {};
    function d() {
    }
    function p() {
    }
    function b() {
    }
    e = Object.getPrototypeOf;
    var f = [][n] ? e(e([][n]())) : (s(e = {}, n, function() {
      return this;
    }), e), y = b.prototype = d.prototype = Object.create(f);
    function m(S) {
      return Object.setPrototypeOf ? Object.setPrototypeOf(S, b) : (S.__proto__ = b, s(S, t, "GeneratorFunction")), S.prototype = Object.create(y), S;
    }
    return p.prototype = b, s(y, "constructor", b), s(b, "constructor", p), p.displayName = "GeneratorFunction", s(b, t, "GeneratorFunction"), s(y), s(y, t, "Generator"), s(y, n, function() {
      return this;
    }), s(y, "toString", function() {
      return "[object Generator]";
    }), (o.exports = a = function() {
      return { w: i, m };
    }, o.exports.__esModule = !0, o.exports.default = o.exports)();
  }
  o.exports = a, o.exports.__esModule = !0, o.exports.default = o.exports;
}), na = de((g, o) => {
  le(), ce(), ue();
  var s = ea(), a = ta();
  function l(e, r) {
    function n(i, u, d, p) {
      try {
        var b = e[i](u), f = b.value;
        return f instanceof s ? r.resolve(f.v).then(function(y) {
          n("next", y, d, p);
        }, function(y) {
          n("throw", y, d, p);
        }) : r.resolve(f).then(function(y) {
          b.value = y, d(b);
        }, function(y) {
          return n("throw", y, d, p);
        });
      } catch (y) {
        p(y);
      }
    }
    var t;
    this.next || (a(l.prototype), a(l.prototype, typeof Symbol == "function" && Symbol.asyncIterator || "@asyncIterator", function() {
      return this;
    })), a(this, "_invoke", function(i, u, d) {
      function p() {
        return new r(function(b, f) {
          n(i, d, b, f);
        });
      }
      return t = t ? t.then(p, p) : p();
    }, !0);
  }
  o.exports = l, o.exports.__esModule = !0, o.exports.default = o.exports;
}), ia = de((g, o) => {
  le(), ce(), ue();
  var s = ra(), a = na();
  function l(e, r, n, t, i) {
    return new a(s().w(e, r, n, t), i || Promise);
  }
  o.exports = l, o.exports.__esModule = !0, o.exports.default = o.exports;
}), Yl = de((g, o) => {
  le(), ce(), ue();
  var s = ia();
  function a(l, e, r, n, t) {
    var i = s(l, e, r, n, t);
    return i.next().then(function(u) {
      return u.done ? u.value : i.next();
    });
  }
  o.exports = a, o.exports.__esModule = !0, o.exports.default = o.exports;
}), Jl = de((g, o) => {
  le(), ce(), ue();
  function s(a) {
    var l = Object(a), e = [];
    for (var r in l) e.unshift(r);
    return function n() {
      for (; e.length; ) if ((r = e.pop()) in l) return n.value = r, n.done = !1, n;
      return n.done = !0, n;
    };
  }
  o.exports = s, o.exports.__esModule = !0, o.exports.default = o.exports;
}), Xl = de((g, o) => {
  le(), ce(), ue();
  var s = Rr().default;
  function a(l) {
    if (l != null) {
      var e = l[typeof Symbol == "function" && Symbol.iterator || "@@iterator"], r = 0;
      if (e) return e.call(l);
      if (typeof l.next == "function") return l;
      if (!isNaN(l.length)) return { next: function() {
        return l && r >= l.length && (l = void 0), { value: l && l[r++], done: !l };
      } };
    }
    throw new TypeError(s(l) + " is not iterable");
  }
  o.exports = a, o.exports.__esModule = !0, o.exports.default = o.exports;
}), Zl = de((g, o) => {
  le(), ce(), ue();
  var s = ea(), a = ra(), l = Yl(), e = ia(), r = na(), n = Jl(), t = Xl();
  function i() {
    var u = a(), d = u.m(i), p = (Object.getPrototypeOf ? Object.getPrototypeOf(d) : d.__proto__).constructor;
    function b(m) {
      var S = typeof m == "function" && m.constructor;
      return !!S && (S === p || (S.displayName || S.name) === "GeneratorFunction");
    }
    var f = { throw: 1, return: 2, break: 3, continue: 3 };
    function y(m) {
      var S, h;
      return function(_) {
        S || (S = { stop: function() {
          return h(_.a, 2);
        }, catch: function() {
          return _.v;
        }, abrupt: function(I, v) {
          return h(_.a, f[I], v);
        }, delegateYield: function(I, v, A) {
          return S.resultName = v, h(_.d, t(I), A);
        }, finish: function(I) {
          return h(_.f, I);
        } }, h = function(I, v, A) {
          _.p = S.prev, _.n = S.next;
          try {
            return I(v, A);
          } finally {
            S.next = _.n;
          }
        }), S.resultName && (S[S.resultName] = _.v, S.resultName = void 0), S.sent = _.v, S.next = _.n;
        try {
          return m.call(this, S);
        } finally {
          _.p = S.prev, _.n = S.next;
        }
      };
    }
    return (o.exports = i = function() {
      return { wrap: function(m, S, h, _) {
        return u.w(y(m), S, h, _ && _.reverse());
      }, isGeneratorFunction: b, mark: u.m, awrap: function(m, S) {
        return new s(m, S);
      }, AsyncIterator: r, async: function(m, S, h, _, I) {
        return (b(S) ? e : l)(y(m), S, h, _, I);
      }, keys: n, values: t };
    }, o.exports.__esModule = !0, o.exports.default = o.exports)();
  }
  o.exports = i, o.exports.__esModule = !0, o.exports.default = o.exports;
}), eu = de((g, o) => {
  le(), ce(), ue();
  var s = Zl()();
  o.exports = s;
  try {
    regeneratorRuntime = s;
  } catch {
    typeof globalThis == "object" ? globalThis.regeneratorRuntime = s : Function("r", "regeneratorRuntime = r")(s);
  }
}), tu = de((g, o) => {
  le(), ce(), ue(), (function(s, a) {
    typeof g == "object" && typeof o < "u" ? a(g, $l(), Gl(), Zs(), Ql(), eu()) : typeof define == "function" && define.amd ? define(["exports", "@babel/runtime/helpers/defineProperty", "@babel/runtime/helpers/slicedToArray", "fast-unique-numbers", "@babel/runtime/helpers/asyncToGenerator", "@babel/runtime/regenerator"], a) : (s = typeof globalThis < "u" ? globalThis : s || self, a(s.brokerFactory = {}, s._defineProperty, s._slicedToArray, s.fastUniqueNumbers, s._asyncToGenerator, s._regeneratorRuntime));
  })(g, function(s, a, l, e, r, n) {
    var t = function(h) {
      return typeof h.start == "function";
    }, i = /* @__PURE__ */ new WeakMap();
    function u(h, _) {
      var I = Object.keys(h);
      if (Object.getOwnPropertySymbols) {
        var v = Object.getOwnPropertySymbols(h);
        _ && (v = v.filter(function(A) {
          return Object.getOwnPropertyDescriptor(h, A).enumerable;
        })), I.push.apply(I, v);
      }
      return I;
    }
    function d(h) {
      for (var _ = 1; _ < arguments.length; _++) {
        var I = arguments[_] != null ? arguments[_] : {};
        _ % 2 ? u(Object(I), !0).forEach(function(v) {
          a(h, v, I[v]);
        }) : Object.getOwnPropertyDescriptors ? Object.defineProperties(h, Object.getOwnPropertyDescriptors(I)) : u(Object(I)).forEach(function(v) {
          Object.defineProperty(h, v, Object.getOwnPropertyDescriptor(I, v));
        });
      }
      return h;
    }
    var p = function(h) {
      return d(d({}, h), {}, { connect: function(_) {
        var I = _.call;
        return r(n.mark(function v() {
          var A, E, T, C;
          return n.wrap(function(O) {
            for (; ; ) switch (O.prev = O.next) {
              case 0:
                return A = new MessageChannel(), E = A.port1, T = A.port2, O.next = 1, I("connect", { port: E }, [E]);
              case 1:
                return C = O.sent, i.set(T, C), O.abrupt("return", T);
              case 2:
              case "end":
                return O.stop();
            }
          }, v);
        }));
      }, disconnect: function(_) {
        var I = _.call;
        return (function() {
          var v = r(n.mark(function A(E) {
            var T;
            return n.wrap(function(C) {
              for (; ; ) switch (C.prev = C.next) {
                case 0:
                  if (T = i.get(E), T !== void 0) {
                    C.next = 1;
                    break;
                  }
                  throw new Error("The given port is not connected.");
                case 1:
                  return C.next = 2, I("disconnect", { portId: T });
                case 2:
                case "end":
                  return C.stop();
              }
            }, A);
          }));
          return function(A) {
            return v.apply(this, arguments);
          };
        })();
      }, isSupported: function(_) {
        var I = _.call;
        return function() {
          return I("isSupported");
        };
      } });
    };
    function b(h, _) {
      var I = Object.keys(h);
      if (Object.getOwnPropertySymbols) {
        var v = Object.getOwnPropertySymbols(h);
        _ && (v = v.filter(function(A) {
          return Object.getOwnPropertyDescriptor(h, A).enumerable;
        })), I.push.apply(I, v);
      }
      return I;
    }
    function f(h) {
      for (var _ = 1; _ < arguments.length; _++) {
        var I = arguments[_] != null ? arguments[_] : {};
        _ % 2 ? b(Object(I), !0).forEach(function(v) {
          a(h, v, I[v]);
        }) : Object.getOwnPropertyDescriptors ? Object.defineProperties(h, Object.getOwnPropertyDescriptors(I)) : b(Object(I)).forEach(function(v) {
          Object.defineProperty(h, v, Object.getOwnPropertyDescriptor(I, v));
        });
      }
      return h;
    }
    var y = /* @__PURE__ */ new WeakMap(), m = function(h) {
      if (y.has(h)) return y.get(h);
      var _ = /* @__PURE__ */ new Map();
      return y.set(h, _), _;
    }, S = function(h) {
      var _ = p(h);
      return function(I) {
        var v = m(I);
        I.addEventListener("message", function(D) {
          var B = D.data, ae = B.id;
          if (ae !== null && v.has(ae)) {
            var Q = v.get(ae), V = Q.reject, re = Q.resolve;
            v.delete(ae), B.error === void 0 ? re(B.result) : V(new Error(B.error.message));
          }
        }), t(I) && I.start();
        for (var A = function(D) {
          var B = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : null, ae = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : [];
          return new Promise(function(Q, V) {
            var re = e.generateUniqueNumber(v);
            v.set(re, { reject: V, resolve: Q }), B === null ? I.postMessage({ id: re, method: D }, ae) : I.postMessage({ id: re, method: D, params: B }, ae);
          });
        }, E = function(D, B) {
          var ae = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : [];
          I.postMessage({ id: null, method: D, params: B }, ae);
        }, T = {}, C = 0, O = Object.entries(_); C < O.length; C++) {
          var U = l(O[C], 2), k = U[0], $ = U[1];
          T = f(f({}, T), {}, a({}, k, $({ call: A, notify: E })));
        }
        return f({}, T);
      };
    };
    s.createBroker = S;
  });
}), ru = de((g, o) => {
  le(), ce(), ue(), (function(s, a) {
    typeof g == "object" && typeof o < "u" ? a(g, Rr(), tu(), Zs()) : typeof define == "function" && define.amd ? define(["exports", "@babel/runtime/helpers/typeof", "broker-factory", "fast-unique-numbers"], a) : (s = typeof globalThis < "u" ? globalThis : s || self, a(s.workerTimersBroker = {}, s._typeof, s.brokerFactory, s.fastUniqueNumbers));
  })(g, function(s, a, l, e) {
    var r = /* @__PURE__ */ new Map([[0, null]]), n = /* @__PURE__ */ new Map([[0, null]]), t = l.createBroker({ clearInterval: function(u) {
      var d = u.call;
      return function(p) {
        a(r.get(p)) === "symbol" && (r.set(p, null), d("clear", { timerId: p, timerType: "interval" }).then(function() {
          r.delete(p);
        }));
      };
    }, clearTimeout: function(u) {
      var d = u.call;
      return function(p) {
        a(n.get(p)) === "symbol" && (n.set(p, null), d("clear", { timerId: p, timerType: "timeout" }).then(function() {
          n.delete(p);
        }));
      };
    }, setInterval: function(u) {
      var d = u.call;
      return function(p) {
        for (var b = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : 0, f = arguments.length, y = new Array(f > 2 ? f - 2 : 0), m = 2; m < f; m++) y[m - 2] = arguments[m];
        var S = /* @__PURE__ */ Symbol(), h = e.generateUniqueNumber(r);
        r.set(h, S);
        var _ = function() {
          return d("set", { delay: b, now: performance.timeOrigin + performance.now(), timerId: h, timerType: "interval" }).then(function() {
            var I = r.get(h);
            if (I === void 0) throw new Error("The timer is in an undefined state.");
            I === S && (p.apply(void 0, y), r.get(h) === S && _());
          });
        };
        return _(), h;
      };
    }, setTimeout: function(u) {
      var d = u.call;
      return function(p) {
        for (var b = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : 0, f = arguments.length, y = new Array(f > 2 ? f - 2 : 0), m = 2; m < f; m++) y[m - 2] = arguments[m];
        var S = /* @__PURE__ */ Symbol(), h = e.generateUniqueNumber(n);
        return n.set(h, S), d("set", { delay: b, now: performance.timeOrigin + performance.now(), timerId: h, timerType: "timeout" }).then(function() {
          var _ = n.get(h);
          if (_ === void 0) throw new Error("The timer is in an undefined state.");
          _ === S && (n.delete(h), p.apply(void 0, y));
        }), h;
      };
    } }), i = function(u) {
      var d = new Worker(u);
      return t(d);
    };
    s.load = i, s.wrap = t;
  });
}), nu = de((g, o) => {
  le(), ce(), ue(), (function(s, a) {
    typeof g == "object" && typeof o < "u" ? a(g, ru()) : typeof define == "function" && define.amd ? define(["exports", "worker-timers-broker"], a) : (s = typeof globalThis < "u" ? globalThis : s || self, a(s.workerTimers = {}, s.workerTimersBroker));
  })(g, function(s, a) {
    var l = function(d, p) {
      var b = null;
      return function() {
        if (b !== null) return b;
        var f = new Blob([p], { type: "application/javascript; charset=utf-8" }), y = URL.createObjectURL(f);
        return b = d(y), setTimeout(function() {
          return URL.revokeObjectURL(y);
        }), b;
      };
    }, e = `(()=>{var e={45:(e,t,r)=>{var n=r(738).default;e.exports=function(e,t){if("object"!=n(e)||!e)return e;var r=e[Symbol.toPrimitive];if(void 0!==r){var o=r.call(e,t||"default");if("object"!=n(o))return o;throw new TypeError("@@toPrimitive must return a primitive value.")}return("string"===t?String:Number)(e)},e.exports.__esModule=!0,e.exports.default=e.exports},79:e=>{e.exports=function(e,t){(null==t||t>e.length)&&(t=e.length);for(var r=0,n=Array(t);r<t;r++)n[r]=e[r];return n},e.exports.__esModule=!0,e.exports.default=e.exports},122:(e,t,r)=>{var n=r(79);e.exports=function(e,t){if(e){if("string"==typeof e)return n(e,t);var r={}.toString.call(e).slice(8,-1);return"Object"===r&&e.constructor&&(r=e.constructor.name),"Map"===r||"Set"===r?Array.from(e):"Arguments"===r||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(r)?n(e,t):void 0}},e.exports.__esModule=!0,e.exports.default=e.exports},156:e=>{e.exports=function(e,t){var r=null==e?null:"undefined"!=typeof Symbol&&e[Symbol.iterator]||e["@@iterator"];if(null!=r){var n,o,u,a,i=[],s=!0,c=!1;try{if(u=(r=r.call(e)).next,0===t){if(Object(r)!==r)return;s=!1}else for(;!(s=(n=u.call(r)).done)&&(i.push(n.value),i.length!==t);s=!0);}catch(e){c=!0,o=e}finally{try{if(!s&&null!=r.return&&(a=r.return(),Object(a)!==a))return}finally{if(c)throw o}}return i}},e.exports.__esModule=!0,e.exports.default=e.exports},172:e=>{e.exports=function(e,t){this.v=e,this.k=t},e.exports.__esModule=!0,e.exports.default=e.exports},293:e=>{function t(e,t,r,n,o,u,a){try{var i=e[u](a),s=i.value}catch(e){return void r(e)}i.done?t(s):Promise.resolve(s).then(n,o)}e.exports=function(e){return function(){var r=this,n=arguments;return new Promise((function(o,u){var a=e.apply(r,n);function i(e){t(a,o,u,i,s,"next",e)}function s(e){t(a,o,u,i,s,"throw",e)}i(void 0)}))}},e.exports.__esModule=!0,e.exports.default=e.exports},373:e=>{e.exports=function(e){var t=Object(e),r=[];for(var n in t)r.unshift(n);return function e(){for(;r.length;)if((n=r.pop())in t)return e.value=n,e.done=!1,e;return e.done=!0,e}},e.exports.__esModule=!0,e.exports.default=e.exports},389:function(e,t){!function(e){"use strict";var t=function(e){return function(t){var r=e(t);return t.add(r),r}},r=function(e){return function(t,r){return e.set(t,r),r}},n=void 0===Number.MAX_SAFE_INTEGER?9007199254740991:Number.MAX_SAFE_INTEGER,o=536870912,u=2*o,a=function(e,t){return function(r){var a=t.get(r),i=void 0===a?r.size:a<u?a+1:0;if(!r.has(i))return e(r,i);if(r.size<o){for(;r.has(i);)i=Math.floor(Math.random()*u);return e(r,i)}if(r.size>n)throw new Error("Congratulations, you created a collection of unique numbers which uses all available integers!");for(;r.has(i);)i=Math.floor(Math.random()*n);return e(r,i)}},i=new WeakMap,s=r(i),c=a(s,i),f=t(c);e.addUniqueNumber=f,e.generateUniqueNumber=c}(t)},472:function(e,t,r){!function(e,t,r,n){"use strict";var o=function(e,t){return function(r){var o=t.get(r);if(void 0===o)return Promise.resolve(!1);var u=n(o,2),a=u[0],i=u[1];return e(a),t.delete(r),i(!1),Promise.resolve(!0)}},u=function(e,t){var r=function(n,o,u,a){var i=n-e.now();i>0?o.set(a,[t(r,i,n,o,u,a),u]):(o.delete(a),u(!0))};return r},a=function(e,t,r,n){return function(o,u,a){var i=o+u-t.timeOrigin,s=i-t.now();return new Promise((function(t){e.set(a,[r(n,s,i,e,t,a),t])}))}},i=new Map,s=o(globalThis.clearTimeout,i),c=new Map,f=o(globalThis.clearTimeout,c),l=u(performance,globalThis.setTimeout),p=a(i,performance,globalThis.setTimeout,l),d=a(c,performance,globalThis.setTimeout,l);r.createWorker(self,{clear:function(){var r=e(t.mark((function e(r){var n,o,u;return t.wrap((function(e){for(;;)switch(e.prev=e.next){case 0:return n=r.timerId,o=r.timerType,e.next=1,"interval"===o?s(n):f(n);case 1:return u=e.sent,e.abrupt("return",{result:u});case 2:case"end":return e.stop()}}),e)})));function n(e){return r.apply(this,arguments)}return n}(),set:function(){var r=e(t.mark((function e(r){var n,o,u,a,i;return t.wrap((function(e){for(;;)switch(e.prev=e.next){case 0:return n=r.delay,o=r.now,u=r.timerId,a=r.timerType,e.next=1,("interval"===a?p:d)(n,o,u);case 1:return i=e.sent,e.abrupt("return",{result:i});case 2:case"end":return e.stop()}}),e)})));function n(e){return r.apply(this,arguments)}return n}()})}(r(293),r(756),r(623),r(715))},546:e=>{function t(r,n,o,u){var a=Object.defineProperty;try{a({},"",{})}catch(r){a=0}e.exports=t=function(e,r,n,o){if(r)a?a(e,r,{value:n,enumerable:!o,configurable:!o,writable:!o}):e[r]=n;else{var u=function(r,n){t(e,r,(function(e){return this._invoke(r,n,e)}))};u("next",0),u("throw",1),u("return",2)}},e.exports.__esModule=!0,e.exports.default=e.exports,t(r,n,o,u)}e.exports=t,e.exports.__esModule=!0,e.exports.default=e.exports},579:(e,t,r)=>{var n=r(738).default;e.exports=function(e){if(null!=e){var t=e["function"==typeof Symbol&&Symbol.iterator||"@@iterator"],r=0;if(t)return t.call(e);if("function"==typeof e.next)return e;if(!isNaN(e.length))return{next:function(){return e&&r>=e.length&&(e=void 0),{value:e&&e[r++],done:!e}}}}throw new TypeError(n(e)+" is not iterable")},e.exports.__esModule=!0,e.exports.default=e.exports},623:function(e,t,r){!function(e,t,r,n,o){"use strict";var u={INTERNAL_ERROR:-32603,INVALID_PARAMS:-32602,METHOD_NOT_FOUND:-32601},a=function(e,t){return Object.assign(new Error(e),{status:t})},i=function(e){return a('The requested method called "'.concat(e,'" is not supported.'),u.METHOD_NOT_FOUND)},s=function(e){return a('The handler of the method called "'.concat(e,'" returned no required result.'),u.INTERNAL_ERROR)},c=function(e){return a('The handler of the method called "'.concat(e,'" returned an unexpected result.'),u.INTERNAL_ERROR)},f=function(e){return a('The specified parameter called "portId" with the given value "'.concat(e,'" does not identify a port connected to this worker.'),u.INVALID_PARAMS)},l=function(e,n){return function(){var o=t(r.mark((function t(o){var u,a,f,l,p,d,v,x,y,b,h,m,_,g,w;return r.wrap((function(t){for(;;)switch(t.prev=t.next){case 0:if(u=o.data,a=u.id,f=u.method,l=u.params,p=n[f],t.prev=1,void 0!==p){t.next=2;break}throw i(f);case 2:if(void 0!==(d=void 0===l?p():p(l))){t.next=3;break}throw s(f);case 3:if(!(d instanceof Promise)){t.next=5;break}return t.next=4,d;case 4:g=t.sent,t.next=6;break;case 5:g=d;case 6:if(v=g,null!==a){t.next=8;break}if(void 0===v.result){t.next=7;break}throw c(f);case 7:t.next=10;break;case 8:if(void 0!==v.result){t.next=9;break}throw c(f);case 9:x=v.result,y=v.transferables,b=void 0===y?[]:y,e.postMessage({id:a,result:x},b);case 10:t.next=12;break;case 11:t.prev=11,w=t.catch(1),h=w.message,m=w.status,_=void 0===m?-32603:m,e.postMessage({error:{code:_,message:h},id:a});case 12:case"end":return t.stop()}}),t,null,[[1,11]])})));return function(e){return o.apply(this,arguments)}}()},p=function(){return new Promise((function(e){var t=new ArrayBuffer(0),r=new MessageChannel,n=r.port1,o=r.port2;n.onmessage=function(t){var r=t.data;return e(null!==r)},o.postMessage(t,[t])}))};function d(e,t){var r=Object.keys(e);if(Object.getOwnPropertySymbols){var n=Object.getOwnPropertySymbols(e);t&&(n=n.filter((function(t){return Object.getOwnPropertyDescriptor(e,t).enumerable}))),r.push.apply(r,n)}return r}function v(e){for(var t=1;t<arguments.length;t++){var r=null!=arguments[t]?arguments[t]:{};t%2?d(Object(r),!0).forEach((function(t){n(e,t,r[t])})):Object.getOwnPropertyDescriptors?Object.defineProperties(e,Object.getOwnPropertyDescriptors(r)):d(Object(r)).forEach((function(t){Object.defineProperty(e,t,Object.getOwnPropertyDescriptor(r,t))}))}return e}var x=new Map,y=function(e,n,u){return v(v({},n),{},{connect:function(t){var r=t.port;r.start();var u=e(r,n),a=o.generateUniqueNumber(x);return x.set(a,(function(){u(),r.close(),x.delete(a)})),{result:a}},disconnect:function(e){var t=e.portId,r=x.get(t);if(void 0===r)throw f(t);return r(),{result:null}},isSupported:function(){var e=t(r.mark((function e(){var t,n,o;return r.wrap((function(e){for(;;)switch(e.prev=e.next){case 0:return e.next=1,p();case 1:if(!e.sent){e.next=5;break}if(!((t=u())instanceof Promise)){e.next=3;break}return e.next=2,t;case 2:o=e.sent,e.next=4;break;case 3:o=t;case 4:return n=o,e.abrupt("return",{result:n});case 5:return e.abrupt("return",{result:!1});case 6:case"end":return e.stop()}}),e)})));function n(){return e.apply(this,arguments)}return n}()})},b=function(e,t){var r=y(b,t,arguments.length>2&&void 0!==arguments[2]?arguments[2]:function(){return!0}),n=l(e,r);return e.addEventListener("message",n),function(){return e.removeEventListener("message",n)}};e.createWorker=b,e.isSupported=p}(t,r(293),r(756),r(693),r(389))},633:(e,t,r)=>{var n=r(172),o=r(993),u=r(869),a=r(887),i=r(791),s=r(373),c=r(579);function f(){"use strict";var t=o(),r=t.m(f),l=(Object.getPrototypeOf?Object.getPrototypeOf(r):r.__proto__).constructor;function p(e){var t="function"==typeof e&&e.constructor;return!!t&&(t===l||"GeneratorFunction"===(t.displayName||t.name))}var d={throw:1,return:2,break:3,continue:3};function v(e){var t,r;return function(n){t||(t={stop:function(){return r(n.a,2)},catch:function(){return n.v},abrupt:function(e,t){return r(n.a,d[e],t)},delegateYield:function(e,o,u){return t.resultName=o,r(n.d,c(e),u)},finish:function(e){return r(n.f,e)}},r=function(e,r,o){n.p=t.prev,n.n=t.next;try{return e(r,o)}finally{t.next=n.n}}),t.resultName&&(t[t.resultName]=n.v,t.resultName=void 0),t.sent=n.v,t.next=n.n;try{return e.call(this,t)}finally{n.p=t.prev,n.n=t.next}}}return(e.exports=f=function(){return{wrap:function(e,r,n,o){return t.w(v(e),r,n,o&&o.reverse())},isGeneratorFunction:p,mark:t.m,awrap:function(e,t){return new n(e,t)},AsyncIterator:i,async:function(e,t,r,n,o){return(p(t)?a:u)(v(e),t,r,n,o)},keys:s,values:c}},e.exports.__esModule=!0,e.exports.default=e.exports)()}e.exports=f,e.exports.__esModule=!0,e.exports.default=e.exports},693:(e,t,r)=>{var n=r(736);e.exports=function(e,t,r){return(t=n(t))in e?Object.defineProperty(e,t,{value:r,enumerable:!0,configurable:!0,writable:!0}):e[t]=r,e},e.exports.__esModule=!0,e.exports.default=e.exports},715:(e,t,r)=>{var n=r(987),o=r(156),u=r(122),a=r(752);e.exports=function(e,t){return n(e)||o(e,t)||u(e,t)||a()},e.exports.__esModule=!0,e.exports.default=e.exports},736:(e,t,r)=>{var n=r(738).default,o=r(45);e.exports=function(e){var t=o(e,"string");return"symbol"==n(t)?t:t+""},e.exports.__esModule=!0,e.exports.default=e.exports},738:e=>{function t(r){return e.exports=t="function"==typeof Symbol&&"symbol"==typeof Symbol.iterator?function(e){return typeof e}:function(e){return e&&"function"==typeof Symbol&&e.constructor===Symbol&&e!==Symbol.prototype?"symbol":typeof e},e.exports.__esModule=!0,e.exports.default=e.exports,t(r)}e.exports=t,e.exports.__esModule=!0,e.exports.default=e.exports},752:e=>{e.exports=function(){throw new TypeError("Invalid attempt to destructure non-iterable instance.\\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.")},e.exports.__esModule=!0,e.exports.default=e.exports},756:(e,t,r)=>{var n=r(633)();e.exports=n;try{regeneratorRuntime=n}catch(e){"object"==typeof globalThis?globalThis.regeneratorRuntime=n:Function("r","regeneratorRuntime = r")(n)}},791:(e,t,r)=>{var n=r(172),o=r(546);e.exports=function e(t,r){function u(e,o,a,i){try{var s=t[e](o),c=s.value;return c instanceof n?r.resolve(c.v).then((function(e){u("next",e,a,i)}),(function(e){u("throw",e,a,i)})):r.resolve(c).then((function(e){s.value=e,a(s)}),(function(e){return u("throw",e,a,i)}))}catch(e){i(e)}}var a;this.next||(o(e.prototype),o(e.prototype,"function"==typeof Symbol&&Symbol.asyncIterator||"@asyncIterator",(function(){return this}))),o(this,"_invoke",(function(e,t,n){function o(){return new r((function(t,r){u(e,n,t,r)}))}return a=a?a.then(o,o):o()}),!0)},e.exports.__esModule=!0,e.exports.default=e.exports},869:(e,t,r)=>{var n=r(887);e.exports=function(e,t,r,o,u){var a=n(e,t,r,o,u);return a.next().then((function(e){return e.done?e.value:a.next()}))},e.exports.__esModule=!0,e.exports.default=e.exports},887:(e,t,r)=>{var n=r(993),o=r(791);e.exports=function(e,t,r,u,a){return new o(n().w(e,t,r,u),a||Promise)},e.exports.__esModule=!0,e.exports.default=e.exports},987:e=>{e.exports=function(e){if(Array.isArray(e))return e},e.exports.__esModule=!0,e.exports.default=e.exports},993:(e,t,r)=>{var n=r(546);function o(){var t,r,u="function"==typeof Symbol?Symbol:{},a=u.iterator||"@@iterator",i=u.toStringTag||"@@toStringTag";function s(e,o,u,a){var i=o&&o.prototype instanceof f?o:f,s=Object.create(i.prototype);return n(s,"_invoke",function(e,n,o){var u,a,i,s=0,f=o||[],l=!1,p={p:0,n:0,v:t,a:d,f:d.bind(t,4),d:function(e,r){return u=e,a=0,i=t,p.n=r,c}};function d(e,n){for(a=e,i=n,r=0;!l&&s&&!o&&r<f.length;r++){var o,u=f[r],d=p.p,v=u[2];e>3?(o=v===n)&&(i=u[(a=u[4])?5:(a=3,3)],u[4]=u[5]=t):u[0]<=d&&((o=e<2&&d<u[1])?(a=0,p.v=n,p.n=u[1]):d<v&&(o=e<3||u[0]>n||n>v)&&(u[4]=e,u[5]=n,p.n=v,a=0))}if(o||e>1)return c;throw l=!0,n}return function(o,f,v){if(s>1)throw TypeError("Generator is already running");for(l&&1===f&&d(f,v),a=f,i=v;(r=a<2?t:i)||!l;){u||(a?a<3?(a>1&&(p.n=-1),d(a,i)):p.n=i:p.v=i);try{if(s=2,u){if(a||(o="next"),r=u[o]){if(!(r=r.call(u,i)))throw TypeError("iterator result is not an object");if(!r.done)return r;i=r.value,a<2&&(a=0)}else 1===a&&(r=u.return)&&r.call(u),a<2&&(i=TypeError("The iterator does not provide a '"+o+"' method"),a=1);u=t}else if((r=(l=p.n<0)?i:e.call(n,p))!==c)break}catch(e){u=t,a=1,i=e}finally{s=1}}return{value:r,done:l}}}(e,u,a),!0),s}var c={};function f(){}function l(){}function p(){}r=Object.getPrototypeOf;var d=[][a]?r(r([][a]())):(n(r={},a,(function(){return this})),r),v=p.prototype=f.prototype=Object.create(d);function x(e){return Object.setPrototypeOf?Object.setPrototypeOf(e,p):(e.__proto__=p,n(e,i,"GeneratorFunction")),e.prototype=Object.create(v),e}return l.prototype=p,n(v,"constructor",p),n(p,"constructor",l),l.displayName="GeneratorFunction",n(p,i,"GeneratorFunction"),n(v),n(v,i,"Generator"),n(v,a,(function(){return this})),n(v,"toString",(function(){return"[object Generator]"})),(e.exports=o=function(){return{w:s,m:x}},e.exports.__esModule=!0,e.exports.default=e.exports)()}e.exports=o,e.exports.__esModule=!0,e.exports.default=e.exports}},t={};function r(n){var o=t[n];if(void 0!==o)return o.exports;var u=t[n]={exports:{}};return e[n].call(u.exports,u,u.exports,r),u.exports}r.n=e=>{var t=e&&e.__esModule?()=>e.default:()=>e;return r.d(t,{a:t}),t},r.d=(e,t)=>{for(var n in t)r.o(t,n)&&!r.o(e,n)&&Object.defineProperty(e,n,{enumerable:!0,get:t[n]})},r.o=(e,t)=>Object.prototype.hasOwnProperty.call(e,t),(()=>{"use strict";r(472)})()})();`, r = l(a.load, e), n = function(d) {
      return r().clearInterval(d);
    }, t = function(d) {
      return r().clearTimeout(d);
    }, i = function() {
      var d;
      return (d = r()).setInterval.apply(d, arguments);
    }, u = function() {
      var d;
      return (d = r()).setTimeout.apply(d, arguments);
    };
    s.clearInterval = n, s.clearTimeout = t, s.setInterval = i, s.setTimeout = u;
  });
}), Cr = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "__esModule", { value: !0 }), g.isReactNativeBrowser = g.isWebWorker = void 0;
  var o = () => typeof window < "u" ? typeof navigator < "u" && navigator.userAgent?.toLowerCase().indexOf(" electron/") > -1 && Re?.versions ? !Object.prototype.hasOwnProperty.call(Re.versions, "electron") : typeof window.document < "u" : !1, s = () => !!(typeof self == "object" && self?.constructor?.name?.includes("WorkerGlobalScope") && typeof Deno > "u"), a = () => typeof navigator < "u" && navigator.product === "ReactNative", l = o() || s() || a();
  g.isWebWorker = s(), g.isReactNativeBrowser = a(), g.default = l;
}), iu = de((g) => {
  le(), ce(), ue();
  var o = g && g.__createBinding || (Object.create ? function(i, u, d, p) {
    p === void 0 && (p = d);
    var b = Object.getOwnPropertyDescriptor(u, d);
    (!b || ("get" in b ? !u.__esModule : b.writable || b.configurable)) && (b = { enumerable: !0, get: function() {
      return u[d];
    } }), Object.defineProperty(i, p, b);
  } : function(i, u, d, p) {
    p === void 0 && (p = d), i[p] = u[d];
  }), s = g && g.__setModuleDefault || (Object.create ? function(i, u) {
    Object.defineProperty(i, "default", { enumerable: !0, value: u });
  } : function(i, u) {
    i.default = u;
  }), a = g && g.__importStar || /* @__PURE__ */ (function() {
    var i = function(u) {
      return i = Object.getOwnPropertyNames || function(d) {
        var p = [];
        for (var b in d) Object.prototype.hasOwnProperty.call(d, b) && (p[p.length] = b);
        return p;
      }, i(u);
    };
    return function(u) {
      if (u && u.__esModule) return u;
      var d = {};
      if (u != null) for (var p = i(u), b = 0; b < p.length; b++) p[b] !== "default" && o(d, u, p[b]);
      return s(d, u), d;
    };
  })();
  Object.defineProperty(g, "__esModule", { value: !0 });
  var l = nu(), e = a(Cr()), r = { set: l.setInterval, clear: l.clearInterval }, n = { set: (i, u) => setInterval(i, u), clear: (i) => clearInterval(i) }, t = (i) => {
    switch (i) {
      case "native":
        return n;
      case "worker":
        return r;
      default:
        return e.default && !e.isWebWorker && !e.isReactNativeBrowser ? r : n;
    }
  };
  g.default = t;
}), oa = de((g) => {
  le(), ce(), ue();
  var o = g && g.__importDefault || function(l) {
    return l && l.__esModule ? l : { default: l };
  };
  Object.defineProperty(g, "__esModule", { value: !0 });
  var s = o(iu()), a = class {
    _keepalive;
    timerId;
    timer;
    destroyed = !1;
    counter;
    client;
    _keepaliveTimeoutTimestamp;
    _intervalEvery;
    get keepaliveTimeoutTimestamp() {
      return this._keepaliveTimeoutTimestamp;
    }
    get intervalEvery() {
      return this._intervalEvery;
    }
    get keepalive() {
      return this._keepalive;
    }
    constructor(l, e) {
      this.client = l, this.timer = typeof e == "object" && "set" in e && "clear" in e ? e : (0, s.default)(e), this.setKeepalive(l.options.keepalive);
    }
    clear() {
      this.timerId && (this.timer.clear(this.timerId), this.timerId = null);
    }
    setKeepalive(l) {
      if (l *= 1e3, isNaN(l) || l <= 0 || l > 2147483647) throw new Error(`Keepalive value must be an integer between 0 and 2147483647. Provided value is ${l}`);
      this._keepalive = l, this.reschedule(), this.client.log(`KeepaliveManager: set keepalive to ${l}ms`);
    }
    destroy() {
      this.clear(), this.destroyed = !0;
    }
    reschedule() {
      if (this.destroyed) return;
      this.clear(), this.counter = 0;
      let l = Math.ceil(this._keepalive * 1.5);
      this._keepaliveTimeoutTimestamp = Date.now() + l, this._intervalEvery = Math.ceil(this._keepalive / 2), this.timerId = this.timer.set(() => {
        this.destroyed || (this.counter += 1, this.counter === 2 ? this.client.sendPing() : this.counter > 2 && this.client.onKeepaliveTimeout());
      }, this._intervalEvery);
    }
  };
  g.default = a;
}), Kn = de((g) => {
  le(), ce(), ue();
  var o = g && g.__createBinding || (Object.create ? function(v, A, E, T) {
    T === void 0 && (T = E);
    var C = Object.getOwnPropertyDescriptor(A, E);
    (!C || ("get" in C ? !A.__esModule : C.writable || C.configurable)) && (C = { enumerable: !0, get: function() {
      return A[E];
    } }), Object.defineProperty(v, T, C);
  } : function(v, A, E, T) {
    T === void 0 && (T = E), v[T] = A[E];
  }), s = g && g.__setModuleDefault || (Object.create ? function(v, A) {
    Object.defineProperty(v, "default", { enumerable: !0, value: A });
  } : function(v, A) {
    v.default = A;
  }), a = g && g.__importStar || /* @__PURE__ */ (function() {
    var v = function(A) {
      return v = Object.getOwnPropertyNames || function(E) {
        var T = [];
        for (var C in E) Object.prototype.hasOwnProperty.call(E, C) && (T[T.length] = C);
        return T;
      }, v(A);
    };
    return function(A) {
      if (A && A.__esModule) return A;
      var E = {};
      if (A != null) for (var T = v(A), C = 0; C < T.length; C++) T[C] !== "default" && o(E, A, T[C]);
      return s(E, A), E;
    };
  })(), l = g && g.__importDefault || function(v) {
    return v && v.__esModule ? v : { default: v };
  };
  Object.defineProperty(g, "__esModule", { value: !0 });
  var e = l(dl()), r = xt(), n = l(yl()), t = l(at()), i = a(js()), u = l(Ns()), d = l(Ll()), p = l(Xs()), b = l(Ul()), f = jt(), y = Dl(), m = l(oa()), S = a(Cr()), h = globalThis.setImmediate || ((...v) => {
    let A = v.shift();
    (0, f.nextTick)(() => {
      A(...v);
    });
  }), _ = { keepalive: 60, reschedulePings: !0, protocolId: "MQTT", protocolVersion: 4, reconnectPeriod: 1e3, connectTimeout: 30 * 1e3, clean: !0, resubscribe: !0, subscribeBatchSize: null, writeCache: !0, timerVariant: "auto" }, I = class Gn extends y.TypedEventEmitter {
    static VERSION = f.MQTTJS_VERSION;
    connected;
    disconnecting;
    disconnected;
    reconnecting;
    incomingStore;
    outgoingStore;
    options;
    queueQoSZero;
    _reconnectCount;
    log;
    messageIdProvider;
    outgoing;
    messageIdToTopic;
    noop;
    keepaliveManager;
    stream;
    queue;
    streamBuilder;
    _resubscribeTopics;
    connackTimer;
    reconnectTimer;
    _storeProcessing;
    _packetIdsDuringStoreProcessing;
    _storeProcessingQueue;
    _firstConnection;
    topicAliasRecv;
    topicAliasSend;
    _deferredReconnect;
    connackPacket;
    static defaultId() {
      return `mqttjs_${Math.random().toString(16).substr(2, 8)}`;
    }
    constructor(A, E) {
      super(), this.options = E || {};
      for (let T in _) typeof this.options[T] > "u" ? this.options[T] = _[T] : this.options[T] = E[T];
      this.log = this.options.log || (0, t.default)("mqttjs:client"), this.noop = this._noop.bind(this), this.log("MqttClient :: version:", Gn.VERSION), S.isWebWorker ? this.log("MqttClient :: environment", "webworker") : this.log("MqttClient :: environment", S.default ? "browser" : "node"), this.log("MqttClient :: options.protocol", E.protocol), this.log("MqttClient :: options.protocolVersion", E.protocolVersion), this.log("MqttClient :: options.username", E.username), this.log("MqttClient :: options.keepalive", E.keepalive), this.log("MqttClient :: options.reconnectPeriod", E.reconnectPeriod), this.log("MqttClient :: options.rejectUnauthorized", E.rejectUnauthorized), this.log("MqttClient :: options.properties.topicAliasMaximum", E.properties ? E.properties.topicAliasMaximum : void 0), this.options.clientId = typeof E.clientId == "string" ? E.clientId : Gn.defaultId(), this.log("MqttClient :: clientId", this.options.clientId), this.options.customHandleAcks = E.protocolVersion === 5 && E.customHandleAcks ? E.customHandleAcks : (...T) => {
        T[3](null, 0);
      }, this.options.writeCache || (e.default.writeToStream.cacheNumbers = !1), this.streamBuilder = A, this.messageIdProvider = typeof this.options.messageIdProvider > "u" ? new p.default() : this.options.messageIdProvider, this.outgoingStore = E.outgoingStore || new u.default(), this.incomingStore = E.incomingStore || new u.default(), this.queueQoSZero = E.queueQoSZero === void 0 ? !0 : E.queueQoSZero, this._resubscribeTopics = {}, this.messageIdToTopic = {}, this.keepaliveManager = null, this.connected = !1, this.disconnecting = !1, this.reconnecting = !1, this.queue = [], this.connackTimer = null, this.reconnectTimer = null, this._storeProcessing = !1, this._packetIdsDuringStoreProcessing = {}, this._storeProcessingQueue = [], this.outgoing = {}, this._firstConnection = !0, E.properties && E.properties.topicAliasMaximum > 0 && (E.properties.topicAliasMaximum > 65535 ? this.log("MqttClient :: options.properties.topicAliasMaximum is out of range") : this.topicAliasRecv = new b.default(E.properties.topicAliasMaximum)), this.on("connect", () => {
        let { queue: T } = this, C = () => {
          let O = T.shift();
          this.log("deliver :: entry %o", O);
          let U = null;
          if (!O) {
            this._resubscribe();
            return;
          }
          U = O.packet, this.log("deliver :: call _sendPacket for %o", U);
          let k = !0;
          U.messageId && U.messageId !== 0 && (this.messageIdProvider.register(U.messageId) || (k = !1)), k ? this._sendPacket(U, ($) => {
            O.cb && O.cb($), C();
          }) : (this.log("messageId: %d has already used. The message is skipped and removed.", U.messageId), C());
        };
        this.log("connect :: sending queued packets"), C();
      }), this.on("close", () => {
        this.log("close :: connected set to `false`"), this.connected = !1, this.log("close :: clearing connackTimer"), clearTimeout(this.connackTimer), this._destroyKeepaliveManager(), this.topicAliasRecv && this.topicAliasRecv.clear(), this.log("close :: calling _setupReconnect"), this._setupReconnect();
      }), this.options.manualConnect || (this.log("MqttClient :: setting up stream"), this.connect());
    }
    handleAuth(A, E) {
      E();
    }
    handleMessage(A, E) {
      E();
    }
    _nextId() {
      return this.messageIdProvider.allocate();
    }
    getLastMessageId() {
      return this.messageIdProvider.getLastAllocated();
    }
    connect() {
      let A = new r.Writable(), E = e.default.parser(this.options), T = null, C = [];
      this.log("connect :: calling method to clear reconnect"), this._clearReconnect(), this.disconnected && !this.reconnecting && (this.incomingStore = this.options.incomingStore || new u.default(), this.outgoingStore = this.options.outgoingStore || new u.default(), this.disconnecting = !1, this.disconnected = !1), this.log("connect :: using streamBuilder provided to client to create stream"), this.stream = this.streamBuilder(this), E.on("packet", (D) => {
        this.log("parser :: on packet push to packets array."), C.push(D);
      });
      let O = () => {
        this.log("work :: getting next packet in queue");
        let D = C.shift();
        if (D) this.log("work :: packet pulled from queue"), (0, d.default)(this, D, U);
        else {
          this.log("work :: no packets in queue");
          let B = T;
          T = null, this.log("work :: done flag is %s", !!B), B && B();
        }
      }, U = () => {
        if (C.length) (0, f.nextTick)(O);
        else {
          let D = T;
          T = null, D();
        }
      };
      A._write = (D, B, ae) => {
        T = ae, this.log("writable stream :: parsing buffer"), E.parse(D), O();
      };
      let k = (D) => {
        this.log("streamErrorHandler :: error", D.message), D.code ? (this.log("streamErrorHandler :: emitting error"), this.emit("error", D)) : this.noop(D);
      };
      this.log("connect :: pipe stream to writable stream"), this.stream.pipe(A), this.stream.on("error", k), this.stream.on("close", () => {
        this.log("(%s)stream :: on close", this.options.clientId), this._flushVolatile(), this.log("stream: emit close to MqttClient"), this.emit("close");
      }), this.log("connect: sending packet `connect`");
      let $ = { cmd: "connect", protocolId: this.options.protocolId, protocolVersion: this.options.protocolVersion, clean: this.options.clean, clientId: this.options.clientId, keepalive: this.options.keepalive, username: this.options.username, password: this.options.password, properties: this.options.properties };
      if (this.options.will && ($.will = { ...this.options.will, payload: this.options.will?.payload }), this.topicAliasRecv && ($.properties || ($.properties = {}), this.topicAliasRecv && ($.properties.topicAliasMaximum = this.topicAliasRecv.max)), this._writePacket($), E.on("error", this.emit.bind(this, "error")), this.options.properties) {
        if (!this.options.properties.authenticationMethod && this.options.properties.authenticationData) return this.end(() => this.emit("error", new Error("Packet has no Authentication Method"))), this;
        if (this.options.properties.authenticationMethod && this.options.authPacket && typeof this.options.authPacket == "object") {
          let D = { cmd: "auth", reasonCode: 0, ...this.options.authPacket };
          this._writePacket(D);
        }
      }
      return this.stream.setMaxListeners(1e3), clearTimeout(this.connackTimer), this.connackTimer = setTimeout(() => {
        this.log("!!connectTimeout hit!! Calling _cleanUp with force `true`"), this.emit("error", new Error("connack timeout")), this._cleanUp(!0);
      }, this.options.connectTimeout), this;
    }
    publish(A, E, T, C) {
      this.log("publish :: message `%s` to topic `%s`", E, A);
      let { options: O } = this;
      typeof T == "function" && (C = T, T = null), T = T || {}, T = { qos: 0, retain: !1, dup: !1, ...T };
      let { qos: U, retain: k, dup: $, properties: D, cbStorePut: B } = T;
      if (this._checkDisconnecting(C)) return this;
      let ae = () => {
        let Q = 0;
        if ((U === 1 || U === 2) && (Q = this._nextId(), Q === null)) return this.log("No messageId left"), !1;
        let V = { cmd: "publish", topic: A, payload: E, qos: U, retain: k, messageId: Q, dup: $ };
        switch (O.protocolVersion === 5 && (V.properties = D), this.log("publish :: qos", U), U) {
          case 1:
          case 2:
            this.outgoing[V.messageId] = { volatile: !1, cb: C || this.noop }, this.log("MqttClient:publish: packet cmd: %s", V.cmd), this._sendPacket(V, void 0, B);
            break;
          default:
            this.log("MqttClient:publish: packet cmd: %s", V.cmd), this._sendPacket(V, C, B);
            break;
        }
        return !0;
      };
      return (this._storeProcessing || this._storeProcessingQueue.length > 0 || !ae()) && this._storeProcessingQueue.push({ invoke: ae, cbStorePut: T.cbStorePut, callback: C }), this;
    }
    publishAsync(A, E, T) {
      return new Promise((C, O) => {
        this.publish(A, E, T, (U, k) => {
          U ? O(U) : C(k);
        });
      });
    }
    subscribe(A, E, T) {
      let C = this.options.protocolVersion;
      typeof E == "function" && (T = E), T = T || this.noop;
      let O = !1, U = [];
      typeof A == "string" ? (A = [A], U = A) : Array.isArray(A) ? U = A : typeof A == "object" && (O = A.resubscribe, delete A.resubscribe, U = Object.keys(A));
      let k = i.validateTopics(U);
      if (k !== null) return h(T, new Error(`Invalid topic ${k}`)), this;
      if (this._checkDisconnecting(T)) return this.log("subscribe: discconecting true"), this;
      let $ = { qos: 0 };
      C === 5 && ($.nl = !1, $.rap = !1, $.rh = 0), E = { ...$, ...E };
      let { properties: D } = E, B = [], ae = (re, F) => {
        if (F = F || E, !Object.prototype.hasOwnProperty.call(this._resubscribeTopics, re) || this._resubscribeTopics[re].qos < F.qos || O) {
          let Z = { topic: re, qos: F.qos };
          C === 5 && (Z.nl = F.nl, Z.rap = F.rap, Z.rh = F.rh, Z.properties = D), this.log("subscribe: pushing topic `%s` and qos `%s` to subs list", Z.topic, Z.qos), B.push(Z);
        }
      };
      if (Array.isArray(A) ? A.forEach((re) => {
        this.log("subscribe: array topic %s", re), ae(re);
      }) : Object.keys(A).forEach((re) => {
        this.log("subscribe: object topic %s, %o", re, A[re]), ae(re, A[re]);
      }), !B.length) return T(null, []), this;
      let Q = (re, F) => {
        let Z = { cmd: "subscribe", subscriptions: re, messageId: F };
        if (D && (Z.properties = D), this.options.resubscribe) {
          this.log("subscribe :: resubscribe true");
          let J = [];
          re.forEach((me) => {
            if (this.options.reconnectPeriod > 0) {
              let te = { qos: me.qos };
              C === 5 && (te.nl = me.nl || !1, te.rap = me.rap || !1, te.rh = me.rh || 0, te.properties = me.properties), this._resubscribeTopics[me.topic] = te, J.push(me.topic);
            }
          }), this.messageIdToTopic[Z.messageId] = J;
        }
        let R = new Promise((J, me) => {
          this.outgoing[Z.messageId] = { volatile: !0, cb(te, we) {
            if (!te) {
              let { granted: K } = we;
              for (let N = 0; N < K.length; N += 1) re[N].qos = K[N];
            }
            te ? me(new f.ErrorWithSubackPacket(te.message, we)) : J(we);
          } };
        });
        return this.log("subscribe :: call _sendPacket"), this._sendPacket(Z), R;
      }, V = () => {
        let re = this.options.subscribeBatchSize ?? B.length, F = [];
        for (let Z = 0; Z < B.length; Z += re) {
          let R = B.slice(Z, Z + re), J = this._nextId();
          if (J === null) return this.log("No messageId left"), !1;
          F.push(Q(R, J));
        }
        return Promise.all(F).then((Z) => {
          T(null, B, Z.at(-1));
        }).catch((Z) => {
          T(Z, B, Z.packet);
        }), !0;
      };
      return (this._storeProcessing || this._storeProcessingQueue.length > 0 || !V()) && this._storeProcessingQueue.push({ invoke: V, callback: T }), this;
    }
    subscribeAsync(A, E) {
      return new Promise((T, C) => {
        this.subscribe(A, E, (O, U) => {
          O ? C(O) : T(U);
        });
      });
    }
    unsubscribe(A, E, T) {
      typeof A == "string" && (A = [A]), typeof E == "function" && (T = E), T = T || this.noop;
      let C = i.validateTopics(A);
      if (C !== null) return h(T, new Error(`Invalid topic ${C}`)), this;
      if (this._checkDisconnecting(T)) return this;
      let O = () => {
        let U = this._nextId();
        if (U === null) return this.log("No messageId left"), !1;
        let k = { cmd: "unsubscribe", messageId: U, unsubscriptions: [] };
        return typeof A == "string" ? k.unsubscriptions = [A] : Array.isArray(A) && (k.unsubscriptions = A), this.options.resubscribe && k.unsubscriptions.forEach(($) => {
          delete this._resubscribeTopics[$];
        }), typeof E == "object" && E.properties && (k.properties = E.properties), this.outgoing[k.messageId] = { volatile: !0, cb: T }, this.log("unsubscribe: call _sendPacket"), this._sendPacket(k), !0;
      };
      return (this._storeProcessing || this._storeProcessingQueue.length > 0 || !O()) && this._storeProcessingQueue.push({ invoke: O, callback: T }), this;
    }
    unsubscribeAsync(A, E) {
      return new Promise((T, C) => {
        this.unsubscribe(A, E, (O, U) => {
          O ? C(O) : T(U);
        });
      });
    }
    end(A, E, T) {
      this.log("end :: (%s)", this.options.clientId), (A == null || typeof A != "boolean") && (T = T || E, E = A, A = !1), typeof E != "object" && (T = T || E, E = null), this.log("end :: cb? %s", !!T), (!T || typeof T != "function") && (T = this.noop);
      let C = () => {
        this.log("end :: closeStores: closing incoming and outgoing stores"), this.disconnected = !0, this.incomingStore.close((U) => {
          this.outgoingStore.close((k) => {
            if (this.log("end :: closeStores: emitting end"), this.emit("end"), T) {
              let $ = U || k;
              this.log("end :: closeStores: invoking callback with args"), T($);
            }
          });
        }), this._deferredReconnect ? this._deferredReconnect() : (this.options.reconnectPeriod === 0 || this.options.manualConnect) && (this.disconnecting = !1);
      }, O = () => {
        this.log("end :: (%s) :: finish :: calling _cleanUp with force %s", this.options.clientId, A), this._cleanUp(A, () => {
          this.log("end :: finish :: calling process.nextTick on closeStores"), (0, f.nextTick)(C);
        }, E);
      };
      return this.disconnecting ? (T(), this) : (this._clearReconnect(), this.disconnecting = !0, !A && Object.keys(this.outgoing).length > 0 ? (this.log("end :: (%s) :: calling finish in 10ms once outgoing is empty", this.options.clientId), this.once("outgoingEmpty", setTimeout.bind(null, O, 10))) : (this.log("end :: (%s) :: immediately calling finish", this.options.clientId), O()), this);
    }
    endAsync(A, E) {
      return new Promise((T, C) => {
        this.end(A, E, (O) => {
          O ? C(O) : T();
        });
      });
    }
    removeOutgoingMessage(A) {
      if (this.outgoing[A]) {
        let { cb: E } = this.outgoing[A];
        this._removeOutgoingAndStoreMessage(A, () => {
          E(new Error("Message removed"));
        });
      }
      return this;
    }
    reconnect(A) {
      this.log("client reconnect");
      let E = () => {
        A ? (this.options.incomingStore = A.incomingStore, this.options.outgoingStore = A.outgoingStore) : (this.options.incomingStore = null, this.options.outgoingStore = null), this.incomingStore = this.options.incomingStore || new u.default(), this.outgoingStore = this.options.outgoingStore || new u.default(), this.disconnecting = !1, this.disconnected = !1, this._deferredReconnect = null, this._reconnect();
      };
      return this.disconnecting && !this.disconnected ? this._deferredReconnect = E : E(), this;
    }
    _flushVolatile() {
      this.outgoing && (this.log("_flushVolatile :: deleting volatile messages from the queue and setting their callbacks as error function"), Object.keys(this.outgoing).forEach((A) => {
        this.outgoing[A].volatile && typeof this.outgoing[A].cb == "function" && (this.outgoing[A].cb(new Error("Connection closed")), delete this.outgoing[A]);
      }));
    }
    _flush() {
      this.outgoing && (this.log("_flush: queue exists? %b", !!this.outgoing), Object.keys(this.outgoing).forEach((A) => {
        typeof this.outgoing[A].cb == "function" && (this.outgoing[A].cb(new Error("Connection closed")), delete this.outgoing[A]);
      }));
    }
    _removeTopicAliasAndRecoverTopicName(A) {
      let E;
      A.properties && (E = A.properties.topicAlias);
      let T = A.topic.toString();
      if (this.log("_removeTopicAliasAndRecoverTopicName :: alias %d, topic %o", E, T), T.length === 0) {
        if (typeof E > "u") return new Error("Unregistered Topic Alias");
        if (T = this.topicAliasSend.getTopicByAlias(E), typeof T > "u") return new Error("Unregistered Topic Alias");
        A.topic = T;
      }
      E && delete A.properties.topicAlias;
    }
    _checkDisconnecting(A) {
      return this.disconnecting && (A && A !== this.noop ? A(new Error("client disconnecting")) : this.emit("error", new Error("client disconnecting"))), this.disconnecting;
    }
    _reconnect() {
      this.log("_reconnect: emitting reconnect to client"), this.emit("reconnect"), this.connected ? (this.end(() => {
        this.connect();
      }), this.log("client already connected. disconnecting first.")) : (this.log("_reconnect: calling connect"), this.connect());
    }
    _setupReconnect() {
      !this.disconnecting && !this.reconnectTimer && this.options.reconnectPeriod > 0 ? (this.reconnecting || (this.log("_setupReconnect :: emit `offline` state"), this.emit("offline"), this.log("_setupReconnect :: set `reconnecting` to `true`"), this.reconnecting = !0), this.log("_setupReconnect :: setting reconnectTimer for %d ms", this.options.reconnectPeriod), this.reconnectTimer = setInterval(() => {
        this.log("reconnectTimer :: reconnect triggered!"), this._reconnect();
      }, this.options.reconnectPeriod)) : this.log("_setupReconnect :: doing nothing...");
    }
    _clearReconnect() {
      this.log("_clearReconnect : clearing reconnect timer"), this.reconnectTimer && (clearInterval(this.reconnectTimer), this.reconnectTimer = null);
    }
    _cleanUp(A, E, T = {}) {
      if (E && (this.log("_cleanUp :: done callback provided for on stream close"), this.stream.on("close", E)), this.log("_cleanUp :: forced? %s", A), A) this.options.reconnectPeriod === 0 && this.options.clean && this._flush(), this.log("_cleanUp :: (%s) :: destroying stream", this.options.clientId), this.stream.destroy();
      else {
        let C = { cmd: "disconnect", ...T };
        this.log("_cleanUp :: (%s) :: call _sendPacket with disconnect packet", this.options.clientId), this._sendPacket(C, () => {
          this.log("_cleanUp :: (%s) :: destroying stream", this.options.clientId), h(() => {
            this.stream.end(() => {
              this.log("_cleanUp :: (%s) :: stream destroyed", this.options.clientId);
            });
          });
        });
      }
      !this.disconnecting && !this.reconnecting && (this.log("_cleanUp :: client not disconnecting/reconnecting. Clearing and resetting reconnect."), this._clearReconnect(), this._setupReconnect()), this._destroyKeepaliveManager(), E && !this.connected && (this.log("_cleanUp :: (%s) :: removing stream `done` callback `close` listener", this.options.clientId), this.stream.removeListener("close", E), E());
    }
    _storeAndSend(A, E, T) {
      this.log("storeAndSend :: store packet with cmd %s to outgoingStore", A.cmd);
      let C = A, O;
      if (C.cmd === "publish" && (C = (0, n.default)(A), O = this._removeTopicAliasAndRecoverTopicName(C), O)) return E && E(O);
      this.outgoingStore.put(C, (U) => {
        if (U) return E && E(U);
        T(), this._writePacket(A, E);
      });
    }
    _applyTopicAlias(A) {
      if (this.options.protocolVersion === 5 && A.cmd === "publish") {
        let E;
        A.properties && (E = A.properties.topicAlias);
        let T = A.topic.toString();
        if (this.topicAliasSend) if (E) {
          if (T.length !== 0 && (this.log("applyTopicAlias :: register topic: %s - alias: %d", T, E), !this.topicAliasSend.put(T, E))) return this.log("applyTopicAlias :: error out of range. topic: %s - alias: %d", T, E), new Error("Sending Topic Alias out of range");
        } else T.length !== 0 && (this.options.autoAssignTopicAlias ? (E = this.topicAliasSend.getAliasByTopic(T), E ? (A.topic = "", A.properties = { ...A.properties, topicAlias: E }, this.log("applyTopicAlias :: auto assign(use) topic: %s - alias: %d", T, E)) : (E = this.topicAliasSend.getLruAlias(), this.topicAliasSend.put(T, E), A.properties = { ...A.properties, topicAlias: E }, this.log("applyTopicAlias :: auto assign topic: %s - alias: %d", T, E))) : this.options.autoUseTopicAlias && (E = this.topicAliasSend.getAliasByTopic(T), E && (A.topic = "", A.properties = { ...A.properties, topicAlias: E }, this.log("applyTopicAlias :: auto use topic: %s - alias: %d", T, E))));
        else if (E) return this.log("applyTopicAlias :: error out of range. topic: %s - alias: %d", T, E), new Error("Sending Topic Alias out of range");
      }
    }
    _noop(A) {
      this.log("noop ::", A);
    }
    _writePacket(A, E) {
      this.log("_writePacket :: packet: %O", A), this.log("_writePacket :: emitting `packetsend`"), this.emit("packetsend", A), this.log("_writePacket :: writing to stream");
      let T = e.default.writeToStream(A, this.stream, this.options);
      this.log("_writePacket :: writeToStream result %s", T), !T && E && E !== this.noop ? (this.log("_writePacket :: handle events on `drain` once through callback."), this.stream.once("drain", E)) : E && (this.log("_writePacket :: invoking cb"), E());
    }
    _sendPacket(A, E, T, C) {
      this.log("_sendPacket :: (%s) ::  start", this.options.clientId), T = T || this.noop, E = E || this.noop;
      let O = this._applyTopicAlias(A);
      if (O) {
        E(O);
        return;
      }
      if (!this.connected) {
        if (A.cmd === "auth") {
          this._writePacket(A, E);
          return;
        }
        this.log("_sendPacket :: client not connected. Storing packet offline."), this._storePacket(A, E, T);
        return;
      }
      if (C) {
        this._writePacket(A, E);
        return;
      }
      switch (A.cmd) {
        case "publish":
          break;
        case "pubrel":
          this._storeAndSend(A, E, T);
          return;
        default:
          this._writePacket(A, E);
          return;
      }
      switch (A.qos) {
        case 2:
        case 1:
          this._storeAndSend(A, E, T);
          break;
        default:
          this._writePacket(A, E);
          break;
      }
      this.log("_sendPacket :: (%s) ::  end", this.options.clientId);
    }
    _storePacket(A, E, T) {
      this.log("_storePacket :: packet: %o", A), this.log("_storePacket :: cb? %s", !!E), T = T || this.noop;
      let C = A;
      if (C.cmd === "publish") {
        C = (0, n.default)(A);
        let U = this._removeTopicAliasAndRecoverTopicName(C);
        if (U) return E && E(U);
      }
      let O = C.qos || 0;
      O === 0 && this.queueQoSZero || C.cmd !== "publish" ? this.queue.push({ packet: C, cb: E }) : O > 0 ? (E = this.outgoing[C.messageId] ? this.outgoing[C.messageId].cb : null, this.outgoingStore.put(C, (U) => {
        if (U) return E && E(U);
        T();
      })) : E && E(new Error("No connection to broker"));
    }
    _setupKeepaliveManager() {
      this.log("_setupKeepaliveManager :: keepalive %d (seconds)", this.options.keepalive), !this.keepaliveManager && this.options.keepalive && (this.keepaliveManager = new m.default(this, this.options.timerVariant));
    }
    _destroyKeepaliveManager() {
      this.keepaliveManager && (this.log("_destroyKeepaliveManager :: destroying keepalive manager"), this.keepaliveManager.destroy(), this.keepaliveManager = null);
    }
    reschedulePing(A = !1) {
      this.keepaliveManager && this.options.keepalive && (A || this.options.reschedulePings) && this._reschedulePing();
    }
    _reschedulePing() {
      this.log("_reschedulePing :: rescheduling ping"), this.keepaliveManager.reschedule();
    }
    sendPing() {
      this.log("_sendPing :: sending pingreq"), this._sendPacket({ cmd: "pingreq" });
    }
    onKeepaliveTimeout() {
      this.emit("error", new Error("Keepalive timeout")), this.log("onKeepaliveTimeout :: calling _cleanUp with force true"), this._cleanUp(!0);
    }
    _resubscribe() {
      this.log("_resubscribe");
      let A = Object.keys(this._resubscribeTopics);
      if (!this._firstConnection && (this.options.clean || this.options.protocolVersion >= 4 && !this.connackPacket.sessionPresent) && A.length > 0) if (this.options.resubscribe) if (this.options.protocolVersion === 5) {
        this.log("_resubscribe: protocolVersion 5");
        for (let E = 0; E < A.length; E++) {
          let T = {};
          T[A[E]] = this._resubscribeTopics[A[E]], T.resubscribe = !0, this.subscribe(T, { properties: T[A[E]].properties });
        }
      } else this._resubscribeTopics.resubscribe = !0, this.subscribe(this._resubscribeTopics);
      else this._resubscribeTopics = {};
      this._firstConnection = !1;
    }
    _onConnect(A) {
      if (this.disconnected) {
        this.emit("connect", A);
        return;
      }
      this.connackPacket = A, this.messageIdProvider.clear(), this._setupKeepaliveManager(), this.connected = !0;
      let E = () => {
        let T = this.outgoingStore.createStream(), C = () => {
          T.destroy(), T = null, this._flushStoreProcessingQueue(), O();
        }, O = () => {
          this._storeProcessing = !1, this._packetIdsDuringStoreProcessing = {};
        };
        this.once("close", C), T.on("error", (k) => {
          O(), this._flushStoreProcessingQueue(), this.removeListener("close", C), this.emit("error", k);
        });
        let U = () => {
          if (!T) return;
          let k = T.read(1), $;
          if (!k) {
            T.once("readable", U);
            return;
          }
          if (this._storeProcessing = !0, this._packetIdsDuringStoreProcessing[k.messageId]) {
            U();
            return;
          }
          !this.disconnecting && !this.reconnectTimer ? ($ = this.outgoing[k.messageId] ? this.outgoing[k.messageId].cb : null, this.outgoing[k.messageId] = { volatile: !1, cb(D, B) {
            $ && $(D, B), U();
          } }, this._packetIdsDuringStoreProcessing[k.messageId] = !0, this.messageIdProvider.register(k.messageId) ? this._sendPacket(k, void 0, void 0, !0) : this.log("messageId: %d has already used.", k.messageId)) : T.destroy && T.destroy();
        };
        T.on("end", () => {
          let k = !0;
          for (let $ in this._packetIdsDuringStoreProcessing) if (!this._packetIdsDuringStoreProcessing[$]) {
            k = !1;
            break;
          }
          this.removeListener("close", C), k ? (O(), this._invokeAllStoreProcessingQueue(), this.emit("connect", A)) : E();
        }), U();
      };
      E();
    }
    _invokeStoreProcessingQueue() {
      if (!this._storeProcessing && this._storeProcessingQueue.length > 0) {
        let A = this._storeProcessingQueue[0];
        if (A && A.invoke()) return this._storeProcessingQueue.shift(), !0;
      }
      return !1;
    }
    _invokeAllStoreProcessingQueue() {
      for (; this._invokeStoreProcessingQueue(); ) ;
    }
    _flushStoreProcessingQueue() {
      for (let A of this._storeProcessingQueue) A.cbStorePut && A.cbStorePut(new Error("Connection closed")), A.callback && A.callback(new Error("Connection closed"));
      this._storeProcessingQueue.splice(0);
    }
    _removeOutgoingAndStoreMessage(A, E) {
      delete this.outgoing[A], this.outgoingStore.del({ messageId: A }, (T, C) => {
        E(T, C), this.messageIdProvider.deallocate(A), this._invokeStoreProcessingQueue();
      });
    }
  };
  g.default = I;
}), ou = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "__esModule", { value: !0 });
  var o = Js(), s = class {
    numberAllocator;
    lastId;
    constructor() {
      this.numberAllocator = new o.NumberAllocator(1, 65535);
    }
    allocate() {
      return this.lastId = this.numberAllocator.alloc(), this.lastId;
    }
    getLastAllocated() {
      return this.lastId;
    }
    register(a) {
      return this.numberAllocator.use(a);
    }
    deallocate(a) {
      this.numberAllocator.free(a);
    }
    clear() {
      this.numberAllocator.clear();
    }
  };
  g.default = s;
});
function su() {
  if (Qn) return rr;
  Qn = !0;
  let g = 2147483647, o = 36, s = 1, a = 26, l = 38, e = 700, r = 72, n = 128, t = "-", i = /^xn--/, u = /[^\0-\x7F]/, d = /[\x2E\u3002\uFF0E\uFF61]/g, p = { overflow: "Overflow: input needs wider integers to process", "not-basic": "Illegal input >= 0x80 (not a basic code point)", "invalid-input": "Invalid input" }, b = o - s, f = Math.floor, y = String.fromCharCode;
  function m(O) {
    throw new RangeError(p[O]);
  }
  function S(O, U) {
    let k = [], $ = O.length;
    for (; $--; ) k[$] = U(O[$]);
    return k;
  }
  function h(O, U) {
    let k = O.split("@"), $ = "";
    k.length > 1 && ($ = k[0] + "@", O = k[1]), O = O.replace(d, ".");
    let D = O.split("."), B = S(D, U).join(".");
    return $ + B;
  }
  function _(O) {
    let U = [], k = 0, $ = O.length;
    for (; k < $; ) {
      let D = O.charCodeAt(k++);
      if (D >= 55296 && D <= 56319 && k < $) {
        let B = O.charCodeAt(k++);
        (B & 64512) == 56320 ? U.push(((D & 1023) << 10) + (B & 1023) + 65536) : (U.push(D), k--);
      } else U.push(D);
    }
    return U;
  }
  let I = (O) => String.fromCodePoint(...O), v = function(O) {
    return O >= 48 && O < 58 ? 26 + (O - 48) : O >= 65 && O < 91 ? O - 65 : O >= 97 && O < 123 ? O - 97 : o;
  }, A = function(O, U) {
    return O + 22 + 75 * (O < 26) - ((U != 0) << 5);
  }, E = function(O, U, k) {
    let $ = 0;
    for (O = k ? f(O / e) : O >> 1, O += f(O / U); O > b * a >> 1; $ += o) O = f(O / b);
    return f($ + (b + 1) * O / (O + l));
  }, T = function(O) {
    let U = [], k = O.length, $ = 0, D = n, B = r, ae = O.lastIndexOf(t);
    ae < 0 && (ae = 0);
    for (let Q = 0; Q < ae; ++Q) O.charCodeAt(Q) >= 128 && m("not-basic"), U.push(O.charCodeAt(Q));
    for (let Q = ae > 0 ? ae + 1 : 0; Q < k; ) {
      let V = $;
      for (let F = 1, Z = o; ; Z += o) {
        Q >= k && m("invalid-input");
        let R = v(O.charCodeAt(Q++));
        R >= o && m("invalid-input"), R > f((g - $) / F) && m("overflow"), $ += R * F;
        let J = Z <= B ? s : Z >= B + a ? a : Z - B;
        if (R < J) break;
        let me = o - J;
        F > f(g / me) && m("overflow"), F *= me;
      }
      let re = U.length + 1;
      B = E($ - V, re, V == 0), f($ / re) > g - D && m("overflow"), D += f($ / re), $ %= re, U.splice($++, 0, D);
    }
    return String.fromCodePoint(...U);
  }, C = function(O) {
    let U = [];
    O = _(O);
    let k = O.length, $ = n, D = 0, B = r;
    for (let V of O) V < 128 && U.push(y(V));
    let ae = U.length, Q = ae;
    for (ae && U.push(t); Q < k; ) {
      let V = g;
      for (let F of O) F >= $ && F < V && (V = F);
      let re = Q + 1;
      V - $ > f((g - D) / re) && m("overflow"), D += (V - $) * re, $ = V;
      for (let F of O) if (F < $ && ++D > g && m("overflow"), F === $) {
        let Z = D;
        for (let R = o; ; R += o) {
          let J = R <= B ? s : R >= B + a ? a : R - B;
          if (Z < J) break;
          let me = Z - J, te = o - J;
          U.push(y(A(J + me % te, 0))), Z = f(me / te);
        }
        U.push(y(A(Z, 0))), B = E(D, re, Q === ae), D = 0, ++Q;
      }
      ++D, ++$;
    }
    return U.join("");
  };
  return rr = { version: "2.3.1", ucs2: { decode: _, encode: I }, decode: T, encode: C, toASCII: function(O) {
    return h(O, function(U) {
      return u.test(U) ? "xn--" + C(U) : U;
    });
  }, toUnicode: function(O) {
    return h(O, function(U) {
      return i.test(U) ? T(U.slice(4).toLowerCase()) : U;
    });
  } }, rr;
}
var rr, Qn, dt, au = ze(() => {
  le(), ce(), ue(), rr = {}, Qn = !1, dt = su(), dt.decode, dt.encode, dt.toASCII, dt.toUnicode, dt.ucs2, dt.version;
});
function lu() {
  return Jn || (Jn = !0, Yn = function() {
    if (typeof Symbol != "function" || typeof Object.getOwnPropertySymbols != "function") return !1;
    if (typeof Symbol.iterator == "symbol") return !0;
    var g = {}, o = /* @__PURE__ */ Symbol("test"), s = Object(o);
    if (typeof o == "string" || Object.prototype.toString.call(o) !== "[object Symbol]" || Object.prototype.toString.call(s) !== "[object Symbol]") return !1;
    var a = 42;
    g[o] = a;
    for (o in g) return !1;
    if (typeof Object.keys == "function" && Object.keys(g).length !== 0 || typeof Object.getOwnPropertyNames == "function" && Object.getOwnPropertyNames(g).length !== 0) return !1;
    var l = Object.getOwnPropertySymbols(g);
    if (l.length !== 1 || l[0] !== o || !Object.prototype.propertyIsEnumerable.call(g, o)) return !1;
    if (typeof Object.getOwnPropertyDescriptor == "function") {
      var e = Object.getOwnPropertyDescriptor(g, o);
      if (e.value !== a || e.enumerable !== !0) return !1;
    }
    return !0;
  }), Yn;
}
function uu() {
  return Zn || (Zn = !0, Xn = Error), Xn;
}
function cu() {
  return ti || (ti = !0, ei = EvalError), ei;
}
function fu() {
  return ni || (ni = !0, ri = RangeError), ri;
}
function hu() {
  return oi || (oi = !0, ii = ReferenceError), ii;
}
function sa() {
  return ai || (ai = !0, si = SyntaxError), si;
}
function Qt() {
  return ui || (ui = !0, li = TypeError), li;
}
function pu() {
  return fi || (fi = !0, ci = URIError), ci;
}
function du() {
  if (hi) return nr;
  hi = !0;
  var g = typeof Symbol < "u" && Symbol, o = lu();
  return nr = function() {
    return typeof g != "function" || typeof Symbol != "function" || typeof g("foo") != "symbol" || typeof /* @__PURE__ */ Symbol("bar") != "symbol" ? !1 : o();
  }, nr;
}
function gu() {
  if (pi) return ir;
  pi = !0;
  var g = { __proto__: null, foo: {} }, o = Object;
  return ir = function() {
    return { __proto__: g }.foo === g.foo && !(g instanceof o);
  }, ir;
}
function yu() {
  if (di) return or;
  di = !0;
  var g = "Function.prototype.bind called on incompatible ", o = Object.prototype.toString, s = Math.max, a = "[object Function]", l = function(n, t) {
    for (var i = [], u = 0; u < n.length; u += 1) i[u] = n[u];
    for (var d = 0; d < t.length; d += 1) i[d + n.length] = t[d];
    return i;
  }, e = function(n, t) {
    for (var i = [], u = t, d = 0; u < n.length; u += 1, d += 1) i[d] = n[u];
    return i;
  }, r = function(n, t) {
    for (var i = "", u = 0; u < n.length; u += 1) i += n[u], u + 1 < n.length && (i += t);
    return i;
  };
  return or = function(n) {
    var t = this;
    if (typeof t != "function" || o.apply(t) !== a) throw new TypeError(g + t);
    for (var i = e(arguments, 1), u, d = function() {
      if (this instanceof u) {
        var m = t.apply(this, l(i, arguments));
        return Object(m) === m ? m : this;
      }
      return t.apply(n, l(i, arguments));
    }, p = s(0, t.length - i.length), b = [], f = 0; f < p; f++) b[f] = "$" + f;
    if (u = Function("binder", "return function (" + r(b, ",") + "){ return binder.apply(this,arguments); }")(d), t.prototype) {
      var y = function() {
      };
      y.prototype = t.prototype, u.prototype = new y(), y.prototype = null;
    }
    return u;
  }, or;
}
function qi() {
  if (gi) return sr;
  gi = !0;
  var g = yu();
  return sr = Function.prototype.bind || g, sr;
}
function mu() {
  if (yi) return ar;
  yi = !0;
  var g = Function.prototype.call, o = Object.prototype.hasOwnProperty, s = qi();
  return ar = s.call(g, o), ar;
}
function Nt() {
  if (mi) return lr;
  mi = !0;
  var g, o = uu(), s = cu(), a = fu(), l = hu(), e = sa(), r = Qt(), n = pu(), t = Function, i = function(Q) {
    try {
      return t('"use strict"; return (' + Q + ").constructor;")();
    } catch {
    }
  }, u = Object.getOwnPropertyDescriptor;
  if (u) try {
    u({}, "");
  } catch {
    u = null;
  }
  var d = function() {
    throw new r();
  }, p = u ? (function() {
    try {
      return arguments.callee, d;
    } catch {
      try {
        return u(arguments, "callee").get;
      } catch {
        return d;
      }
    }
  })() : d, b = du()(), f = gu()(), y = Object.getPrototypeOf || (f ? function(Q) {
    return Q.__proto__;
  } : null), m = {}, S = typeof Uint8Array > "u" || !y ? g : y(Uint8Array), h = { __proto__: null, "%AggregateError%": typeof AggregateError > "u" ? g : AggregateError, "%Array%": Array, "%ArrayBuffer%": typeof ArrayBuffer > "u" ? g : ArrayBuffer, "%ArrayIteratorPrototype%": b && y ? y([][Symbol.iterator]()) : g, "%AsyncFromSyncIteratorPrototype%": g, "%AsyncFunction%": m, "%AsyncGenerator%": m, "%AsyncGeneratorFunction%": m, "%AsyncIteratorPrototype%": m, "%Atomics%": typeof Atomics > "u" ? g : Atomics, "%BigInt%": typeof BigInt > "u" ? g : BigInt, "%BigInt64Array%": typeof BigInt64Array > "u" ? g : BigInt64Array, "%BigUint64Array%": typeof BigUint64Array > "u" ? g : BigUint64Array, "%Boolean%": Boolean, "%DataView%": typeof DataView > "u" ? g : DataView, "%Date%": Date, "%decodeURI%": decodeURI, "%decodeURIComponent%": decodeURIComponent, "%encodeURI%": encodeURI, "%encodeURIComponent%": encodeURIComponent, "%Error%": o, "%eval%": eval, "%EvalError%": s, "%Float32Array%": typeof Float32Array > "u" ? g : Float32Array, "%Float64Array%": typeof Float64Array > "u" ? g : Float64Array, "%FinalizationRegistry%": typeof FinalizationRegistry > "u" ? g : FinalizationRegistry, "%Function%": t, "%GeneratorFunction%": m, "%Int8Array%": typeof Int8Array > "u" ? g : Int8Array, "%Int16Array%": typeof Int16Array > "u" ? g : Int16Array, "%Int32Array%": typeof Int32Array > "u" ? g : Int32Array, "%isFinite%": isFinite, "%isNaN%": isNaN, "%IteratorPrototype%": b && y ? y(y([][Symbol.iterator]())) : g, "%JSON%": typeof JSON == "object" ? JSON : g, "%Map%": typeof Map > "u" ? g : Map, "%MapIteratorPrototype%": typeof Map > "u" || !b || !y ? g : y((/* @__PURE__ */ new Map())[Symbol.iterator]()), "%Math%": Math, "%Number%": Number, "%Object%": Object, "%parseFloat%": parseFloat, "%parseInt%": parseInt, "%Promise%": typeof Promise > "u" ? g : Promise, "%Proxy%": typeof Proxy > "u" ? g : Proxy, "%RangeError%": a, "%ReferenceError%": l, "%Reflect%": typeof Reflect > "u" ? g : Reflect, "%RegExp%": RegExp, "%Set%": typeof Set > "u" ? g : Set, "%SetIteratorPrototype%": typeof Set > "u" || !b || !y ? g : y((/* @__PURE__ */ new Set())[Symbol.iterator]()), "%SharedArrayBuffer%": typeof SharedArrayBuffer > "u" ? g : SharedArrayBuffer, "%String%": String, "%StringIteratorPrototype%": b && y ? y(""[Symbol.iterator]()) : g, "%Symbol%": b ? Symbol : g, "%SyntaxError%": e, "%ThrowTypeError%": p, "%TypedArray%": S, "%TypeError%": r, "%Uint8Array%": typeof Uint8Array > "u" ? g : Uint8Array, "%Uint8ClampedArray%": typeof Uint8ClampedArray > "u" ? g : Uint8ClampedArray, "%Uint16Array%": typeof Uint16Array > "u" ? g : Uint16Array, "%Uint32Array%": typeof Uint32Array > "u" ? g : Uint32Array, "%URIError%": n, "%WeakMap%": typeof WeakMap > "u" ? g : WeakMap, "%WeakRef%": typeof WeakRef > "u" ? g : WeakRef, "%WeakSet%": typeof WeakSet > "u" ? g : WeakSet };
  if (y) try {
    null.error;
  } catch (Q) {
    var _ = y(y(Q));
    h["%Error.prototype%"] = _;
  }
  var I = function Q(V) {
    var re;
    if (V === "%AsyncFunction%") re = i("async function () {}");
    else if (V === "%GeneratorFunction%") re = i("function* () {}");
    else if (V === "%AsyncGeneratorFunction%") re = i("async function* () {}");
    else if (V === "%AsyncGenerator%") {
      var F = Q("%AsyncGeneratorFunction%");
      F && (re = F.prototype);
    } else if (V === "%AsyncIteratorPrototype%") {
      var Z = Q("%AsyncGenerator%");
      Z && y && (re = y(Z.prototype));
    }
    return h[V] = re, re;
  }, v = { __proto__: null, "%ArrayBufferPrototype%": ["ArrayBuffer", "prototype"], "%ArrayPrototype%": ["Array", "prototype"], "%ArrayProto_entries%": ["Array", "prototype", "entries"], "%ArrayProto_forEach%": ["Array", "prototype", "forEach"], "%ArrayProto_keys%": ["Array", "prototype", "keys"], "%ArrayProto_values%": ["Array", "prototype", "values"], "%AsyncFunctionPrototype%": ["AsyncFunction", "prototype"], "%AsyncGenerator%": ["AsyncGeneratorFunction", "prototype"], "%AsyncGeneratorPrototype%": ["AsyncGeneratorFunction", "prototype", "prototype"], "%BooleanPrototype%": ["Boolean", "prototype"], "%DataViewPrototype%": ["DataView", "prototype"], "%DatePrototype%": ["Date", "prototype"], "%ErrorPrototype%": ["Error", "prototype"], "%EvalErrorPrototype%": ["EvalError", "prototype"], "%Float32ArrayPrototype%": ["Float32Array", "prototype"], "%Float64ArrayPrototype%": ["Float64Array", "prototype"], "%FunctionPrototype%": ["Function", "prototype"], "%Generator%": ["GeneratorFunction", "prototype"], "%GeneratorPrototype%": ["GeneratorFunction", "prototype", "prototype"], "%Int8ArrayPrototype%": ["Int8Array", "prototype"], "%Int16ArrayPrototype%": ["Int16Array", "prototype"], "%Int32ArrayPrototype%": ["Int32Array", "prototype"], "%JSONParse%": ["JSON", "parse"], "%JSONStringify%": ["JSON", "stringify"], "%MapPrototype%": ["Map", "prototype"], "%NumberPrototype%": ["Number", "prototype"], "%ObjectPrototype%": ["Object", "prototype"], "%ObjProto_toString%": ["Object", "prototype", "toString"], "%ObjProto_valueOf%": ["Object", "prototype", "valueOf"], "%PromisePrototype%": ["Promise", "prototype"], "%PromiseProto_then%": ["Promise", "prototype", "then"], "%Promise_all%": ["Promise", "all"], "%Promise_reject%": ["Promise", "reject"], "%Promise_resolve%": ["Promise", "resolve"], "%RangeErrorPrototype%": ["RangeError", "prototype"], "%ReferenceErrorPrototype%": ["ReferenceError", "prototype"], "%RegExpPrototype%": ["RegExp", "prototype"], "%SetPrototype%": ["Set", "prototype"], "%SharedArrayBufferPrototype%": ["SharedArrayBuffer", "prototype"], "%StringPrototype%": ["String", "prototype"], "%SymbolPrototype%": ["Symbol", "prototype"], "%SyntaxErrorPrototype%": ["SyntaxError", "prototype"], "%TypedArrayPrototype%": ["TypedArray", "prototype"], "%TypeErrorPrototype%": ["TypeError", "prototype"], "%Uint8ArrayPrototype%": ["Uint8Array", "prototype"], "%Uint8ClampedArrayPrototype%": ["Uint8ClampedArray", "prototype"], "%Uint16ArrayPrototype%": ["Uint16Array", "prototype"], "%Uint32ArrayPrototype%": ["Uint32Array", "prototype"], "%URIErrorPrototype%": ["URIError", "prototype"], "%WeakMapPrototype%": ["WeakMap", "prototype"], "%WeakSetPrototype%": ["WeakSet", "prototype"] }, A = qi(), E = mu(), T = A.call(Function.call, Array.prototype.concat), C = A.call(Function.apply, Array.prototype.splice), O = A.call(Function.call, String.prototype.replace), U = A.call(Function.call, String.prototype.slice), k = A.call(Function.call, RegExp.prototype.exec), $ = /[^%.[\]]+|\[(?:(-?\d+(?:\.\d+)?)|(["'])((?:(?!\2)[^\\]|\\.)*?)\2)\]|(?=(?:\.|\[\])(?:\.|\[\]|%$))/g, D = /\\(\\)?/g, B = function(Q) {
    var V = U(Q, 0, 1), re = U(Q, -1);
    if (V === "%" && re !== "%") throw new e("invalid intrinsic syntax, expected closing `%`");
    if (re === "%" && V !== "%") throw new e("invalid intrinsic syntax, expected opening `%`");
    var F = [];
    return O(Q, $, function(Z, R, J, me) {
      F[F.length] = J ? O(me, D, "$1") : R || Z;
    }), F;
  }, ae = function(Q, V) {
    var re = Q, F;
    if (E(v, re) && (F = v[re], re = "%" + F[0] + "%"), E(h, re)) {
      var Z = h[re];
      if (Z === m && (Z = I(re)), typeof Z > "u" && !V) throw new r("intrinsic " + Q + " exists, but is not available. Please file an issue!");
      return { alias: F, name: re, value: Z };
    }
    throw new e("intrinsic " + Q + " does not exist!");
  };
  return lr = function(Q, V) {
    if (typeof Q != "string" || Q.length === 0) throw new r("intrinsic name must be a non-empty string");
    if (arguments.length > 1 && typeof V != "boolean") throw new r('"allowMissing" argument must be a boolean');
    if (k(/^%?[^%]*%?$/, Q) === null) throw new e("`%` may not be present anywhere but at the beginning and end of the intrinsic name");
    var re = B(Q), F = re.length > 0 ? re[0] : "", Z = ae("%" + F + "%", V), R = Z.name, J = Z.value, me = !1, te = Z.alias;
    te && (F = te[0], C(re, T([0, 1], te)));
    for (var we = 1, K = !0; we < re.length; we += 1) {
      var N = re[we], ne = U(N, 0, 1), z = U(N, -1);
      if ((ne === '"' || ne === "'" || ne === "`" || z === '"' || z === "'" || z === "`") && ne !== z) throw new e("property names with quotes must have matching quotes");
      if ((N === "constructor" || !K) && (me = !0), F += "." + N, R = "%" + F + "%", E(h, R)) J = h[R];
      else if (J != null) {
        if (!(N in J)) {
          if (!V) throw new r("base intrinsic for " + Q + " exists, but the property is not available.");
          return;
        }
        if (u && we + 1 >= re.length) {
          var G = u(J, N);
          K = !!G, K && "get" in G && !("originalValue" in G.get) ? J = G.get : J = J[N];
        } else K = E(J, N), J = J[N];
        K && !me && (h[R] = J);
      }
    }
    return J;
  }, lr;
}
function zi() {
  if (bi) return ur;
  bi = !0;
  var g = Nt(), o = g("%Object.defineProperty%", !0) || !1;
  if (o) try {
    o({}, "a", { value: 1 });
  } catch {
    o = !1;
  }
  return ur = o, ur;
}
function aa() {
  if (vi) return cr;
  vi = !0;
  var g = Nt(), o = g("%Object.getOwnPropertyDescriptor%", !0);
  if (o) try {
    o([], "length");
  } catch {
    o = null;
  }
  return cr = o, cr;
}
function bu() {
  if (wi) return fr;
  wi = !0;
  var g = zi(), o = sa(), s = Qt(), a = aa();
  return fr = function(l, e, r) {
    if (!l || typeof l != "object" && typeof l != "function") throw new s("`obj` must be an object or a function`");
    if (typeof e != "string" && typeof e != "symbol") throw new s("`property` must be a string or a symbol`");
    if (arguments.length > 3 && typeof arguments[3] != "boolean" && arguments[3] !== null) throw new s("`nonEnumerable`, if provided, must be a boolean or null");
    if (arguments.length > 4 && typeof arguments[4] != "boolean" && arguments[4] !== null) throw new s("`nonWritable`, if provided, must be a boolean or null");
    if (arguments.length > 5 && typeof arguments[5] != "boolean" && arguments[5] !== null) throw new s("`nonConfigurable`, if provided, must be a boolean or null");
    if (arguments.length > 6 && typeof arguments[6] != "boolean") throw new s("`loose`, if provided, must be a boolean");
    var n = arguments.length > 3 ? arguments[3] : null, t = arguments.length > 4 ? arguments[4] : null, i = arguments.length > 5 ? arguments[5] : null, u = arguments.length > 6 ? arguments[6] : !1, d = !!a && a(l, e);
    if (g) g(l, e, { configurable: i === null && d ? d.configurable : !i, enumerable: n === null && d ? d.enumerable : !n, value: r, writable: t === null && d ? d.writable : !t });
    else if (u || !n && !t && !i) l[e] = r;
    else throw new o("This environment does not support defining a property as non-configurable, non-writable, or non-enumerable.");
  }, fr;
}
function vu() {
  if (_i) return hr;
  _i = !0;
  var g = zi(), o = function() {
    return !!g;
  };
  return o.hasArrayLengthDefineBug = function() {
    if (!g) return null;
    try {
      return g([], "length", { value: 1 }).length !== 1;
    } catch {
      return !0;
    }
  }, hr = o, hr;
}
function wu() {
  if (Si) return pr;
  Si = !0;
  var g = Nt(), o = bu(), s = vu()(), a = aa(), l = Qt(), e = g("%Math.floor%");
  return pr = function(r, n) {
    if (typeof r != "function") throw new l("`fn` is not a function");
    if (typeof n != "number" || n < 0 || n > 4294967295 || e(n) !== n) throw new l("`length` must be a positive 32-bit integer");
    var t = arguments.length > 2 && !!arguments[2], i = !0, u = !0;
    if ("length" in r && a) {
      var d = a(r, "length");
      d && !d.configurable && (i = !1), d && !d.writable && (u = !1);
    }
    return (i || u || !t) && (s ? o(r, "length", n, !0, !0) : o(r, "length", n)), r;
  }, pr;
}
function _u() {
  if (Ei) return Rt;
  Ei = !0;
  var g = qi(), o = Nt(), s = wu(), a = Qt(), l = o("%Function.prototype.apply%"), e = o("%Function.prototype.call%"), r = o("%Reflect.apply%", !0) || g.call(e, l), n = zi(), t = o("%Math.max%");
  Rt = function(u) {
    if (typeof u != "function") throw new a("a function is required");
    var d = r(g, e, arguments);
    return s(d, 1 + t(0, u.length - (arguments.length - 1)), !0);
  };
  var i = function() {
    return r(g, l, arguments);
  };
  return n ? n(Rt, "apply", { value: i }) : Rt.apply = i, Rt;
}
function Su() {
  if (Ai) return dr;
  Ai = !0;
  var g = Nt(), o = _u(), s = o(g("String.prototype.indexOf"));
  return dr = function(a, l) {
    var e = g(a, !!l);
    return typeof e == "function" && s(a, ".prototype.") > -1 ? o(e) : e;
  }, dr;
}
var Yn, Jn, Xn, Zn, ei, ti, ri, ni, ii, oi, si, ai, li, ui, ci, fi, nr, hi, ir, pi, or, di, sr, gi, ar, yi, lr, mi, ur, bi, cr, vi, fr, wi, hr, _i, pr, Si, Rt, Ei, dr, Ai, Eu = ze(() => {
  le(), ce(), ue(), Yn = {}, Jn = !1, Xn = {}, Zn = !1, ei = {}, ti = !1, ri = {}, ni = !1, ii = {}, oi = !1, si = {}, ai = !1, li = {}, ui = !1, ci = {}, fi = !1, nr = {}, hi = !1, ir = {}, pi = !1, or = {}, di = !1, sr = {}, gi = !1, ar = {}, yi = !1, lr = {}, mi = !1, ur = {}, bi = !1, cr = {}, vi = !1, fr = {}, wi = !1, hr = {}, _i = !1, pr = {}, Si = !1, Rt = {}, Ei = !1, dr = {}, Ai = !1;
});
function Hi(g) {
  throw new Error("Node.js process " + g + " is not supported by JSPM core outside of Node.js");
}
function Au() {
  !Et || !_t || (Et = !1, _t.length ? et = _t.concat(et) : Vt = -1, et.length && la());
}
function la() {
  if (!Et) {
    var g = setTimeout(Au, 0);
    Et = !0;
    for (var o = et.length; o; ) {
      for (_t = et, et = []; ++Vt < o; ) _t && _t[Vt].run();
      Vt = -1, o = et.length;
    }
    _t = null, Et = !1, clearTimeout(g);
  }
}
function Iu(g) {
  var o = new Array(arguments.length - 1);
  if (arguments.length > 1) for (var s = 1; s < arguments.length; s++) o[s - 1] = arguments[s];
  et.push(new ua(g, o)), et.length === 1 && !Et && setTimeout(la, 0);
}
function ua(g, o) {
  this.fun = g, this.array = o;
}
function De() {
}
function xu(g) {
  Hi("_linkedBinding");
}
function Tu(g) {
  Hi("dlopen");
}
function ku() {
  return [];
}
function Pu() {
  return [];
}
function Ou(g, o) {
  if (!g) throw new Error(o || "assertion error");
}
function Ru() {
  return !1;
}
function Cu() {
  return ot.now() / 1e3;
}
function Nr(g) {
  var o = Math.floor((Date.now() - ot.now()) * 1e-3), s = ot.now() * 1e-3, a = Math.floor(s) + o, l = Math.floor(s % 1 * 1e9);
  return g && (a = a - g[0], l = l - g[1], l < 0 && (a--, l += gr)), [a, l];
}
function ht() {
  return Vi;
}
function Mu(g) {
  return [];
}
var et, Et, _t, Vt, Yi, Ji, Xi, Zi, eo, to, ro, no, io, oo, so, ao, lo, uo, co, fo, ho, po, go, yo, mo, Xt, bo, vo, wo, _o, So, Eo, Ao, Io, xo, To, ko, Po, Oo, Ro, Co, Mo, jo, No, Bo, Lo, Uo, Do, Fo, Wo, $o, ot, Br, gr, qo, zo, Ho, Vo, Ko, Go, Qo, Yo, Jo, Xo, Zo, Vi, ca = ze(() => {
  le(), ce(), ue(), et = [], Et = !1, Vt = -1, ua.prototype.run = function() {
    this.fun.apply(null, this.array);
  }, Yi = "browser", Ji = "x64", Xi = "browser", Zi = { PATH: "/usr/bin", LANG: navigator.language + ".UTF-8", PWD: "/", HOME: "/home", TMP: "/tmp" }, eo = ["/usr/bin/node"], to = [], ro = "v16.8.0", no = {}, io = function(g, o) {
    console.warn((o ? o + ": " : "") + g);
  }, oo = function(g) {
    Hi("binding");
  }, so = function(g) {
    return 0;
  }, ao = function() {
    return "/";
  }, lo = function(g) {
  }, uo = { name: "node", sourceUrl: "", headersUrl: "", libUrl: "" }, co = De, fo = [], ho = {}, po = !1, go = {}, yo = De, mo = De, Xt = function() {
    return {};
  }, bo = Xt, vo = Xt, wo = De, _o = De, So = De, Eo = {}, Ao = { inspector: !1, debug: !1, uv: !1, ipv6: !1, tls_alpn: !1, tls_sni: !1, tls_ocsp: !1, tls: !1, cached_builtins: !0 }, Io = De, xo = De, To = De, ko = De, Po = De, Oo = De, Ro = De, Co = void 0, Mo = void 0, jo = void 0, No = De, Bo = 2, Lo = 1, Uo = "/bin/usr/node", Do = 9229, Fo = "node", Wo = [], $o = De, ot = { now: typeof performance < "u" ? performance.now.bind(performance) : void 0, timing: typeof performance < "u" ? performance.timing : void 0 }, ot.now === void 0 && (Br = Date.now(), ot.timing && ot.timing.navigationStart && (Br = ot.timing.navigationStart), ot.now = () => Date.now() - Br), gr = 1e9, Nr.bigint = function(g) {
    var o = Nr(g);
    return typeof BigInt > "u" ? o[0] * gr + o[1] : BigInt(o[0] * gr) + BigInt(o[1]);
  }, qo = 10, zo = {}, Ho = 0, Vo = ht, Ko = ht, Go = ht, Qo = ht, Yo = ht, Jo = De, Xo = ht, Zo = ht, Vi = { version: ro, versions: no, arch: Ji, platform: Xi, release: uo, _rawDebug: co, moduleLoadList: fo, binding: oo, _linkedBinding: xu, _events: zo, _eventsCount: Ho, _maxListeners: qo, on: ht, addListener: Vo, once: Ko, off: Go, removeListener: Qo, removeAllListeners: Yo, emit: Jo, prependListener: Xo, prependOnceListener: Zo, listeners: Mu, domain: ho, _exiting: po, config: go, dlopen: Tu, uptime: Cu, _getActiveRequests: ku, _getActiveHandles: Pu, reallyExit: yo, _kill: mo, cpuUsage: Xt, resourceUsage: bo, memoryUsage: vo, kill: wo, exit: _o, openStdin: So, allowedNodeEnvironmentFlags: Eo, assert: Ou, features: Ao, _fatalExceptions: Io, setUncaughtExceptionCaptureCallback: xo, hasUncaughtExceptionCaptureCallback: Ru, emitWarning: io, nextTick: Iu, _tickCallback: To, _debugProcess: ko, _debugEnd: Po, _startProfilerIdleNotifier: Oo, _stopProfilerIdleNotifier: Ro, stdout: Co, stdin: jo, stderr: Mo, abort: No, umask: so, chdir: lo, cwd: ao, env: Zi, title: Yi, argv: eo, execArgv: to, pid: Bo, ppid: Lo, execPath: Uo, debugPort: Do, hrtime: Nr, argv0: Fo, _preload_modules: Wo, setSourceMapsEnabled: $o };
});
function ju() {
  if (Ii) return yr;
  Ii = !0;
  var g = Vi;
  function o(e) {
    if (typeof e != "string") throw new TypeError("Path must be a string. Received " + JSON.stringify(e));
  }
  function s(e, r) {
    for (var n = "", t = 0, i = -1, u = 0, d, p = 0; p <= e.length; ++p) {
      if (p < e.length) d = e.charCodeAt(p);
      else {
        if (d === 47) break;
        d = 47;
      }
      if (d === 47) {
        if (!(i === p - 1 || u === 1)) if (i !== p - 1 && u === 2) {
          if (n.length < 2 || t !== 2 || n.charCodeAt(n.length - 1) !== 46 || n.charCodeAt(n.length - 2) !== 46) {
            if (n.length > 2) {
              var b = n.lastIndexOf("/");
              if (b !== n.length - 1) {
                b === -1 ? (n = "", t = 0) : (n = n.slice(0, b), t = n.length - 1 - n.lastIndexOf("/")), i = p, u = 0;
                continue;
              }
            } else if (n.length === 2 || n.length === 1) {
              n = "", t = 0, i = p, u = 0;
              continue;
            }
          }
          r && (n.length > 0 ? n += "/.." : n = "..", t = 2);
        } else n.length > 0 ? n += "/" + e.slice(i + 1, p) : n = e.slice(i + 1, p), t = p - i - 1;
        i = p, u = 0;
      } else d === 46 && u !== -1 ? ++u : u = -1;
    }
    return n;
  }
  function a(e, r) {
    var n = r.dir || r.root, t = r.base || (r.name || "") + (r.ext || "");
    return n ? n === r.root ? n + t : n + e + t : t;
  }
  var l = { resolve: function() {
    for (var e = "", r = !1, n, t = arguments.length - 1; t >= -1 && !r; t--) {
      var i;
      t >= 0 ? i = arguments[t] : (n === void 0 && (n = g.cwd()), i = n), o(i), i.length !== 0 && (e = i + "/" + e, r = i.charCodeAt(0) === 47);
    }
    return e = s(e, !r), r ? e.length > 0 ? "/" + e : "/" : e.length > 0 ? e : ".";
  }, normalize: function(e) {
    if (o(e), e.length === 0) return ".";
    var r = e.charCodeAt(0) === 47, n = e.charCodeAt(e.length - 1) === 47;
    return e = s(e, !r), e.length === 0 && !r && (e = "."), e.length > 0 && n && (e += "/"), r ? "/" + e : e;
  }, isAbsolute: function(e) {
    return o(e), e.length > 0 && e.charCodeAt(0) === 47;
  }, join: function() {
    if (arguments.length === 0) return ".";
    for (var e, r = 0; r < arguments.length; ++r) {
      var n = arguments[r];
      o(n), n.length > 0 && (e === void 0 ? e = n : e += "/" + n);
    }
    return e === void 0 ? "." : l.normalize(e);
  }, relative: function(e, r) {
    if (o(e), o(r), e === r || (e = l.resolve(e), r = l.resolve(r), e === r)) return "";
    for (var n = 1; n < e.length && e.charCodeAt(n) === 47; ++n) ;
    for (var t = e.length, i = t - n, u = 1; u < r.length && r.charCodeAt(u) === 47; ++u) ;
    for (var d = r.length, p = d - u, b = i < p ? i : p, f = -1, y = 0; y <= b; ++y) {
      if (y === b) {
        if (p > b) {
          if (r.charCodeAt(u + y) === 47) return r.slice(u + y + 1);
          if (y === 0) return r.slice(u + y);
        } else i > b && (e.charCodeAt(n + y) === 47 ? f = y : y === 0 && (f = 0));
        break;
      }
      var m = e.charCodeAt(n + y), S = r.charCodeAt(u + y);
      if (m !== S) break;
      m === 47 && (f = y);
    }
    var h = "";
    for (y = n + f + 1; y <= t; ++y) (y === t || e.charCodeAt(y) === 47) && (h.length === 0 ? h += ".." : h += "/..");
    return h.length > 0 ? h + r.slice(u + f) : (u += f, r.charCodeAt(u) === 47 && ++u, r.slice(u));
  }, _makeLong: function(e) {
    return e;
  }, dirname: function(e) {
    if (o(e), e.length === 0) return ".";
    for (var r = e.charCodeAt(0), n = r === 47, t = -1, i = !0, u = e.length - 1; u >= 1; --u) if (r = e.charCodeAt(u), r === 47) {
      if (!i) {
        t = u;
        break;
      }
    } else i = !1;
    return t === -1 ? n ? "/" : "." : n && t === 1 ? "//" : e.slice(0, t);
  }, basename: function(e, r) {
    if (r !== void 0 && typeof r != "string") throw new TypeError('"ext" argument must be a string');
    o(e);
    var n = 0, t = -1, i = !0, u;
    if (r !== void 0 && r.length > 0 && r.length <= e.length) {
      if (r.length === e.length && r === e) return "";
      var d = r.length - 1, p = -1;
      for (u = e.length - 1; u >= 0; --u) {
        var b = e.charCodeAt(u);
        if (b === 47) {
          if (!i) {
            n = u + 1;
            break;
          }
        } else p === -1 && (i = !1, p = u + 1), d >= 0 && (b === r.charCodeAt(d) ? --d === -1 && (t = u) : (d = -1, t = p));
      }
      return n === t ? t = p : t === -1 && (t = e.length), e.slice(n, t);
    } else {
      for (u = e.length - 1; u >= 0; --u) if (e.charCodeAt(u) === 47) {
        if (!i) {
          n = u + 1;
          break;
        }
      } else t === -1 && (i = !1, t = u + 1);
      return t === -1 ? "" : e.slice(n, t);
    }
  }, extname: function(e) {
    o(e);
    for (var r = -1, n = 0, t = -1, i = !0, u = 0, d = e.length - 1; d >= 0; --d) {
      var p = e.charCodeAt(d);
      if (p === 47) {
        if (!i) {
          n = d + 1;
          break;
        }
        continue;
      }
      t === -1 && (i = !1, t = d + 1), p === 46 ? r === -1 ? r = d : u !== 1 && (u = 1) : r !== -1 && (u = -1);
    }
    return r === -1 || t === -1 || u === 0 || u === 1 && r === t - 1 && r === n + 1 ? "" : e.slice(r, t);
  }, format: function(e) {
    if (e === null || typeof e != "object") throw new TypeError('The "pathObject" argument must be of type Object. Received type ' + typeof e);
    return a("/", e);
  }, parse: function(e) {
    o(e);
    var r = { root: "", dir: "", base: "", ext: "", name: "" };
    if (e.length === 0) return r;
    var n = e.charCodeAt(0), t = n === 47, i;
    t ? (r.root = "/", i = 1) : i = 0;
    for (var u = -1, d = 0, p = -1, b = !0, f = e.length - 1, y = 0; f >= i; --f) {
      if (n = e.charCodeAt(f), n === 47) {
        if (!b) {
          d = f + 1;
          break;
        }
        continue;
      }
      p === -1 && (b = !1, p = f + 1), n === 46 ? u === -1 ? u = f : y !== 1 && (y = 1) : u !== -1 && (y = -1);
    }
    return u === -1 || p === -1 || y === 0 || y === 1 && u === p - 1 && u === d + 1 ? p !== -1 && (d === 0 && t ? r.base = r.name = e.slice(1, p) : r.base = r.name = e.slice(d, p)) : (d === 0 && t ? (r.name = e.slice(1, u), r.base = e.slice(1, p)) : (r.name = e.slice(d, u), r.base = e.slice(d, p)), r.ext = e.slice(u, p)), d > 0 ? r.dir = e.slice(0, d - 1) : t && (r.dir = "/"), r;
  }, sep: "/", delimiter: ":", win32: null, posix: null };
  return l.posix = l, yr = l, yr;
}
var yr, Ii, xi, Nu = ze(() => {
  le(), ce(), ue(), ca(), yr = {}, Ii = !1, xi = ju();
}), fa = {};
Ct(fa, { URL: () => _a, Url: () => ya, default: () => Fe, fileURLToPath: () => pa, format: () => ma, parse: () => wa, pathToFileURL: () => da, resolve: () => ba, resolveObject: () => va });
function Bu() {
  if (Ti) return mr;
  Ti = !0;
  var g = typeof Map == "function" && Map.prototype, o = Object.getOwnPropertyDescriptor && g ? Object.getOwnPropertyDescriptor(Map.prototype, "size") : null, s = g && o && typeof o.get == "function" ? o.get : null, a = g && Map.prototype.forEach, l = typeof Set == "function" && Set.prototype, e = Object.getOwnPropertyDescriptor && l ? Object.getOwnPropertyDescriptor(Set.prototype, "size") : null, r = l && e && typeof e.get == "function" ? e.get : null, n = l && Set.prototype.forEach, t = typeof WeakMap == "function" && WeakMap.prototype, i = t ? WeakMap.prototype.has : null, u = typeof WeakSet == "function" && WeakSet.prototype, d = u ? WeakSet.prototype.has : null, p = typeof WeakRef == "function" && WeakRef.prototype, b = p ? WeakRef.prototype.deref : null, f = Boolean.prototype.valueOf, y = Object.prototype.toString, m = Function.prototype.toString, S = String.prototype.match, h = String.prototype.slice, _ = String.prototype.replace, I = String.prototype.toUpperCase, v = String.prototype.toLowerCase, A = RegExp.prototype.test, E = Array.prototype.concat, T = Array.prototype.join, C = Array.prototype.slice, O = Math.floor, U = typeof BigInt == "function" ? BigInt.prototype.valueOf : null, k = Object.getOwnPropertySymbols, $ = typeof Symbol == "function" && typeof Symbol.iterator == "symbol" ? Symbol.prototype.toString : null, D = typeof Symbol == "function" && typeof Symbol.iterator == "object", B = typeof Symbol == "function" && Symbol.toStringTag && (typeof Symbol.toStringTag === D || !0) ? Symbol.toStringTag : null, ae = Object.prototype.propertyIsEnumerable, Q = (typeof Reflect == "function" ? Reflect.getPrototypeOf : Object.getPrototypeOf) || ([].__proto__ === Array.prototype ? function(H) {
    return H.__proto__;
  } : null);
  function V(H, ie) {
    if (H === 1 / 0 || H === -1 / 0 || H !== H || H && H > -1e3 && H < 1e3 || A.call(/e/, ie)) return ie;
    var Ie = /[0-9](?=(?:[0-9]{3})+(?![0-9]))/g;
    if (typeof H == "number") {
      var xe = H < 0 ? -O(-H) : O(H);
      if (xe !== H) {
        var Te = String(xe), Pe = h.call(ie, Te.length + 1);
        return _.call(Te, Ie, "$&_") + "." + _.call(_.call(Pe, /([0-9]{3})/g, "$&_"), /_$/, "");
      }
    }
    return _.call(ie, Ie, "$&_");
  }
  var re = ga, F = re.custom, Z = G(F) ? F : null;
  mr = function H(ie, Ie, xe, Te) {
    var Pe = Ie || {};
    if (oe(Pe, "quoteStyle") && Pe.quoteStyle !== "single" && Pe.quoteStyle !== "double") throw new TypeError('option "quoteStyle" must be "single" or "double"');
    if (oe(Pe, "maxStringLength") && (typeof Pe.maxStringLength == "number" ? Pe.maxStringLength < 0 && Pe.maxStringLength !== 1 / 0 : Pe.maxStringLength !== null)) throw new TypeError('option "maxStringLength", if provided, must be a positive integer, Infinity, or `null`');
    var Ke = oe(Pe, "customInspect") ? Pe.customInspect : !0;
    if (typeof Ke != "boolean" && Ke !== "symbol") throw new TypeError("option \"customInspect\", if provided, must be `true`, `false`, or `'symbol'`");
    if (oe(Pe, "indent") && Pe.indent !== null && Pe.indent !== "	" && !(parseInt(Pe.indent, 10) === Pe.indent && Pe.indent > 0)) throw new TypeError('option "indent" must be "\\t", an integer > 0, or `null`');
    if (oe(Pe, "numericSeparator") && typeof Pe.numericSeparator != "boolean") throw new TypeError('option "numericSeparator", if provided, must be `true` or `false`');
    var Ge = Pe.numericSeparator;
    if (typeof ie > "u") return "undefined";
    if (ie === null) return "null";
    if (typeof ie == "boolean") return ie ? "true" : "false";
    if (typeof ie == "string") return se(ie, Pe);
    if (typeof ie == "number") {
      if (ie === 0) return 1 / 0 / ie > 0 ? "0" : "-0";
      var Le = String(ie);
      return Ge ? V(ie, Le) : Le;
    }
    if (typeof ie == "bigint") {
      var Qe = String(ie) + "n";
      return Ge ? V(ie, Qe) : Qe;
    }
    var Tt = typeof Pe.depth > "u" ? 5 : Pe.depth;
    if (typeof xe > "u" && (xe = 0), xe >= Tt && Tt > 0 && typeof ie == "object") return me(ie) ? "[Array]" : "[Object]";
    var Ye = X(Pe, xe);
    if (typeof Te > "u") Te = [];
    else if (ee(Te, ie) >= 0) return "[Circular]";
    function He(Je, ft, vt) {
      if (ft && (Te = C.call(Te), Te.push(ft)), vt) {
        var Xe = { depth: Pe.depth };
        return oe(Pe, "quoteStyle") && (Xe.quoteStyle = Pe.quoteStyle), H(Je, Xe, xe + 1, Te);
      }
      return H(Je, Pe, xe + 1, Te);
    }
    if (typeof ie == "function" && !we(ie)) {
      var Yt = W(ie), kt = Se(ie, He);
      return "[Function" + (Yt ? ": " + Yt : " (anonymous)") + "]" + (kt.length > 0 ? " { " + T.call(kt, ", ") + " }" : "");
    }
    if (G(ie)) {
      var Bt = D ? _.call(String(ie), /^(Symbol\(.*\))_[^)]*$/, "$1") : $.call(ie);
      return typeof ie == "object" && !D ? c(Bt) : Bt;
    }
    if (ve(ie)) {
      for (var P = "<" + v.call(String(ie.nodeName)), j = ie.attributes || [], _e = 0; _e < j.length; _e++) P += " " + j[_e].name + "=" + R(J(j[_e].value), "double", Pe);
      return P += ">", ie.childNodes && ie.childNodes.length && (P += "..."), P += "</" + v.call(String(ie.nodeName)) + ">", P;
    }
    if (me(ie)) {
      if (ie.length === 0) return "[]";
      var Ee = Se(ie, He);
      return Ye && !L(Ee) ? "[" + fe(Ee, Ye) + "]" : "[ " + T.call(Ee, ", ") + " ]";
    }
    if (K(ie)) {
      var Ae = Se(ie, He);
      return !("cause" in Error.prototype) && "cause" in ie && !ae.call(ie, "cause") ? "{ [" + String(ie) + "] " + T.call(E.call("[cause]: " + He(ie.cause), Ae), ", ") + " }" : Ae.length === 0 ? "[" + String(ie) + "]" : "{ [" + String(ie) + "] " + T.call(Ae, ", ") + " }";
    }
    if (typeof ie == "object" && Ke) {
      if (Z && typeof ie[Z] == "function" && re) return re(ie, { depth: Tt - xe });
      if (Ke !== "symbol" && typeof ie.inspect == "function") return ie.inspect();
    }
    if (he(ie)) {
      var je = [];
      return a && a.call(ie, function(Je, ft) {
        je.push(He(ft, ie, !0) + " => " + He(Je, ie));
      }), x("Map", s.call(ie), je, Ye);
    }
    if (q(ie)) {
      var We = [];
      return n && n.call(ie, function(Je) {
        We.push(He(Je, ie));
      }), x("Set", r.call(ie), We, Ye);
    }
    if (pe(ie)) return w("WeakMap");
    if (ge(ie)) return w("WeakSet");
    if (be(ie)) return w("WeakRef");
    if (ne(ie)) return c(He(Number(ie)));
    if (Y(ie)) return c(He(U.call(ie)));
    if (z(ie)) return c(f.call(ie));
    if (N(ie)) return c(He(String(ie)));
    if (typeof window < "u" && ie === window) return "{ [object Window] }";
    if (typeof globalThis < "u" && ie === globalThis || typeof br < "u" && ie === br) return "{ [object globalThis] }";
    if (!te(ie) && !we(ie)) {
      var Ve = Se(ie, He), Lt = Q ? Q(ie) === Object.prototype : ie instanceof Object || ie.constructor === Object, Ut = ie instanceof Object ? "" : "null prototype", Dt = !Lt && B && Object(ie) === ie && B in ie ? h.call(M(ie), 8, -1) : Ut ? "Object" : "", Jt = Lt || typeof ie.constructor != "function" ? "" : ie.constructor.name ? ie.constructor.name + " " : "", bt = Jt + (Dt || Ut ? "[" + T.call(E.call([], Dt || [], Ut || []), ": ") + "] " : "");
      return Ve.length === 0 ? bt + "{}" : Ye ? bt + "{" + fe(Ve, Ye) + "}" : bt + "{ " + T.call(Ve, ", ") + " }";
    }
    return String(ie);
  };
  function R(H, ie, Ie) {
    var xe = (Ie.quoteStyle || ie) === "double" ? '"' : "'";
    return xe + H + xe;
  }
  function J(H) {
    return _.call(String(H), /"/g, "&quot;");
  }
  function me(H) {
    return M(H) === "[object Array]" && (!B || !(typeof H == "object" && B in H));
  }
  function te(H) {
    return M(H) === "[object Date]" && (!B || !(typeof H == "object" && B in H));
  }
  function we(H) {
    return M(H) === "[object RegExp]" && (!B || !(typeof H == "object" && B in H));
  }
  function K(H) {
    return M(H) === "[object Error]" && (!B || !(typeof H == "object" && B in H));
  }
  function N(H) {
    return M(H) === "[object String]" && (!B || !(typeof H == "object" && B in H));
  }
  function ne(H) {
    return M(H) === "[object Number]" && (!B || !(typeof H == "object" && B in H));
  }
  function z(H) {
    return M(H) === "[object Boolean]" && (!B || !(typeof H == "object" && B in H));
  }
  function G(H) {
    if (D) return H && typeof H == "object" && H instanceof Symbol;
    if (typeof H == "symbol") return !0;
    if (!H || typeof H != "object" || !$) return !1;
    try {
      return $.call(H), !0;
    } catch {
    }
    return !1;
  }
  function Y(H) {
    if (!H || typeof H != "object" || !U) return !1;
    try {
      return U.call(H), !0;
    } catch {
    }
    return !1;
  }
  var ye = Object.prototype.hasOwnProperty || function(H) {
    return H in (this || br);
  };
  function oe(H, ie) {
    return ye.call(H, ie);
  }
  function M(H) {
    return y.call(H);
  }
  function W(H) {
    if (H.name) return H.name;
    var ie = S.call(m.call(H), /^function\s*([\w$]+)/);
    return ie ? ie[1] : null;
  }
  function ee(H, ie) {
    if (H.indexOf) return H.indexOf(ie);
    for (var Ie = 0, xe = H.length; Ie < xe; Ie++) if (H[Ie] === ie) return Ie;
    return -1;
  }
  function he(H) {
    if (!s || !H || typeof H != "object") return !1;
    try {
      s.call(H);
      try {
        r.call(H);
      } catch {
        return !0;
      }
      return H instanceof Map;
    } catch {
    }
    return !1;
  }
  function pe(H) {
    if (!i || !H || typeof H != "object") return !1;
    try {
      i.call(H, i);
      try {
        d.call(H, d);
      } catch {
        return !0;
      }
      return H instanceof WeakMap;
    } catch {
    }
    return !1;
  }
  function be(H) {
    if (!b || !H || typeof H != "object") return !1;
    try {
      return b.call(H), !0;
    } catch {
    }
    return !1;
  }
  function q(H) {
    if (!r || !H || typeof H != "object") return !1;
    try {
      r.call(H);
      try {
        s.call(H);
      } catch {
        return !0;
      }
      return H instanceof Set;
    } catch {
    }
    return !1;
  }
  function ge(H) {
    if (!d || !H || typeof H != "object") return !1;
    try {
      d.call(H, d);
      try {
        i.call(H, i);
      } catch {
        return !0;
      }
      return H instanceof WeakSet;
    } catch {
    }
    return !1;
  }
  function ve(H) {
    return !H || typeof H != "object" ? !1 : typeof HTMLElement < "u" && H instanceof HTMLElement ? !0 : typeof H.nodeName == "string" && typeof H.getAttribute == "function";
  }
  function se(H, ie) {
    if (H.length > ie.maxStringLength) {
      var Ie = H.length - ie.maxStringLength, xe = "... " + Ie + " more character" + (Ie > 1 ? "s" : "");
      return se(h.call(H, 0, ie.maxStringLength), ie) + xe;
    }
    var Te = _.call(_.call(H, /(['\\])/g, "\\$1"), /[\x00-\x1f]/g, ke);
    return R(Te, "single", ie);
  }
  function ke(H) {
    var ie = H.charCodeAt(0), Ie = { 8: "b", 9: "t", 10: "n", 12: "f", 13: "r" }[ie];
    return Ie ? "\\" + Ie : "\\x" + (ie < 16 ? "0" : "") + I.call(ie.toString(16));
  }
  function c(H) {
    return "Object(" + H + ")";
  }
  function w(H) {
    return H + " { ? }";
  }
  function x(H, ie, Ie, xe) {
    var Te = xe ? fe(Ie, xe) : T.call(Ie, ", ");
    return H + " (" + ie + ") {" + Te + "}";
  }
  function L(H) {
    for (var ie = 0; ie < H.length; ie++) if (ee(H[ie], `
`) >= 0) return !1;
    return !0;
  }
  function X(H, ie) {
    var Ie;
    if (H.indent === "	") Ie = "	";
    else if (typeof H.indent == "number" && H.indent > 0) Ie = T.call(Array(H.indent + 1), " ");
    else return null;
    return { base: Ie, prev: T.call(Array(ie + 1), Ie) };
  }
  function fe(H, ie) {
    if (H.length === 0) return "";
    var Ie = `
` + ie.prev + ie.base;
    return Ie + T.call(H, "," + Ie) + `
` + ie.prev;
  }
  function Se(H, ie) {
    var Ie = me(H), xe = [];
    if (Ie) {
      xe.length = H.length;
      for (var Te = 0; Te < H.length; Te++) xe[Te] = oe(H, Te) ? ie(H[Te], H) : "";
    }
    var Pe = typeof k == "function" ? k(H) : [], Ke;
    if (D) {
      Ke = {};
      for (var Ge = 0; Ge < Pe.length; Ge++) Ke["$" + Pe[Ge]] = Pe[Ge];
    }
    for (var Le in H) oe(H, Le) && (Ie && String(Number(Le)) === Le && Le < H.length || D && Ke["$" + Le] instanceof Symbol || (A.call(/[^\w$]/, Le) ? xe.push(ie(Le, H) + ": " + ie(H[Le], H)) : xe.push(Le + ": " + ie(H[Le], H))));
    if (typeof k == "function") for (var Qe = 0; Qe < Pe.length; Qe++) ae.call(H, Pe[Qe]) && xe.push("[" + ie(Pe[Qe]) + "]: " + ie(H[Pe[Qe]], H));
    return xe;
  }
  return mr;
}
function Lu() {
  if (ki) return vr;
  ki = !0;
  var g = Nt(), o = Su(), s = Bu(), a = Qt(), l = g("%WeakMap%", !0), e = g("%Map%", !0), r = o("WeakMap.prototype.get", !0), n = o("WeakMap.prototype.set", !0), t = o("WeakMap.prototype.has", !0), i = o("Map.prototype.get", !0), u = o("Map.prototype.set", !0), d = o("Map.prototype.has", !0), p = function(m, S) {
    for (var h = m, _; (_ = h.next) !== null; h = _) if (_.key === S) return h.next = _.next, _.next = m.next, m.next = _, _;
  }, b = function(m, S) {
    var h = p(m, S);
    return h && h.value;
  }, f = function(m, S, h) {
    var _ = p(m, S);
    _ ? _.value = h : m.next = { key: S, next: m.next, value: h };
  }, y = function(m, S) {
    return !!p(m, S);
  };
  return vr = function() {
    var m, S, h, _ = { assert: function(I) {
      if (!_.has(I)) throw new a("Side channel does not contain " + s(I));
    }, get: function(I) {
      if (l && I && (typeof I == "object" || typeof I == "function")) {
        if (m) return r(m, I);
      } else if (e) {
        if (S) return i(S, I);
      } else if (h) return b(h, I);
    }, has: function(I) {
      if (l && I && (typeof I == "object" || typeof I == "function")) {
        if (m) return t(m, I);
      } else if (e) {
        if (S) return d(S, I);
      } else if (h) return y(h, I);
      return !1;
    }, set: function(I, v) {
      l && I && (typeof I == "object" || typeof I == "function") ? (m || (m = new l()), n(m, I, v)) : e ? (S || (S = new e()), u(S, I, v)) : (h || (h = { key: {}, next: null }), f(h, I, v));
    } };
    return _;
  }, vr;
}
function Ki() {
  if (Pi) return wr;
  Pi = !0;
  var g = String.prototype.replace, o = /%20/g, s = { RFC1738: "RFC1738", RFC3986: "RFC3986" };
  return wr = { default: s.RFC3986, formatters: { RFC1738: function(a) {
    return g.call(a, o, "+");
  }, RFC3986: function(a) {
    return String(a);
  } }, RFC1738: s.RFC1738, RFC3986: s.RFC3986 }, wr;
}
function ha() {
  if (Oi) return _r;
  Oi = !0;
  var g = Ki(), o = Object.prototype.hasOwnProperty, s = Array.isArray, a = (function() {
    for (var m = [], S = 0; S < 256; ++S) m.push("%" + ((S < 16 ? "0" : "") + S.toString(16)).toUpperCase());
    return m;
  })(), l = function(m) {
    for (; m.length > 1; ) {
      var S = m.pop(), h = S.obj[S.prop];
      if (s(h)) {
        for (var _ = [], I = 0; I < h.length; ++I) typeof h[I] < "u" && _.push(h[I]);
        S.obj[S.prop] = _;
      }
    }
  }, e = function(m, S) {
    for (var h = S && S.plainObjects ? /* @__PURE__ */ Object.create(null) : {}, _ = 0; _ < m.length; ++_) typeof m[_] < "u" && (h[_] = m[_]);
    return h;
  }, r = function m(S, h, _) {
    if (!h) return S;
    if (typeof h != "object") {
      if (s(S)) S.push(h);
      else if (S && typeof S == "object") (_ && (_.plainObjects || _.allowPrototypes) || !o.call(Object.prototype, h)) && (S[h] = !0);
      else return [S, h];
      return S;
    }
    if (!S || typeof S != "object") return [S].concat(h);
    var I = S;
    return s(S) && !s(h) && (I = e(S, _)), s(S) && s(h) ? (h.forEach(function(v, A) {
      if (o.call(S, A)) {
        var E = S[A];
        E && typeof E == "object" && v && typeof v == "object" ? S[A] = m(E, v, _) : S.push(v);
      } else S[A] = v;
    }), S) : Object.keys(h).reduce(function(v, A) {
      var E = h[A];
      return o.call(v, A) ? v[A] = m(v[A], E, _) : v[A] = E, v;
    }, I);
  }, n = function(m, S) {
    return Object.keys(S).reduce(function(h, _) {
      return h[_] = S[_], h;
    }, m);
  }, t = function(m, S, h) {
    var _ = m.replace(/\+/g, " ");
    if (h === "iso-8859-1") return _.replace(/%[0-9a-f]{2}/gi, unescape);
    try {
      return decodeURIComponent(_);
    } catch {
      return _;
    }
  }, i = 1024, u = function(m, S, h, _, I) {
    if (m.length === 0) return m;
    var v = m;
    if (typeof m == "symbol" ? v = Symbol.prototype.toString.call(m) : typeof m != "string" && (v = String(m)), h === "iso-8859-1") return escape(v).replace(/%u[0-9a-f]{4}/gi, function(k) {
      return "%26%23" + parseInt(k.slice(2), 16) + "%3B";
    });
    for (var A = "", E = 0; E < v.length; E += i) {
      for (var T = v.length >= i ? v.slice(E, E + i) : v, C = [], O = 0; O < T.length; ++O) {
        var U = T.charCodeAt(O);
        if (U === 45 || U === 46 || U === 95 || U === 126 || U >= 48 && U <= 57 || U >= 65 && U <= 90 || U >= 97 && U <= 122 || I === g.RFC1738 && (U === 40 || U === 41)) {
          C[C.length] = T.charAt(O);
          continue;
        }
        if (U < 128) {
          C[C.length] = a[U];
          continue;
        }
        if (U < 2048) {
          C[C.length] = a[192 | U >> 6] + a[128 | U & 63];
          continue;
        }
        if (U < 55296 || U >= 57344) {
          C[C.length] = a[224 | U >> 12] + a[128 | U >> 6 & 63] + a[128 | U & 63];
          continue;
        }
        O += 1, U = 65536 + ((U & 1023) << 10 | T.charCodeAt(O) & 1023), C[C.length] = a[240 | U >> 18] + a[128 | U >> 12 & 63] + a[128 | U >> 6 & 63] + a[128 | U & 63];
      }
      A += C.join("");
    }
    return A;
  }, d = function(m) {
    for (var S = [{ obj: { o: m }, prop: "o" }], h = [], _ = 0; _ < S.length; ++_) for (var I = S[_], v = I.obj[I.prop], A = Object.keys(v), E = 0; E < A.length; ++E) {
      var T = A[E], C = v[T];
      typeof C == "object" && C !== null && h.indexOf(C) === -1 && (S.push({ obj: v, prop: T }), h.push(C));
    }
    return l(S), m;
  }, p = function(m) {
    return Object.prototype.toString.call(m) === "[object RegExp]";
  }, b = function(m) {
    return !m || typeof m != "object" ? !1 : !!(m.constructor && m.constructor.isBuffer && m.constructor.isBuffer(m));
  }, f = function(m, S) {
    return [].concat(m, S);
  }, y = function(m, S) {
    if (s(m)) {
      for (var h = [], _ = 0; _ < m.length; _ += 1) h.push(S(m[_]));
      return h;
    }
    return S(m);
  };
  return _r = { arrayToObject: e, assign: n, combine: f, compact: d, decode: t, encode: u, isBuffer: b, isRegExp: p, maybeMap: y, merge: r }, _r;
}
function Uu() {
  if (Ri) return Sr;
  Ri = !0;
  var g = Lu(), o = ha(), s = Ki(), a = Object.prototype.hasOwnProperty, l = { brackets: function(y) {
    return y + "[]";
  }, comma: "comma", indices: function(y, m) {
    return y + "[" + m + "]";
  }, repeat: function(y) {
    return y;
  } }, e = Array.isArray, r = Array.prototype.push, n = function(y, m) {
    r.apply(y, e(m) ? m : [m]);
  }, t = Date.prototype.toISOString, i = s.default, u = { addQueryPrefix: !1, allowDots: !1, allowEmptyArrays: !1, arrayFormat: "indices", charset: "utf-8", charsetSentinel: !1, delimiter: "&", encode: !0, encodeDotInKeys: !1, encoder: o.encode, encodeValuesOnly: !1, format: i, formatter: s.formatters[i], indices: !1, serializeDate: function(y) {
    return t.call(y);
  }, skipNulls: !1, strictNullHandling: !1 }, d = function(y) {
    return typeof y == "string" || typeof y == "number" || typeof y == "boolean" || typeof y == "symbol" || typeof y == "bigint";
  }, p = {}, b = function y(m, S, h, _, I, v, A, E, T, C, O, U, k, $, D, B, ae, Q) {
    for (var V = m, re = Q, F = 0, Z = !1; (re = re.get(p)) !== void 0 && !Z; ) {
      var R = re.get(m);
      if (F += 1, typeof R < "u") {
        if (R === F) throw new RangeError("Cyclic object value");
        Z = !0;
      }
      typeof re.get(p) > "u" && (F = 0);
    }
    if (typeof C == "function" ? V = C(S, V) : V instanceof Date ? V = k(V) : h === "comma" && e(V) && (V = o.maybeMap(V, function(M) {
      return M instanceof Date ? k(M) : M;
    })), V === null) {
      if (v) return T && !B ? T(S, u.encoder, ae, "key", $) : S;
      V = "";
    }
    if (d(V) || o.isBuffer(V)) {
      if (T) {
        var J = B ? S : T(S, u.encoder, ae, "key", $);
        return [D(J) + "=" + D(T(V, u.encoder, ae, "value", $))];
      }
      return [D(S) + "=" + D(String(V))];
    }
    var me = [];
    if (typeof V > "u") return me;
    var te;
    if (h === "comma" && e(V)) B && T && (V = o.maybeMap(V, T)), te = [{ value: V.length > 0 ? V.join(",") || null : void 0 }];
    else if (e(C)) te = C;
    else {
      var we = Object.keys(V);
      te = O ? we.sort(O) : we;
    }
    var K = E ? S.replace(/\./g, "%2E") : S, N = _ && e(V) && V.length === 1 ? K + "[]" : K;
    if (I && e(V) && V.length === 0) return N + "[]";
    for (var ne = 0; ne < te.length; ++ne) {
      var z = te[ne], G = typeof z == "object" && typeof z.value < "u" ? z.value : V[z];
      if (!(A && G === null)) {
        var Y = U && E ? z.replace(/\./g, "%2E") : z, ye = e(V) ? typeof h == "function" ? h(N, Y) : N : N + (U ? "." + Y : "[" + Y + "]");
        Q.set(m, F);
        var oe = g();
        oe.set(p, Q), n(me, y(G, ye, h, _, I, v, A, E, h === "comma" && B && e(V) ? null : T, C, O, U, k, $, D, B, ae, oe));
      }
    }
    return me;
  }, f = function(y) {
    if (!y) return u;
    if (typeof y.allowEmptyArrays < "u" && typeof y.allowEmptyArrays != "boolean") throw new TypeError("`allowEmptyArrays` option can only be `true` or `false`, when provided");
    if (typeof y.encodeDotInKeys < "u" && typeof y.encodeDotInKeys != "boolean") throw new TypeError("`encodeDotInKeys` option can only be `true` or `false`, when provided");
    if (y.encoder !== null && typeof y.encoder < "u" && typeof y.encoder != "function") throw new TypeError("Encoder has to be a function.");
    var m = y.charset || u.charset;
    if (typeof y.charset < "u" && y.charset !== "utf-8" && y.charset !== "iso-8859-1") throw new TypeError("The charset option must be either utf-8, iso-8859-1, or undefined");
    var S = s.default;
    if (typeof y.format < "u") {
      if (!a.call(s.formatters, y.format)) throw new TypeError("Unknown format option provided.");
      S = y.format;
    }
    var h = s.formatters[S], _ = u.filter;
    (typeof y.filter == "function" || e(y.filter)) && (_ = y.filter);
    var I;
    if (y.arrayFormat in l ? I = y.arrayFormat : "indices" in y ? I = y.indices ? "indices" : "repeat" : I = u.arrayFormat, "commaRoundTrip" in y && typeof y.commaRoundTrip != "boolean") throw new TypeError("`commaRoundTrip` must be a boolean, or absent");
    var v = typeof y.allowDots > "u" ? y.encodeDotInKeys === !0 ? !0 : u.allowDots : !!y.allowDots;
    return { addQueryPrefix: typeof y.addQueryPrefix == "boolean" ? y.addQueryPrefix : u.addQueryPrefix, allowDots: v, allowEmptyArrays: typeof y.allowEmptyArrays == "boolean" ? !!y.allowEmptyArrays : u.allowEmptyArrays, arrayFormat: I, charset: m, charsetSentinel: typeof y.charsetSentinel == "boolean" ? y.charsetSentinel : u.charsetSentinel, commaRoundTrip: y.commaRoundTrip, delimiter: typeof y.delimiter > "u" ? u.delimiter : y.delimiter, encode: typeof y.encode == "boolean" ? y.encode : u.encode, encodeDotInKeys: typeof y.encodeDotInKeys == "boolean" ? y.encodeDotInKeys : u.encodeDotInKeys, encoder: typeof y.encoder == "function" ? y.encoder : u.encoder, encodeValuesOnly: typeof y.encodeValuesOnly == "boolean" ? y.encodeValuesOnly : u.encodeValuesOnly, filter: _, format: S, formatter: h, serializeDate: typeof y.serializeDate == "function" ? y.serializeDate : u.serializeDate, skipNulls: typeof y.skipNulls == "boolean" ? y.skipNulls : u.skipNulls, sort: typeof y.sort == "function" ? y.sort : null, strictNullHandling: typeof y.strictNullHandling == "boolean" ? y.strictNullHandling : u.strictNullHandling };
  };
  return Sr = function(y, m) {
    var S = y, h = f(m), _, I;
    typeof h.filter == "function" ? (I = h.filter, S = I("", S)) : e(h.filter) && (I = h.filter, _ = I);
    var v = [];
    if (typeof S != "object" || S === null) return "";
    var A = l[h.arrayFormat], E = A === "comma" && h.commaRoundTrip;
    _ || (_ = Object.keys(S)), h.sort && _.sort(h.sort);
    for (var T = g(), C = 0; C < _.length; ++C) {
      var O = _[C];
      h.skipNulls && S[O] === null || n(v, b(S[O], O, A, E, h.allowEmptyArrays, h.strictNullHandling, h.skipNulls, h.encodeDotInKeys, h.encode ? h.encoder : null, h.filter, h.sort, h.allowDots, h.serializeDate, h.format, h.formatter, h.encodeValuesOnly, h.charset, T));
    }
    var U = v.join(h.delimiter), k = h.addQueryPrefix === !0 ? "?" : "";
    return h.charsetSentinel && (h.charset === "iso-8859-1" ? k += "utf8=%26%2310003%3B&" : k += "utf8=%E2%9C%93&"), U.length > 0 ? k + U : "";
  }, Sr;
}
function Du() {
  if (Ci) return Er;
  Ci = !0;
  var g = ha(), o = Object.prototype.hasOwnProperty, s = Array.isArray, a = { allowDots: !1, allowEmptyArrays: !1, allowPrototypes: !1, allowSparse: !1, arrayLimit: 20, charset: "utf-8", charsetSentinel: !1, comma: !1, decodeDotInKeys: !1, decoder: g.decode, delimiter: "&", depth: 5, duplicates: "combine", ignoreQueryPrefix: !1, interpretNumericEntities: !1, parameterLimit: 1e3, parseArrays: !0, plainObjects: !1, strictDepth: !1, strictNullHandling: !1 }, l = function(p) {
    return p.replace(/&#(\d+);/g, function(b, f) {
      return String.fromCharCode(parseInt(f, 10));
    });
  }, e = function(p, b) {
    return p && typeof p == "string" && b.comma && p.indexOf(",") > -1 ? p.split(",") : p;
  }, r = "utf8=%26%2310003%3B", n = "utf8=%E2%9C%93", t = function(p, b) {
    var f = { __proto__: null }, y = b.ignoreQueryPrefix ? p.replace(/^\?/, "") : p;
    y = y.replace(/%5B/gi, "[").replace(/%5D/gi, "]");
    var m = b.parameterLimit === 1 / 0 ? void 0 : b.parameterLimit, S = y.split(b.delimiter, m), h = -1, _, I = b.charset;
    if (b.charsetSentinel) for (_ = 0; _ < S.length; ++_) S[_].indexOf("utf8=") === 0 && (S[_] === n ? I = "utf-8" : S[_] === r && (I = "iso-8859-1"), h = _, _ = S.length);
    for (_ = 0; _ < S.length; ++_) if (_ !== h) {
      var v = S[_], A = v.indexOf("]="), E = A === -1 ? v.indexOf("=") : A + 1, T, C;
      E === -1 ? (T = b.decoder(v, a.decoder, I, "key"), C = b.strictNullHandling ? null : "") : (T = b.decoder(v.slice(0, E), a.decoder, I, "key"), C = g.maybeMap(e(v.slice(E + 1), b), function(U) {
        return b.decoder(U, a.decoder, I, "value");
      })), C && b.interpretNumericEntities && I === "iso-8859-1" && (C = l(C)), v.indexOf("[]=") > -1 && (C = s(C) ? [C] : C);
      var O = o.call(f, T);
      O && b.duplicates === "combine" ? f[T] = g.combine(f[T], C) : (!O || b.duplicates === "last") && (f[T] = C);
    }
    return f;
  }, i = function(p, b, f, y) {
    for (var m = y ? b : e(b, f), S = p.length - 1; S >= 0; --S) {
      var h, _ = p[S];
      if (_ === "[]" && f.parseArrays) h = f.allowEmptyArrays && (m === "" || f.strictNullHandling && m === null) ? [] : [].concat(m);
      else {
        h = f.plainObjects ? /* @__PURE__ */ Object.create(null) : {};
        var I = _.charAt(0) === "[" && _.charAt(_.length - 1) === "]" ? _.slice(1, -1) : _, v = f.decodeDotInKeys ? I.replace(/%2E/g, ".") : I, A = parseInt(v, 10);
        !f.parseArrays && v === "" ? h = { 0: m } : !isNaN(A) && _ !== v && String(A) === v && A >= 0 && f.parseArrays && A <= f.arrayLimit ? (h = [], h[A] = m) : v !== "__proto__" && (h[v] = m);
      }
      m = h;
    }
    return m;
  }, u = function(p, b, f, y) {
    if (p) {
      var m = f.allowDots ? p.replace(/\.([^.[]+)/g, "[$1]") : p, S = /(\[[^[\]]*])/, h = /(\[[^[\]]*])/g, _ = f.depth > 0 && S.exec(m), I = _ ? m.slice(0, _.index) : m, v = [];
      if (I) {
        if (!f.plainObjects && o.call(Object.prototype, I) && !f.allowPrototypes) return;
        v.push(I);
      }
      for (var A = 0; f.depth > 0 && (_ = h.exec(m)) !== null && A < f.depth; ) {
        if (A += 1, !f.plainObjects && o.call(Object.prototype, _[1].slice(1, -1)) && !f.allowPrototypes) return;
        v.push(_[1]);
      }
      if (_) {
        if (f.strictDepth === !0) throw new RangeError("Input depth exceeded depth option of " + f.depth + " and strictDepth is true");
        v.push("[" + m.slice(_.index) + "]");
      }
      return i(v, b, f, y);
    }
  }, d = function(p) {
    if (!p) return a;
    if (typeof p.allowEmptyArrays < "u" && typeof p.allowEmptyArrays != "boolean") throw new TypeError("`allowEmptyArrays` option can only be `true` or `false`, when provided");
    if (typeof p.decodeDotInKeys < "u" && typeof p.decodeDotInKeys != "boolean") throw new TypeError("`decodeDotInKeys` option can only be `true` or `false`, when provided");
    if (p.decoder !== null && typeof p.decoder < "u" && typeof p.decoder != "function") throw new TypeError("Decoder has to be a function.");
    if (typeof p.charset < "u" && p.charset !== "utf-8" && p.charset !== "iso-8859-1") throw new TypeError("The charset option must be either utf-8, iso-8859-1, or undefined");
    var b = typeof p.charset > "u" ? a.charset : p.charset, f = typeof p.duplicates > "u" ? a.duplicates : p.duplicates;
    if (f !== "combine" && f !== "first" && f !== "last") throw new TypeError("The duplicates option must be either combine, first, or last");
    var y = typeof p.allowDots > "u" ? p.decodeDotInKeys === !0 ? !0 : a.allowDots : !!p.allowDots;
    return { allowDots: y, allowEmptyArrays: typeof p.allowEmptyArrays == "boolean" ? !!p.allowEmptyArrays : a.allowEmptyArrays, allowPrototypes: typeof p.allowPrototypes == "boolean" ? p.allowPrototypes : a.allowPrototypes, allowSparse: typeof p.allowSparse == "boolean" ? p.allowSparse : a.allowSparse, arrayLimit: typeof p.arrayLimit == "number" ? p.arrayLimit : a.arrayLimit, charset: b, charsetSentinel: typeof p.charsetSentinel == "boolean" ? p.charsetSentinel : a.charsetSentinel, comma: typeof p.comma == "boolean" ? p.comma : a.comma, decodeDotInKeys: typeof p.decodeDotInKeys == "boolean" ? p.decodeDotInKeys : a.decodeDotInKeys, decoder: typeof p.decoder == "function" ? p.decoder : a.decoder, delimiter: typeof p.delimiter == "string" || g.isRegExp(p.delimiter) ? p.delimiter : a.delimiter, depth: typeof p.depth == "number" || p.depth === !1 ? +p.depth : a.depth, duplicates: f, ignoreQueryPrefix: p.ignoreQueryPrefix === !0, interpretNumericEntities: typeof p.interpretNumericEntities == "boolean" ? p.interpretNumericEntities : a.interpretNumericEntities, parameterLimit: typeof p.parameterLimit == "number" ? p.parameterLimit : a.parameterLimit, parseArrays: p.parseArrays !== !1, plainObjects: typeof p.plainObjects == "boolean" ? p.plainObjects : a.plainObjects, strictDepth: typeof p.strictDepth == "boolean" ? !!p.strictDepth : a.strictDepth, strictNullHandling: typeof p.strictNullHandling == "boolean" ? p.strictNullHandling : a.strictNullHandling };
  };
  return Er = function(p, b) {
    var f = d(b);
    if (p === "" || p === null || typeof p > "u") return f.plainObjects ? /* @__PURE__ */ Object.create(null) : {};
    for (var y = typeof p == "string" ? t(p, f) : p, m = f.plainObjects ? /* @__PURE__ */ Object.create(null) : {}, S = Object.keys(y), h = 0; h < S.length; ++h) {
      var _ = S[h], I = u(_, y[_], f, typeof p == "string");
      m = g.merge(m, I, f);
    }
    return f.allowSparse === !0 ? m : g.compact(m);
  }, Er;
}
function Fu() {
  if (Mi) return Ar;
  Mi = !0;
  var g = Uu(), o = Du(), s = Ki();
  return Ar = { formats: s, parse: o, stringify: g }, Ar;
}
function Wu() {
  if (ji) return gt;
  ji = !0;
  var g = dt;
  function o() {
    this.protocol = null, this.slashes = null, this.auth = null, this.host = null, this.port = null, this.hostname = null, this.hash = null, this.search = null, this.query = null, this.pathname = null, this.path = null, this.href = null;
  }
  var s = /^([a-z0-9.+-]+:)/i, a = /:[0-9]*$/, l = /^(\/\/?(?!\/)[^?\s]*)(\?[^\s]*)?$/, e = ["<", ">", '"', "`", " ", "\r", `
`, "	"], r = ["{", "}", "|", "\\", "^", "`"].concat(e), n = ["'"].concat(r), t = ["%", "/", "?", ";", "#"].concat(n), i = ["/", "?", "#"], u = 255, d = /^[+a-z0-9A-Z_-]{0,63}$/, p = /^([+a-z0-9A-Z_-]{0,63})(.*)$/, b = { javascript: !0, "javascript:": !0 }, f = { javascript: !0, "javascript:": !0 }, y = { http: !0, https: !0, ftp: !0, gopher: !0, file: !0, "http:": !0, "https:": !0, "ftp:": !0, "gopher:": !0, "file:": !0 }, m = Fu();
  function S(v, A, E) {
    if (v && typeof v == "object" && v instanceof o) return v;
    var T = new o();
    return T.parse(v, A, E), T;
  }
  o.prototype.parse = function(v, A, E) {
    if (typeof v != "string") throw new TypeError("Parameter 'url' must be a string, not " + typeof v);
    var T = v.indexOf("?"), C = T !== -1 && T < v.indexOf("#") ? "?" : "#", O = v.split(C), U = /\\/g;
    O[0] = O[0].replace(U, "/"), v = O.join(C);
    var k = v;
    if (k = k.trim(), !E && v.split("#").length === 1) {
      var $ = l.exec(k);
      if ($) return this.path = k, this.href = k, this.pathname = $[1], $[2] ? (this.search = $[2], A ? this.query = m.parse(this.search.substr(1)) : this.query = this.search.substr(1)) : A && (this.search = "", this.query = {}), this;
    }
    var D = s.exec(k);
    if (D) {
      D = D[0];
      var B = D.toLowerCase();
      this.protocol = B, k = k.substr(D.length);
    }
    if (E || D || k.match(/^\/\/[^@/]+@[^@/]+/)) {
      var ae = k.substr(0, 2) === "//";
      ae && !(D && f[D]) && (k = k.substr(2), this.slashes = !0);
    }
    if (!f[D] && (ae || D && !y[D])) {
      for (var Q = -1, V = 0; V < i.length; V++) {
        var re = k.indexOf(i[V]);
        re !== -1 && (Q === -1 || re < Q) && (Q = re);
      }
      var F, Z;
      Q === -1 ? Z = k.lastIndexOf("@") : Z = k.lastIndexOf("@", Q), Z !== -1 && (F = k.slice(0, Z), k = k.slice(Z + 1), this.auth = decodeURIComponent(F)), Q = -1;
      for (var V = 0; V < t.length; V++) {
        var re = k.indexOf(t[V]);
        re !== -1 && (Q === -1 || re < Q) && (Q = re);
      }
      Q === -1 && (Q = k.length), this.host = k.slice(0, Q), k = k.slice(Q), this.parseHost(), this.hostname = this.hostname || "";
      var R = this.hostname[0] === "[" && this.hostname[this.hostname.length - 1] === "]";
      if (!R) for (var J = this.hostname.split(/\./), V = 0, me = J.length; V < me; V++) {
        var te = J[V];
        if (te && !te.match(d)) {
          for (var we = "", K = 0, N = te.length; K < N; K++) te.charCodeAt(K) > 127 ? we += "x" : we += te[K];
          if (!we.match(d)) {
            var ne = J.slice(0, V), z = J.slice(V + 1), G = te.match(p);
            G && (ne.push(G[1]), z.unshift(G[2])), z.length && (k = "/" + z.join(".") + k), this.hostname = ne.join(".");
            break;
          }
        }
      }
      this.hostname.length > u ? this.hostname = "" : this.hostname = this.hostname.toLowerCase(), R || (this.hostname = g.toASCII(this.hostname));
      var Y = this.port ? ":" + this.port : "", ye = this.hostname || "";
      this.host = ye + Y, this.href += this.host, R && (this.hostname = this.hostname.substr(1, this.hostname.length - 2), k[0] !== "/" && (k = "/" + k));
    }
    if (!b[B]) for (var V = 0, me = n.length; V < me; V++) {
      var oe = n[V];
      if (k.indexOf(oe) !== -1) {
        var M = encodeURIComponent(oe);
        M === oe && (M = escape(oe)), k = k.split(oe).join(M);
      }
    }
    var W = k.indexOf("#");
    W !== -1 && (this.hash = k.substr(W), k = k.slice(0, W));
    var ee = k.indexOf("?");
    if (ee !== -1 ? (this.search = k.substr(ee), this.query = k.substr(ee + 1), A && (this.query = m.parse(this.query)), k = k.slice(0, ee)) : A && (this.search = "", this.query = {}), k && (this.pathname = k), y[B] && this.hostname && !this.pathname && (this.pathname = "/"), this.pathname || this.search) {
      var Y = this.pathname || "", he = this.search || "";
      this.path = Y + he;
    }
    return this.href = this.format(), this;
  };
  function h(v) {
    return typeof v == "string" && (v = S(v)), v instanceof o ? v.format() : o.prototype.format.call(v);
  }
  o.prototype.format = function() {
    var v = this.auth || "";
    v && (v = encodeURIComponent(v), v = v.replace(/%3A/i, ":"), v += "@");
    var A = this.protocol || "", E = this.pathname || "", T = this.hash || "", C = !1, O = "";
    this.host ? C = v + this.host : this.hostname && (C = v + (this.hostname.indexOf(":") === -1 ? this.hostname : "[" + this.hostname + "]"), this.port && (C += ":" + this.port)), this.query && typeof this.query == "object" && Object.keys(this.query).length && (O = m.stringify(this.query, { arrayFormat: "repeat", addQueryPrefix: !1 }));
    var U = this.search || O && "?" + O || "";
    return A && A.substr(-1) !== ":" && (A += ":"), this.slashes || (!A || y[A]) && C !== !1 ? (C = "//" + (C || ""), E && E.charAt(0) !== "/" && (E = "/" + E)) : C || (C = ""), T && T.charAt(0) !== "#" && (T = "#" + T), U && U.charAt(0) !== "?" && (U = "?" + U), E = E.replace(/[?#]/g, function(k) {
      return encodeURIComponent(k);
    }), U = U.replace("#", "%23"), A + C + E + U + T;
  };
  function _(v, A) {
    return S(v, !1, !0).resolve(A);
  }
  o.prototype.resolve = function(v) {
    return this.resolveObject(S(v, !1, !0)).format();
  };
  function I(v, A) {
    return v ? S(v, !1, !0).resolveObject(A) : A;
  }
  return o.prototype.resolveObject = function(v) {
    if (typeof v == "string") {
      var A = new o();
      A.parse(v, !1, !0), v = A;
    }
    for (var E = new o(), T = Object.keys(this), C = 0; C < T.length; C++) {
      var O = T[C];
      E[O] = this[O];
    }
    if (E.hash = v.hash, v.href === "") return E.href = E.format(), E;
    if (v.slashes && !v.protocol) {
      for (var U = Object.keys(v), k = 0; k < U.length; k++) {
        var $ = U[k];
        $ !== "protocol" && (E[$] = v[$]);
      }
      return y[E.protocol] && E.hostname && !E.pathname && (E.pathname = "/", E.path = E.pathname), E.href = E.format(), E;
    }
    if (v.protocol && v.protocol !== E.protocol) {
      if (!y[v.protocol]) {
        for (var D = Object.keys(v), B = 0; B < D.length; B++) {
          var ae = D[B];
          E[ae] = v[ae];
        }
        return E.href = E.format(), E;
      }
      if (E.protocol = v.protocol, !v.host && !f[v.protocol]) {
        for (var me = (v.pathname || "").split("/"); me.length && !(v.host = me.shift()); ) ;
        v.host || (v.host = ""), v.hostname || (v.hostname = ""), me[0] !== "" && me.unshift(""), me.length < 2 && me.unshift(""), E.pathname = me.join("/");
      } else E.pathname = v.pathname;
      if (E.search = v.search, E.query = v.query, E.host = v.host || "", E.auth = v.auth, E.hostname = v.hostname || v.host, E.port = v.port, E.pathname || E.search) {
        var Q = E.pathname || "", V = E.search || "";
        E.path = Q + V;
      }
      return E.slashes = E.slashes || v.slashes, E.href = E.format(), E;
    }
    var re = E.pathname && E.pathname.charAt(0) === "/", F = v.host || v.pathname && v.pathname.charAt(0) === "/", Z = F || re || E.host && v.pathname, R = Z, J = E.pathname && E.pathname.split("/") || [], me = v.pathname && v.pathname.split("/") || [], te = E.protocol && !y[E.protocol];
    if (te && (E.hostname = "", E.port = null, E.host && (J[0] === "" ? J[0] = E.host : J.unshift(E.host)), E.host = "", v.protocol && (v.hostname = null, v.port = null, v.host && (me[0] === "" ? me[0] = v.host : me.unshift(v.host)), v.host = null), Z = Z && (me[0] === "" || J[0] === "")), F) E.host = v.host || v.host === "" ? v.host : E.host, E.hostname = v.hostname || v.hostname === "" ? v.hostname : E.hostname, E.search = v.search, E.query = v.query, J = me;
    else if (me.length) J || (J = []), J.pop(), J = J.concat(me), E.search = v.search, E.query = v.query;
    else if (v.search != null) {
      if (te) {
        E.host = J.shift(), E.hostname = E.host;
        var we = E.host && E.host.indexOf("@") > 0 ? E.host.split("@") : !1;
        we && (E.auth = we.shift(), E.hostname = we.shift(), E.host = E.hostname);
      }
      return E.search = v.search, E.query = v.query, (E.pathname !== null || E.search !== null) && (E.path = (E.pathname ? E.pathname : "") + (E.search ? E.search : "")), E.href = E.format(), E;
    }
    if (!J.length) return E.pathname = null, E.search ? E.path = "/" + E.search : E.path = null, E.href = E.format(), E;
    for (var K = J.slice(-1)[0], N = (E.host || v.host || J.length > 1) && (K === "." || K === "..") || K === "", ne = 0, z = J.length; z >= 0; z--) K = J[z], K === "." ? J.splice(z, 1) : K === ".." ? (J.splice(z, 1), ne++) : ne && (J.splice(z, 1), ne--);
    if (!Z && !R) for (; ne--; ne) J.unshift("..");
    Z && J[0] !== "" && (!J[0] || J[0].charAt(0) !== "/") && J.unshift(""), N && J.join("/").substr(-1) !== "/" && J.push("");
    var G = J[0] === "" || J[0] && J[0].charAt(0) === "/";
    if (te) {
      E.hostname = G ? "" : J.length ? J.shift() : "", E.host = E.hostname;
      var we = E.host && E.host.indexOf("@") > 0 ? E.host.split("@") : !1;
      we && (E.auth = we.shift(), E.hostname = we.shift(), E.host = E.hostname);
    }
    return Z = Z || E.host && J.length, Z && !G && J.unshift(""), J.length > 0 ? E.pathname = J.join("/") : (E.pathname = null, E.path = null), (E.pathname !== null || E.search !== null) && (E.path = (E.pathname ? E.pathname : "") + (E.search ? E.search : "")), E.auth = v.auth || E.auth, E.slashes = E.slashes || v.slashes, E.href = E.format(), E;
  }, o.prototype.parseHost = function() {
    var v = this.host, A = a.exec(v);
    A && (A = A[0], A !== ":" && (this.port = A.substr(1)), v = v.substr(0, v.length - A.length)), v && (this.hostname = v);
  }, gt.parse = S, gt.resolve = _, gt.resolveObject = I, gt.format = h, gt.Url = o, gt;
}
function pa(g) {
  if (typeof g == "string") g = new URL(g);
  else if (!(g instanceof URL)) throw new Deno.errors.InvalidData("invalid argument path , must be a string or URL");
  if (g.protocol !== "file:") throw new Deno.errors.InvalidData("invalid url scheme");
  return xr ? $u(g) : qu(g);
}
function $u(g) {
  let o = g.hostname, s = g.pathname;
  for (let a = 0; a < s.length; a++) if (s[a] === "%") {
    let l = s.codePointAt(a + 2) || 32;
    if (s[a + 1] === "2" && l === 102 || s[a + 1] === "5" && l === 99) throw new Deno.errors.InvalidData("must not include encoded \\ or / characters");
  }
  if (s = s.replace(xa, "\\"), s = decodeURIComponent(s), o !== "") return `\\\\${o}${s}`;
  {
    let a = s.codePointAt(1) | 32, l = s[2];
    if (a < Aa || a > Ia || l !== ":") throw new Deno.errors.InvalidData("file url path must be absolute");
    return s.slice(1);
  }
}
function qu(g) {
  if (g.hostname !== "") throw new Deno.errors.InvalidData("invalid file url hostname");
  let o = g.pathname;
  for (let s = 0; s < o.length; s++) if (o[s] === "%") {
    let a = o.codePointAt(s + 2) || 32;
    if (o[s + 1] === "2" && a === 102) throw new Deno.errors.InvalidData("must not include encoded / characters");
  }
  return decodeURIComponent(o);
}
function da(g) {
  let o = xi.resolve(g), s = g.charCodeAt(g.length - 1);
  (s === Ea || xr && s === Sa) && o[o.length - 1] !== xi.sep && (o += "/");
  let a = new URL("file://");
  return o.includes("%") && (o = o.replace(Ta, "%25")), !xr && o.includes("\\") && (o = o.replace(ka, "%5C")), o.includes(`
`) && (o = o.replace(Pa, "%0A")), o.includes("\r") && (o = o.replace(Oa, "%0D")), o.includes("	") && (o = o.replace(Ra, "%09")), a.pathname = o, a;
}
var ga, mr, Ti, br, vr, ki, wr, Pi, _r, Oi, Sr, Ri, Er, Ci, Ar, Mi, gt, ji, Fe, es, ya, ma, ba, va, wa, _a, Sa, Ea, Aa, Ia, xr, xa, Ta, ka, Pa, Oa, Ra, zu = ze(() => {
  le(), ce(), ue(), au(), Eu(), Nu(), ca(), ga = Object.freeze(/* @__PURE__ */ Object.create(null)), mr = {}, Ti = !1, br = typeof globalThis < "u" ? globalThis : typeof self < "u" ? self : global, vr = {}, ki = !1, wr = {}, Pi = !1, _r = {}, Oi = !1, Sr = {}, Ri = !1, Er = {}, Ci = !1, Ar = {}, Mi = !1, gt = {}, ji = !1, Fe = Wu(), Fe.parse, Fe.resolve, Fe.resolveObject, Fe.format, Fe.Url, es = typeof Deno < "u" ? Deno.build.os === "windows" ? "win32" : Deno.build.os : void 0, Fe.URL = typeof URL < "u" ? URL : null, Fe.pathToFileURL = da, Fe.fileURLToPath = pa, ya = Fe.Url, ma = Fe.format, ba = Fe.resolve, va = Fe.resolveObject, wa = Fe.parse, _a = Fe.URL, Sa = 92, Ea = 47, Aa = 97, Ia = 122, xr = es === "win32", xa = /\//g, Ta = /%/g, ka = /\\/g, Pa = /\n/g, Oa = /\r/g, Ra = /\t/g;
}), Hu = de((g, o) => {
  le(), ce(), ue(), o.exports = function() {
    throw new Error("ws does not work in the browser. Browser clients must use the native WebSocket object");
  };
}), Gi = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "__esModule", { value: !0 }), g.BufferedDuplex = void 0, g.writev = a;
  var o = xt(), s = (Be(), Oe(Ne));
  function a(e, r) {
    let n = new Array(e.length);
    for (let t = 0; t < e.length; t++) typeof e[t].chunk == "string" ? n[t] = s.Buffer.from(e[t].chunk, "utf8") : n[t] = e[t].chunk;
    this._write(s.Buffer.concat(n), "binary", r);
  }
  var l = class extends o.Duplex {
    socket;
    proxy;
    isSocketOpen;
    writeQueue;
    constructor(e, r, n) {
      super({ objectMode: !0 }), this.proxy = r, this.socket = n, this.writeQueue = [], e.objectMode || (this._writev = a.bind(this)), this.isSocketOpen = !1, this.proxy.on("data", (t) => {
        !this.destroyed && this.readable && this.push(t);
      });
    }
    _read(e) {
      this.proxy.read(e);
    }
    _write(e, r, n) {
      this.isSocketOpen ? this.writeToProxy(e, r, n) : this.writeQueue.push({ chunk: e, encoding: r, cb: n });
    }
    _final(e) {
      this.writeQueue = [], this.proxy.end(e);
    }
    _destroy(e, r) {
      this.writeQueue = [], this.proxy.destroy(), r(e);
    }
    socketReady() {
      this.emit("connect"), this.isSocketOpen = !0, this.processWriteQueue();
    }
    writeToProxy(e, r, n) {
      this.proxy.write(e, r) === !1 ? this.proxy.once("drain", n) : n();
    }
    processWriteQueue() {
      for (; this.writeQueue.length > 0; ) {
        let { chunk: e, encoding: r, cb: n } = this.writeQueue.shift();
        this.writeToProxy(e, r, n);
      }
    }
  };
  g.BufferedDuplex = l;
}), Zt = de((g) => {
  le(), ce(), ue();
  var o = g && g.__importDefault || function(S) {
    return S && S.__esModule ? S : { default: S };
  };
  Object.defineProperty(g, "__esModule", { value: !0 }), g.streamBuilder = g.browserStreamBuilder = void 0;
  var s = (Be(), Oe(Ne)), a = o(Hu()), l = o(at()), e = xt(), r = o(Cr()), n = Gi(), t = (0, l.default)("mqttjs:ws"), i = ["rejectUnauthorized", "ca", "cert", "key", "pfx", "passphrase"];
  function u(S, h) {
    let _ = `${S.protocol}://${S.hostname}:${S.port}${S.path}`;
    return typeof S.transformWsUrl == "function" && (_ = S.transformWsUrl(_, S, h)), _;
  }
  function d(S) {
    let h = S;
    return S.port || (S.protocol === "wss" ? h.port = 443 : h.port = 80), S.path || (h.path = "/"), S.wsOptions || (h.wsOptions = {}), !r.default && !S.forceNativeWebSocket && S.protocol === "wss" && i.forEach((_) => {
      Object.prototype.hasOwnProperty.call(S, _) && !Object.prototype.hasOwnProperty.call(S.wsOptions, _) && (h.wsOptions[_] = S[_]);
    }), h;
  }
  function p(S) {
    let h = d(S);
    if (h.hostname || (h.hostname = h.host), !h.hostname) {
      if (typeof document > "u") throw new Error("Could not determine host. Specify host manually.");
      let _ = new URL(document.URL);
      h.hostname = _.hostname, h.port || (h.port = Number(_.port));
    }
    return h.objectMode === void 0 && (h.objectMode = !(h.binary === !0 || h.binary === void 0)), h;
  }
  function b(S, h, _) {
    t("createWebSocket"), t(`protocol: ${_.protocolId} ${_.protocolVersion}`);
    let I = _.protocolId === "MQIsdp" && _.protocolVersion === 3 ? "mqttv3.1" : "mqtt";
    t(`creating new Websocket for url: ${h} and protocol: ${I}`);
    let v;
    return _.createWebsocket ? v = _.createWebsocket(h, [I], _) : v = new a.default(h, [I], _.wsOptions), v;
  }
  function f(S, h) {
    let _ = h.protocolId === "MQIsdp" && h.protocolVersion === 3 ? "mqttv3.1" : "mqtt", I = u(h, S), v;
    return h.createWebsocket ? v = h.createWebsocket(I, [_], h) : v = new WebSocket(I, [_]), v.binaryType = "arraybuffer", v;
  }
  var y = (S, h) => {
    t("streamBuilder");
    let _ = d(h);
    _.hostname = _.hostname || _.host || "localhost";
    let I = u(_, S), v = b(S, I, _), A = a.default.createWebSocketStream(v, _.wsOptions);
    return A.url = I, v.on("close", () => {
      A.destroy();
    }), A;
  };
  g.streamBuilder = y;
  var m = (S, h) => {
    t("browserStreamBuilder");
    let _, I = p(h).browserBufferSize || 1024 * 512, v = h.browserBufferTimeout || 1e3, A = !h.objectMode, E = f(S, h), T = O(h, B, ae);
    h.objectMode || (T._writev = n.writev.bind(T)), T.on("close", () => {
      E.close();
    });
    let C = typeof E.addEventListener < "u";
    E.readyState === E.OPEN ? (_ = T, _.socket = E) : (_ = new n.BufferedDuplex(h, T, E), C ? E.addEventListener("open", U) : E.onopen = U), C ? (E.addEventListener("close", k), E.addEventListener("error", $), E.addEventListener("message", D)) : (E.onclose = k, E.onerror = $, E.onmessage = D);
    function O(Q, V, re) {
      let F = new e.Transform({ objectMode: Q.objectMode });
      return F._write = V, F._flush = re, F;
    }
    function U() {
      t("WebSocket onOpen"), _ instanceof n.BufferedDuplex && _.socketReady();
    }
    function k(Q) {
      t("WebSocket onClose", Q), _.end(), _.destroy();
    }
    function $(Q) {
      t("WebSocket onError", Q);
      let V = new Error("WebSocket error");
      V.event = Q, _.destroy(V);
    }
    async function D(Q) {
      if (!T || !T.readable || !T.writable) return;
      let { data: V } = Q;
      V instanceof ArrayBuffer ? V = s.Buffer.from(V) : V instanceof Blob ? V = s.Buffer.from(await new Response(V).arrayBuffer()) : V = s.Buffer.from(V, "utf8"), T.push(V);
    }
    function B(Q, V, re) {
      if (E.bufferedAmount > I) {
        setTimeout(B, v, Q, V, re);
        return;
      }
      A && typeof Q == "string" && (Q = s.Buffer.from(Q, "utf8"));
      try {
        E.send(Q);
      } catch (F) {
        return re(F);
      }
      re();
    }
    function ae(Q) {
      E.close(), Q();
    }
    return _;
  };
  g.browserStreamBuilder = m;
}), Qi = {};
Ct(Qi, { Server: () => Ce, Socket: () => Ce, Stream: () => Ce, _createServerHandle: () => Ce, _normalizeArgs: () => Ce, _setSimultaneousAccepts: () => Ce, connect: () => Ce, createConnection: () => Ce, createServer: () => Ce, default: () => Ca, isIP: () => Ce, isIPv4: () => Ce, isIPv6: () => Ce });
function Ce() {
  throw new Error("Node.js net module is not supported by JSPM core outside of Node.js");
}
var Ca, Ma = ze(() => {
  le(), ce(), ue(), Ca = { _createServerHandle: Ce, _normalizeArgs: Ce, _setSimultaneousAccepts: Ce, connect: Ce, createConnection: Ce, createServer: Ce, isIP: Ce, isIPv4: Ce, isIPv6: Ce, Server: Ce, Socket: Ce, Stream: Ce };
}), ja = de((g, o) => {
  le(), ce(), ue(), o.exports = {};
}), ts = de((g) => {
  le(), ce(), ue();
  var o = g && g.__importDefault || function(n) {
    return n && n.__esModule ? n : { default: n };
  };
  Object.defineProperty(g, "__esModule", { value: !0 });
  var s = o((Ma(), Oe(Qi))), a = o(at()), l = o(ja()), e = (0, a.default)("mqttjs:tcp"), r = (n, t) => {
    if (t.port = t.port || 1883, t.hostname = t.hostname || t.host || "localhost", t.socksProxy) return (0, l.default)(t.hostname, t.port, t.socksProxy, { timeout: t.socksTimeout });
    let { port: i, path: u } = t, d = t.hostname;
    return e("port %d and host %s", i, d), s.default.createConnection({ port: i, host: d, path: u });
  };
  g.default = r;
}), Na = {};
Ct(Na, { default: () => Ba });
var Ba, Vu = ze(() => {
  le(), ce(), ue(), Ba = {};
}), rs = de((g) => {
  le(), ce(), ue();
  var o = g && g.__importDefault || function(i) {
    return i && i.__esModule ? i : { default: i };
  };
  Object.defineProperty(g, "__esModule", { value: !0 });
  var s = (Vu(), Oe(Na)), a = o((Ma(), Oe(Qi))), l = o(at()), e = o(ja()), r = (0, l.default)("mqttjs:tls");
  function n(i) {
    let { host: u, port: d, socksProxy: p, ...b } = i;
    if (p !== void 0) {
      let f = (0, e.default)(u, d, p, { timeout: i.socksTimeout });
      return (0, s.connect)({ ...b, socket: f });
    }
    return (0, s.connect)(i);
  }
  var t = (i, u) => {
    u.port = u.port || 8883, u.host = u.hostname || u.host || "localhost", a.default.isIP(u.host) === 0 && (u.servername = u.host), u.rejectUnauthorized = u.rejectUnauthorized !== !1, delete u.path, r("port %d host %s rejectUnauthorized %b", u.port, u.host, u.rejectUnauthorized);
    let d = n(u);
    d.on("secureConnect", () => {
      u.rejectUnauthorized && !d.authorized ? d.emit("error", new Error("TLS not authorized")) : d.removeListener("error", p);
    });
    function p(b) {
      u.rejectUnauthorized && i.emit("error", b), d.end();
    }
    return d.on("error", p), d;
  };
  g.default = t;
}), ns = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "__esModule", { value: !0 });
  var o = (Be(), Oe(Ne)), s = xt(), a = Gi(), l, e, r;
  function n() {
    let p = new s.Transform();
    return p._write = (b, f, y) => {
      l.send({ data: b.buffer, success() {
        y();
      }, fail(m) {
        y(new Error(m));
      } });
    }, p._flush = (b) => {
      l.close({ success() {
        b();
      } });
    }, p;
  }
  function t(p) {
    p.hostname || (p.hostname = "localhost"), p.path || (p.path = "/"), p.wsOptions || (p.wsOptions = {});
  }
  function i(p, b) {
    let f = p.protocol === "wxs" ? "wss" : "ws", y = `${f}://${p.hostname}${p.path}`;
    return p.port && p.port !== 80 && p.port !== 443 && (y = `${f}://${p.hostname}:${p.port}${p.path}`), typeof p.transformWsUrl == "function" && (y = p.transformWsUrl(y, p, b)), y;
  }
  function u() {
    l.onOpen(() => {
      r.socketReady();
    }), l.onMessage((p) => {
      let { data: b } = p;
      b instanceof ArrayBuffer ? b = o.Buffer.from(b) : b = o.Buffer.from(b, "utf8"), e.push(b);
    }), l.onClose(() => {
      r.emit("close"), r.end(), r.destroy();
    }), l.onError((p) => {
      let b = new Error(p.errMsg);
      r.destroy(b);
    });
  }
  var d = (p, b) => {
    if (b.hostname = b.hostname || b.host, !b.hostname) throw new Error("Could not determine host. Specify host manually.");
    let f = b.protocolId === "MQIsdp" && b.protocolVersion === 3 ? "mqttv3.1" : "mqtt";
    t(b);
    let y = i(b, p);
    l = wx.connectSocket({ url: y, protocols: [f] }), e = n(), r = new a.BufferedDuplex(b, e, l), r._destroy = (S, h) => {
      l.close({ success() {
        h && h(S);
      } });
    };
    let m = r.destroy;
    return r.destroy = (S, h) => (r.destroy = m, setTimeout(() => {
      l.close({ fail() {
        r._destroy(S, h);
      } });
    }, 0), r), u(), r;
  };
  g.default = d;
}), is = de((g) => {
  le(), ce(), ue(), Object.defineProperty(g, "__esModule", { value: !0 });
  var o = (Be(), Oe(Ne)), s = xt(), a = Gi(), l, e, r, n = !1;
  function t() {
    let b = new s.Transform();
    return b._write = (f, y, m) => {
      l.sendSocketMessage({ data: f.buffer, success() {
        m();
      }, fail() {
        m(new Error());
      } });
    }, b._flush = (f) => {
      l.closeSocket({ success() {
        f();
      } });
    }, b;
  }
  function i(b) {
    b.hostname || (b.hostname = "localhost"), b.path || (b.path = "/"), b.wsOptions || (b.wsOptions = {});
  }
  function u(b, f) {
    let y = b.protocol === "alis" ? "wss" : "ws", m = `${y}://${b.hostname}${b.path}`;
    return b.port && b.port !== 80 && b.port !== 443 && (m = `${y}://${b.hostname}:${b.port}${b.path}`), typeof b.transformWsUrl == "function" && (m = b.transformWsUrl(m, b, f)), m;
  }
  function d() {
    n || (n = !0, l.onSocketOpen(() => {
      r.socketReady();
    }), l.onSocketMessage((b) => {
      if (typeof b.data == "string") {
        let f = o.Buffer.from(b.data, "base64");
        e.push(f);
      } else {
        let f = new FileReader();
        f.addEventListener("load", () => {
          if (f.result instanceof ArrayBuffer) {
            e.push(o.Buffer.from(f.result));
            return;
          }
          e.push(o.Buffer.from(f.result, "utf-8"));
        }), f.readAsArrayBuffer(b.data);
      }
    }), l.onSocketClose(() => {
      r.end(), r.destroy();
    }), l.onSocketError((b) => {
      r.destroy(b);
    }));
  }
  var p = (b, f) => {
    if (f.hostname = f.hostname || f.host, !f.hostname) throw new Error("Could not determine host. Specify host manually.");
    let y = f.protocolId === "MQIsdp" && f.protocolVersion === 3 ? "mqttv3.1" : "mqtt";
    i(f);
    let m = u(f, b);
    return l = f.my, l.connectSocket({ url: m, protocols: y }), e = t(), r = new a.BufferedDuplex(f, e, l), d(), r;
  };
  g.default = p;
}), Ku = de((g) => {
  le(), ce(), ue();
  var o = g && g.__importDefault || function(d) {
    return d && d.__esModule ? d : { default: d };
  };
  Object.defineProperty(g, "__esModule", { value: !0 }), g.connectAsync = u;
  var s = o(at()), a = o((zu(), Oe(fa))), l = o(Kn()), e = o(Cr());
  typeof Re?.nextTick != "function" && (Re.nextTick = setImmediate);
  var r = (0, s.default)("mqttjs"), n = null;
  function t(d) {
    let p;
    if (d.auth) if (p = d.auth.match(/^(.+):(.+)$/), p) {
      let [, b, f] = p;
      d.username = b, d.password = f;
    } else d.username = d.auth;
  }
  function i(d, p) {
    if (r("connecting to an MQTT broker..."), typeof d == "object" && !p && (p = d, d = ""), p = p || {}, d && typeof d == "string") {
      let y = a.default.parse(d, !0), m = {};
      if (y.port != null && (m.port = Number(y.port)), m.host = y.hostname, m.query = y.query, m.auth = y.auth, m.protocol = y.protocol, m.path = y.path, p = { ...m, ...p }, !p.protocol) throw new Error("Missing protocol");
      p.protocol = p.protocol.replace(/:$/, "");
    }
    if (p.unixSocket = p.unixSocket || p.protocol?.includes("+unix"), p.unixSocket ? p.protocol = p.protocol.replace("+unix", "") : !p.protocol?.startsWith("ws") && !p.protocol?.startsWith("wx") && delete p.path, t(p), p.query && typeof p.query.clientId == "string" && (p.clientId = p.query.clientId), e.default || p.unixSocket ? p.socksProxy = void 0 : p.socksProxy === void 0 && typeof Re < "u" && (p.socksProxy = Re.env.MQTTJS_SOCKS_PROXY), p.cert && p.key) if (p.protocol) {
      if (["mqtts", "wss", "wxs", "alis"].indexOf(p.protocol) === -1) switch (p.protocol) {
        case "mqtt":
          p.protocol = "mqtts";
          break;
        case "ws":
          p.protocol = "wss";
          break;
        case "wx":
          p.protocol = "wxs";
          break;
        case "ali":
          p.protocol = "alis";
          break;
        default:
          throw new Error(`Unknown protocol for secure connection: "${p.protocol}"!`);
      }
    } else throw new Error("Missing secure protocol key");
    if (n || (n = {}, !e.default && !p.forceNativeWebSocket ? (n.ws = Zt().streamBuilder, n.wss = Zt().streamBuilder, n.mqtt = ts().default, n.tcp = ts().default, n.ssl = rs().default, n.tls = n.ssl, n.mqtts = rs().default) : (n.ws = Zt().browserStreamBuilder, n.wss = Zt().browserStreamBuilder, n.wx = ns().default, n.wxs = ns().default, n.ali = is().default, n.alis = is().default)), !n[p.protocol]) {
      let y = ["mqtts", "wss"].indexOf(p.protocol) !== -1;
      p.protocol = ["mqtt", "mqtts", "ws", "wss", "wx", "wxs", "ali", "alis"].filter((m, S) => y && S % 2 === 0 ? !1 : typeof n[m] == "function")[0];
    }
    if (p.clean === !1 && !p.clientId) throw new Error("Missing clientId for unclean clients");
    p.protocol && (p.defaultProtocol = p.protocol);
    function b(y) {
      return p.servers && ((!y._reconnectCount || y._reconnectCount === p.servers.length) && (y._reconnectCount = 0), p.host = p.servers[y._reconnectCount].host, p.port = p.servers[y._reconnectCount].port, p.protocol = p.servers[y._reconnectCount].protocol ? p.servers[y._reconnectCount].protocol : p.defaultProtocol, p.hostname = p.host, y._reconnectCount++), r("calling streambuilder for", p.protocol), n[p.protocol](y, p);
    }
    let f = new l.default(b, p);
    return f.on("error", () => {
    }), f;
  }
  function u(d, p, b = !0) {
    return new Promise((f, y) => {
      let m = i(d, p), S = { connect: (_) => {
        h(), f(m);
      }, end: () => {
        h(), f(m);
      }, error: (_) => {
        h(), m.end(), y(_);
      } };
      b === !1 && (S.close = () => {
        S.error(new Error("Couldn't connect to server"));
      });
      function h() {
        Object.keys(S).forEach((_) => {
          m.off(_, S[_]);
        });
      }
      Object.keys(S).forEach((_) => {
        m.on(_, S[_]);
      });
    });
  }
  g.default = i;
}), os = de((g) => {
  le(), ce(), ue();
  var o = g && g.__createBinding || (Object.create ? function(b, f, y, m) {
    m === void 0 && (m = y);
    var S = Object.getOwnPropertyDescriptor(f, y);
    (!S || ("get" in S ? !f.__esModule : S.writable || S.configurable)) && (S = { enumerable: !0, get: function() {
      return f[y];
    } }), Object.defineProperty(b, m, S);
  } : function(b, f, y, m) {
    m === void 0 && (m = y), b[m] = f[y];
  }), s = g && g.__setModuleDefault || (Object.create ? function(b, f) {
    Object.defineProperty(b, "default", { enumerable: !0, value: f });
  } : function(b, f) {
    b.default = f;
  }), a = g && g.__importStar || /* @__PURE__ */ (function() {
    var b = function(f) {
      return b = Object.getOwnPropertyNames || function(y) {
        var m = [];
        for (var S in y) Object.prototype.hasOwnProperty.call(y, S) && (m[m.length] = S);
        return m;
      }, b(f);
    };
    return function(f) {
      if (f && f.__esModule) return f;
      var y = {};
      if (f != null) for (var m = b(f), S = 0; S < m.length; S++) m[S] !== "default" && o(y, f, m[S]);
      return s(y, f), y;
    };
  })(), l = g && g.__exportStar || function(b, f) {
    for (var y in b) y !== "default" && !Object.prototype.hasOwnProperty.call(f, y) && o(f, b, y);
  }, e = g && g.__importDefault || function(b) {
    return b && b.__esModule ? b : { default: b };
  };
  Object.defineProperty(g, "__esModule", { value: !0 }), g.ReasonCodes = g.KeepaliveManager = g.UniqueMessageIdProvider = g.DefaultMessageIdProvider = g.Store = g.MqttClient = g.connectAsync = g.connect = g.Client = void 0;
  var r = e(Kn());
  g.MqttClient = r.default;
  var n = e(Xs());
  g.DefaultMessageIdProvider = n.default;
  var t = e(ou());
  g.UniqueMessageIdProvider = t.default;
  var i = e(Ns());
  g.Store = i.default;
  var u = a(Ku());
  g.connect = u.default, Object.defineProperty(g, "connectAsync", { enumerable: !0, get: function() {
    return u.connectAsync;
  } });
  var d = e(oa());
  g.KeepaliveManager = d.default, g.Client = r.default, l(Kn(), g), l(jt(), g), l(js(), g);
  var p = Or();
  Object.defineProperty(g, "ReasonCodes", { enumerable: !0, get: function() {
    return p.ReasonCodes;
  } });
}), Gu = de((g) => {
  le(), ce(), ue();
  var o = g && g.__createBinding || (Object.create ? function(r, n, t, i) {
    i === void 0 && (i = t);
    var u = Object.getOwnPropertyDescriptor(n, t);
    (!u || ("get" in u ? !n.__esModule : u.writable || u.configurable)) && (u = { enumerable: !0, get: function() {
      return n[t];
    } }), Object.defineProperty(r, i, u);
  } : function(r, n, t, i) {
    i === void 0 && (i = t), r[i] = n[t];
  }), s = g && g.__setModuleDefault || (Object.create ? function(r, n) {
    Object.defineProperty(r, "default", { enumerable: !0, value: n });
  } : function(r, n) {
    r.default = n;
  }), a = g && g.__importStar || /* @__PURE__ */ (function() {
    var r = function(n) {
      return r = Object.getOwnPropertyNames || function(t) {
        var i = [];
        for (var u in t) Object.prototype.hasOwnProperty.call(t, u) && (i[i.length] = u);
        return i;
      }, r(n);
    };
    return function(n) {
      if (n && n.__esModule) return n;
      var t = {};
      if (n != null) for (var i = r(n), u = 0; u < i.length; u++) i[u] !== "default" && o(t, n, i[u]);
      return s(t, n), t;
    };
  })(), l = g && g.__exportStar || function(r, n) {
    for (var t in r) t !== "default" && !Object.prototype.hasOwnProperty.call(n, t) && o(n, r, t);
  };
  Object.defineProperty(g, "__esModule", { value: !0 });
  var e = a(os());
  g.default = e, l(os(), g);
});
const Qu = Gu();
class Yu {
  /**
   * Transform Roboflow prediction payload to array of ProviderRegionData
   */
  transform(o) {
    const s = o.predictions ?? [], a = [];
    console.log("[RoboflowAdapter] transform called with", s.length, "predictions");
    for (const l of s) {
      const e = this.transformPrediction(l, o);
      e && a.push(e);
    }
    return console.log("[RoboflowAdapter] transform returning", a.length, "regions"), a;
  }
  /**
   * Transform a single Roboflow prediction to ProviderRegionData
   */
  transformPrediction(o, s) {
    const a = o.detection_id ?? `rf-${o.class_id}-${o.tracker_id ?? Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
    console.log("[RoboflowAdapter] Prediction fields:", {
      has_class: "class" in o,
      has_class_name: "class_name" in o,
      class: o.class,
      class_name: o.class_name,
      class_id: o.class_id,
      prediction_keys: Object.keys(o)
    });
    let l = o.class ?? o.class_name;
    console.log("[RoboflowAdapter] After first extraction:", {
      className: l,
      classNameType: typeof l
    }), !l && s.class_names && Array.isArray(s.class_names) && (l = s.class_names[o.class_id]), (!l || typeof l != "string") && (l = `class_${o.class_id ?? 0}`), !o.class && !o.class_name && console.log("[RoboflowAdapter] Using fallback class name:", {
      class_id: o.class_id,
      generated_className: l,
      has_class: !!o.class,
      has_class_name: !!o.class_name
    }), (!l || typeof l != "string") && (console.error("[RoboflowAdapter] Failed to generate class name!", {
      prediction: o,
      payload_keys: Object.keys(s)
    }), l = "unknown");
    const e = String(l || `class_${o.class_id ?? 0}`);
    (!e || e === "undefined" || e === "null") && console.error("[RoboflowAdapter] className is invalid right before metadata creation!", {
      original_className: l,
      finalClassName: e,
      class_id: o.class_id,
      prediction_keys: Object.keys(o)
    });
    const r = {
      semanticClass: e || `class_${o.class_id ?? 0}`,
      // Double-check fallback
      semanticLayer: "inference",
      classId: o.class_id,
      confidence: o.confidence,
      trackerId: o.tracker_id,
      detectionId: o.detection_id,
      frameId: s.inference_metadata?.frame_id,
      sourceId: s.inference_metadata?.source_id,
      inferenceTime: s.inference_metadata?.emission_time
    };
    if ((!r.semanticClass || typeof r.semanticClass != "string") && (r.semanticClass = `class_${o.class_id ?? 0}`), (!r.semanticClass || r.semanticClass === "undefined" || r.semanticClass === "null") && (console.error("[RoboflowAdapter] CRITICAL: metadata.semanticClass is invalid!", {
      finalClassName: e,
      finalClassNameType: typeof e,
      metadata_semanticClass: r.semanticClass,
      metadata_semanticClassType: typeof r.semanticClass,
      prediction: {
        class_id: o.class_id,
        class: o.class,
        class_name: o.class_name,
        has_class: !!o.class,
        has_class_name: !!o.class_name
      }
    }), r.semanticClass = `class_${o.class_id ?? 0}`), console.log("[RoboflowAdapter] Created metadata:", {
      semanticClass: r.semanticClass,
      semanticClassType: typeof r.semanticClass,
      classId: r.classId,
      finalClassName: e
    }), o.points && o.points.length >= 3)
      return {
        id: a,
        type: "polygon",
        points: o.points.map((t) => ({ x: t.x, y: t.y })),
        label: l,
        confidence: o.confidence,
        metadata: r
      };
    const n = {
      x: o.x - o.width / 2,
      y: o.y - o.height / 2,
      width: o.width,
      height: o.height
    };
    return {
      id: a,
      type: "rect",
      bounds: n,
      label: l,
      confidence: o.confidence,
      metadata: r
    };
  }
  /**
   * Filter predictions by class
   */
  filterByClass(o, s) {
    return {
      ...o,
      predictions: o.predictions.filter((a) => {
        const l = a.class ?? a.class_name ?? "";
        return s.includes(l);
      })
    };
  }
  /**
   * Filter predictions by confidence threshold
   */
  filterByConfidence(o, s) {
    return {
      ...o,
      predictions: o.predictions.filter((a) => a.confidence >= s)
    };
  }
}
class ec extends Ni {
  client = null;
  adapter;
  lastEmitTime = 0;
  messageCount = 0;
  constructor(o) {
    super(o), this.adapter = new Yu();
  }
  async start() {
    if (this.state === "active" || this.state === "connecting") {
      console.warn("MqttProvider already running or connecting");
      return;
    }
    this.setState("connecting");
    try {
      await this.connect(), this.setState("active");
    } catch (o) {
      await this.handleError(o);
    }
  }
  async stop() {
    this.disconnect(), this.setState("idle"), this.messageCount = 0;
  }
  async pause() {
    this.setState("paused");
  }
  async resume() {
    if (this.state !== "paused") {
      console.warn("Cannot resume: provider not paused");
      return;
    }
    this.setState("active");
  }
  /**
   * MQTT Connection
   */
  async connect() {
    return new Promise((o, s) => {
      const { brokerUrl: a, mqttOptions: l } = this.config, e = {
        clientId: `lens-app-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        clean: !0,
        reconnectPeriod: this.config.retry?.enabled ? this.config.retry.backoffMs ?? 1e3 : 0,
        connectTimeout: 1e4,
        ...l
      };
      this.client = Qu.connect(a, e), this.client.on("connect", () => {
        console.log(`MqttProvider: Connected to ${a}`), this.subscribe(), o();
      }), this.client.on("message", (r, n) => {
        this.handleMessage(r, n);
      }), this.client.on("error", (r) => {
        console.error("MqttProvider: Connection error", r), this.state === "connecting" ? s(r) : this.handleError(r);
      }), this.client.on("close", () => {
        console.log("MqttProvider: Connection closed"), this.state === "active" && this.handleError(new Error("MQTT connection lost"));
      }), this.client.on("reconnect", () => {
        console.log("MqttProvider: Attempting reconnection..."), this.emit("reconnecting", { attempt: 1, maxAttempts: this.config.retry?.maxAttempts ?? 3 });
      }), setTimeout(() => {
        this.state === "connecting" && s(new Error("MQTT connection timeout"));
      }, 1e4);
    });
  }
  subscribe() {
    if (!this.client) return;
    const o = this.config.topic ?? "inference/predictions", s = this.config.qos ?? 0;
    this.client.subscribe(o, { qos: s }, (a) => {
      a ? console.error(`MqttProvider: Failed to subscribe to ${o}`, a) : console.log(`MqttProvider: Subscribed to ${o} (QoS ${s})`);
    });
  }
  disconnect() {
    this.client && (this.client.end(!0), this.client = null);
  }
  /**
   * Message Handling
   */
  handleMessage(o, s) {
    if (this.state !== "active")
      return;
    const a = this.config.throttleMs ?? 33, l = Date.now();
    if (!(l - this.lastEmitTime < a)) {
      this.lastEmitTime = l, this.messageCount++;
      try {
        const e = JSON.parse(s.toString());
        console.log("[MqttProvider] Received payload:", {
          predictions_count: e.predictions?.length ?? 0,
          first_prediction: e.predictions?.[0] ? {
            has_class: "class" in e.predictions[0],
            has_class_name: "class_name" in e.predictions[0],
            class: e.predictions[0].class,
            class_name: e.predictions[0].class_name,
            class_id: e.predictions[0].class_id
          } : null
        });
        const r = this.adapter.transform(e);
        if (console.log("[MqttProvider] Adapter returned", r.length, "regions"), r.length > 0 && console.log("[MqttProvider] First region metadata:", {
          hasMetadata: !!r[0].metadata,
          semanticClass: r[0].metadata?.semanticClass,
          classId: r[0].metadata?.classId
        }), r.length === 0)
          return;
        const n = {
          id: `mqtt-${this.messageCount}-${e.inference_metadata?.frame_id ?? l}`,
          timestamp: l,
          // Use current time for live data - sync manager will calibrate
          confidence: this.calculateAverageConfidence(e),
          data: { regions: r }
        };
        this.emit("data", n);
      } catch (e) {
        console.error("MqttProvider: Failed to parse message", e);
      }
    }
  }
  // Note: extractTimestamp removed - using Date.now() for live data
  // The TimeSyncManager will auto-calibrate the offset
  /**
   * Calculate average confidence across all predictions
   */
  calculateAverageConfidence(o) {
    const s = o.predictions ?? [];
    return s.length === 0 ? 0 : s.reduce((l, e) => l + (e.confidence ?? 0), 0) / s.length;
  }
  /**
   * Get message count for stats
   */
  getMessageCount() {
    return this.messageCount;
  }
}
function tc(g, o) {
  const [s, a] = Ft(null), [l, e] = Ft(null), [r, n] = Ft([]), [t, i] = Ft(0), [u, d] = Ft(0), p = La(null);
  Ua(() => {
    if (!o.videoRef.current)
      return;
    const m = new Fa({
      videoRef: o.videoRef,
      maxLatencyMs: o.maxLatencyMs ?? 500,
      timeOffset: o.timeOffset ?? 0
    });
    e(m);
    const S = new Wa(g, {
      timeSyncManager: m,
      mergeStrategy: o.mergeStrategy ?? "priority",
      maxLatencyMs: o.maxLatencyMs ?? 500
    });
    return a(S), p.current = setInterval(() => {
      i(S.getActiveProvidersCount()), d(S.getRegionCount());
    }, 500), () => {
      p.current && (clearInterval(p.current), p.current = null), S.dispose().catch((h) => {
        console.error("Error disposing orchestrator:", h);
      });
    };
  }, [g, o.videoRef, o.mergeStrategy, o.maxLatencyMs, o.timeOffset]);
  const b = Mr((m) => {
    if (!s) {
      console.warn("Orchestrator not initialized yet");
      return;
    }
    s.registerProvider(m), n(s.getAllProviders());
  }, [s]), f = Mr((m) => {
    s && (s.unregisterProvider(m), n(s.getAllProviders()));
  }, [s]), y = Mr((m) => {
    if (s)
      return s.getProvider(m);
  }, [s]);
  return {
    orchestrator: s,
    providers: r,
    registerProvider: b,
    unregisterProvider: f,
    getProvider: y,
    timeSyncManager: l,
    activeProvidersCount: t,
    regionCount: u
  };
}
export {
  Wa as DataOrchestrator,
  Xu as MockProvider,
  ec as MqttProvider,
  Ni as Provider,
  Da as RegionDataAdapter,
  Yu as RoboflowAdapter,
  Fa as TimeSyncManager,
  Zu as WebSocketProvider,
  tc as useDataOrchestrator
};
