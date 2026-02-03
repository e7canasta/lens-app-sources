# Design Document: Scene Attention Engine

## Overview

The Scene Attention Engine is a stateful transformation layer that sits between the DataOrchestrator (inference data provider) and the RegionEngine (rendering layer). It implements a finite state machine pattern to maintain temporal scene context, evaluate spatial relationships, and assign semantic attention levels to regions based on configurable rules.

The engine addresses the core challenge of converting raw computer vision detections into meaningful, stable attention signals for spatial computing visualization. By maintaining state across frames and requiring temporal continuity for transitions, it prevents visual flickering and provides smooth, contextual feedback for monitoring scenarios.

### Key Design Principles

1. **Temporal Continuity**: State at time t depends on both current inferences and state at t-1
2. **Separation of Concerns**: Rule definitions are separate from execution logic
3. **Extensibility**: New scenarios can be added without modifying core engine code
4. **Performance**: Single-pass processing with efficient spatial indexing
5. **Type Safety**: Full TypeScript typing for compile-time validation

## Architecture

### Component Diagram

```mermaid
graph TB
    DO[DataOrchestrator] -->|Raw Regions| SAE[Scene Attention Engine]
    SAE -->|Regions + Attention Levels| RE[RegionEngine]
    
    subgraph Scene Attention Engine
        SM[State Manager]
        SR[Spatial Relationship Analyzer]
        RuleEng[Rule Engine]
        TC[Temporal Continuity Tracker]
        
        SM --> SR
        SR --> RuleEng
        RuleEng --> TC
        TC --> SM
    end
    
    Config[Configuration] -.->|Parameters| SAE
    Rules[Rule Definitions] -.->|Scenario Rules| RuleEng
```

### Data Flow

1. **Input**: DataOrchestrator provides array of detected regions with bounding boxes and classifications
2. **State Update**: State Manager merges current detections with previous scene state
3. **Spatial Analysis**: Spatial Relationship Analyzer calculates overlaps and relationships
4. **Rule Evaluation**: Rule Engine applies scenario-specific rules to determine desired attention levels
5. **Temporal Filtering**: Temporal Continuity Tracker enforces N-frame requirements for transitions
6. **Output**: Regions with assigned attention levels sent to RegionEngine

### State Machine Architecture

The engine implements a hierarchical state machine:

- **Scene Level**: Tracks all active regions and their relationships
- **Region Level**: Each region has its own state machine for attention level transitions
- **Transition Level**: Each potential transition has a counter tracking consecutive frames

```mermaid
stateDiagram-v2
    [*] --> PRESENCE: Person Detected
    PRESENCE --> MEDIUM: In Bed Alone (N frames)
    MEDIUM --> CONFIRMED: Second Person Present (N frames)
    MEDIUM --> PRESENCE: Left Bed (N frames)
    CONFIRMED --> MEDIUM: Second Person Left (N frames)
    CONFIRMED --> PRESENCE: Left Bed (N frames)
    PRESENCE --> [*]: Timeout
    
    note right of PRESENCE: White - Default tracking
    note right of MEDIUM: Yellow - In monitored zone
    note right of CONFIRMED: Green - Attended
```

## Components and Interfaces

### 1. State Manager

**Responsibility**: Maintain scene state across frames, track region history, handle region lifecycle.

**Interface**:
```typescript
interface StateManager {
  // Update scene state with new detections
  updateState(currentRegions: Region[], timestamp: number): SceneState;
  
  // Get current scene state
  getState(): SceneState;
  
  // Remove stale regions that exceeded timeout
  pruneStaleRegions(currentTimestamp: number): void;
  
  // Get region history for temporal analysis
  getRegionHistory(regionId: string): RegionHistory | undefined;
}

interface SceneState {
  regions: Map<string, TrackedRegion>;
  relationships: SpatialRelationship[];
  lastUpdateTimestamp: number;
}

interface TrackedRegion {
  id: string;
  classification: string;
  boundingBox: BoundingBox;
  attentionLevel: AttentionLevel;
  firstDetectedAt: number;
  lastSeenAt: number;
  stateHistory: StateTransition[];
  transitionCounters: Map<AttentionLevel, number>;
}

interface RegionHistory {
  detectionTimestamps: number[];
  stateTransitions: StateTransition[];
  spatialRelationships: SpatialRelationship[];
}
```

**Key Behaviors**:
- Assigns unique IDs to regions using spatial proximity matching across frames
- Maintains region state even when temporarily not detected (up to timeout)
- Tracks transition counters for each possible attention level change
- Prunes regions that haven't been seen within timeout period

### 2. Spatial Relationship Analyzer

**Responsibility**: Calculate geometric relationships between regions, detect overlaps, classify spatial relationships.

**Interface**:
```typescript
interface SpatialRelationshipAnalyzer {
  // Analyze all spatial relationships in current scene
  analyzeRelationships(regions: TrackedRegion[]): SpatialRelationship[];
  
  // Calculate overlap percentage between two regions
  calculateOverlap(region1: BoundingBox, region2: BoundingBox): number;
  
  // Check if overlap meets threshold for relationship type
  meetsOverlapThreshold(
    overlap: number, 
    relationshipType: string
  ): boolean;
}

interface SpatialRelationship {
  region1Id: string;
  region2Id: string;
  relationshipType: string; // e.g., "person_in_bed"
  overlapPercentage: number;
  detectedAt: number;
}

interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}
```

**Key Algorithms**:

**Overlap Calculation**:
```
overlap_area = intersection(box1, box2).area
smaller_area = min(box1.area, box2.area)
overlap_percentage = (overlap_area / smaller_area) * 100
```

**Relationship Classification**:
- Person + Bed with >50% overlap → "person_in_bed"
- Multiple people + same bed → "multiple_occupants"
- Extensible for future scenarios (person + shelf, person + zone, etc.)

### 3. Rule Engine

**Responsibility**: Evaluate scenario-specific rules, determine desired attention levels based on context.

**Interface**:
```typescript
interface RuleEngine {
  // Register a new scenario with its rules
  registerScenario(scenario: Scenario): void;
  
  // Evaluate all active scenarios and determine attention levels
  evaluateRules(
    sceneState: SceneState,
    relationships: SpatialRelationship[]
  ): Map<string, AttentionLevel>;
  
  // Get applicable rules for a specific region
  getApplicableRules(region: TrackedRegion): Rule[];
}

interface Scenario {
  name: string;
  rules: Rule[];
  priority: number; // For conflict resolution
}

interface Rule {
  id: string;
  name: string;
  condition: RuleCondition;
  action: RuleAction;
  requiredFrames: number; // Temporal continuity requirement
}

interface RuleCondition {
  // Predicate function that evaluates scene context
  evaluate(
    region: TrackedRegion,
    sceneState: SceneState,
    relationships: SpatialRelationship[]
  ): boolean;
}

interface RuleAction {
  targetAttentionLevel: AttentionLevel;
  affectedRegions: 'self' | 'related' | 'all';
}
```

**Bed Monitoring Scenario Rules**:

1. **Bed Initial Detection**:
   - Condition: Region classification = "bed" AND first detection
   - Action: Set attention level to CONTEXTUAL
   - Required frames: 3

2. **Bed Empty State**:
   - Condition: Bed region AND no person overlap for N frames
   - Action: Set attention level to BACKGROUND
   - Required frames: 5

3. **Bed Occupied State**:
   - Condition: Bed region AND person overlap detected
   - Action: Set attention level to MEDIUM
   - Required frames: 3

4. **Person Default State**:
   - Condition: Person region AND no bed overlap
   - Action: Set attention level to PRESENCE
   - Required frames: 1

5. **Person In Bed Alone**:
   - Condition: Person region AND bed overlap AND no other person in same bed
   - Action: Set attention level to MEDIUM
   - Required frames: 3

6. **Person Attended**:
   - Condition: Person region AND bed overlap AND another person in same bed
   - Action: Set attention level to CONFIRMED (for first person)
   - Required frames: 3

### 4. Temporal Continuity Tracker

**Responsibility**: Enforce N-frame requirements for state transitions, prevent flickering.

**Interface**:
```typescript
interface TemporalContinuityTracker {
  // Update transition counters based on desired states
  updateTransitionCounters(
    region: TrackedRegion,
    desiredAttentionLevel: AttentionLevel
  ): void;
  
  // Check if transition should be executed
  shouldTransition(
    region: TrackedRegion,
    targetAttentionLevel: AttentionLevel
  ): boolean;
  
  // Execute transition and reset counters
  executeTransition(
    region: TrackedRegion,
    newAttentionLevel: AttentionLevel,
    timestamp: number
  ): void;
  
  // Reset counters when conditions no longer met
  resetTransitionCounter(
    region: TrackedRegion,
    attentionLevel: AttentionLevel
  ): void;
}
```

**Key Behaviors**:
- Maintains a counter for each possible transition per region
- Increments counter when rule condition is met
- Resets counter to 0 when condition is no longer met
- Executes transition only when counter reaches required threshold
- Records transition in region's state history

### 5. Scene Attention Engine (Main Orchestrator)

**Responsibility**: Coordinate all components, provide main processing interface.

**Interface**:
```typescript
interface SceneAttentionEngine {
  // Process a frame and return regions with attention levels
  processFrame(
    regions: Region[],
    timestamp: number
  ): RegionWithAttention[];
  
  // Configure engine parameters
  configure(config: EngineConfiguration): void;
  
  // Get current configuration
  getConfiguration(): EngineConfiguration;
  
  // Register a new scenario
  addScenario(scenario: Scenario): void;
}

interface Region {
  classification: string;
  boundingBox: BoundingBox;
  confidence: number;
}

interface RegionWithAttention extends Region {
  id: string;
  attentionLevel: AttentionLevel;
  metadata: {
    firstDetectedAt: number;
    lastSeenAt: number;
    currentRelationships: string[];
  };
}

interface EngineConfiguration {
  overlapThresholds: {
    person_in_bed: number; // Default: 0.5 (50%)
  };
  transitionFrameRequirements: {
    default: number; // Default: 3
    bed_detection: number; // Default: 3
    bed_empty: number; // Default: 5
    person_in_bed: number; // Default: 3
    person_attended: number; // Default: 3
  };
  regionTimeouts: {
    bed: number; // Default: 30000ms (30 seconds)
    person: number; // Default: 5000ms (5 seconds)
  };
  performanceMonitoring: {
    enabled: boolean;
    logThresholdMs: number; // Default: 10ms
  };
}

enum AttentionLevel {
  CRITICAL = 'CRITICAL',
  HIGH = 'HIGH',
  MEDIUM = 'MEDIUM',
  CONFIRMED = 'CONFIRMED',
  PRESENCE = 'PRESENCE',
  CONTEXTUAL = 'CONTEXTUAL',
  BACKGROUND = 'BACKGROUND'
}
```

**Processing Algorithm**:
```typescript
function processFrame(regions: Region[], timestamp: number): RegionWithAttention[] {
  // 1. Update scene state with current detections
  const sceneState = stateManager.updateState(regions, timestamp);
  
  // 2. Analyze spatial relationships
  const relationships = spatialAnalyzer.analyzeRelationships(
    Array.from(sceneState.regions.values())
  );
  
  // 3. Evaluate rules to determine desired attention levels
  const desiredLevels = ruleEngine.evaluateRules(sceneState, relationships);
  
  // 4. Apply temporal continuity filtering
  for (const [regionId, desiredLevel] of desiredLevels) {
    const region = sceneState.regions.get(regionId);
    if (!region) continue;
    
    temporalTracker.updateTransitionCounters(region, desiredLevel);
    
    if (temporalTracker.shouldTransition(region, desiredLevel)) {
      temporalTracker.executeTransition(region, desiredLevel, timestamp);
    }
  }
  
  // 5. Prune stale regions
  stateManager.pruneStaleRegions(timestamp);
  
  // 6. Convert to output format
  return Array.from(sceneState.regions.values()).map(convertToOutput);
}
```

## Data Models

### Core Data Structures

**TrackedRegion** (Internal State):
```typescript
interface TrackedRegion {
  id: string;                          // Unique identifier
  classification: string;              // "person", "bed", etc.
  boundingBox: BoundingBox;           // Current position
  attentionLevel: AttentionLevel;     // Current attention state
  firstDetectedAt: number;            // Timestamp of first detection
  lastSeenAt: number;                 // Timestamp of last detection
  consecutiveDetections: number;      // Count of consecutive frames detected
  stateHistory: StateTransition[];    // History of attention level changes
  transitionCounters: Map<AttentionLevel, number>; // Counters for pending transitions
  spatialHistory: BoundingBox[];      // Recent positions for tracking
}
```

**StateTransition** (History Record):
```typescript
interface StateTransition {
  fromLevel: AttentionLevel;
  toLevel: AttentionLevel;
  timestamp: number;
  reason: string; // e.g., "person_entered_bed", "timeout"
  triggeringRelationships: string[]; // IDs of related regions
}
```

**SpatialRelationship** (Relationship Record):
```typescript
interface SpatialRelationship {
  id: string;                    // Unique relationship ID
  region1Id: string;             // First region
  region2Id: string;             // Second region
  relationshipType: string;      // "person_in_bed", etc.
  overlapPercentage: number;     // 0-100
  detectedAt: number;            // First detection timestamp
  lastConfirmedAt: number;       // Most recent confirmation
  consecutiveFrames: number;     // Stability counter
}
```

### Region ID Assignment Strategy

To maintain temporal continuity, regions must be matched across frames:

1. **Spatial Proximity Matching**: 
   - Calculate distance between current detection and all tracked regions
   - Match to closest tracked region within threshold distance
   - Threshold: 20% of frame diagonal

2. **Classification Consistency**:
   - Only match regions with same classification
   - Prevents person being matched to bed

3. **New Region Creation**:
   - If no match found, create new tracked region with new UUID
   - Initialize all counters and history

4. **Confidence Scoring**:
   - Use weighted score: 70% spatial proximity + 30% size similarity
   - Helps handle occlusion and perspective changes

## Error Handling

### Error Categories and Strategies

1. **Invalid Input Data**:
   - Missing bounding box coordinates → Skip region, log warning
   - Invalid classification → Use "unknown" classification, process normally
   - Negative dimensions → Skip region, log error

2. **Performance Degradation**:
   - Processing time exceeds 10ms → Log performance warning with region count
   - Memory usage exceeds threshold → Trigger aggressive pruning of old history
   - Too many regions (>100) → Log warning, process all but monitor performance

3. **State Inconsistencies**:
   - Region ID collision → Generate new ID, log error
   - Invalid attention level transition → Reject transition, log error, maintain current state
   - Missing relationship data → Skip rule evaluation for that relationship

4. **Configuration Errors**:
   - Invalid threshold values → Use default values, log warning
   - Negative frame requirements → Use absolute value, log warning
   - Missing required configuration → Use defaults, log info

### Error Recovery

- **Graceful Degradation**: Continue processing subsequent frames even if current frame has errors
- **State Preservation**: Never corrupt scene state due to single frame errors
- **Logging**: All errors logged with context (timestamp, region IDs, frame number)
- **Metrics**: Track error rates for monitoring and alerting

## Testing Strategy

The Scene Attention Engine requires comprehensive testing across multiple dimensions: correctness of spatial calculations, state machine transitions, temporal continuity, and performance characteristics.

### Testing Approach

**Dual Testing Strategy**:
- **Unit Tests**: Verify specific examples, edge cases, and error conditions for individual components
- **Property-Based Tests**: Verify universal properties across randomized inputs to ensure correctness at scale

Unit tests focus on concrete scenarios and integration points, while property-based tests validate that core invariants hold across all possible inputs. This combination provides both specific regression protection and broad correctness guarantees.

### Property-Based Testing Configuration

- **Library**: fast-check (TypeScript property-based testing library)
- **Iterations**: Minimum 100 runs per property test
- **Tagging**: Each property test must reference its design document property
- **Tag Format**: `// Feature: scene-attention-engine, Property N: [property text]`

### Unit Testing Focus Areas

1. **Spatial Relationship Analyzer**:
   - Overlap calculation with known bounding boxes
   - Edge cases: zero-area regions, fully contained regions, no overlap
   - Threshold boundary conditions

2. **State Manager**:
   - Region ID assignment and matching across frames
   - Timeout and pruning behavior
   - History tracking and retrieval

3. **Rule Engine**:
   - Individual rule evaluation with specific scene configurations
   - Rule priority and conflict resolution
   - Scenario registration and activation

4. **Temporal Continuity Tracker**:
   - Counter increment and reset logic
   - Transition execution timing
   - Multiple simultaneous pending transitions

5. **Integration Tests**:
   - End-to-end frame processing with known sequences
   - Bed monitoring scenario with scripted detection sequences
   - Performance benchmarks with varying region counts

### Test Data Generation

For property-based tests, generators will create:
- Random bounding boxes with valid coordinates
- Random region classifications from defined set
- Random timestamps in valid ranges
- Random scene configurations with multiple regions
- Random detection sequences simulating real inference data

### Performance Testing

- Benchmark processing time with 10, 25, 50, 100 regions
- Memory profiling for long-running sessions (1000+ frames)
- Stress testing with rapid state changes
- Target: <10ms for 50 regions on typical hardware


## Correctness Properties

A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.

The following properties define the correctness criteria for the Scene Attention Engine. Each property is universally quantified and will be validated through property-based testing with randomized inputs.

### Property 1: Region State Persistence Within Timeout

*For any* tracked region, if it is not detected in the current frame but was detected within the timeout period, the engine should maintain the region in scene state with its last known position and attention level.

**Validates: Requirements 1.2, 4.5**

### Property 2: Region Removal After Timeout

*For any* tracked region, if it has not been detected for longer than its configured timeout period, the engine should remove it from scene state.

**Validates: Requirements 1.3**

### Property 3: Temporal History Invariant

*For any* tracked region in scene state, the region should have a non-empty history containing at least the initial detection timestamp and current attention level.

**Validates: Requirements 1.4**

### Property 4: State Depends on Prior State

*For any* two frames with identical detection data but different prior scene states, processing those frames should produce different outputs, demonstrating that state at time t depends on state at t-1.

**Validates: Requirements 1.5**

### Property 5: Overlap Calculation Correctness

*For any* two regions with bounding boxes, the calculated overlap percentage should equal the intersection area divided by the smaller region's area, multiplied by 100.

**Validates: Requirements 2.2**

### Property 6: Overlap Threshold Respects Configuration

*For any* configured overlap threshold and pair of regions, if the overlap percentage is below the threshold, no relationship should be detected; if at or above the threshold, a relationship should be detected.

**Validates: Requirements 2.3**

### Property 7: Person-Bed Relationship Classification

*For any* person region and bed region where overlap exceeds the configured threshold, the engine should classify the relationship as "person_in_bed".

**Validates: Requirements 2.4**

### Property 8: Multiple Simultaneous Relationships

*For any* region that overlaps multiple other regions above their respective thresholds, the engine should detect all applicable relationships simultaneously.

**Validates: Requirements 2.5**

### Property 9: Transition Counter Lifecycle

*For any* region with a pending transition, if the transition condition is met for N consecutive frames (where N is the configured threshold), the transition should execute; if the condition stops being met before N frames, the counter should reset to zero.

**Validates: Requirements 3.1, 3.2, 3.3**

### Property 10: Configurable Transition Timing

*For any* transition type with a configured frame threshold, the transition should execute after exactly that many consecutive frames with the condition met, not before or after.

**Validates: Requirements 3.4**

### Property 11: Transition History Recording

*For any* region that undergoes an attention level transition, the region's history should contain a state transition record with the from-level, to-level, and timestamp.

**Validates: Requirements 3.5**

### Property 12: State Machine Follows Defined Rules

*For any* region and scene context, the attention level assigned should be consistent with the defined rules for that region's classification and spatial relationships, and transitions should only occur along valid paths in the state machine.

**Validates: Requirements 4.2, 4.3, 4.4, 5.2, 5.3, 5.4**

### Property 13: Multiple Occupant Priority

*For any* bed region with multiple overlapping person regions, the person who was detected in the bed first should have CONFIRMED attention level, and others should have MEDIUM attention level.

**Validates: Requirements 5.5**

### Property 14: Exactly One Attention Level

*For any* region in the output, the region should have exactly one attention level assigned—not zero, not multiple.

**Validates: Requirements 6.4**

### Property 15: Invalid Transition Rejection

*For any* attempted transition that violates the defined state machine rules (e.g., BACKGROUND directly to CRITICAL without intermediate states), the engine should reject the transition and maintain the current attention level.

**Validates: Requirements 6.5**

### Property 16: Scenario Registration and Evaluation

*For any* registered scenario with custom rules, when processing frames that match the scenario's conditions, the engine should evaluate the scenario's rules and apply the resulting attention levels.

**Validates: Requirements 7.2**

### Property 17: Multiple Scenario Independence

*For any* two registered scenarios with non-overlapping region classifications, both scenarios should be evaluated independently, and regions should receive attention levels from their respective scenarios.

**Validates: Requirements 7.3**

### Property 18: Context-Aware Rule Application

*For any* rule with specific classification and relationship conditions, the rule should only be applied to regions that match those conditions, not to all regions indiscriminately.

**Validates: Requirements 7.4**

### Property 19: Bounded History Depth

*For any* region tracked over many frames, the temporal history depth should never exceed the configured maximum, preventing unbounded memory growth.

**Validates: Requirements 8.3**

### Property 20: Output Format Consistency

*For any* processed frame, all output regions should have the required fields (id, classification, boundingBox, attentionLevel, metadata) with valid values.

**Validates: Requirements 9.2**

### Property 21: Functional Purity

*For any* input frame data and scene state, calling processFrame multiple times with the same inputs should produce identical outputs, demonstrating no hidden side effects.

**Validates: Requirements 9.3**

### Property 22: Error Recovery Continuity

*For any* frame that causes an error during processing, the engine should handle the error gracefully and successfully process the next frame without corruption of scene state.

**Validates: Requirements 9.5**

### Property 23: Configuration Affects Behavior

*For any* configurable parameter (overlap threshold, frame count, timeout), changing the parameter value should result in observable changes in engine behavior consistent with the new value.

**Validates: Requirements 10.1**

### Property 24: Dynamic Configuration Application

*For any* configuration update made during processing, the new configuration should be applied to the next frame processed without requiring engine restart or state reset.

**Validates: Requirements 10.2**

### Property 25: Configuration Validation

*For any* invalid configuration value (negative thresholds, zero timeouts, etc.), the engine should reject the configuration and return a descriptive error message.

**Validates: Requirements 10.3**

### Edge Cases and Examples

The following scenarios should be tested as specific examples or edge cases in unit tests:

- **Initial State Assignment**: Bed regions start with CONTEXTUAL, person regions start with PRESENCE (Requirements 4.1, 5.1)
- **Performance Benchmark**: Processing 50 regions completes within 10ms (Requirement 8.1)
- **Performance Logging**: Slow processing triggers performance log entries (Requirement 8.5)
- **Input Format Compatibility**: Standard DataOrchestrator format is accepted (Requirement 9.1)
- **Zero-Area Regions**: Regions with zero width or height are handled gracefully
- **Fully Contained Regions**: Small region fully inside large region calculates 100% overlap
- **No Overlap**: Non-overlapping regions calculate 0% overlap
- **Boundary Conditions**: Regions touching at edges (zero overlap area)
- **Single Frame Transition**: Transitions requiring 1 frame execute immediately
- **Empty Scene**: Processing frame with no regions returns empty output
- **Configuration Defaults**: Default configuration values are sensible for bed monitoring
