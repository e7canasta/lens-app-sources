/**
 * Test utilities and generators for property-based testing
 * 
 * This module provides fast-check generators for creating random test data
 * that conforms to the Scene Attention Engine's type constraints.
 */

import * as fc from 'fast-check';
import {
  AttentionLevel,
  BoundingBox,
  Region,
  TrackedRegion,
  StateTransition,
  SpatialRelationship,
  EngineConfiguration,
  DEFAULT_ENGINE_CONFIG,
} from './types';

/**
 * Generator for valid bounding boxes.
 * Ensures coordinates are positive and dimensions are non-zero.
 */
export const arbBoundingBox = (): fc.Arbitrary<BoundingBox> =>
  fc.record({
    x: fc.double({ min: 0, max: 1000, noNaN: true }),
    y: fc.double({ min: 0, max: 1000, noNaN: true }),
    width: fc.double({ min: 1, max: 1000, noNaN: true }),
    height: fc.double({ min: 1, max: 1000, noNaN: true }),
  });

/**
 * Generator for region classifications.
 * Focuses on bed monitoring scenario classifications.
 */
export const arbClassification = (): fc.Arbitrary<string> =>
  fc.constantFrom('person', 'bed', 'chair', 'table', 'unknown');

/**
 * Generator for attention levels.
 */
export const arbAttentionLevel = (): fc.Arbitrary<AttentionLevel> =>
  fc.constantFrom(
    AttentionLevel.CRITICAL,
    AttentionLevel.HIGH,
    AttentionLevel.MEDIUM,
    AttentionLevel.CONFIRMED,
    AttentionLevel.PRESENCE,
    AttentionLevel.CONTEXTUAL,
    AttentionLevel.BACKGROUND
  );

/**
 * Generator for input regions from DataOrchestrator.
 */
export const arbRegion = (): fc.Arbitrary<Region> =>
  fc.record({
    classification: arbClassification(),
    boundingBox: arbBoundingBox(),
    confidence: fc.double({ min: 0, max: 1, noNaN: true }),
  });

/**
 * Generator for arrays of regions.
 * Useful for testing scene processing with multiple regions.
 */
export const arbRegions = (
  minLength: number = 0,
  maxLength: number = 50
): fc.Arbitrary<Region[]> =>
  fc.array(arbRegion(), { minLength, maxLength });

/**
 * Generator for timestamps in milliseconds.
 */
export const arbTimestamp = (): fc.Arbitrary<number> =>
  fc.integer({ min: 0, max: Date.now() + 1000000 });

/**
 * Generator for state transitions.
 */
export const arbStateTransition = (): fc.Arbitrary<StateTransition> =>
  fc.record({
    fromLevel: arbAttentionLevel(),
    toLevel: arbAttentionLevel(),
    timestamp: arbTimestamp(),
    reason: fc.constantFrom(
      'person_entered_bed',
      'person_left_bed',
      'timeout',
      'initial_detection',
      'bed_empty',
      'person_attended'
    ),
    triggeringRelationships: fc.array(fc.uuid(), { maxLength: 5 }),
  });

/**
 * Generator for tracked regions.
 */
export const arbTrackedRegion = (): fc.Arbitrary<TrackedRegion> =>
  fc
    .record({
      id: fc.uuid(),
      classification: arbClassification(),
      boundingBox: arbBoundingBox(),
      attentionLevel: arbAttentionLevel(),
      firstDetectedAt: arbTimestamp(),
      lastSeenAt: arbTimestamp(),
      consecutiveDetections: fc.integer({ min: 0, max: 100 }),
      stateHistory: fc.array(arbStateTransition(), { maxLength: 10 }),
      spatialHistory: fc.array(arbBoundingBox(), { maxLength: 10 }),
    })
    .map((region) => ({
      ...region,
      // Ensure lastSeenAt >= firstDetectedAt
      lastSeenAt: Math.max(region.firstDetectedAt, region.lastSeenAt),
      // Initialize transitionCounters as empty Map
      transitionCounters: new Map<AttentionLevel, number>(),
    }));

/**
 * Generator for spatial relationships.
 */
export const arbSpatialRelationship = (): fc.Arbitrary<SpatialRelationship> =>
  fc
    .record({
      id: fc.uuid(),
      region1Id: fc.uuid(),
      region2Id: fc.uuid(),
      relationshipType: fc.constantFrom('person_in_bed', 'person_near_bed'),
      overlapPercentage: fc.double({ min: 0, max: 100, noNaN: true }),
      detectedAt: arbTimestamp(),
      lastConfirmedAt: arbTimestamp(),
      consecutiveFrames: fc.integer({ min: 0, max: 100 }),
    })
    .map((rel) => ({
      ...rel,
      // Ensure lastConfirmedAt >= detectedAt
      lastConfirmedAt: Math.max(rel.detectedAt, rel.lastConfirmedAt),
    }));

/**
 * Generator for engine configuration.
 * Creates valid configurations with reasonable parameter ranges.
 */
export const arbEngineConfiguration = (): fc.Arbitrary<EngineConfiguration> =>
  fc.record({
    overlapThresholds: fc.record({
      person_in_bed: fc.double({ min: 0, max: 1, noNaN: true }),
    }),
    transitionFrameRequirements: fc.record({
      default: fc.integer({ min: 1, max: 10 }),
      bed_detection: fc.integer({ min: 1, max: 10 }),
      bed_empty: fc.integer({ min: 1, max: 10 }),
      person_in_bed: fc.integer({ min: 1, max: 10 }),
      person_attended: fc.integer({ min: 1, max: 10 }),
    }),
    regionTimeouts: fc.record({
      bed: fc.integer({ min: 1000, max: 60000 }),
      person: fc.integer({ min: 1000, max: 30000 }),
    }),
    performanceMonitoring: fc.record({
      enabled: fc.boolean(),
      logThresholdMs: fc.integer({ min: 1, max: 100 }),
    }),
    maxHistoryDepth: fc.integer({ min: 10, max: 1000 }),
  });

/**
 * Helper to create a minimal valid tracked region for testing.
 */
export function createTestTrackedRegion(
  overrides: Partial<TrackedRegion> = {}
): TrackedRegion {
  const now = Date.now();
  return {
    id: 'test-region-1',
    classification: 'person',
    boundingBox: { x: 100, y: 100, width: 50, height: 100 },
    attentionLevel: AttentionLevel.PRESENCE,
    firstDetectedAt: now,
    lastSeenAt: now,
    consecutiveDetections: 1,
    stateHistory: [],
    transitionCounters: new Map(),
    spatialHistory: [],
    ...overrides,
  };
}

/**
 * Helper to create a minimal valid region for testing.
 */
export function createTestRegion(overrides: Partial<Region> = {}): Region {
  return {
    classification: 'person',
    boundingBox: { x: 100, y: 100, width: 50, height: 100 },
    confidence: 0.9,
    ...overrides,
  };
}

/**
 * Helper to create a minimal valid spatial relationship for testing.
 */
export function createTestRelationship(
  overrides: Partial<SpatialRelationship> = {}
): SpatialRelationship {
  const now = Date.now();
  return {
    id: 'test-rel-1',
    region1Id: 'region-1',
    region2Id: 'region-2',
    relationshipType: 'person_in_bed',
    overlapPercentage: 60,
    detectedAt: now,
    lastConfirmedAt: now,
    consecutiveFrames: 1,
    ...overrides,
  };
}

/**
 * Configuration for property-based tests.
 * Ensures consistent test parameters across all property tests.
 */
export const PROPERTY_TEST_CONFIG = {
  /** Number of test iterations for each property */
  numRuns: 100,
  
  /** Seed for reproducible test runs (optional) */
  seed: undefined as number | undefined,
  
  /** Path for verbose output */
  verbose: false,
};
