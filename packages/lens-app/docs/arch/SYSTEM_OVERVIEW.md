# System Overview: The Complete Picture

## What Are We Building?

A **Spatial Computing Platform** for augmented video surveillance that transforms raw camera feeds into intelligent, context-aware visual experiences.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                                                                             │
│                        THE COMPLETE SYSTEM                                  │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                    PHYSICAL WORLD                                    │   │
│  │                                                                      │   │
│  │    👤 Person        🛏️ Bed          🚪 Door        📹 Camera        │   │
│  │                                                                      │   │
│  └──────────────────────────────┬───────────────────────────────────────┘   │
│                                 │                                           │
│                                 │ Video Feed (RTSP/WebRTC)                  │
│                                 ▼                                           │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    INFERENCE SERVER                                   │  │
│  │    "I see objects and movements, but I don't interpret them"         │  │
│  │                                                                       │  │
│  │    Outputs: Detections, Poses, Actions (raw)                         │  │
│  └───────────────────────────────┬───────────────────────────────────────┘  │
│                                  │                                          │
│                                  │ Events (inference.detection, etc.)       │
│                                  ▼                                          │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    DIGITAL TWIN                                       │  │
│  │    "I understand context and make decisions"                         │  │
│  │                                                                       │  │
│  │    ┌────────────┐  ┌────────────┐  ┌────────────┐                   │  │
│  │    │   Scene    │  │   State    │  │  Domain    │                   │  │
│  │    │   Manager  │  │  Machine   │  │  Experts   │                   │  │
│  │    │            │  │            │  │ (plugins)  │                   │  │
│  │    │ ROIs,Marks │  │ Mode,Alert │  │ Healthcare │                   │  │
│  │    └────────────┘  └────────────┘  └────────────┘                   │  │
│  │                                                                       │  │
│  │    Outputs: SceneStateFrames, SceneEvents                            │  │
│  └───────────────────────────────┬───────────────────────────────────────┘  │
│                                  │                                          │
│                                  │ WebSocket (state channel + event channel)│
│                                  ▼                                          │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    LENS APP                                           │  │
│  │    "I render information beautifully for human understanding"        │  │
│  │                                                                       │  │
│  │    ┌────────────┐  ┌────────────┐  ┌────────────┐                   │  │
│  │    │ Semantic   │  │ Attention  │  │ Rendering  │                   │  │
│  │    │   Layer    │  │   Layer    │  │   Layer    │                   │  │
│  │    │            │  │            │  │            │  ┌─────────────┐  │  │
│  │    │ Types from │  │ What to    │  │ Visual     │  │   WebRTC    │  │  │
│  │    │   Twin     │  │ focus on   │  │ Effects    │  │   Player    │  │  │
│  │    └────────────┘  └────────────┘  └────────────┘  └─────────────┘  │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                  │                                          │
│                                  ▼                                          │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    HUMAN OPERATOR                                     │  │
│  │    "I see exactly what matters, when it matters"                     │  │
│  │                                                                       │  │
│  │    👁️ Immersive view with attention-guided visuals                   │  │
│  │    🔔 Alerts with context                                            │  │
│  │    🎮 Interact: acknowledge, dismiss, control                        │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## The Key Insight: Separation of Concerns

### Before (Traditional)
```
Camera → Inference → Rules → Alert → Human

Problem: Everything is tightly coupled
- Change inference? Fix rules
- Change rules? Fix alerts  
- Change alerts? Fix UI
```

### After (Our Architecture)
```
Camera → Inference → Twin (Core + Experts) → Lens → Human

Each layer is independent:
- Inference doesn't know business rules
- Twin doesn't know how things look
- Lens doesn't know about falls or theft
```

---

## The Three-Layer Lens Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          LENS APP LAYERS                                     │
│                                                                             │
│  LAYER 1: SEMANTIC                                                          │
│  ═════════════════                                                          │
│  Types and data from Digital Twin                                           │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  SceneStateFrame          SceneEvent          TwinState             │   │
│  │  ├─ rois[]                ├─ id               ├─ mode               │   │
│  │  ├─ marks[]               ├─ type             ├─ activity           │   │
│  │  ├─ inferences[]          ├─ severity         ├─ alertLevel         │   │
│  │  └─ sceneState            └─ lifecycle        └─ interaction        │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                    │                                        │
│                                    ▼                                        │
│  LAYER 2: ATTENTION                                                         │
│  ══════════════════                                                         │
│  Decides what to focus on based on rules + state                           │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  AttentionModel                                                      │   │
│  │  ├─ mode: 'ambient' | 'observing' | 'attentive' | 'focused'        │   │
│  │  ├─ focusRegions[]   ← What deserves visual emphasis                │   │
│  │  ├─ contextRegions[] ← What provides context                        │   │
│  │  └─ rules[]          ← Business rules for attention                 │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                    │                                        │
│                                    ▼                                        │
│  LAYER 3: RENDERING                                                         │
│  ══════════════════                                                         │
│  Applies visual effects based on attention state                           │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  ImmersiveRenderer                                                   │   │
│  │  ├─ ColorSplash    → Full color on focus, grayscale on context     │   │
│  │  ├─ DepthBlur      → Blur non-focus areas                          │   │
│  │  ├─ Highlighting   → Borders, glows, pulses on focus               │   │
│  │  └─ Annotations    → Labels, indicators                            │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## State-Based vs Event-Based Data

The Twin sends two types of data through different logical channels:

### State Channel (Continuous)
```
Every frame (or on change):
  SceneStateFrame {
    timestamp: 1706140800000
    rois: [...static regions...]
    marks: [...landmarks...]
    inferences: [
      { id: "person-1", class: "person", bbox: [...], action: "sitting" }
    ]
    sceneState: { mode: "live", alertLevel: "nominal" }
  }

Behavior: State(t) REPLACES State(t-1)
Use for: Drawing current scene, tracking entities
```

### Event Channel (Discrete)
```
On occurrence:
  SceneEvent {
    id: "evt-123"
    type: "fall-detected"
    severity: "critical"
    lifecycle: "active"
    relatedIds: ["person-1"]
  }

Behavior: Events ACCUMULATE (each has its own lifecycle)
Use for: Alerts, notifications, interactions
```

---

## State Machines: Twin vs Lens

Both Twin and Lens have their own state machines:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                                                                             │
│  TWIN STATE MACHINE                    LENS STATE MACHINE                   │
│  ══════════════════                    ═══════════════════                  │
│                                                                             │
│  Owned by: Digital Twin                Owned by: Lens App                   │
│  Represents: Scene/physical state      Represents: UI/UX state              │
│                                                                             │
│  Dimensions:                           Dimensions:                          │
│  ┌───────────────────────┐            ┌───────────────────────┐            │
│  │ mode:                 │            │ viewMode:             │            │
│  │   offline → standby   │            │   ambient → focused   │            │
│  │   → live → playback   │            │   → immersive         │            │
│  │                       │            │                       │            │
│  │ activity:             │            │ attentionMode:        │            │
│  │   idle → low →        │────────────►   ambient →           │            │
│  │   normal → elevated   │  Maps to   │   observing →         │            │
│  │   → high              │            │   attentive → focused │            │
│  │                       │            │                       │            │
│  │ alertLevel:           │            │ interaction:          │            │
│  │   nominal → advisory  │            │   none → viewing      │            │
│  │   → caution → warning │            │   → interacting       │            │
│  │   → alert → critical  │            │                       │            │
│  └───────────────────────┘            └───────────────────────┘            │
│                                                                             │
│  Example Mapping:                                                           │
│  ───────────────                                                            │
│  Twin: alertLevel = "warning"                                               │
│      ↓                                                                      │
│  Lens: attentionMode = "attentive"                                         │
│      ↓                                                                      │
│  Render: Focus on event source, orange highlight, pulsing                  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Multi-Vertical Support

The architecture supports any vertical through pluggable Domain Experts:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       MULTI-VERTICAL ARCHITECTURE                            │
│                                                                             │
│  Generic Core (doesn't change):                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  Inference → Event Bus → Scene Manager → State Machine → Output     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  Pluggable Experts (swap per vertical):                                     │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                                                                      │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐              │   │
│  │  │  Healthcare  │  │   Retail     │  │  Industrial  │              │   │
│  │  │   Expert     │  │   Expert     │  │   Expert     │              │   │
│  │  │              │  │              │  │              │              │   │
│  │  │ • Falls      │  │ • Dwell time │  │ • PPE check  │              │   │
│  │  │ • Bed exits  │  │ • Queue wait │  │ • Zone viol  │              │   │
│  │  │ • Wandering  │  │ • Theft risk │  │ • Deviation  │              │   │
│  │  └──────────────┘  └──────────────┘  └──────────────┘              │   │
│  │                                                                      │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  Deploy: ONE vertical at a time                                             │
│  Benefit: Focused expertise, proven before expanding                        │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Documentation Map

```
docs/
├── SYSTEM_OVERVIEW.md            ← You are here (start here!)
├── ARCHITECTURE.md               ← Lens App technical details
├── THREE_LAYER_ARCHITECTURE.md   ← Semantic/Attention/Rendering
├── PRODUCT_VISION.md             ← Product goals and vision
├── INDUSTRY_PATTERNS.md          ← State machines from industry
│
├── digital-twin/                 ← For Digital Twin team
│   ├── README.md
│   ├── 01-BIG-PICTURE.md
│   ├── 02-CORE-ARCHITECTURE.md
│   ├── 03-INFERENCE-SERVER.md
│   ├── 04-DOMAIN-EXPERTS.md
│   ├── 05-EVENT-CATALOG.md
│   ├── 06-WIRE-PROTOCOL.md
│   └── 07-DEPLOYMENT-PATTERNS.md
│
├── adr/                          ← Architecture Decision Records
│   ├── README.md
│   ├── 0001-use-native-webrtc-api.md
│   ├── ...
│   └── 0015-multidimensional-state-machines.md
│
└── IMPLEMENTATION_GUIDE_PIXEL_EFFECTS.md
```

---

## Key Design Principles

### 1. The King Doesn't Drown
```
"No se ahogue el rey"

Every component is designed to:
- Handle backpressure gracefully
- Fail independently
- Recover automatically
- Never block the system
```

### 2. Dumb Inference, Smart Twin
```
Inference: "I detected a person lying down"
Twin:      "Given context (night + bed zone + 10 seconds), that's a FALL"
```

### 3. Experts as Plugins
```
Core doesn't know about "falls" or "theft"
Business logic lives in pluggable experts
Easy to add/modify/test vertical-specific rules
```

### 4. Semantic → Attention → Rendering
```
What exists  → What matters → How it looks
(types)       (rules)        (effects)
```

### 5. State vs Events
```
State:  Continuous picture of "now" (overwrites previous)
Events: Discrete occurrences with lifecycle (accumulate)
```

---

## Getting Started

### For Lens App Developers
1. Read [ARCHITECTURE.md](rtc-player/packages/lens-app/docs/arch/ARCHITECTURE.md)
2. Read [THREE_LAYER_ARCHITECTURE.md](rtc-player/packages/lens-app/docs/THREE_LAYER_ARCHITECTURE.md)
3. Look at `packages/semantic-types/` for data contracts

### For Digital Twin Developers
1. Read [digital-twin/01-BIG-PICTURE.md](./digital-twin/01-BIG-PICTURE.md)
2. Read [digital-twin/02-CORE-ARCHITECTURE.md](./digital-twin/02-CORE-ARCHITECTURE.md)
3. Read [digital-twin/06-WIRE-PROTOCOL.md](./digital-twin/06-WIRE-PROTOCOL.md)

### For Domain Expert Developers
1. Read [digital-twin/04-DOMAIN-EXPERTS.md](./digital-twin/04-DOMAIN-EXPERTS.md)
2. Read [digital-twin/05-EVENT-CATALOG.md](./digital-twin/05-EVENT-CATALOG.md)
3. Look at `packages/semantic-types/` for event types

### For DevOps/Deployment
1. Read [digital-twin/07-DEPLOYMENT-PATTERNS.md](./digital-twin/07-DEPLOYMENT-PATTERNS.md)
