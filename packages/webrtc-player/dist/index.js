import { jsxs as c, jsx as t, Fragment as M } from "react/jsx-runtime";
import { useRef as S, useState as F, useCallback as P, useEffect as L } from "react";
const A = ({
  url: E,
  autoPlay: d = !1,
  onError: s,
  onConnected: N,
  onDisconnected: v,
  onPlay: C,
  onPause: R,
  onFullscreenChange: w
}) => {
  const n = S(null), m = S(null), o = S(null), [y, f] = F(!1), [b, l] = F(!1), [a, g] = F(!1), [h, i] = F(null), p = P(async () => {
    const e = m.current;
    if (e)
      try {
        e.requestFullscreen ? await e.requestFullscreen() : e.webkitRequestFullscreen ? await e.webkitRequestFullscreen() : e.mozRequestFullScreen ? await e.mozRequestFullScreen() : e.msRequestFullscreen && await e.msRequestFullscreen();
      } catch (r) {
        console.error("Error entering fullscreen:", r), s?.("Error al entrar en pantalla completa");
      }
  }, [s]), x = P(async () => {
    try {
      document.exitFullscreen ? await document.exitFullscreen() : document.webkitExitFullscreen ? await document.webkitExitFullscreen() : document.mozCancelFullScreen ? await document.mozCancelFullScreen() : document.msExitFullscreen && await document.msExitFullscreen();
    } catch (e) {
      console.error("Error exiting fullscreen:", e);
    }
  }, []), D = P(async () => {
    a ? await x() : await p();
  }, [a, x, p]);
  L(() => {
    const e = () => {
      const u = (document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement) === m.current;
      g(u), w?.(u);
    };
    return document.addEventListener("fullscreenchange", e), document.addEventListener("webkitfullscreenchange", e), document.addEventListener("mozfullscreenchange", e), document.addEventListener("MSFullscreenChange", e), () => {
      document.removeEventListener("fullscreenchange", e), document.removeEventListener("webkitfullscreenchange", e), document.removeEventListener("mozfullscreenchange", e), document.removeEventListener("MSFullscreenChange", e);
    };
  }, [w]);
  const q = async () => {
    try {
      i(null);
      const e = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
      });
      o.current = e, e.addTransceiver("video", { direction: "recvonly" }), e.addTransceiver("audio", { direction: "recvonly" }), e.ontrack = (j) => {
        n.current && j.streams[0] && (n.current.srcObject = j.streams[0], f(!0), N?.(), d && n.current.play().catch((W) => {
          console.error("Error playing video:", W);
          const I = "No se pudo reproducir el video automáticamente";
          i(I), s?.(I);
        }));
      }, e.onconnectionstatechange = () => {
        console.log("Connection state:", e.connectionState), (e.connectionState === "disconnected" || e.connectionState === "failed") && (f(!1), l(!1), v?.());
      };
      const r = await e.createOffer();
      await e.setLocalDescription(r);
      const u = await fetch(E, {
        method: "POST",
        headers: {
          "Content-Type": "application/sdp"
        },
        body: r.sdp
      });
      if (!u.ok)
        throw new Error(`Error al conectar con go2rtc: ${u.status}`);
      const $ = await u.text();
      await e.setRemoteDescription({
        type: "answer",
        sdp: $
      });
    } catch (e) {
      console.error("Error connecting to WebRTC:", e);
      const r = e instanceof Error ? e.message : "Error desconocido";
      i(r), s?.(r), k();
    }
  }, k = () => {
    o.current && (o.current.close(), o.current = null), n.current && (n.current.srcObject = null), f(!1), l(!1), v?.();
  }, T = async () => {
    if (y || await q(), n.current)
      try {
        await n.current.play(), l(!0), C?.();
      } catch (e) {
        console.error("Error playing video:", e);
        const r = "Error al reproducir el video";
        i(r), s?.(r);
      }
  }, z = () => {
    n.current && (n.current.pause(), l(!1), R?.());
  }, O = () => {
    b ? z() : T();
  };
  return L(() => () => {
    k();
  }, []), L(() => {
    d && q();
  }, [d]), {
    videoRef: n,
    containerRef: m,
    isConnected: y,
    isPlaying: b,
    isFullscreen: a,
    error: h,
    play: T,
    pause: z,
    togglePlay: O,
    disconnect: k,
    requestFullscreen: p,
    exitFullscreen: x,
    toggleFullscreen: D
  };
}, H = ({
  url: E,
  autoPlay: d = !1,
  className: s = "",
  objectFit: N = "contain",
  showControls: v = !0,
  fullscreenEnabled: C = !0,
  onError: R,
  onConnected: w,
  onDisconnected: n,
  onPlay: m,
  onPause: o,
  onFullscreenChange: y
}) => {
  const {
    videoRef: f,
    containerRef: b,
    isConnected: l,
    isPlaying: a,
    isFullscreen: g,
    error: h,
    togglePlay: i,
    disconnect: p,
    toggleFullscreen: x
  } = A({
    url: E,
    autoPlay: d,
    onError: R,
    onConnected: w,
    onDisconnected: n,
    onPlay: m,
    onPause: o,
    onFullscreenChange: y
  });
  return /* @__PURE__ */ c("div", { ref: b, className: `flex flex-col gap-4 ${s}`, children: [
    /* @__PURE__ */ c("div", { className: "relative bg-black rounded-lg overflow-hidden shadow-xl", children: [
      /* @__PURE__ */ t(
        "video",
        {
          ref: f,
          className: "w-full aspect-video",
          style: { objectFit: N },
          playsInline: !0,
          muted: !0
        }
      ),
      !l && !h && /* @__PURE__ */ t("div", { className: "absolute inset-0 flex items-center justify-center bg-gray-900 bg-opacity-75", children: /* @__PURE__ */ t("p", { className: "text-white text-lg", children: "Listo para conectar" }) }),
      h && /* @__PURE__ */ t("div", { className: "absolute inset-0 flex items-center justify-center bg-red-900 bg-opacity-75", children: /* @__PURE__ */ c("div", { className: "text-center px-4", children: [
        /* @__PURE__ */ t("p", { className: "text-white text-lg font-semibold mb-2", children: "Error" }),
        /* @__PURE__ */ t("p", { className: "text-white text-sm", children: h })
      ] }) })
    ] }),
    v && /* @__PURE__ */ c(M, { children: [
      /* @__PURE__ */ c("div", { className: "flex gap-3", children: [
        /* @__PURE__ */ t(
          "button",
          {
            onClick: i,
            className: "flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200 shadow-md",
            children: a ? "Pausar" : "Reproducir"
          }
        ),
        C && /* @__PURE__ */ t(
          "button",
          {
            onClick: x,
            className: "bg-gray-600 hover:bg-gray-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200 shadow-md",
            title: g ? "Salir de pantalla completa" : "Pantalla completa",
            children: "⛶"
          }
        ),
        l && /* @__PURE__ */ t(
          "button",
          {
            onClick: p,
            className: "bg-red-600 hover:bg-red-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200 shadow-md",
            children: "Desconectar"
          }
        )
      ] }),
      /* @__PURE__ */ c("div", { className: "flex items-center gap-2 text-sm", children: [
        /* @__PURE__ */ c("div", { className: "flex items-center gap-2", children: [
          /* @__PURE__ */ t("div", { className: `w-3 h-3 rounded-full ${l ? "bg-green-500" : "bg-gray-400"}` }),
          /* @__PURE__ */ t("span", { className: "text-gray-700 dark:text-gray-300", children: l ? "Conectado" : "Desconectado" })
        ] }),
        /* @__PURE__ */ t("div", { className: "mx-2 text-gray-400", children: "•" }),
        /* @__PURE__ */ c("div", { className: "flex items-center gap-2", children: [
          /* @__PURE__ */ t("div", { className: `w-3 h-3 rounded-full ${a ? "bg-blue-500" : "bg-gray-400"}` }),
          /* @__PURE__ */ t("span", { className: "text-gray-700 dark:text-gray-300", children: a ? "Reproduciendo" : "Pausado" })
        ] }),
        g && /* @__PURE__ */ c(M, { children: [
          /* @__PURE__ */ t("div", { className: "mx-2 text-gray-400", children: "•" }),
          /* @__PURE__ */ c("div", { className: "flex items-center gap-2", children: [
            /* @__PURE__ */ t("div", { className: "w-3 h-3 rounded-full bg-purple-500" }),
            /* @__PURE__ */ t("span", { className: "text-gray-700 dark:text-gray-300", children: "Pantalla completa" })
          ] })
        ] })
      ] })
    ] })
  ] });
};
export {
  H as WebRTCPlayer,
  A as useWebRTC
};
