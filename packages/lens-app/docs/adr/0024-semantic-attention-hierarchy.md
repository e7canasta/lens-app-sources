# ADR-0024: Semantic Attention Hierarchy System

## Status
Proposed

## Context
The current thermal attention mode provides a good foundation for visualizing detection importance, but lacks semantic meaning and temporal context that would make it more intuitive for caregivers monitoring patients. We need to evolve from simple thermal visualization to a **semantic attention hierarchy** that communicates not just detection freshness, but also contextual importance, risk levels, and temporal persistence.

## Decision
We will implement a multi-dimensional attention system that combines:

### 1. Semantic Attention Levels
```
Attention Priority Hierarchy:
Level 1: CRITICAL ALERTS    → Immediate risk (red alerts)
Level 2: HIGH ATTENTION     → Important events requiring attention
Level 3: MEDIUM ATTENTION  → Notable activities
Level 4: CONFIRMED STATES   → Positive confirmations
Level 5: PRESENCE TRACKING → General awareness
Level 6: CONTEXTUAL INFO    → Environmental data
Level 7: BACKGROUND        → Low/no attention context
```

### 2. Temporal State Tracking
Each region will maintain a temporal state with transitions:
- DETECTED → CONFIRMED → PERSISTENT → RESOLVED
- Risk escalation based on duration and confidence history
- Temporal weighting for accumulated attention

### 3. Density-Based Attention Clustering
Instead of individual region visualization:
- Single regions: Direct semantic coloring
- Clustered regions: Density mapping with peak attention visualization
- Temporal accumulation: Weighted attention over time

### 4. Color Palette Evolution
Moving from thermal spectrum to semantically meaningful colors:
```
Semantic Color System:
🔴 CRITICAL ALERT   → #FF0000 (pure red)        // Immediate action required
🟠 HIGH ATTENTION  → #FF8C00 (dark orange)     // Important observation
🟡 MEDIUM ATTENTION → #FFD700 (golden yellow)  // Notable activity
🟢 CONFIRMED STATE  → #00FF00 (lime green)     // Positive confirmation
🔵 CONTEXTUAL INFO  → #1E90FF (dodger blue)    // Environmental data
⚪ PRESENCE TRACKING → #FFFFFF (bright white)   // Detected presence
⚫ BACKGROUND       → Grayscale + Blur         // No attention context
```

### 5. Animated Transitions
Each attention level will have distinct animation patterns:
- Critical: Rapid pulsing
- High: Breathing animation
- Medium: Subtle fade
- Confirmed: Gentle shimmer
- Contextual: Static
- Background: None

## Implementation Plan

### Phase 1: Core Semantic System
1. Extend Region interface with semantic properties
2. Implement attention level classification system
3. Create semantic color mapping utilities
4. Add temporal state tracking to regions

### Phase 2: Density and Clustering
1. Implement clustering algorithms for grouped detections
2. Create density mapping visualization
3. Add temporal accumulation system

### Phase 3: Animation System
1. Implement animation controller for attention levels
2. Create transition effects between states
3. Add spatial audio integration points

## Consequences

### Positive
- More intuitive attention communication
- Better risk prioritization for caregivers
- Enhanced temporal context awareness
- Improved visual hierarchy and accessibility
- Stronger alignment with healthcare monitoring needs

### Negative
- Increased complexity in region state management
- Additional computational overhead for clustering
- Need for sophisticated animation system
- More complex configuration and settings

### Neutral
- Backward compatibility with existing thermal mode
- Optional feature that can be disabled
- Configurable through settings UI

## Future Considerations

### Advanced Features
1. **Spatial Audio Integration**:
   - Directional audio for off-screen alerts
   - Ambient sound for attention states
   - Audio confirmation for resolved events

2. **3D Depth Perception**:
   - Parallax effects based on attention priority
   - Multi-layered depth visualization
   - Advanced spatial rendering

3. **Machine Learning Integration**:
   - Predictive attention modeling
   - Risk escalation forecasting
   - Adaptive visualization based on user behavior

## References
- ADR-0023: Enhanced Thermal Blur Effects
- THERMAL-ATTENTION-DESIGN.md
- SYSTEM_OVERVIEW.md
- THREE_LAYER_ARCHITECTURE.md

## Authors
Senior Designer, Computer Vision Engineer, UX Researcher

## Date
February 3, 2026

## Version
0.4.0-semantic-attention (planned)