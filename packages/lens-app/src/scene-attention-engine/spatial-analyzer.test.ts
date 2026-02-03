/**
 * Unit tests for Spatial Relationship Analyzer
 * 
 * Tests the overlap calculation and relationship detection functionality.
 * Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5
 */

import { describe, it, expect } from 'vitest';
import { calculateOverlap, SpatialRelationshipAnalyzer } from './spatial-analyzer';
import type { BoundingBox, TrackedRegion } from './types';
import { AttentionLevel, DEFAULT_ENGINE_CONFIG } from './types';
import { createTestTrackedRegion } from './test-utils';

describe('calculateOverlap', () => {
  describe('Basic overlap calculations', () => {
    it('should calculate 0% overlap for non-overlapping boxes', () => {
      const box1: BoundingBox = { x: 0, y: 0, width: 10, height: 10 };
      const box2: BoundingBox = { x: 20, y: 20, width: 10, height: 10 };
      
      const overlap = calculateOverlap(box1, box2);
      expect(overlap).toBe(0);
    });

    it('should calculate 100% overlap for identical boxes', () => {
      const box1: BoundingBox = { x: 0, y: 0, width: 10, height: 10 };
      const box2: BoundingBox = { x: 0, y: 0, width: 10, height: 10 };
      
      const overlap = calculateOverlap(box1, box2);
      expect(overlap).toBe(100);
    });

    it('should calculate 100% overlap when smaller box is fully contained', () => {
      const box1: BoundingBox = { x: 0, y: 0, width: 20, height: 20 };
      const box2: BoundingBox = { x: 5, y: 5, width: 10, height: 10 };
      
      const overlap = calculateOverlap(box1, box2);
      expect(overlap).toBe(100);
    });

    it('should calculate partial overlap correctly', () => {
      // Two 10x10 boxes with 5x5 intersection
      const box1: BoundingBox = { x: 0, y: 0, width: 10, height: 10 };
      const box2: BoundingBox = { x: 5, y: 5, width: 10, height: 10 };
      
      // Intersection area: 5 * 5 = 25
      // Smaller area: 10 * 10 = 100
      // Overlap: (25 / 100) * 100 = 25%
      const overlap = calculateOverlap(box1, box2);
      expect(overlap).toBe(25);
    });

    it('should calculate overlap using smaller area as denominator', () => {
      // Large box: 20x20 = 400
      // Small box: 10x10 = 100
      // Intersection: 10x10 = 100 (small box fully inside)
      const box1: BoundingBox = { x: 0, y: 0, width: 20, height: 20 };
      const box2: BoundingBox = { x: 5, y: 5, width: 10, height: 10 };
      
      // Should use smaller area (100) as denominator
      // Overlap: (100 / 100) * 100 = 100%
      const overlap = calculateOverlap(box1, box2);
      expect(overlap).toBe(100);
    });

    it('should be symmetric (order of boxes does not matter)', () => {
      const box1: BoundingBox = { x: 0, y: 0, width: 10, height: 10 };
      const box2: BoundingBox = { x: 5, y: 5, width: 15, height: 15 };
      
      const overlap1 = calculateOverlap(box1, box2);
      const overlap2 = calculateOverlap(box2, box1);
      
      expect(overlap1).toBe(overlap2);
    });
  });

  describe('Edge cases', () => {
    it('should return 0% for zero-width box', () => {
      const box1: BoundingBox = { x: 0, y: 0, width: 0, height: 10 };
      const box2: BoundingBox = { x: 0, y: 0, width: 10, height: 10 };
      
      const overlap = calculateOverlap(box1, box2);
      expect(overlap).toBe(0);
    });

    it('should return 0% for zero-height box', () => {
      const box1: BoundingBox = { x: 0, y: 0, width: 10, height: 0 };
      const box2: BoundingBox = { x: 0, y: 0, width: 10, height: 10 };
      
      const overlap = calculateOverlap(box1, box2);
      expect(overlap).toBe(0);
    });

    it('should return 0% when both boxes have zero area', () => {
      const box1: BoundingBox = { x: 0, y: 0, width: 0, height: 0 };
      const box2: BoundingBox = { x: 0, y: 0, width: 0, height: 0 };
      
      const overlap = calculateOverlap(box1, box2);
      expect(overlap).toBe(0);
    });

    it('should return 0% for boxes touching at edges (no intersection area)', () => {
      const box1: BoundingBox = { x: 0, y: 0, width: 10, height: 10 };
      const box2: BoundingBox = { x: 10, y: 0, width: 10, height: 10 };
      
      const overlap = calculateOverlap(box1, box2);
      expect(overlap).toBe(0);
    });

    it('should return 0% for boxes touching at corners', () => {
      const box1: BoundingBox = { x: 0, y: 0, width: 10, height: 10 };
      const box2: BoundingBox = { x: 10, y: 10, width: 10, height: 10 };
      
      const overlap = calculateOverlap(box1, box2);
      expect(overlap).toBe(0);
    });

    it('should handle very small overlap correctly', () => {
      const box1: BoundingBox = { x: 0, y: 0, width: 100, height: 100 };
      const box2: BoundingBox = { x: 99, y: 99, width: 100, height: 100 };
      
      // Intersection: 1 * 1 = 1
      // Smaller area: 100 * 100 = 10000
      // Overlap: (1 / 10000) * 100 = 0.01%
      const overlap = calculateOverlap(box1, box2);
      expect(overlap).toBeCloseTo(0.01, 2);
    });

    it('should handle boxes with different aspect ratios', () => {
      // Tall narrow box
      const box1: BoundingBox = { x: 0, y: 0, width: 5, height: 20 };
      // Wide short box
      const box2: BoundingBox = { x: 0, y: 0, width: 20, height: 5 };
      
      // Intersection: 5 * 5 = 25
      // Smaller area: min(5*20, 20*5) = 100
      // Overlap: (25 / 100) * 100 = 25%
      const overlap = calculateOverlap(box1, box2);
      expect(overlap).toBe(25);
    });
  });

  describe('Real-world scenarios', () => {
    it('should calculate overlap for person partially in bed', () => {
      // Bed: 200x100 at (100, 100)
      const bed: BoundingBox = { x: 100, y: 100, width: 200, height: 100 };
      
      // Person: 50x100 at (150, 100) - half in bed, half out
      const person: BoundingBox = { x: 150, y: 100, width: 50, height: 100 };
      
      // Intersection: 50 * 100 = 5000 (person fully overlaps vertically)
      // But horizontally: person extends from 150 to 200, bed from 100 to 300
      // So intersection is from 150 to 200 = 50 width
      // Intersection area: 50 * 100 = 5000
      // Person area: 50 * 100 = 5000
      // Overlap: (5000 / 5000) * 100 = 100%
      const overlap = calculateOverlap(bed, person);
      expect(overlap).toBe(100);
    });

    it('should calculate overlap for person sitting on edge of bed', () => {
      // Bed: 200x100 at (100, 100)
      const bed: BoundingBox = { x: 100, y: 100, width: 200, height: 100 };
      
      // Person: 50x100 at (275, 100) - only 25 pixels overlap
      const person: BoundingBox = { x: 275, y: 100, width: 50, height: 100 };
      
      // Intersection: 25 * 100 = 2500
      // Person area: 50 * 100 = 5000
      // Overlap: (2500 / 5000) * 100 = 50%
      const overlap = calculateOverlap(bed, person);
      expect(overlap).toBe(50);
    });

    it('should calculate overlap for person standing next to bed', () => {
      // Bed: 200x100 at (100, 100)
      const bed: BoundingBox = { x: 100, y: 100, width: 200, height: 100 };
      
      // Person: 50x100 at (310, 100) - no overlap
      const person: BoundingBox = { x: 310, y: 100, width: 50, height: 100 };
      
      const overlap = calculateOverlap(bed, person);
      expect(overlap).toBe(0);
    });
  });
});

describe('SpatialRelationshipAnalyzer', () => {
  describe('analyzeRelationships', () => {
    it('should detect no relationships in empty scene', () => {
      const analyzer = new SpatialRelationshipAnalyzer(DEFAULT_ENGINE_CONFIG);
      const relationships = analyzer.analyzeRelationships([]);
      
      expect(relationships).toHaveLength(0);
    });

    it('should detect no relationships with single region', () => {
      const analyzer = new SpatialRelationshipAnalyzer(DEFAULT_ENGINE_CONFIG);
      const region = createTestTrackedRegion();
      const relationships = analyzer.analyzeRelationships([region]);
      
      expect(relationships).toHaveLength(0);
    });

    it('should detect person-in-bed relationship when overlap exceeds threshold', () => {
      const analyzer = new SpatialRelationshipAnalyzer(DEFAULT_ENGINE_CONFIG);
      
      const bed = createTestTrackedRegion({
        id: 'bed-1',
        classification: 'bed',
        boundingBox: { x: 100, y: 100, width: 200, height: 100 },
      });
      
      const person = createTestTrackedRegion({
        id: 'person-1',
        classification: 'person',
        boundingBox: { x: 150, y: 100, width: 50, height: 100 },
      });
      
      const relationships = analyzer.analyzeRelationships([bed, person]);
      
      expect(relationships).toHaveLength(1);
      expect(relationships[0].relationshipType).toBe('person_in_bed');
      expect(relationships[0].region1Id).toBe('bed-1');
      expect(relationships[0].region2Id).toBe('person-1');
      expect(relationships[0].overlapPercentage).toBe(100);
    });

    it('should not detect relationship when overlap is below threshold', () => {
      const analyzer = new SpatialRelationshipAnalyzer(DEFAULT_ENGINE_CONFIG);
      
      const bed = createTestTrackedRegion({
        id: 'bed-1',
        classification: 'bed',
        boundingBox: { x: 100, y: 100, width: 200, height: 100 },
      });
      
      // Person with only 25% overlap (threshold is 50%)
      // Person area: 50 * 100 = 5000
      // For 25% overlap: intersection area = 1250
      // Intersection: 12.5 width * 100 height = 1250
      const person = createTestTrackedRegion({
        id: 'person-1',
        classification: 'person',
        boundingBox: { x: 287.5, y: 100, width: 50, height: 100 },
      });
      
      const relationships = analyzer.analyzeRelationships([bed, person]);
      
      expect(relationships).toHaveLength(0);
    });

    it('should detect multiple relationships for multiple people in bed', () => {
      const analyzer = new SpatialRelationshipAnalyzer(DEFAULT_ENGINE_CONFIG);
      
      const bed = createTestTrackedRegion({
        id: 'bed-1',
        classification: 'bed',
        boundingBox: { x: 100, y: 100, width: 200, height: 100 },
      });
      
      const person1 = createTestTrackedRegion({
        id: 'person-1',
        classification: 'person',
        boundingBox: { x: 120, y: 100, width: 50, height: 100 },
      });
      
      const person2 = createTestTrackedRegion({
        id: 'person-2',
        classification: 'person',
        boundingBox: { x: 200, y: 100, width: 50, height: 100 },
      });
      
      const relationships = analyzer.analyzeRelationships([bed, person1, person2]);
      
      // Should detect 2 person-in-bed relationships (bed-person1, bed-person2)
      // No person-person relationship since they're not overlapping
      expect(relationships).toHaveLength(2);
      expect(relationships.every(r => r.relationshipType === 'person_in_bed')).toBe(true);
    });

    it('should not detect relationship between two people', () => {
      const analyzer = new SpatialRelationshipAnalyzer(DEFAULT_ENGINE_CONFIG);
      
      const person1 = createTestTrackedRegion({
        id: 'person-1',
        classification: 'person',
        boundingBox: { x: 100, y: 100, width: 50, height: 100 },
      });
      
      const person2 = createTestTrackedRegion({
        id: 'person-2',
        classification: 'person',
        boundingBox: { x: 100, y: 100, width: 50, height: 100 },
      });
      
      const relationships = analyzer.analyzeRelationships([person1, person2]);
      
      // No person-person relationship type defined
      expect(relationships).toHaveLength(0);
    });

    it('should not detect relationship between two beds', () => {
      const analyzer = new SpatialRelationshipAnalyzer(DEFAULT_ENGINE_CONFIG);
      
      const bed1 = createTestTrackedRegion({
        id: 'bed-1',
        classification: 'bed',
        boundingBox: { x: 100, y: 100, width: 200, height: 100 },
      });
      
      const bed2 = createTestTrackedRegion({
        id: 'bed-2',
        classification: 'bed',
        boundingBox: { x: 100, y: 100, width: 200, height: 100 },
      });
      
      const relationships = analyzer.analyzeRelationships([bed1, bed2]);
      
      // No bed-bed relationship type defined
      expect(relationships).toHaveLength(0);
    });

    it('should generate unique relationship IDs', () => {
      const analyzer = new SpatialRelationshipAnalyzer(DEFAULT_ENGINE_CONFIG);
      
      const bed = createTestTrackedRegion({
        id: 'bed-1',
        classification: 'bed',
        boundingBox: { x: 100, y: 100, width: 200, height: 100 },
      });
      
      const person = createTestTrackedRegion({
        id: 'person-1',
        classification: 'person',
        boundingBox: { x: 150, y: 100, width: 50, height: 100 },
      });
      
      const relationships = analyzer.analyzeRelationships([bed, person]);
      
      expect(relationships[0].id).toBe('bed-1-person-1');
    });

    it('should set timestamps on detected relationships', () => {
      const analyzer = new SpatialRelationshipAnalyzer(DEFAULT_ENGINE_CONFIG);
      
      const bed = createTestTrackedRegion({
        id: 'bed-1',
        classification: 'bed',
        boundingBox: { x: 100, y: 100, width: 200, height: 100 },
      });
      
      const person = createTestTrackedRegion({
        id: 'person-1',
        classification: 'person',
        boundingBox: { x: 150, y: 100, width: 50, height: 100 },
      });
      
      const before = Date.now();
      const relationships = analyzer.analyzeRelationships([bed, person]);
      const after = Date.now();
      
      expect(relationships[0].detectedAt).toBeGreaterThanOrEqual(before);
      expect(relationships[0].detectedAt).toBeLessThanOrEqual(after);
      expect(relationships[0].lastConfirmedAt).toBe(relationships[0].detectedAt);
      expect(relationships[0].consecutiveFrames).toBe(1);
    });
  });

  describe('meetsOverlapThreshold', () => {
    it('should return true when overlap meets threshold', () => {
      const analyzer = new SpatialRelationshipAnalyzer(DEFAULT_ENGINE_CONFIG);
      
      // Default threshold is 0.5 (50%)
      expect(analyzer.meetsOverlapThreshold(50, 'person_in_bed')).toBe(true);
      expect(analyzer.meetsOverlapThreshold(75, 'person_in_bed')).toBe(true);
      expect(analyzer.meetsOverlapThreshold(100, 'person_in_bed')).toBe(true);
    });

    it('should return false when overlap is below threshold', () => {
      const analyzer = new SpatialRelationshipAnalyzer(DEFAULT_ENGINE_CONFIG);
      
      // Default threshold is 0.5 (50%)
      expect(analyzer.meetsOverlapThreshold(49, 'person_in_bed')).toBe(false);
      expect(analyzer.meetsOverlapThreshold(25, 'person_in_bed')).toBe(false);
      expect(analyzer.meetsOverlapThreshold(0, 'person_in_bed')).toBe(false);
    });

    it('should use default threshold for unknown relationship types', () => {
      const analyzer = new SpatialRelationshipAnalyzer(DEFAULT_ENGINE_CONFIG);
      
      // Should fall back to person_in_bed threshold (50%)
      expect(analyzer.meetsOverlapThreshold(50, 'unknown_relationship')).toBe(true);
      expect(analyzer.meetsOverlapThreshold(49, 'unknown_relationship')).toBe(false);
    });

    it('should respect custom thresholds', () => {
      const customConfig = {
        ...DEFAULT_ENGINE_CONFIG,
        overlapThresholds: {
          ...DEFAULT_ENGINE_CONFIG.overlapThresholds,
          custom_relationship: 0.75, // 75% threshold
        },
      };
      
      const analyzer = new SpatialRelationshipAnalyzer(customConfig);
      
      expect(analyzer.meetsOverlapThreshold(75, 'custom_relationship')).toBe(true);
      expect(analyzer.meetsOverlapThreshold(74, 'custom_relationship')).toBe(false);
    });
  });
});
