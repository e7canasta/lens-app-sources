/**
 * Unit tests for core types and data structures
 * 
 * These tests verify that the type definitions are correct and that
 * default configurations are valid.
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  AttentionLevel,
  DEFAULT_ENGINE_CONFIG,
  type BoundingBox,
  type Region,
  type TrackedRegion,
  type EngineConfiguration,
} from './types';
import {
  arbBoundingBox,
  arbRegion,
  arbTrackedRegion,
  arbEngineConfiguration,
  createTestRegion,
  createTestTrackedRegion,
  PROPERTY_TEST_CONFIG,
} from './test-utils';

describe('Core Types', () => {
  describe('AttentionLevel enum', () => {
    it('should have all seven attention levels defined', () => {
      const levels = Object.values(AttentionLevel);
      expect(levels).toHaveLength(7);
      expect(levels).toContain(AttentionLevel.CRITICAL);
      expect(levels).toContain(AttentionLevel.HIGH);
      expect(levels).toContain(AttentionLevel.MEDIUM);
      expect(levels).toContain(AttentionLevel.CONFIRMED);
      expect(levels).toContain(AttentionLevel.PRESENCE);
      expect(levels).toContain(AttentionLevel.CONTEXTUAL);
      expect(levels).toContain(AttentionLevel.BACKGROUND);
    });
  });

  describe('DEFAULT_ENGINE_CONFIG', () => {
    it('should have valid overlap thresholds', () => {
      expect(DEFAULT_ENGINE_CONFIG.overlapThresholds.person_in_bed).toBe(0.5);
      expect(DEFAULT_ENGINE_CONFIG.overlapThresholds.person_in_bed).toBeGreaterThanOrEqual(0);
      expect(DEFAULT_ENGINE_CONFIG.overlapThresholds.person_in_bed).toBeLessThanOrEqual(1);
    });

    it('should have valid transition frame requirements', () => {
      const reqs = DEFAULT_ENGINE_CONFIG.transitionFrameRequirements;
      expect(reqs.default).toBe(3);
      expect(reqs.bed_detection).toBe(3);
      expect(reqs.bed_empty).toBe(5);
      expect(reqs.person_in_bed).toBe(3);
      expect(reqs.person_attended).toBe(3);
      
      // All should be positive integers
      Object.values(reqs).forEach(value => {
        expect(value).toBeGreaterThan(0);
        expect(Number.isInteger(value)).toBe(true);
      });
    });

    it('should have valid region timeouts', () => {
      expect(DEFAULT_ENGINE_CONFIG.regionTimeouts.bed).toBe(30000);
      expect(DEFAULT_ENGINE_CONFIG.regionTimeouts.person).toBe(5000);
      
      // All should be positive
      Object.values(DEFAULT_ENGINE_CONFIG.regionTimeouts).forEach(value => {
        expect(value).toBeGreaterThan(0);
      });
    });

    it('should have valid performance monitoring config', () => {
      expect(DEFAULT_ENGINE_CONFIG.performanceMonitoring.enabled).toBe(true);
      expect(DEFAULT_ENGINE_CONFIG.performanceMonitoring.logThresholdMs).toBe(10);
      expect(DEFAULT_ENGINE_CONFIG.performanceMonitoring.logThresholdMs).toBeGreaterThan(0);
    });

    it('should have valid max history depth', () => {
      expect(DEFAULT_ENGINE_CONFIG.maxHistoryDepth).toBe(100);
      expect(DEFAULT_ENGINE_CONFIG.maxHistoryDepth).toBeGreaterThan(0);
    });
  });

  describe('Test Helpers', () => {
    it('should create valid test regions', () => {
      const region = createTestRegion();
      expect(region.classification).toBeDefined();
      expect(region.boundingBox).toBeDefined();
      expect(region.confidence).toBeGreaterThanOrEqual(0);
      expect(region.confidence).toBeLessThanOrEqual(1);
    });

    it('should create valid test tracked regions', () => {
      const tracked = createTestTrackedRegion();
      expect(tracked.id).toBeDefined();
      expect(tracked.classification).toBeDefined();
      expect(tracked.boundingBox).toBeDefined();
      expect(tracked.attentionLevel).toBeDefined();
      expect(tracked.firstDetectedAt).toBeGreaterThan(0);
      expect(tracked.lastSeenAt).toBeGreaterThanOrEqual(tracked.firstDetectedAt);
      expect(tracked.transitionCounters).toBeInstanceOf(Map);
    });

    it('should allow overriding test region properties', () => {
      const region = createTestRegion({ classification: 'bed', confidence: 0.5 });
      expect(region.classification).toBe('bed');
      expect(region.confidence).toBe(0.5);
    });
  });
});

describe('Property-Based Test Generators', () => {
  describe('arbBoundingBox', () => {
    it('should generate valid bounding boxes', () => {
      fc.assert(
        fc.property(arbBoundingBox(), (box: BoundingBox) => {
          // All coordinates should be non-negative
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.y).toBeGreaterThanOrEqual(0);
          expect(box.width).toBeGreaterThan(0);
          expect(box.height).toBeGreaterThan(0);
          
          // No NaN values
          expect(Number.isNaN(box.x)).toBe(false);
          expect(Number.isNaN(box.y)).toBe(false);
          expect(Number.isNaN(box.width)).toBe(false);
          expect(Number.isNaN(box.height)).toBe(false);
        }),
        { numRuns: PROPERTY_TEST_CONFIG.numRuns }
      );
    });
  });

  describe('arbRegion', () => {
    it('should generate valid regions', () => {
      fc.assert(
        fc.property(arbRegion(), (region: Region) => {
          // Classification should be defined
          expect(region.classification).toBeDefined();
          expect(typeof region.classification).toBe('string');
          
          // Bounding box should be valid
          expect(region.boundingBox).toBeDefined();
          expect(region.boundingBox.width).toBeGreaterThan(0);
          expect(region.boundingBox.height).toBeGreaterThan(0);
          
          // Confidence should be in valid range
          expect(region.confidence).toBeGreaterThanOrEqual(0);
          expect(region.confidence).toBeLessThanOrEqual(1);
          expect(Number.isNaN(region.confidence)).toBe(false);
        }),
        { numRuns: PROPERTY_TEST_CONFIG.numRuns }
      );
    });
  });

  describe('arbTrackedRegion', () => {
    it('should generate valid tracked regions', () => {
      fc.assert(
        fc.property(arbTrackedRegion(), (tracked: TrackedRegion) => {
          // ID should be defined
          expect(tracked.id).toBeDefined();
          expect(typeof tracked.id).toBe('string');
          
          // Timestamps should be valid
          expect(tracked.firstDetectedAt).toBeGreaterThanOrEqual(0);
          expect(tracked.lastSeenAt).toBeGreaterThanOrEqual(tracked.firstDetectedAt);
          
          // Consecutive detections should be non-negative
          expect(tracked.consecutiveDetections).toBeGreaterThanOrEqual(0);
          
          // Transition counters should be a Map
          expect(tracked.transitionCounters).toBeInstanceOf(Map);
          
          // State history should be an array
          expect(Array.isArray(tracked.stateHistory)).toBe(true);
          
          // Spatial history should be an array
          expect(Array.isArray(tracked.spatialHistory)).toBe(true);
        }),
        { numRuns: PROPERTY_TEST_CONFIG.numRuns }
      );
    });
  });

  describe('arbEngineConfiguration', () => {
    it('should generate valid configurations', () => {
      fc.assert(
        fc.property(arbEngineConfiguration(), (config: EngineConfiguration) => {
          // Overlap thresholds should be in valid range
          expect(config.overlapThresholds.person_in_bed).toBeGreaterThanOrEqual(0);
          expect(config.overlapThresholds.person_in_bed).toBeLessThanOrEqual(1);
          
          // Frame requirements should be positive integers
          Object.values(config.transitionFrameRequirements).forEach(value => {
            expect(value).toBeGreaterThan(0);
            expect(Number.isInteger(value)).toBe(true);
          });
          
          // Timeouts should be positive
          Object.values(config.regionTimeouts).forEach(value => {
            expect(value).toBeGreaterThan(0);
          });
          
          // Max history depth should be positive
          expect(config.maxHistoryDepth).toBeGreaterThan(0);
        }),
        { numRuns: PROPERTY_TEST_CONFIG.numRuns }
      );
    });
  });
});
