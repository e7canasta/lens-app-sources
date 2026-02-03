# Implementation Plan: Scene Attention Engine

## Overview

This implementation plan breaks down the Scene Attention Engine into discrete, incremental coding tasks. The approach follows a bottom-up strategy: build core utilities first, then individual components, then integrate them into the main orchestrator, and finally wire everything into the existing application architecture.

Each task builds on previous work, with property-based tests placed close to implementation to catch errors early. The plan focuses on the bed monitoring scenario as the initial use case, with extensibility built in for future scenarios.

## Tasks

- [x] 1. Set up core types and data structures
  - Create TypeScript interfaces for all core data models (Region, TrackedRegion, BoundingBox, AttentionLevel enum, SpatialRelationship, StateTransition, SceneState)
  - Create EngineConfiguration interface with default values for bed monitoring scenario
  - Set up fast-check library for property-based testing
  - _Requirements: 1.4, 6.1, 10.4_

- [ ] 2. Implement Spatial Relationship Analyzer
  - [x] 2.1 Implement bounding box overlap calculation
    - Write calculateOverlap function using intersection area / smaller area formula
    - Handle edge cases: zero-area regions, fully contained regions, no overlap
    - _Requirements: 2.1, 2.2_
  
  - [ ]* 2.2 Write property test for overlap calculation correctness
    - **Property 5: Overlap Calculation Correctness**
    - **Validates: Requirements 2.2**
  
  - [x] 2.3 Implement relationship detection and classification
    - Write analyzeRelationships function to detect all region pairs
    - Implement person-bed relationship classification based on overlap threshold
    - Support multiple simultaneous relationships per region
    - _Requirements: 2.4, 2.5_
  
  - [ ]* 2.4 Write property tests for relationship detection
    - **Property 6: Overlap Threshold Respects Configuration**
    - **Property 7: Person-Bed Relationship Classification**
    - **Property 8: Multiple Simultaneous Relationships**
    - **Validates: Requirements 2.3, 2.4, 2.5**
  
  - [ ]* 2.5 Write unit tests for spatial analyzer edge cases
    - Test zero-area regions, fully contained regions, boundary touching
    - Test empty scene, single region scenarios
    - _Requirements: 2.1, 2.2_

- [ ] 3. Implement State Manager
  - [x] 3.1 Implement region ID assignment and matching
    - Write spatial proximity matching algorithm (distance + size similarity)
    - Implement new region creation with UUID generation
    - Handle classification consistency in matching
    - _Requirements: 1.1, 1.5_
  
  - [x] 3.2 Implement scene state update logic
    - Write updateState function to merge current detections with prior state
    - Update lastSeenAt timestamps for matched regions
    - Create new TrackedRegion entries for unmatched detections
    - Initialize transition counters and history for new regions
    - _Requirements: 1.1, 1.5_
  
  - [ ]* 3.3 Write property tests for state management
    - **Property 3: Temporal History Invariant**
    - **Property 4: State Depends on Prior State**
    - **Validates: Requirements 1.4, 1.5**
  
  - [x] 3.4 Implement region persistence and timeout logic
    - Write pruneStaleRegions function to remove timed-out regions
    - Implement configurable timeout periods per region classification
    - Maintain regions not detected in current frame if within timeout
    - _Requirements: 1.2, 1.3_
  
  - [ ]* 3.5 Write property tests for persistence and timeout
    - **Property 1: Region State Persistence Within Timeout**
    - **Property 2: Region Removal After Timeout**
    - **Validates: Requirements 1.2, 1.3**
  
  - [x] 3.6 Implement history tracking
    - Write functions to append state transitions to region history
    - Implement bounded history depth with oldest entry removal
    - Write getRegionHistory function for temporal analysis
    - _Requirements: 1.4, 8.3_
  
  - [ ]* 3.7 Write property test for bounded history
    - **Property 19: Bounded History Depth**
    - **Validates: Requirements 8.3**

- [~] 4. Checkpoint - Ensure core utilities work correctly
  - Run all tests for Spatial Analyzer and State Manager
  - Verify property tests pass with 100+ iterations
  - Ask user if questions arise

- [ ] 5. Implement Temporal Continuity Tracker
  - [x] 5.1 Implement transition counter management
    - Write updateTransitionCounters to increment counters when conditions met
    - Write resetTransitionCounter to reset when conditions no longer met
    - Track multiple pending transitions per region simultaneously
    - _Requirements: 3.1, 3.3_
  
  - [x] 5.2 Implement transition execution logic
    - Write shouldTransition to check if counter reached threshold
    - Write executeTransition to update attention level and record in history
    - Support configurable frame thresholds per transition type
    - _Requirements: 3.2, 3.4, 3.5_
  
  - [ ]* 5.3 Write property tests for temporal continuity
    - **Property 9: Transition Counter Lifecycle**
    - **Property 10: Configurable Transition Timing**
    - **Property 11: Transition History Recording**
    - **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**
  
  - [ ]* 5.4 Write unit tests for transition edge cases
    - Test single-frame transitions (threshold = 1)
    - Test multiple simultaneous pending transitions
    - Test counter reset behavior
    - _Requirements: 3.1, 3.2, 3.3_

- [ ] 6. Implement Rule Engine
  - [x] 6.1 Create rule definition interfaces and types
    - Define Rule, RuleCondition, RuleAction, Scenario interfaces
    - Create rule evaluation context type with scene state and relationships
    - _Requirements: 7.1, 7.5_
  
  - [~] 6.2 Implement bed monitoring scenario rules
    - Define rule for bed initial detection (CONTEXTUAL level)
    - Define rule for bed empty state (BACKGROUND level)
    - Define rule for bed occupied state (MEDIUM level)
    - Define rule for person default state (PRESENCE level)
    - Define rule for person in bed alone (MEDIUM level)
    - Define rule for person attended (CONFIRMED level for first person)
    - _Requirements: 4.1, 4.2, 4.3, 5.1, 5.2, 5.3_
  
  - [~] 6.3 Implement rule evaluation engine
    - Write evaluateRules function to apply all active scenario rules
    - Implement rule condition evaluation with scene context
    - Handle rule priority and conflict resolution
    - Return map of region IDs to desired attention levels
    - _Requirements: 7.4_
  
  - [ ]* 6.4 Write property tests for rule engine
    - **Property 12: State Machine Follows Defined Rules**
    - **Property 13: Multiple Occupant Priority**
    - **Property 15: Invalid Transition Rejection**
    - **Property 18: Context-Aware Rule Application**
    - **Validates: Requirements 4.2, 4.3, 4.4, 5.2, 5.3, 5.4, 5.5, 6.5, 7.4**
  
  - [~] 6.5 Implement scenario registration system
    - Write registerScenario function to add new scenarios
    - Support multiple active scenarios simultaneously
    - Implement scenario-specific rule evaluation
    - _Requirements: 7.2, 7.3_
  
  - [ ]* 6.6 Write property tests for scenario extensibility
    - **Property 16: Scenario Registration and Evaluation**
    - **Property 17: Multiple Scenario Independence**
    - **Validates: Requirements 7.2, 7.3**
  
  - [ ]* 6.7 Write unit tests for bed monitoring scenario
    - Test each rule individually with specific scene configurations
    - Test complete bed monitoring workflow with scripted sequences
    - Test edge cases: multiple people in bed, people leaving bed
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 5.1, 5.2, 5.3, 5.4, 5.5_

- [~] 7. Checkpoint - Ensure rule engine works correctly
  - Run all tests for Temporal Continuity Tracker and Rule Engine
  - Verify bed monitoring scenario rules produce expected behavior
  - Ask user if questions arise

- [ ] 8. Implement Scene Attention Engine orchestrator
  - [~] 8.1 Create main SceneAttentionEngine class
    - Implement constructor with dependency injection for all components
    - Initialize with default configuration for bed monitoring
    - Set up internal state for components
    - _Requirements: 9.3, 10.4_
  
  - [~] 8.2 Implement processFrame main algorithm
    - Wire together: State Manager → Spatial Analyzer → Rule Engine → Temporal Tracker
    - Implement single-pass processing pipeline
    - Convert internal TrackedRegion to output RegionWithAttention format
    - Add performance monitoring with timing measurements
    - _Requirements: 1.5, 8.1, 8.5_
  
  - [ ]* 8.3 Write property tests for main orchestrator
    - **Property 14: Exactly One Attention Level**
    - **Property 20: Output Format Consistency**
    - **Property 21: Functional Purity**
    - **Validates: Requirements 6.4, 9.2, 9.3**
  
  - [~] 8.4 Implement configuration management
    - Write configure function to update engine parameters
    - Implement configuration validation with error messages
    - Support dynamic configuration updates without restart
    - _Requirements: 10.1, 10.2, 10.3_
  
  - [ ]* 8.5 Write property tests for configuration
    - **Property 23: Configuration Affects Behavior**
    - **Property 24: Dynamic Configuration Application**
    - **Property 25: Configuration Validation**
    - **Validates: Requirements 10.1, 10.2, 10.3**
  
  - [~] 8.6 Implement error handling
    - Add try-catch blocks around component calls
    - Handle invalid input data gracefully (missing fields, invalid values)
    - Ensure errors in one frame don't corrupt state for next frame
    - Log errors with context (timestamp, region IDs, frame number)
    - _Requirements: 9.5_
  
  - [ ]* 8.7 Write property test for error recovery
    - **Property 22: Error Recovery Continuity**
    - **Validates: Requirements 9.5**
  
  - [ ]* 8.8 Write unit tests for error handling
    - Test invalid input data handling
    - Test state corruption prevention
    - Test error logging
    - _Requirements: 9.5_

- [ ] 9. Implement React integration
  - [~] 9.1 Create useSceneAttentionEngine React hook
    - Implement hook that maintains engine instance across renders
    - Accept configuration as hook parameter
    - Return processFrame function and current configuration
    - Handle component lifecycle (initialization, cleanup)
    - _Requirements: 9.4_
  
  - [~] 9.2 Create integration with DataOrchestrator
    - Accept regions from DataOrchestrator in standard format
    - Map DataOrchestrator region format to engine input format
    - Handle missing or optional fields gracefully
    - _Requirements: 9.1_
  
  - [~] 9.3 Create integration with RegionEngine
    - Map engine output format to RegionEngine expected format
    - Ensure attention levels are passed through correctly
    - Maintain all required metadata fields
    - _Requirements: 9.2_
  
  - [ ]* 9.4 Write integration tests
    - Test end-to-end flow: DataOrchestrator → Scene Attention Engine → RegionEngine
    - Test with realistic detection sequences
    - Verify attention levels map to correct visual effects
    - _Requirements: 9.1, 9.2_

- [ ] 10. Performance optimization and benchmarking
  - [ ]* 10.1 Write performance benchmark tests
    - Benchmark with 10, 25, 50, 100 regions
    - Verify 50 regions processes in <10ms
    - Test with rapid state changes and complex relationships
    - _Requirements: 8.1_
  
  - [~] 10.2 Optimize spatial indexing if needed
    - Profile overlap detection performance
    - Implement spatial indexing (e.g., grid-based) if benchmarks fail
    - Ensure optimization doesn't break existing tests
    - _Requirements: 8.2_
  
  - [ ]* 10.3 Add performance monitoring and logging
    - Log processing time when exceeds threshold
    - Track region count and relationship count per frame
    - Add memory usage monitoring for long sessions
    - _Requirements: 8.5_

- [~] 11. Final checkpoint and integration verification
  - Run complete test suite (unit tests + property tests)
  - Verify all 25 properties pass with 100+ iterations
  - Test bed monitoring scenario end-to-end in application
  - Verify performance meets <10ms target for 50 regions
  - Ask user if questions arise

- [ ] 12. Documentation and examples
  - [~] 12.1 Add inline code documentation
    - Document all public interfaces with JSDoc comments
    - Add usage examples for main API functions
    - Document configuration parameters and their effects
    - _Requirements: 10.1, 10.4_
  
  - [~] 12.2 Create usage examples
    - Create example showing basic bed monitoring setup
    - Create example showing custom scenario registration
    - Create example showing configuration tuning
    - _Requirements: 7.2, 10.1_

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Property tests validate universal correctness properties with 100+ iterations
- Unit tests validate specific examples and edge cases
- Checkpoints ensure incremental validation at key milestones
- TypeScript provides compile-time type safety throughout implementation
- fast-check library used for property-based testing
- Performance target: <10ms for 50 regions at 30fps
