# @webrtc-player/semantic-types

**Three-layer type system for spatial computing applications.**

This package defines the type contracts for the entire data → attention → rendering pipeline.

## Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│  LAYER 1: INFERENCE (What the AI/CV server says is there)            │
│  ════════════════════════════════════════════════════════            │
│                                                                       │
│  InferenceFrame {                                                     │
│    rois: SemanticROI[]         // Zones: bed, bathroom, risk area    │
│    detections: SemanticDetection[]  // People, objects               │
│    pois: SemanticPOI[]         // Keypoints, landmarks               │
│    events: SemanticEvent[]     // Fall detected, zone enter          │
│  }                                                                    │
│                                                                       │
│  Example: "Person detected at (500,300), confidence 0.95"             │
└───────────────────────────────────┬──────────────────────────────────┘
                                    │
                                    ▼
┌──────────────────────────────────────────────────────────────────────┐
│  LAYER 2: ATTENTION (What deserves visual focus)                      │
│  ═══════════════════════════════════════════════                      │
│                                                                       │
│  AttentionModel.process(frame) → AttentionState {                     │
│    mode: 'normal' | 'surveillance' | 'alert' | 'privacy'              │
│    focusRegions: FocusRegion[]   // Color, sharpness                 │
│    contextRegions: ContextRegion[] // Dimmed, blurred                │
│    annotations: Annotation[]      // Labels, indicators              │
│    alertLevel: number             // 0-1 global intensity            │
│  }                                                                    │
│                                                                       │
│  Business rules decide: "If fall detected → alert mode, focus person" │
└───────────────────────────────────┬──────────────────────────────────┘
                                    │
                                    ▼
┌──────────────────────────────────────────────────────────────────────┐
│  LAYER 3: RENDERING (How to visualize the attention)                  │
│  ═══════════════════════════════════════════════════                  │
│                                                                       │
│  EffectPreset {                                                       │
│    focus:   { color, blur, highlight, fill }  // Full color, sharp   │
│    context: { grayscale, blur, opacity }      // Dimmed, blurred     │
│    transitions: { duration, easing }          // Smooth changes      │
│  }                                                                    │
│                                                                       │
│  Result: Focus regions in vivid color, rest in grayscale+blur         │
└──────────────────────────────────────────────────────────────────────┘
```

## Why Three Layers?

### Separation of Concerns

| Layer | Who Defines It | What It Does |
|-------|---------------|--------------|
| **Inference** | ML/CV Team | Defines data schema from detection models |
| **Attention** | Product Team | Defines business rules (what matters) |
| **Rendering** | UX Team | Defines visual treatment |

### Reusability

Same inference data can have different attention rules:

```typescript
// SafelyYou: Focus on fall events
const safelyYouRules = [fallAlertRule, riskZoneRule, ...];

// Retail: Focus on customer flow
const retailRules = [crowdingRule, dwellTimeRule, ...];

// Both use same InferenceFrame structure
```

Same attention rules can have different visual treatments:

```typescript
// High contrast mode
const highContrastPresets = { ... };

// Subtle mode
const subtlePresets = { ... };

// Both respond to same AttentionState
```

## Usage

### 1. Define Inference Data (from server)

```typescript
import type { InferenceFrame, SemanticDetection } from '@webrtc-player/semantic-types';

const frame: InferenceFrame = {
  frameId: 'f-1234',
  timestamp: Date.now(),
  detections: [
    {
      id: 'person-1',
      class: 'person',
      confidence: 0.95,
      geometry: { 
        type: 'polygon', 
        points: [{ x: 100, y: 200 }, ...] 
      },
      state: 'normal',
      metadata: { action: 'standing' }
    }
  ],
  rois: [
    {
      id: 'bed-zone',
      name: 'Bed Area',
      category: 'zone',
      geometry: { type: 'rect', bounds: { x: 0, y: 0, width: 400, height: 300 } }
    }
  ]
};
```

### 2. Process with Attention Model

```typescript
import type { AttentionState, AttentionRule } from '@webrtc-player/semantic-types';
import { SafelyYouRules } from '@webrtc-player/semantic-types';

class AttentionModel {
  constructor(private rules: AttentionRule[]) {}
  
  process(frame: InferenceFrame): AttentionState {
    // Evaluate rules in priority order
    for (const rule of this.rules.sort((a, b) => b.priority - a.priority)) {
      if (rule.condition(frame)) {
        // Apply rule action
        return this.buildState(frame, rule.action);
      }
    }
    return this.defaultState(frame);
  }
}

const model = new AttentionModel(SafelyYouRules);
const attentionState = model.process(frame);
```

### 3. Render with Effect Presets

```typescript
import { DefaultEffectPresets } from '@webrtc-player/semantic-types';
import type { EffectPreset } from '@webrtc-player/semantic-types';

class ImmersiveRenderer {
  private presets = DefaultEffectPresets;
  
  render(state: AttentionState) {
    const preset = this.presets[state.mode];
    
    // Apply context effect to whole frame
    this.applyBackgroundEffect(preset.context);
    
    // Apply focus effect to focus regions
    for (const region of state.focusRegions) {
      this.applyFocusEffect(region, preset.focus);
    }
    
    // Render annotations
    for (const annotation of state.annotations) {
      this.renderAnnotation(annotation, preset.annotations);
    }
  }
}
```

## Type Exports

### From `inference.ts`
- `Point`, `Vector2D`, `BoundingBox`, `Geometry`
- `SemanticROI`, `SemanticPOI`, `SemanticDetection`, `SemanticEvent`
- `InferenceFrame`

### From `attention.ts`
- `AttentionMode`, `FocusRegion`, `ContextRegion`, `Annotation`
- `AttentionState`, `AttentionRule`, `AttentionModelConfig`
- `SafelyYouRules`, `SurveillanceRules` (presets)

### From `rendering.ts`
- `ColorEffect`, `BlurEffect`, `HighlightEffect`, `FillEffect`
- `FocusEffectConfig`, `ContextEffectConfig`
- `EffectPreset`, `RenderBatch`
- `DefaultEffectPresets`

## Domain Examples

### SafelyYou (Healthcare Monitoring)

```typescript
// Inference: Person detection + fall events
const frame: InferenceFrame = {
  detections: [{ class: 'person', state: 'alert', metadata: { action: 'fallen' }}],
  events: [{ type: 'fall-detected', severity: 'critical' }]
};

// Attention: Alert mode, focus on person
// Rendering: Red highlight, pulsing, grayscale context
```

### Retail Analytics

```typescript
// Inference: Customer tracking + zone dwell
const frame: InferenceFrame = {
  detections: [{ class: 'person', metadata: { trackDuration: 120 }}],
  events: [{ type: 'zone-dwell', metadata: { duration: 60000 }}]
};

// Attention: Surveillance mode, focus on high-dwell customers
// Rendering: Green highlight, subtle grayscale context
```

### Industrial Safety

```typescript
// Inference: Worker detection + danger zone proximity
const frame: InferenceFrame = {
  detections: [{ class: 'person', state: 'warning' }],
  rois: [{ category: 'exclusion', metadata: { riskLevel: 1.0 }}]
};

// Attention: Alert mode when worker near danger zone
// Rendering: Orange highlight, strong blur context
```

## License

MIT
