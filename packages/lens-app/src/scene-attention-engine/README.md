# Scene Attention Engine

A stateful transformation layer that maintains temporal scene context, evaluates spatial relationships, and assigns semantic attention levels to regions based on configurable rules.

## Overview

The Scene Attention Engine sits between the DataOrchestrator (inference data provider) and the RegionEngine (rendering layer). It implements a finite state machine pattern to maintain temporal scene context, evaluate spatial relationships, and assign semantic attention levels to regions based on configurable rules.

## Core Concepts

### Attention Levels

The engine assigns one of seven attention levels to each region:

- **CRITICAL** - Critical alert requiring immediate attention (red)
- **HIGH** - High priority, important but not critical (orange)
- **MEDIUM** - Medium priority, monitored zone activity (yellow)
- **CONFIRMED** - Confirmed state, attended or verified (green)
- **PRESENCE** - Presence detected, default tracking state (white)
- **CONTEXTUAL** - Contextual element, scene context (blue)
- **BACKGROUND** - Background element, low priority (gray)

### Temporal Continuity

State transitions require multiple consecutive frames to prevent flickering from temporary detection failures. This ensures smooth, stable visual feedback.

### Spatial Relationships

The engine detects spatial relationships between regions (e.g., "person in bed") by calculating bounding box overlaps and comparing them to configurable thresholds.

## Project Structure

```
src/scene-attention-engine/
├── types.ts              # Core type definitions and interfaces
├── test-utils.ts         # Property-based testing utilities
├── types.test.ts         # Tests for types and generators
├── index.ts              # Public API exports
└── README.md             # This file
```

## Getting Started

### Installation

The Scene Attention Engine is part of the lens-app package. Dependencies are already installed:

- `fast-check` - Property-based testing library
- `vitest` - Testing framework

### Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm test -- --watch

# Run tests with coverage
npm test -- --coverage
```

## Type Definitions

### Core Types

- **`BoundingBox`** - Rectangular region coordinates (x, y, width, height)
- **`Region`** - Input region from DataOrchestrator
- **`TrackedRegion`** - Region with persistent state across frames
- **`AttentionLevel`** - Enum of seven attention levels
- **`StateTransition`** - Record of attention level changes
- **`SpatialRelationship`** - Detected relationship between two regions
- **`SceneState`** - Complete scene state with all tracked regions
- **`RegionWithAttention`** - Output region with attention level

### Configuration

- **`EngineConfiguration`** - Complete engine configuration
- **`DEFAULT_ENGINE_CONFIG`** - Default values for bed monitoring scenario

## Configuration

The engine is highly configurable to support different monitoring scenarios:

```typescript
import { DEFAULT_ENGINE_CONFIG } from './scene-attention-engine';

const config = {
  ...DEFAULT_ENGINE_CONFIG,
  overlapThresholds: {
    person_in_bed: 0.6, // Require 60% overlap
  },
  transitionFrameRequirements: {
    default: 5, // Require 5 consecutive frames
  },
};
```

### Configuration Options

- **`overlapThresholds`** - Minimum overlap percentage for relationships
- **`transitionFrameRequirements`** - Consecutive frames needed for transitions
- **`regionTimeouts`** - How long to maintain regions after last detection
- **`performanceMonitoring`** - Performance logging configuration
- **`maxHistoryDepth`** - Maximum temporal history to maintain

## Testing

The engine uses a dual testing strategy:

### Unit Tests

Verify specific examples, edge cases, and error conditions:

```typescript
import { createTestRegion, createTestTrackedRegion } from './test-utils';

const region = createTestRegion({ classification: 'bed' });
const tracked = createTestTrackedRegion({ attentionLevel: AttentionLevel.MEDIUM });
```

### Property-Based Tests

Verify universal properties across randomized inputs:

```typescript
import * as fc from 'fast-check';
import { arbRegion, arbBoundingBox } from './test-utils';

fc.assert(
  fc.property(arbRegion(), (region) => {
    // Property that should hold for all regions
    expect(region.confidence).toBeGreaterThanOrEqual(0);
    expect(region.confidence).toBeLessThanOrEqual(1);
  }),
  { numRuns: 100 }
);
```

## Development Status

### ✅ Completed

- [x] Core type definitions
- [x] Default configuration for bed monitoring
- [x] Property-based testing setup with fast-check
- [x] Test utilities and generators
- [x] Unit tests for types and configuration

### 🚧 In Progress

- [ ] Spatial Relationship Analyzer
- [ ] State Manager
- [ ] Temporal Continuity Tracker
- [ ] Rule Engine
- [ ] Main Scene Attention Engine orchestrator
- [ ] React integration hooks

## Requirements Validation

This implementation validates the following requirements:

- **Requirement 1.4** - Temporal history tracking for regions
- **Requirement 6.1** - Seven attention levels defined
- **Requirement 10.4** - Default configuration values

## Next Steps

1. Implement Spatial Relationship Analyzer (Task 2)
2. Implement State Manager (Task 3)
3. Implement Temporal Continuity Tracker (Task 5)
4. Implement Rule Engine (Task 6)
5. Integrate components into main orchestrator (Task 8)

## References

- [Requirements Document](.kiro/specs/scene-attention-engine/requirements.md)
- [Design Document](.kiro/specs/scene-attention-engine/design.md)
- [Implementation Tasks](.kiro/specs/scene-attention-engine/tasks.md)
