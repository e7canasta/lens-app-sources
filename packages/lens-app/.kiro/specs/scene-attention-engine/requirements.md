# Requirements Document: Scene Attention Engine

## Introduction

The Scene Attention Engine is a core component of the spatial computing lens application that manages scene state with temporal continuity, applies attention rules based on spatial relationships, and assigns semantic attention levels to regions. The engine implements a finite state machine pattern to maintain scene context across frames, preventing visual flickering and providing meaningful attention signals for healthcare monitoring scenarios.

## Glossary

- **Scene_Attention_Engine**: The system component responsible for managing scene state, applying attention rules, and assigning attention levels to regions
- **Region**: A detected object or area in the scene with bounding box coordinates and classification (person, bed, etc.)
- **Attention_Level**: A semantic classification indicating the importance or state of a region (CRITICAL, HIGH, MEDIUM, CONFIRMED, PRESENCE, CONTEXTUAL, BACKGROUND)
- **Scene_State**: The temporal context maintained across frames, including region history and relationship tracking
- **Spatial_Overlap**: The geometric intersection between two regions, measured as a percentage of area overlap
- **Temporal_Continuity**: The requirement that state transitions occur only after N consecutive frames to prevent flickering
- **DataOrchestrator**: The upstream component that provides inference data and detected regions
- **RegionEngine**: The downstream component that renders regions with visual effects based on attention levels
- **Bed_Monitoring_Scenario**: The initial use case tracking bed occupancy and person presence for healthcare monitoring
- **State_Transition**: A change in region attention level based on scene context and rules
- **Rule_Engine**: The subsystem that evaluates spatial relationships and determines attention level assignments

## Requirements

### Requirement 1: Scene State Management

**User Story:** As a healthcare monitor, I want the system to maintain scene context across frames, so that temporary detection failures don't cause me to lose track of important regions.

#### Acceptance Criteria

1. WHEN a region is detected for the first time, THE Scene_Attention_Engine SHALL create a persistent state entry for that region
2. WHEN inference data temporarily fails to detect a previously tracked region, THE Scene_Attention_Engine SHALL maintain the region state for a configurable timeout period
3. WHEN a tracked region is not detected for longer than the timeout period, THE Scene_Attention_Engine SHALL remove the region from scene state
4. THE Scene_Attention_Engine SHALL store temporal history for each tracked region including detection timestamps and state transitions
5. WHEN processing a new frame, THE Scene_Attention_Engine SHALL update scene state based on both current inference data and previous state

### Requirement 2: Spatial Relationship Analysis

**User Story:** As a system, I want to detect spatial relationships between regions, so that I can apply context-aware attention rules.

#### Acceptance Criteria

1. WHEN two regions are present in the scene, THE Scene_Attention_Engine SHALL calculate the spatial overlap percentage between them
2. WHEN calculating overlap, THE Scene_Attention_Engine SHALL use bounding box intersection area divided by the smaller region's area
3. THE Scene_Attention_Engine SHALL support configurable overlap thresholds for different relationship types
4. WHEN a person region overlaps a bed region above the configured threshold, THE Scene_Attention_Engine SHALL classify the relationship as "person in bed"
5. THE Scene_Attention_Engine SHALL detect multiple simultaneous spatial relationships for a single region

### Requirement 3: Temporal Continuity for State Transitions

**User Story:** As a system, I want state transitions to require multiple consecutive frames, so that flickering detections don't cause visual noise.

#### Acceptance Criteria

1. WHEN a condition for state transition is met, THE Scene_Attention_Engine SHALL increment a transition counter for that region
2. WHEN a transition counter reaches the configured threshold (N consecutive frames), THE Scene_Attention_Engine SHALL execute the state transition
3. WHEN a transition condition is no longer met before reaching the threshold, THE Scene_Attention_Engine SHALL reset the transition counter to zero
4. THE Scene_Attention_Engine SHALL support configurable frame thresholds for different transition types
5. WHEN a region transitions to a new attention level, THE Scene_Attention_Engine SHALL record the transition timestamp in the region's history

### Requirement 4: Bed Region Persistence and State Management

**User Story:** As a healthcare monitor, I want the bed to be tracked persistently once detected, so I don't lose context when inference temporarily fails.

#### Acceptance Criteria

1. WHEN a bed region is detected for the first time, THE Scene_Attention_Engine SHALL assign it CONTEXTUAL attention level (blue)
2. WHEN a bed region has been tracked for N consecutive frames with no person overlap, THE Scene_Attention_Engine SHALL transition it to BACKGROUND attention level (gray)
3. WHEN a person region overlaps a bed region, THE Scene_Attention_Engine SHALL transition the bed to MEDIUM attention level (yellow)
4. WHEN all person regions stop overlapping a bed region, THE Scene_Attention_Engine SHALL transition the bed back to BACKGROUND attention level after N consecutive frames
5. WHEN a bed region is not detected for the configured timeout period, THE Scene_Attention_Engine SHALL maintain the last known bed state and position

### Requirement 5: Person Region Attention Transitions

**User Story:** As a healthcare monitor, I want people in bed to show appropriate attention levels, so I know their monitoring status at a glance.

#### Acceptance Criteria

1. WHEN a person region is first detected, THE Scene_Attention_Engine SHALL assign it PRESENCE attention level (white)
2. WHEN a person region overlaps a bed region and is alone, THE Scene_Attention_Engine SHALL transition the person to MEDIUM attention level (yellow) after N consecutive frames
3. WHEN a second person region is detected overlapping the same bed region, THE Scene_Attention_Engine SHALL transition the first person to CONFIRMED attention level (green) after N consecutive frames
4. WHEN a person region stops overlapping a bed region, THE Scene_Attention_Engine SHALL transition the person back to PRESENCE attention level after N consecutive frames
5. WHEN multiple people are in the same bed, THE Scene_Attention_Engine SHALL assign CONFIRMED attention level to the person who entered first and MEDIUM to others

### Requirement 6: Attention Level Assignment

**User Story:** As a developer, I want attention levels to map consistently to visual representations, so the rendering layer can display appropriate effects.

#### Acceptance Criteria

1. THE Scene_Attention_Engine SHALL support seven attention levels: CRITICAL, HIGH, MEDIUM, CONFIRMED, PRESENCE, CONTEXTUAL, BACKGROUND
2. WHEN assigning an attention level to a region, THE Scene_Attention_Engine SHALL include the level in the region output data
3. THE Scene_Attention_Engine SHALL maintain a mapping between attention levels and their semantic meanings
4. WHEN outputting regions to the RegionEngine, THE Scene_Attention_Engine SHALL ensure each region has exactly one attention level assigned
5. THE Scene_Attention_Engine SHALL validate that attention level transitions follow defined rules and log invalid transitions

### Requirement 7: Rule Engine Extensibility

**User Story:** As a developer, I want an extensible rule engine, so I can add retail and industrial scenarios later without major refactoring.

#### Acceptance Criteria

1. THE Scene_Attention_Engine SHALL implement a rule evaluation system that separates rule definitions from execution logic
2. WHEN adding a new scenario, THE Scene_Attention_Engine SHALL support registering new rule sets without modifying core engine code
3. THE Scene_Attention_Engine SHALL support multiple active scenarios simultaneously with independent rule evaluation
4. WHEN evaluating rules, THE Scene_Attention_Engine SHALL apply scenario-specific rules based on region classifications and scene context
5. THE Scene_Attention_Engine SHALL provide a rule definition interface that specifies conditions, actions, and transition requirements

### Requirement 8: Performance Requirements

**User Story:** As a system, I want the attention engine to process frames efficiently, so it doesn't impact the 30fps rendering target.

#### Acceptance Criteria

1. WHEN processing a frame with up to 50 regions, THE Scene_Attention_Engine SHALL complete processing within 10 milliseconds
2. THE Scene_Attention_Engine SHALL use efficient spatial indexing for overlap detection to minimize computational complexity
3. WHEN maintaining temporal history, THE Scene_Attention_Engine SHALL limit history depth to prevent unbounded memory growth
4. THE Scene_Attention_Engine SHALL process regions in a single pass without requiring multiple iterations
5. WHEN performance thresholds are exceeded, THE Scene_Attention_Engine SHALL log performance metrics for monitoring

### Requirement 9: Integration with Existing Architecture

**User Story:** As a developer, I want the attention engine to integrate seamlessly with existing components, so it fits naturally into the three-layer architecture.

#### Acceptance Criteria

1. WHEN receiving data from DataOrchestrator, THE Scene_Attention_Engine SHALL accept regions in the standard format with bounding boxes and classifications
2. WHEN outputting to RegionEngine, THE Scene_Attention_Engine SHALL provide regions with attention levels in the expected format
3. THE Scene_Attention_Engine SHALL operate as a pure transformation layer between DataOrchestrator and RegionEngine without side effects
4. THE Scene_Attention_Engine SHALL support React hooks for integration into the component lifecycle
5. WHEN errors occur during processing, THE Scene_Attention_Engine SHALL handle them gracefully and continue processing subsequent frames

### Requirement 10: Configuration and Tuning

**User Story:** As a system administrator, I want to configure attention engine parameters, so I can tune behavior for different deployment scenarios.

#### Acceptance Criteria

1. THE Scene_Attention_Engine SHALL support configurable parameters for overlap thresholds, frame count requirements, and timeout periods
2. WHEN configuration is updated, THE Scene_Attention_Engine SHALL apply new parameters to subsequent frame processing without requiring restart
3. THE Scene_Attention_Engine SHALL validate configuration parameters and reject invalid values with descriptive error messages
4. THE Scene_Attention_Engine SHALL provide default configuration values suitable for the bed monitoring scenario
5. THE Scene_Attention_Engine SHALL expose configuration through a typed interface for compile-time validation
