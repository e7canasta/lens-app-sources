/**
 * @webrtc-player/semantic-types
 *
 * Type system for spatial computing / digital twin visualization
 *
 * Architecture:
 *
 * ┌─────────────────────────────────────────────────────────────────┐
 * │  DIGITAL TWIN (Gemelo Digital)                                  │
 * │  ════════════════════════════                                   │
 * │                                                                 │
 * │  Owns the scene state and events. Lens is a READ-ONLY observer.│
 * └─────────────────────────────────────────────────────────────────┘
 *                         │
 *          ┌──────────────┴──────────────┐
 *          │                             │
 *          ▼                             ▼
 * ┌─────────────────────┐    ┌─────────────────────┐
 * │  SCENE STATE        │    │  SCENE EVENTS       │
 * │  ════════════       │    │  ════════════       │
 * │                     │    │                     │
 * │  Frame t replaces   │    │  Accumulative       │
 * │  Frame t-1          │    │  Own lifecycle      │
 * │                     │    │  May need user      │
 * │  • ROIs             │    │  interaction        │
 * │  • Marks            │    │                     │
 * │  • Points           │    │  • Events           │
 * │  • Inferences       │    │  • EventState       │
 * └─────────────────────┘    └─────────────────────┘
 *          │                             │
 *          └──────────────┬──────────────┘
 *                         ▼
 * ┌─────────────────────────────────────────────────────────────────┐
 * │  ATTENTION LAYER                                                │
 * │  ═══════════════                                               │
 * │                                                                 │
 * │  Lens decides what deserves visual focus.                       │
 * │  Based on state + events + business rules.                     │
 * └─────────────────────────────────────────────────────────────────┘
 *                         │
 *                         ▼
 * ┌─────────────────────────────────────────────────────────────────┐
 * │  RENDERING LAYER                                                │
 * │  ═══════════════                                               │
 * │                                                                 │
 * │  How to visualize: grayscale, blur, highlights, etc.           │
 * └─────────────────────────────────────────────────────────────────┘
 */
export { 
// Geometry helpers
isPolygonGeometry, isRectGeometry, isCircleGeometry, isPointGeometry, getGeometryBounds, getGeometryCentroid } from './scene-state';
export { 
// Default mappings
DefaultSceneToLensMappings, 
// Domain-specific presets
HealthcareSceneToLensMappings, IndustrialSceneToLensMappings, SecuritySceneToLensMappings, RetailSceneToLensMappings, 
// Attention mode effects
DefaultAttentionModeEffects, getEffectsForAttentionMode } from './state-machines';
export { DefaultEventHandlers } from './scene-events';
export { 
// Presets
AttentionRulePresets, SafelyYouRules, SurveillanceRules } from './attention';
export { DefaultEffectPresets } from './rendering';
export { getGeometryType, isPolygon, isRect, isCircle, isPoint } from './inference';
//# sourceMappingURL=index.js.map