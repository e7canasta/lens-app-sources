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
export type { Point, Vector2D, BoundingBox, GeometryType, RectGeometry, CircleGeometry, PolygonGeometry, PointGeometry, Geometry, ROICategory, ROI, MarkType, Mark, KeypointType, DynamicPoint, InferenceClass, InferenceState, ActionState, Inference, SceneModeSummary, SceneAlertLevelSummary, SceneStateSummary, SceneStateFrame } from './scene-state';
export { isPolygonGeometry, isRectGeometry, isCircleGeometry, isPointGeometry, getGeometryBounds, getGeometryCentroid } from './scene-state';
export type { SceneMode, SceneActivityLevel, SceneAlertLevel, SceneInteractionState, SceneState, LensViewMode, LensAttentionMode, LensInteractionState, LensFocusTarget, LensState, LensStateTrigger, SceneToLensMapping, ISceneStateObserver, ILensStateMachine, AttentionModeEffects } from './state-machines';
export { DefaultSceneToLensMappings, HealthcareSceneToLensMappings, IndustrialSceneToLensMappings, SecuritySceneToLensMappings, RetailSceneToLensMappings, DefaultAttentionModeEffects, getEffectsForAttentionMode } from './state-machines';
export type { EventCategory, SceneEventType, EventSeverity, EventLifecycleState, EventAutoResolveCondition, SceneEvent, EventState, IEventManager, EventVisualizationHandler, SceneEventMessage, SceneEventBatch } from './scene-events';
export { DefaultEventHandlers } from './scene-events';
export type { AttentionMode, FocusSource, FocusRegion, ContextRegion, AnnotationType, Annotation, AttentionState, AttentionCondition, AttentionAction, AttentionRule, AttentionModelConfig, IAttentionModel } from './attention';
export { AttentionRulePresets, SafelyYouRules, SurveillanceRules } from './attention';
export type { ColorEffect, BlurEffect, HighlightEffect, FillEffect, FocusEffectConfig, ContextEffectConfig, LabelStyle, IndicatorStyle, LineStyle, AnnotationStyles, EffectPreset, RegionRenderCommand, AnnotationRenderCommand, RenderBatch, IImmersiveRenderer } from './rendering';
export { DefaultEffectPresets } from './rendering';
export type { SemanticROI, SemanticPOI, SemanticDetection, SemanticEvent, InferenceFrame } from './inference';
export { getGeometryType, isPolygon, isRect, isCircle, isPoint } from './inference';
//# sourceMappingURL=index.d.ts.map