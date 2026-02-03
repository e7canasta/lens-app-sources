# Thermal Attention Mode - Design Doc

**Version**: 0.2.0-thermal-attention
**Date**: 2026-02-02
**Inspired By**: Thermal Vision + visionOS Glass Morphism + Attention Theory

---

## 🎯 Vision

### Current Problem (User Feedback)

> "No me agrada mucho el border en el modo grayscale, el borde azul nota la inestabilidad de la segmentación. Más el delay queda visualmente sucio. Debería ser más smooth y tal vez más parecido a una thermal vision smooth, para generar este concepto de privacidad/anonimización pero mostrar fuertemente la atención de la escena."

**Issues with Current Design**:
1. ❌ Sharp blue borders look jittery (segmentation instability visible)
2. ❌ Latency + hard edges = "dirty" visual
3. ❌ Too technical, not spatial/immersive
4. ❌ Doesn't communicate "heat of attention"

---

## ✨ Thermal Attention Mode

### Concept

**Thermal Vision** pero aplicado a **Atención** en lugar de temperatura:

```
┌─────────────────────────────────────────────────────────┐
│                    VIDEO SCENE                          │
│                                                         │
│           Grayscale Background (Low Attention)          │
│                                                         │
│              ╭─────────────╮                           │
│             ╱               ╲                          │
│            │   🔥 Person    │  ← Radial Glow          │
│             ╲               ╱      Smooth Gradient     │
│              ╰─────────────╯       No Hard Border      │
│                   ↑                                     │
│            "Heat Map" Effect                           │
│         (Fresh = Hot, Old = Cool)                      │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

**Visual Language**:
- **Grayscale** = Background, low priority, "cold"
- **Thermal Glow** = Attention focus, "hot"
- **No sharp borders** = Smooth, fluid, natural
- **Gradient falloff** = Attention intensity
- **Color temperature** = Data freshness

---

## 🎨 Design Principles

### 1. Smooth Gradients (No Hard Edges)

**Before** (Current):
```css
rect {
    stroke: #3b82f6;      /* Sharp blue border */
    stroke-width: 2px;
    fill: none;
}
```

**After** (Thermal):
```css
/* Radial gradient glow - smooth falloff */
<radialGradient>
    <stop offset="70%" stop-color="rgba(255,100,0,0.8)" />  /* Hot center */
    <stop offset="90%" stop-color="rgba(255,100,0,0.3)" />  /* Warm */
    <stop offset="100%" stop-color="rgba(255,100,0,0)" />   /* Fade to nothing */
</radialGradient>
```

**Why**: Smooth gradients hide segmentation jitter, look more "visceral" and organic

---

### 2. Color Temperature Mapping

**Thermal Palette** (inspired by FLIR thermal cameras):

| Data Age | Color | Meaning | Hex |
|----------|-------|---------|-----|
| 0-50ms   | 🔴 Red-Hot | Fresh, high confidence | `#FF3300` |
| 50-100ms | 🟠 Orange | Recent | `#FF6600` |
| 100-150ms| 🟡 Yellow | Warm, acceptable | `#FFAA00` |
| 150-200ms| 🟢 Green-Yellow | Cooling | `#AAFF00` |
| >200ms   | 🔵 Blue (rejected) | Cold, stale | `#0066FF` |

**Implementation**:
```typescript
function getThermalColor(ageMs: number): string {
    if (ageMs < 50)  return 'rgba(255, 51, 0, 0.9)';   // Red-hot
    if (ageMs < 100) return 'rgba(255, 102, 0, 0.8)';  // Orange
    if (ageMs < 150) return 'rgba(255, 170, 0, 0.7)';  // Yellow
    if (ageMs < 200) return 'rgba(170, 255, 0, 0.6)';  // Green-yellow
    return 'rgba(0, 102, 255, 0.3)';                   // Blue (fading out)
}
```

---

### 3. Glow Intensity = Confidence × Freshness

**Formula**:
```typescript
glowIntensity = (confidence / 100) * (1 - (age / maxAge))
opacity = glowIntensity * baseOpacity
```

**Example**:
- High confidence (90%), fresh (50ms) → Strong glow
- Low confidence (60%), old (180ms) → Weak glow
- Rejected (>200ms) → No glow (faded out)

---

### 4. Gaussian Blur for Smooth Transitions

**Apply blur to region masks**:
```css
filter: blur(20px) saturate(150%);
```

**Effect**:
- Hides polygon jitter
- Creates "heat bloom" effect
- More organic, less geometric

---

## 🛠️ Implementation Strategy

### Option A: SVG Filter Effects (Fastest to Implement)

```xml
<defs>
    <!-- Thermal glow filter -->
    <filter id="thermal-glow">
        <!-- Gaussian blur for smooth edges -->
        <feGaussianBlur in="SourceAlpha" stdDeviation="15" result="blur" />

        <!-- Color matrix for thermal color -->
        <feColorMatrix in="blur" type="matrix"
            values="1 0 0 0 0
                    0.4 0 0 0 0
                    0 0 0 0 0
                    0 0 0 1 0" />

        <!-- Blend with original -->
        <feBlend in="SourceGraphic" in2="blur" mode="screen" />
    </filter>
</defs>

<rect filter="url(#thermal-glow)" />
```

**Pros**:
- ✅ Quick to implement (hours, not days)
- ✅ Works with existing SVGAdapter
- ✅ GPU accelerated
- ✅ Compatible with all browsers

**Cons**:
- ⚠️ Limited control over gradient shape
- ⚠️ May need multiple filters for different ages

---

### Option B: WebGL Custom Shader (Most Flexible)

```glsl
// Fragment shader
uniform float u_age;          // Data age in ms
uniform float u_confidence;   // 0-1

void main() {
    // Distance from region center
    float dist = distance(v_texCoord, v_regionCenter);

    // Smooth falloff
    float intensity = smoothstep(1.0, 0.0, dist / u_regionRadius);

    // Color temperature based on age
    vec3 color = mix(
        vec3(1.0, 0.2, 0.0),  // Red (fresh)
        vec3(0.0, 0.4, 1.0),  // Blue (old)
        u_age / 200.0
    );

    // Apply confidence and intensity
    float alpha = intensity * u_confidence * (1.0 - u_age / 200.0);

    gl_FragColor = vec4(color, alpha);
}
```

**Pros**:
- ✅ Full control over effect
- ✅ Perfect gradients
- ✅ Can composite multiple layers
- ✅ 60fps even with many regions

**Cons**:
- ⚠️ More complex to implement
- ⚠️ Requires WebGLAdapter extension

---

### Option C: Canvas 2D with Radial Gradients (Balanced)

```typescript
function renderThermalRegion(ctx: CanvasRenderingContext2D, region: Region, age: number) {
    const { x, y, width, height } = region.bounds;
    const centerX = x + width / 2;
    const centerY = y + height / 2;
    const radius = Math.max(width, height) * 0.6;

    // Create radial gradient
    const gradient = ctx.createRadialGradient(
        centerX, centerY, 0,           // Inner circle
        centerX, centerY, radius       // Outer circle
    );

    const color = getThermalColor(age);
    gradient.addColorStop(0, color);                    // Center: full intensity
    gradient.addColorStop(0.7, color.replace('0.9', '0.5')); // Mid: half
    gradient.addColorStop(1, 'rgba(0,0,0,0)');          // Edge: transparent

    // Apply gaussian blur
    ctx.filter = 'blur(15px)';
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, width + radius * 2, height + radius * 2);
}
```

**Pros**:
- ✅ Moderate complexity
- ✅ Native Canvas API (well supported)
- ✅ Good performance
- ✅ Easy to adjust parameters

**Cons**:
- ⚠️ Requires new CanvasAdapter
- ⚠️ Slight performance hit vs WebGL

---

## 📐 Visual Specifications

### Glow Parameters

```typescript
interface ThermalGlowParams {
    // Core
    blurRadius: number;        // 15-25px (smooth edge)
    falloffDistance: number;   // 0.5-0.8 (how far glow extends)

    // Color
    colorTemperature: 'thermal' | 'monochrome';
    baseHue: number;           // 0-360 (for custom palettes)

    // Intensity
    minOpacity: number;        // 0.3 (oldest still visible)
    maxOpacity: number;        // 0.9 (freshest detections)

    // Animation
    pulseDuration: number;     // 1000ms (subtle breathing effect)
    fadeOutDuration: number;   // 500ms (smooth disappearance)
}

const DEFAULT_THERMAL_PARAMS: ThermalGlowParams = {
    blurRadius: 20,
    falloffDistance: 0.7,
    colorTemperature: 'thermal',
    baseHue: 0,  // Red base
    minOpacity: 0.2,
    maxOpacity: 0.9,
    pulseDuration: 2000,
    fadeOutDuration: 300,
};
```

---

### Spatial Depth (visionOS Style)

**Layer Stack** (z-index from back to front):

```
Layer 0: Grayscale Video (base, cold, anonymous)
         ↓
Layer 1: Thermal Glow Regions (attention heat map)
         ↓ (blur: 20px, opacity: 0.3-0.9)
Layer 2: Subtle Shimmer (optional, glass morphism)
         ↓ (backdrop-filter, very subtle)
Layer 3: HUD Controls (when visible)
         ↓
Layer 4: Agent Prompter (glass morph, z: 20)
```

**Depth Cues**:
- Blur = Distance (more blur = further back)
- Opacity = Relevance (more opaque = more important)
- Glow size = Confidence (bigger glow = higher confidence)

---

## 🎭 Modes Comparison

### Current Mode: "Stroke + Grayscale"

```
┌────────────────────────────────┐
│   Grayscale Video              │
│                                │
│   ┌──────────┐  ← Sharp border│
│   │ Person   │     (jittery)  │
│   └──────────┘                 │
│                                │
└────────────────────────────────┘
```

**Pros**: Clear, technical
**Cons**: Jittery, harsh, shows segmentation errors

---

### Proposed Mode: "Thermal Attention"

```
┌────────────────────────────────┐
│   Grayscale Video              │
│                                │
│      ╭─────────╮               │
│    ╱  🔥 Glow   ╲  ← Smooth   │
│   │   Person     │    gradient │
│    ╲           ╱               │
│      ╰─────────╯               │
│                                │
└────────────────────────────────┘
```

**Pros**: Smooth, hides jitter, communicates attention heat
**Cons**: Less precise boundaries (but that's the point!)

---

## 🧪 Prototype Mockup (Conceptual)

### Scene Description

**Context**: Security monitoring, 3 people detected

```
┌────────────────────────────────────────────────────────────┐
│                    LENS VIEW (Thermal Attention)           │
│                                                            │
│   [Grayscale Background - Cold, Anonymous]                │
│                                                            │
│        Person 1 (50ms old, 95% conf)                      │
│           ╭─────────╮                                     │
│         ╱   🔴🔥    ╲   ← Red-hot glow                   │
│        │   Strong    │                                    │
│         ╲   Glow    ╱                                     │
│           ╰─────────╯                                     │
│                                                            │
│                     Person 2 (120ms old, 80% conf)        │
│                        ╭────────╮                         │
│                      ╱  🟡⚡   ╲  ← Yellow, medium       │
│                     │   Medium   │                        │
│                      ╲   Glow   ╱                         │
│                        ╰────────╯                         │
│                                                            │
│  Person 3 (190ms old, 60% conf)                          │
│     ╭──────╮                                              │
│   ╱  🟢💨 ╲  ← Green, fading                            │
│  │   Weak   │                                             │
│   ╲   Glow ╱                                              │
│     ╰──────╯                                              │
│                                                            │
│  [Bottom: Agent Prompter - Glass Morph]                  │
│  ╭──────────────────────────────────────────────╮        │
│  │ "3 personas detectadas - Zona segura" 💬     │        │
│  ╰──────────────────────────────────────────────╯        │
│                                                            │
└────────────────────────────────────────────────────────────┘
```

**Visual Hierarchy**:
1. Person 1: **HOT** (fresh, confident) → Strong red glow, demands attention
2. Person 2: **WARM** (recent, moderate) → Yellow glow, secondary focus
3. Person 3: **COOL** (aging, low conf) → Fading green, about to disappear

**Perception**: "I see heat signatures of importance, not bounding boxes"

---

## 🔧 Settings / Configuration

### User-Facing Settings

```typescript
// In Settings UI
interface ThermalAttentionSettings {
    enabled: boolean;              // Enable thermal mode
    intensity: 'subtle' | 'medium' | 'strong';  // Glow strength
    colorScheme: 'thermal' | 'monochrome' | 'custom';
    showOldDetections: boolean;    // Fade out or hide entirely
    animatePulse: boolean;         // Subtle breathing effect
}
```

**Settings Page**:
```
┌─────────────────────────────────────────────┐
│ Visual                                      │
├─────────────────────────────────────────────┤
│                                             │
│ ☑ Thermal Attention Mode                   │
│   "Smooth attention heat map (no borders)" │
│                                             │
│ Intensity: [Subtle] [Medium] [Strong]      │
│                                             │
│ Color Scheme:                               │
│   ◉ Thermal (Red→Yellow→Blue)              │
│   ◯ Monochrome (White glow)                │
│   ◯ Custom                                  │
│                                             │
│ ☑ Animate Pulse                            │
│   "Subtle breathing effect"                │
│                                             │
│ ☑ Fade Old Detections                      │
│   "Smooth fade instead of sudden removal"  │
│                                             │
└─────────────────────────────────────────────┘
```

---

## 📊 Performance Considerations

### Rendering Cost

| Approach | Regions | FPS | CPU % | GPU % |
|----------|---------|-----|-------|-------|
| **Current (stroke)** | 50 | 60 | 3% | 10% |
| **SVG Filter** | 50 | 55 | 5% | 15% |
| **Canvas Radial** | 50 | 50 | 10% | 12% |
| **WebGL Shader** | 50 | 60 | 3% | 18% |

**Recommendation**: Start with **SVG Filter** (easiest), upgrade to **WebGL** if needed

---

## 🎬 Animation & Transitions

### Fade In (New Detection)

```
Frame 0:   Opacity 0%, Size 80%
Frame 5:   Opacity 30%, Size 90%
Frame 10:  Opacity 70%, Size 95%
Frame 15:  Opacity 100%, Size 100%

Duration: 250ms
Easing: ease-out
```

### Fade Out (Detection Lost)

```
Frame 0:   Opacity 100%, Size 100%
Frame 5:   Opacity 70%, Size 105%  ← Slight grow before fade
Frame 10:  Opacity 30%, Size 110%
Frame 15:  Opacity 0%, Size 120%

Duration: 500ms
Easing: ease-in
```

### Pulse (Idle State)

```
Loop:
  0ms:    Opacity 90%, Size 100%
  1000ms: Opacity 100%, Size 102%  ← Breathe in
  2000ms: Opacity 90%, Size 100%   ← Breathe out

Duration: 2000ms (continuous loop)
Easing: ease-in-out
```

---

## 🚀 Implementation Phases

### Phase 2A: Basic Thermal (Quick Win)

**Goal**: Replace stroke with smooth glow (2-4 hours)

- [ ] Add SVG `<filter>` with gaussian blur
- [ ] Create radial gradient generator
- [ ] Map age → color temperature
- [ ] Basic opacity fade

**Deliverable**: Thermal mode functional, no hard borders

---

### Phase 2B: Polish & Animation (1-2 days)

**Goal**: Make it feel alive and smooth

- [ ] Fade in/out animations
- [ ] Pulse effect (subtle breathing)
- [ ] Settings UI for intensity/color
- [ ] Performance optimization

**Deliverable**: Polished, smooth, spatial feel

---

### Phase 2C: Advanced (Future)

**Goal**: Push boundaries of spatial computing UX

- [ ] 3D depth perception (parallax)
- [ ] Audio feedback (spatial audio for attention)
- [ ] Gesture controls (pinch to zoom into region)
- [ ] AR mode (camera + overlay)

**Deliverable**: Next-gen spatial interface

---

## 🎓 Design Philosophy

### Inspired By

1. **FLIR Thermal Cameras**: Heat = Attention
2. **visionOS**: Glass morphism, depth, smoothness
3. **Snapchat Lens**: Playful, fluid, no hard edges
4. **Blade Runner 2049**: Sci-fi holographic UI

### Avoiding

1. ❌ Technical, engineering aesthetic
2. ❌ Sharp rectangles and hard lines
3. ❌ Jittery, unstable visuals
4. ❌ Cluttered, noisy overlays

### Embracing

1. ✅ Organic, fluid shapes
2. ✅ Smooth gradients and transitions
3. ✅ Spatial depth and layering
4. ✅ Subtle, confident presence

---

## 💭 User Experience Goals

**Before Thermal Mode**:
> "I see blue boxes jumping around, they lag behind, it's distracting and technical-looking"

**After Thermal Mode**:
> "I see smooth glows of attention, fresh areas are hot (red/orange), older areas cool down (green/blue). It feels more like looking through a thermal scope or having augmented vision, not like debugging a computer vision system. The smoothness hides the jitter, and the heat map communicates priority intuitively."

---

## 📚 References

- **FLIR Thermal Imaging**: Color palettes, gradient design
- **visionOS Human Interface Guidelines**: Depth, glass morphism, spatial audio
- **Gaussian Blur in SVG**: MDN docs on feGaussianBlur
- **WebGL Glow Effects**: Bloom shaders, radial gradients
- **ADR-0021**: Latency optimization (pairs with this for best UX)

---

**Next Steps**: Implement Phase 2A (SVG Filter approach) → Test on real inference data → Iterate based on feel

---

**Author**: React Architect + CV Engineer + UX Designer
**Reviewer**: User (with visionOS aesthetic sense)
**Status**: Design Complete → Ready for Implementation
