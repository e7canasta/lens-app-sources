/**
 * Scene Attention Engine
 * 
 * A stateful transformation layer that maintains temporal scene context,
 * evaluates spatial relationships, and assigns semantic attention levels
 * to regions based on configurable rules.
 * 
 * @module scene-attention-engine
 */

// Export all core types
export type {
  BoundingBox,
  Region,
  TrackedRegion,
  StateTransition,
  SpatialRelationship,
  SceneState,
  RegionWithAttention,
  RegionHistory,
  OverlapThresholds,
  TransitionFrameRequirements,
  RegionTimeouts,
  PerformanceMonitoring,
  EngineConfiguration,
  RuleEvaluationContext,
  RuleCondition,
  RuleAction,
  Rule,
  Scenario,
} from './types';

export { AttentionLevel, DEFAULT_ENGINE_CONFIG } from './types';

// Components will be exported as they are implemented
// export { StateManager } from './state-manager';
// export { SpatialRelationshipAnalyzer } from './spatial-analyzer';
// export { TemporalContinuityTracker } from './temporal-tracker';
// export { RuleEngine } from './rule-engine';
// export { SceneAttentionEngine } from './engine';
