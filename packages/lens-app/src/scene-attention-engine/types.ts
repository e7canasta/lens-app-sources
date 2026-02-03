/**
 * Core type definitions for the Scene Attention Engine
 * 
 * This module defines all core data structures used throughout the engine:
 * - Region types (input and tracked)
 * - Attention levels and state transitions
 * - Spatial relationships
 * - Scene state
 * - Engine configuration
 */

/**
 * Attention levels represent the semantic importance or state of a region.
 * These map to visual effects in the rendering layer.
 */
export enum AttentionLevel {
  /** Critical alert - requires immediate attention (red) */
  CRITICAL = 'CRITICAL',
  
  /** High priority - important but not critical (orange) */
  HIGH = 'HIGH',
  
  /** Medium priority - monitored zone activity (yellow) */
  MEDIUM = 'MEDIUM',
  
  /** Confirmed state - attended or verified (green) */
  CONFIRMED = 'CONFIRMED',
  
  /** Presence detected - default tracking state (white) */
  PRESENCE = 'PRESENCE',
  
  /** Contextual element - scene context (blue) */
  CONTEXTUAL = 'CONTEXTUAL',
  
  /** Background element - low priority (gray) */
  BACKGROUND = 'BACKGROUND'
}

/**
 * Bounding box coordinates for a region in the scene.
 * Coordinates are in normalized space (0-1) or pixel space depending on context.
 */
export interface BoundingBox {
  /** X coordinate of top-left corner */
  x: number;
  
  /** Y coordinate of top-left corner */
  y: number;
  
  /** Width of the bounding box */
  width: number;
  
  /** Height of the bounding box */
  height: number;
}

/**
 * Input region from the DataOrchestrator.
 * Represents a detected object or area in a single frame.
 */
export interface Region {
  /** Classification of the region (e.g., "person", "bed") */
  classification: string;
  
  /** Bounding box coordinates */
  boundingBox: BoundingBox;
  
  /** Detection confidence score (0-1) */
  confidence: number;
}

/**
 * State transition record tracking changes in attention level.
 * Used for temporal history and debugging.
 */
export interface StateTransition {
  /** Previous attention level */
  fromLevel: AttentionLevel;
  
  /** New attention level */
  toLevel: AttentionLevel;
  
  /** Timestamp when transition occurred (milliseconds) */
  timestamp: number;
  
  /** Human-readable reason for transition (e.g., "person_entered_bed") */
  reason: string;
  
  /** IDs of regions that triggered this transition */
  triggeringRelationships: string[];
}

/**
 * Tracked region with persistent state across frames.
 * Maintained by the State Manager component.
 */
export interface TrackedRegion {
  /** Unique identifier for this region */
  id: string;
  
  /** Classification of the region (e.g., "person", "bed") */
  classification: string;
  
  /** Current bounding box coordinates */
  boundingBox: BoundingBox;
  
  /** Current attention level */
  attentionLevel: AttentionLevel;
  
  /** Timestamp when region was first detected (milliseconds) */
  firstDetectedAt: number;
  
  /** Timestamp when region was last seen (milliseconds) */
  lastSeenAt: number;
  
  /** Number of consecutive frames this region has been detected */
  consecutiveDetections: number;
  
  /** History of attention level transitions */
  stateHistory: StateTransition[];
  
  /** Counters for pending transitions (target level -> frame count) */
  transitionCounters: Map<AttentionLevel, number>;
  
  /** Recent positions for spatial tracking and matching */
  spatialHistory: BoundingBox[];
}

/**
 * Spatial relationship between two regions.
 * Detected by the Spatial Relationship Analyzer.
 */
export interface SpatialRelationship {
  /** Unique identifier for this relationship */
  id: string;
  
  /** ID of the first region */
  region1Id: string;
  
  /** ID of the second region */
  region2Id: string;
  
  /** Type of relationship (e.g., "person_in_bed") */
  relationshipType: string;
  
  /** Overlap percentage (0-100) */
  overlapPercentage: number;
  
  /** Timestamp when relationship was first detected (milliseconds) */
  detectedAt: number;
  
  /** Timestamp when relationship was last confirmed (milliseconds) */
  lastConfirmedAt: number;
  
  /** Number of consecutive frames this relationship has been detected */
  consecutiveFrames: number;
}

/**
 * Complete scene state maintained across frames.
 * Contains all tracked regions and their relationships.
 */
export interface SceneState {
  /** Map of region ID to tracked region */
  regions: Map<string, TrackedRegion>;
  
  /** Current spatial relationships between regions */
  relationships: SpatialRelationship[];
  
  /** Timestamp of last state update (milliseconds) */
  lastUpdateTimestamp: number;
}

/**
 * Output region with attention level for the RegionEngine.
 * Extends the input Region with tracking metadata.
 */
export interface RegionWithAttention extends Region {
  /** Unique identifier for this region */
  id: string;
  
  /** Assigned attention level */
  attentionLevel: AttentionLevel;
  
  /** Additional metadata for rendering and debugging */
  metadata: {
    /** Timestamp when region was first detected (milliseconds) */
    firstDetectedAt: number;
    
    /** Timestamp when region was last seen (milliseconds) */
    lastSeenAt: number;
    
    /** Current relationship types this region is involved in */
    currentRelationships: string[];
  };
}

/**
 * Configuration for overlap thresholds.
 * Defines minimum overlap percentage required for different relationship types.
 */
export interface OverlapThresholds {
  /** Threshold for person-in-bed relationship (default: 0.5 = 50%) */
  person_in_bed: number;
  
  /** Extensible for future relationship types */
  [key: string]: number;
}

/**
 * Configuration for transition frame requirements.
 * Defines how many consecutive frames are needed for different transitions.
 */
export interface TransitionFrameRequirements {
  /** Default frame requirement for unspecified transitions (default: 3) */
  default: number;
  
  /** Frames required for bed detection (default: 3) */
  bed_detection: number;
  
  /** Frames required for bed to transition to empty state (default: 5) */
  bed_empty: number;
  
  /** Frames required for person-in-bed transition (default: 3) */
  person_in_bed: number;
  
  /** Frames required for person attended transition (default: 3) */
  person_attended: number;
  
  /** Extensible for future transition types */
  [key: string]: number;
}

/**
 * Configuration for region timeout periods.
 * Defines how long to maintain regions that are no longer detected.
 */
export interface RegionTimeouts {
  /** Timeout for bed regions in milliseconds (default: 30000 = 30 seconds) */
  bed: number;
  
  /** Timeout for person regions in milliseconds (default: 5000 = 5 seconds) */
  person: number;
  
  /** Extensible for future region types */
  [key: string]: number;
}

/**
 * Configuration for performance monitoring.
 */
export interface PerformanceMonitoring {
  /** Whether performance monitoring is enabled (default: true) */
  enabled: boolean;
  
  /** Threshold in milliseconds for logging slow processing (default: 10) */
  logThresholdMs: number;
}

/**
 * Complete engine configuration.
 * All parameters are configurable to tune behavior for different scenarios.
 */
export interface EngineConfiguration {
  /** Overlap thresholds for relationship detection */
  overlapThresholds: OverlapThresholds;
  
  /** Frame count requirements for state transitions */
  transitionFrameRequirements: TransitionFrameRequirements;
  
  /** Timeout periods for different region types */
  regionTimeouts: RegionTimeouts;
  
  /** Performance monitoring configuration */
  performanceMonitoring: PerformanceMonitoring;
  
  /** Maximum depth of temporal history to maintain (default: 100) */
  maxHistoryDepth: number;
}

/**
 * Default configuration values for bed monitoring scenario.
 * Provides sensible defaults that can be overridden as needed.
 * 
 * Validates: Requirements 10.4
 */
export const DEFAULT_ENGINE_CONFIG: EngineConfiguration = {
  overlapThresholds: {
    person_in_bed: 0.5, // 50% overlap required
  },
  transitionFrameRequirements: {
    default: 3,
    bed_detection: 3,
    bed_empty: 5,
    person_in_bed: 3,
    person_attended: 3,
  },
  regionTimeouts: {
    bed: 30000, // 30 seconds
    person: 5000, // 5 seconds
  },
  performanceMonitoring: {
    enabled: true,
    logThresholdMs: 10,
  },
  maxHistoryDepth: 100,
};

/**
 * Region history for temporal analysis.
 * Provides access to historical data for a specific region.
 */
export interface RegionHistory {
  /** Timestamps of all detections */
  detectionTimestamps: number[];
  
  /** History of state transitions */
  stateTransitions: StateTransition[];
  
  /** History of spatial relationships this region was involved in */
  spatialRelationships: SpatialRelationship[];
}

/**
 * Rule evaluation context containing all information needed to evaluate rules.
 * Passed to rule condition functions to determine if a rule should apply.
 * 
 * Validates: Requirements 7.1, 7.5
 */
export interface RuleEvaluationContext {
  /** The region being evaluated */
  region: TrackedRegion;
  
  /** Complete current scene state */
  sceneState: SceneState;
  
  /** All spatial relationships in the current scene */
  relationships: SpatialRelationship[];
  
  /** Current engine configuration */
  config: EngineConfiguration;
  
  /** Current timestamp (milliseconds) */
  timestamp: number;
}

/**
 * Rule condition that determines when a rule should apply.
 * Implemented as a predicate function that evaluates scene context.
 * 
 * Validates: Requirements 7.1, 7.5
 */
export interface RuleCondition {
  /**
   * Evaluate whether this condition is met for the given context.
   * 
   * @param context - Complete rule evaluation context
   * @returns true if the condition is met, false otherwise
   */
  evaluate(context: RuleEvaluationContext): boolean;
  
  /** Human-readable description of this condition */
  description: string;
}

/**
 * Rule action that specifies what should happen when a rule's condition is met.
 * Defines the target attention level and which regions are affected.
 * 
 * Validates: Requirements 7.1, 7.5
 */
export interface RuleAction {
  /** Target attention level to assign */
  targetAttentionLevel: AttentionLevel;
  
  /** Which regions should be affected by this action */
  affectedRegions: 'self' | 'related' | 'all';
  
  /** Human-readable description of this action */
  description: string;
  
  /**
   * Optional function to determine which specific regions should be affected.
   * Only used when affectedRegions is 'related'.
   * 
   * @param context - Complete rule evaluation context
   * @returns Array of region IDs that should be affected
   */
  getAffectedRegionIds?(context: RuleEvaluationContext): string[];
}

/**
 * Rule definition that combines a condition, action, and temporal requirements.
 * Rules are evaluated by the Rule Engine to determine attention level assignments.
 * 
 * Validates: Requirements 7.1, 7.5
 */
export interface Rule {
  /** Unique identifier for this rule */
  id: string;
  
  /** Human-readable name for this rule */
  name: string;
  
  /** Condition that must be met for this rule to apply */
  condition: RuleCondition;
  
  /** Action to take when condition is met */
  action: RuleAction;
  
  /** Number of consecutive frames required before applying this rule */
  requiredFrames: number;
  
  /** Priority for conflict resolution (higher = higher priority) */
  priority: number;
  
  /** Optional region classifications this rule applies to (empty = all) */
  applicableClassifications?: string[];
}

/**
 * Scenario containing a set of rules for a specific use case.
 * Scenarios can be registered with the Rule Engine to enable different monitoring modes.
 * 
 * Validates: Requirements 7.1, 7.2, 7.3
 */
export interface Scenario {
  /** Unique identifier for this scenario */
  id: string;
  
  /** Human-readable name for this scenario */
  name: string;
  
  /** Description of what this scenario monitors */
  description: string;
  
  /** Rules that define this scenario's behavior */
  rules: Rule[];
  
  /** Priority for this scenario (higher = higher priority) */
  priority: number;
  
  /** Whether this scenario is currently active */
  enabled: boolean;
}
