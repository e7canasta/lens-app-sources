# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Lens App** is a spatial computing interface for low-latency WebRTC video streams (go2rtc). Inspired by visionOS/Snapchat Lens/Google Lens, it provides a fullscreen immersive video experience with overlay controls that auto-hide during playback.

This is part of the `rtc-player` monorepo located at `/home/visiona/Tmp/WebRTC/rtc-player/`.

## Commands

### Development
```bash
npm run dev          # Start Vite dev server with HMR (--host for network access)
npm run build        # TypeScript compilation (tsc -b) + Vite production build
npm run lint         # Run ESLint on codebase
npm run preview      # Preview production build locally
```

### Monorepo Context
The lens-app is a workspace package. From the monorepo root:
```bash
npm run dev          # Runs demo-app (default)
npm run dev:lib      # Develops @webrtc-player/core library
```

## Architecture

### Package Dependencies

- **@webrtc-player/core** (`file:../webrtc-player`): WebRTC video playback
  - `useWebRTC` hook: RTCPeerConnection lifecycle, SDP offer/answer exchange with go2rtc
  - Returns refs (`videoRef`, `containerRef`), state (`isConnected`, `isPlaying`, `isFullscreen`, `error`), controls (`play()`, `pause()`, `disconnect()`, `toggleFullscreen()`)
  - Auto-cleanup on unmount

- **@webrtc-player/lens-control** (`file:../lens-control`): Multi-channel control system
  - `useLensControl` hook: Control channel integration (MQTT/WebSocket)
  - `ControlChannel`: Core channel class with command/agent handlers
  - `MqttTransport`: MQTT over WebSocket transport (Mosquitto)
  - Event Sourcing pattern: all actions (UI or remote) are commands
  - Channels: control, agent, data, events, state

- **@webrtc-player/region-primitives** (`file:../region-primitives`): Headless region rendering
  - `RegionEngine`: Headless state management (CRUD operations, event emission)
  - `SVGAdapter`: SVG-based rendering with CSS backdrop-filter support
  - `WebGLAdapter`: GPU-accelerated blur/grayscale/pixelate (60fps @ 1080p)
  - `CanvasWorkerAdapter`: CPU fallback with Web Worker (15-20fps)
  - `CoordinateTransform`: Frame space ↔ Display space coordinate mapping (handles object-fit)
  - Supports rect, circle, polygon regions with composable effects (blur, grayscale, pixelate, stroke, fill, highlight, color-splash)

- **@webrtc-player/data-providers** (`file:../data-providers`): Provider orchestration
  - `DataOrchestrator`: Coordinates multiple providers, feeds RegionEngine
  - `Provider` base class: Abstract lifecycle (start/stop/pause/resume), event emission, auto-reconnect
  - `MockProvider`: Animated mock regions for testing/demo
  - `WebSocketProvider`: Real-time WebSocket client (auth, heartbeat, throttling)
  - `TimeSyncManager`: Video-data timestamp synchronization
  - `RegionDataAdapter`: Transform provider data → Region objects

### Data Flow Architecture

```
External Source (WebSocket/Mock)
  ↓ emit('data', ProviderDataPoint)
DataOrchestrator
  ↓ TimeSyncManager.isInSync() → validate latency
  ↓ RegionDataAdapter.transform() → Region[]
  ↓ engine.addBatch(regions)
RegionEngine
  ↓ scheduleRender() → emit('render')
SVGAdapter + Dual-Video Renderer
  ↓ Update clip-path, render overlays
DOM (Grayscale video + Color overlay)
```

### WebRTC Connection Flow

1. App uses `useWebRTC({ url: '/api/webrtc?src=live.4', autoPlay: true })`
2. Hook creates RTCPeerConnection with recvonly transceivers
3. Sends SDP offer to go2rtc server via HTTP POST
4. Receives SDP answer and establishes connection
5. Incoming tracks are attached to video element via `pc.ontrack`

### Color Splash Rendering

**Dual-Video Layer Architecture:**
1. **Base video**: Grayscale (CSS filter: `grayscale(1)`)
2. **Color overlay video**: Same stream, clipped to ROI regions via SVG clip-path
3. **SVG overlay**: Region borders, labels (optional)

**How it works:**
- RegionEngine emits 'render' event with regions array
- Rebuild SVG `<clipPath>` with transformed coordinates (frame → display)
- Apply `clip-path: url(#regions)` to color overlay video
- Result: Video in grayscale EXCEPT inside regions (original color)

**Performance:** GPU-accelerated (CSS filter + clip-path on compositor), 60fps @ <100 regions

### Development Server Proxy

Vite proxies `/api/*` requests to `http://127.0.0.1:1984` (go2rtc server). See `vite.config.ts`.

**Important:** The go2rtc server must be running on port 1984 for the app to connect.

### Control Channel System

**Architecture:** Event Sourcing / Command Bus pattern where all actions flow through commands.

```
┌─────────────────────────────────────────────────────────┐
│                    MQTT Broker                          │
│              (Mosquitto WebSocket :9001)                │
├─────────────────────────────────────────────────────────┤
│  lens/control   ←→  Control commands (bidirectional)   │
│  lens/agent     ←   Agent text messages (subscribe)    │
│  lens/data      ←   Region/detection data (subscribe)  │
└─────────────────────────────────────────────────────────┘
                         ↕
┌─────────────────────────────────────────────────────────┐
│              useLensControl Hook                        │
│  - publish(type, payload)                              │
│  - registerHandler(type, handler)                      │
│  - registerAgentHandler(type, handler)                 │
│  - state, isConnected                                  │
└─────────────────────────────────────────────────────────┘
```

**Local-First:** Disabled by default, works completely offline.

**Enable remote control:**
1. Settings → Control Channel → Enable Remote Control
2. URL auto-detected from hostname (e.g., `ws://192.168.1.100:9001`)
3. Or set custom URL for different broker

**Command types:**
- `set_stream`, `set_effect`, `set_config`: Configuration
- `fullscreen`, `navigate`, `reload`: Navigation
- `ping`, `pong`, `ack`: Heartbeat/acknowledgment

**Testing with Mosquitto:**
```bash
# Send agent message
mosquitto_pub -h 192.168.1.100 -p 1883 -t "lens/agent" -m '{"channel":"agent","payload":{"type":"text","payload":{"content":"Hello from AI!","dismissAfterMs":5000},"timestamp":1706123456789},"timestamp":1706123456789}'

# Send control command
mosquitto_pub -h 192.168.1.100 -p 1883 -t "lens/control" -m '{"channel":"control","payload":{"id":"cmd_1","type":"fullscreen","payload":{"enter":true},"source":"remote","timestamp":1706123456789},"timestamp":1706123456789}'
```

### Agent Prompter (Agentic UX)

**Component:** `AgentPrompter` - visionOS Liquid Glass overlay for AI text.

```
┌─────────────────────────────────────────────────────────┐
│                    VIDEO STREAM                         │
│                                                         │
│   ┌─────────────────────────────────────────────────┐   │
│   │  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │   │
│   │  The system detected 3 persons in the area.▌  │   │
│   └─────────────────────────────────────────────────┘   │
│            ^ Liquid Glass (blur 40px)                   │
└─────────────────────────────────────────────────────────┘
```

**Features:**
- Glassmorphism: `backdrop-filter: blur(40px) saturate(180%)`
- Streaming text: `text_delta` → `text_done` with cursor animation
- Thinking indicator: Animated dots `• • •`
- Auto-dismiss: `dismissAfterMs` parameter
- Positions: `bottom` (default), `top`, `center`

**Z-index hierarchy:**
| Layer | Z-Index |
|-------|---------|
| Video/Regions | 1 |
| Agent Prompter | 20 |
| HUD Controls | 35 |

**Enable/disable:** Settings → Agent → Agent Prompter

### Provider System

**Current Providers:**
- **MockProvider**: Auto-starts, generates 5 animated regions (rects, circles, polygons) @ 100ms interval (10Hz)
  - Configured in `App.tsx:58-94`
  - Priority: 1 (lowest)
  - Useful for testing without backend

- **WebSocketProvider** (commented out by default):
  - URL: `ws://localhost:8080/detections`
  - Features: auth tokens, heartbeat (30s ping/pong), throttling (30fps), auto-reconnect (5 attempts, exponential backoff)
  - Priority: 10 (highest - overrides MockProvider when active)
  - Uncomment lines 78-93 in App.tsx to activate

**Expected WebSocket Protocol:**
```json
{
  "timestamp": 1234567890,
  "regions": [
    {
      "id": "region-1",
      "type": "polygon",
      "points": [{"x": 100, "y": 200}, {"x": 300, "y": 200}, ...],
      "label": "Person",
      "confidence": 0.95,
      "color": "rgba(255, 0, 255, 0.7)"
    }
  ]
}
```
**Coordinates:** Frame space (1920x1080 video resolution), NOT display pixels

### UI Design Principles

**Immersive-First Philosophy** (from PRODUCT_VISION.md):
- Fullscreen video is the primary experience
- UI overlay is transparent, ephemeral, non-obstructive
- Controls auto-hide after 3 seconds of inactivity
- Touch/click reveals controls temporarily
- No visual clutter - information appears only when needed

**Headless Architecture:**
- Rendering (Lens) only draws primitives (future: SVG, Canvas overlays)
- Logic (Provider) comes from external sources (future: WebSocket inference data)
- Current implementation: basic video player, future: augmented overlays with ROI markers

### File Structure

```
src/
├── main.tsx                    # Router setup, pages (LensPage, SettingsPage)
├── index.css                   # Global styles (Tailwind + custom CSS)
├── env.d.ts                    # Vite environment type definitions
├── components/
│   ├── layout/
│   │   └── Shell.tsx           # Root layout with back navigation
│   ├── lens/
│   │   └── LensViewer.tsx      # Immersive video viewer (WebRTC + regions)
│   └── ui/
│       ├── AgentPrompter.tsx   # AI text overlay (Liquid Glass)
│       ├── GlassButton.tsx     # visionOS-style button
│       ├── GlassPanel.tsx      # Glassmorphism container
│       ├── Ornament.tsx        # Floating pill indicators
│       └── StatusIndicator.tsx # Connection status dot
├── context/
│   └── LensControlContext.tsx  # Control channel provider
└── styles/
    ├── glass.css               # Liquid Glass design tokens
    └── animations.css          # Micro-animations (breathe, pulse, shimmer)
```

**main.tsx Architecture:**
- TanStack Router with routes: `/` (Lens), `/settings`
- Settings persistence in localStorage with reactive updates
- LensControlProvider wraps the app for command system

**LensViewer Architecture:**
- Auto-detect video frame dimensions from first frame
- CoordinateTransform for object-fit handling
- SVGAdapter for grayscale-blur effect
- HUD controls: Settings (top-right), Fullscreen (below)
- Auto-hide after 3s of inactivity

### Styling System

- **Tailwind CSS 4.x**: Utility-first framework (imported via `@import "tailwindcss"`)
- **Custom CSS**: Fullscreen container, video wrapper, overlay gradients, lens-specific classes
- **Design tokens:**
  - Connected: green (#22c55e)
  - Disconnected: red (#ef4444)
  - Connecting: amber (#f59e0b)
  - Primary action: blue (#3b82f6)

### Mobile/Tablet Optimizations

- `overscroll-behavior: none` prevents pull-to-refresh
- `touch-action: manipulation` for responsive touch
- `-webkit-user-select: none` prevents text selection
- `playsInline` on video element for iOS compatibility

## Future Roadmap

Per PRODUCT_VISION.md:

**Phase 2 (Connectivity):**
- WebSocket client for high-frequency data streams (60Hz)
- Time-sync between video and metadata

**Phase 3 (Applets & Composition):**
- Plugin system for downloadable visualization capabilities
- WebGL/WASM filters for client-side computer vision

**Labs Concept:**
- Isolated environments within the app to prototype new visualizations/primitives
- Allows testing without affecting main experience (future: routing for Labs)

## TypeScript Configuration

- **Target:** ES2020
- **Module:** ESNext (bundler resolution)
- **JSX:** react-jsx
- **Strict mode:** Enabled with noUnusedLocals, noUnusedParameters
- **No emit:** Build handled by Vite
- **verbatimModuleSyntax:** True (explicit import type usage)

## Development Notes

### Working with Workspace Packages

All packages are linked via npm workspaces. After changes to dependencies:

```bash
# Build individual packages
npm run build -w @webrtc-player/core
npm run build -w @webrtc-player/region-primitives
npm run build -w @webrtc-player/data-providers
npm run build -w @webrtc-player/lens-app

# Or build all from root
cd /home/visiona/Tmp/WebRTC/rtc-player
npm run build
```

### Adding a New Provider

1. Create provider class extending `Provider<YourConfig>`:
```typescript
import { Provider, ProviderConfig, ProviderDataPoint } from '@webrtc-player/data-providers';

interface MyProviderConfig extends ProviderConfig {
  apiUrl: string;
}

class MyProvider extends Provider<MyProviderConfig> {
  async start() {
    // Connect to source
    this.setState('connecting');
    // ... fetch data ...
    this.emit('data', {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      data: { regions: [...] }
    });
    this.setState('active');
  }

  async stop() { /* cleanup */ this.setState('idle'); }
  async pause() { this.setState('paused'); }
  async resume() { this.setState('active'); }
}
```

2. Register in App.tsx:
```typescript
const myProvider = new MyProvider({
  id: 'my-provider',
  name: 'My Data Source',
  priority: 5,
  autoStart: true,
  apiUrl: 'https://api.example.com'
});

registerProvider(myProvider);
```

### Adding New UI Features

Follow the immersive-first principle:
- Default state: hidden or minimal
- Appear on user interaction
- Auto-hide after inactivity
- Use semi-transparent overlays with backdrop-filter blur
- Maintain touch-friendly sizing (min 44x44pt)

### Video Object-Fit

Currently hardcoded to `object-fit: cover` in index.css:46. The @webrtc-player/core component supports configurable objectFit prop, but lens-app uses CSS override for fullscreen immersion.

**Critical:** CoordinateTransform MUST match the CSS object-fit mode. See App.tsx:123-129.

### Effect Mode Cycling

Button 🎨 cycles through effect modes:

| Mode | Adapter | Description |
|------|---------|-------------|
| `none` | SVG | No effects |
| `color-splash` | SVG | Video grayscale + regions in color |
| `blur` | WebGL | Blur inside regions |
| `blur-inverse` | WebGL | Blur outside regions (privacy) |
| `grayscale-blur` | WebGL | Blur + grayscale outside (focus mode) |
| `svg-backdrop` | SVG | CSS backdrop-filter fallback test |

**Composable Effects (WebGL):**
```typescript
// Focus mode: combines blur + grayscale in single GPU pass
engine.setEffects([{
    type: 'blur',
    blurRadius: 5,
    inverse: true,          // Apply OUTSIDE regions
    grayscale: true,        // Also apply grayscale
    grayscaleInverse: true  // Grayscale OUTSIDE (color inside)
}]);
```

See `handleToggleEffect` in App.tsx for the cycle logic.

### Demo ROI Rectangle

Fixed vertical rectangle (1/5 width, 80% height) added when color splash active:
```typescript
// App.tsx:100-121
engine.add({
  id: 'demo-roi-center',
  type: 'rect',
  bounds: {
    x: (1920 - 1920/5) / 2,  // Centered horizontally
    y: (1080 - 1080*0.8) / 2, // Centered vertically
    width: 1920 / 5,
    height: 1080 * 0.8
  }
});
```

Removed when color splash disabled.

## Critical Files Reference

### Integration Code
- `App.tsx:16-18` - RegionEngine instantiation (ref-based for stability)
- `App.tsx:46-55` - useDataOrchestrator setup
- `App.tsx:58-94` - Provider registration (MockProvider, WebSocketProvider commented)
- `App.tsx:97-121` - Color splash effect setup + demo ROI
- `App.tsx:124-269` - Dual-video rendering with clip-path generation
- `App.tsx:196-199` - Toggle color splash handler

### Provider Implementation
- `/packages/data-providers/src/core/Provider.ts` - Abstract base class
- `/packages/data-providers/src/core/Orchestrator.ts` - Multi-provider coordination
- `/packages/data-providers/src/providers/MockProvider.ts` - Example implementation

### Rendering Pipeline
- `/packages/region-primitives/src/engine.ts` - RegionEngine (event emission, RAF scheduling)
- `/packages/region-primitives/src/adapters/svg.ts` - SVGAdapter (color-splash, backdrop-filter)
- `/packages/region-primitives/src/adapters/webgl.ts` - WebGLAdapter (GPU blur/grayscale)
- `/packages/region-primitives/src/shaders/fragment.glsl` - WebGL fragment shader (composable effects)
- `/packages/region-primitives/src/transform.ts` - CoordinateTransform (object-fit handling)
- `/packages/region-primitives/src/types.ts` - RegionEffect interface (grayscale, grayscaleInverse props)

## Architecture Documentation

For detailed architecture explanation, see:
- `/docs/adr/0007-lens-app-immersive-architecture.md` - Immersive UI principles
- `/docs/adr/0009-provider-orchestration-architecture.md` - Provider pattern design
- `/docs/adr/0010-dual-video-color-splash.md` - Rendering architecture
- `/docs/adr/0011-pixel-level-effects-architecture.md` - Canvas/WebGL effects
- `/docs/adr/0012-webgl-composable-effects.md` - Grayscale + blur composition
- `/docs/adr/0013-svg-backdrop-filter-fallback.md` - CSS fallback for effects
- `/docs/adr/0017-agent-prompter-overlay.md` - Agent Prompter (visionOS Liquid Glass)
- `/docs/adr/0018-multi-channel-control-system.md` - Command Bus / Event Sourcing
- `/docs/adr/0019-local-first-remote-optional.md` - Local-first architecture
- `/docs/ARCHITECTURE.md` - Complete technical deep-dive (agentic doc)
