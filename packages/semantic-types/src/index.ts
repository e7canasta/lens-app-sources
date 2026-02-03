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

// ============================================================================
// SCENE STATE - Frame t replaces Frame t-1
// ============================================================================

export type {
    // Geometry primitives
    Point,
    Vector2D,
    BoundingBox,
    GeometryType,
    RectGeometry,
    CircleGeometry,
    PolygonGeometry,
    PointGeometry,
    Geometry,
    
    // ROIs (Regions of Interest)
    ROICategory,
    ROI,
    
    // Marks (Fixed landmarks)
    MarkType,
    Mark,
    
    // Points (Dynamic keypoints)
    KeypointType,
    DynamicPoint,
    
    // Inferences (Detections)
    InferenceClass,
    InferenceState,
    ActionState,
    Inference,
    
    // Scene state in frame (compact)
    SceneModeSummary,
    SceneAlertLevelSummary,
    SceneStateSummary,
    
    // Complete frame
    SceneStateFrame
} from './scene-state';

export {
    // Geometry helpers
    isPolygonGeometry,
    isRectGeometry,
    isCircleGeometry,
    isPointGeometry,
    getGeometryBounds,
    getGeometryCentroid
} from './scene-state';

// ============================================================================
// STATE MACHINES - Scene and Lens state machines
// ============================================================================

export type {
    // Scene (Twin) state machine
    SceneMode,
    SceneActivityLevel,
    SceneAlertLevel,
    SceneInteractionState,
    SceneState,
    
    // Lens state machine
    LensViewMode,
    LensAttentionMode,
    LensInteractionState,
    LensFocusTarget,
    LensState,
    LensStateTrigger,
    
    // Mapping
    SceneToLensMapping,
    
    // Interfaces
    ISceneStateObserver,
    ILensStateMachine,
    
    // Effects
    AttentionModeEffects
} from './state-machines';

export {
    // Default mappings
    DefaultSceneToLensMappings,
    
    // Domain-specific presets
    HealthcareSceneToLensMappings,
    IndustrialSceneToLensMappings,
    SecuritySceneToLensMappings,
    RetailSceneToLensMappings,
    
    // Attention mode effects
    DefaultAttentionModeEffects,
    getEffectsForAttentionMode
} from './state-machines';

// ============================================================================
// SCENE EVENTS - Accumulative, own lifecycle
// ============================================================================

export type {
    // Event classification
    EventCategory,
    SceneEventType,
    EventSeverity,
    
    // Event lifecycle
    EventLifecycleState,
    EventAutoResolveCondition,
    
    // Event data
    SceneEvent,
    EventState,
    
    // Event management
    IEventManager,
    
    // Event visualization
    EventVisualizationHandler,
    
    // WebSocket messages
    SceneEventMessage,
    SceneEventBatch
} from './scene-events';

export {
    DefaultEventHandlers
} from './scene-events';

// ============================================================================
// ATTENTION LAYER - What deserves visual focus
// ============================================================================

export type {
    // Modes
    AttentionMode,
    
    // Focus/Context
    FocusSource,
    FocusRegion,
    ContextRegion,
    
    // Annotations
    AnnotationType,
    Annotation,
    
    // State
    AttentionState,
    
    // Rules
    AttentionCondition,
    AttentionAction,
    AttentionRule,
    
    // Model
    AttentionModelConfig,
    IAttentionModel
} from './attention';

export {
    // Presets
    AttentionRulePresets,
    SafelyYouRules,
    SurveillanceRules
} from './attention';

// ============================================================================
// RENDERING LAYER - How to visualize attention
// ============================================================================

export type {
    // Effect primitives
    ColorEffect,
    BlurEffect,
    HighlightEffect,
    FillEffect,
    
    // Effect configs
    FocusEffectConfig,
    ContextEffectConfig,
    
    // Annotation styles
    LabelStyle,
    IndicatorStyle,
    LineStyle,
    AnnotationStyles,
    
    // Presets
    EffectPreset,
    
    // Render commands
    RegionRenderCommand,
    AnnotationRenderCommand,
    RenderBatch,
    
    // Renderer interface
    IImmersiveRenderer
} from './rendering';

export {
    DefaultEffectPresets
} from './rendering';

// ============================================================================
// LEGACY EXPORTS (for backward compatibility)
// Keep inference.ts exports aliased to new names
// ============================================================================

// Re-export old types for backward compatibility
export type {
    SemanticROI,
    SemanticPOI,
    SemanticDetection,
    SemanticEvent,
    InferenceFrame
} from './inference';

export {
    getGeometryType,
    isPolygon,
    isRect,
    isCircle,
    isPoint
} from './inference';
