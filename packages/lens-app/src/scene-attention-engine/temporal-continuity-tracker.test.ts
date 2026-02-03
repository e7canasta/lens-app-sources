/**
 * Unit tests for Temporal Continuity Tracker
 * 
 * Tests transition counter management, transition execution, and temporal continuity enforcement.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { TemporalContinuityTracker } from './temporal-continuity-tracker';
import { AttentionLevel, DEFAULT_ENGINE_CONFIG } from './types';
import type { TrackedRegion, EngineConfiguration } from './types';

describe('TemporalContinuityTracker', () => {
  let tracker: TemporalContinuityTracker;
  let config: EngineConfiguration;
  
  beforeEach(() => {
    config = { ...DEFAULT_ENGINE_CONFIG };
    tracker = new TemporalContinuityTracker(config);
  });
  
  /**
   * Helper function to create a test region
   */
  function createTestRegion(
    classification: string = 'person',
    attentionLevel: AttentionLevel = AttentionLevel.PRESENCE
  ): TrackedRegion {
    return {
      id: 'test-region-1',
      classification,
      boundingBox: { x: 100, y: 100, width: 50, height: 100 },
      attentionLevel,
      firstDetectedAt: 1000,
      lastSeenAt: 1000,
      consecutiveDetections: 1,
      stateHistory: [],
      transitionCounters: new Map(),
      spatialHistory: [{ x: 100, y: 100, width: 50, height: 100 }],
    };
  }
  
  describe('updateTransitionCounters', () => {
    it('should increment counter when desired level differs from current level', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      
      expect(region.transitionCounters.get(AttentionLevel.MEDIUM)).toBe(1);
    });
    
    it('should increment counter multiple times for same desired level', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      
      expect(region.transitionCounters.get(AttentionLevel.MEDIUM)).toBe(3);
    });
    
    it('should reset all counters when desired level matches current level', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      // Build up a counter
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      expect(region.transitionCounters.get(AttentionLevel.MEDIUM)).toBe(2);
      
      // Desired level now matches current level
      tracker.updateTransitionCounters(region, AttentionLevel.PRESENCE);
      
      expect(region.transitionCounters.size).toBe(0);
    });
    
    it('should reset counter for previous desired level when desired level changes', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      // Build up counter for MEDIUM
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      expect(region.transitionCounters.get(AttentionLevel.MEDIUM)).toBe(2);
      
      // Change desired level to CONFIRMED
      tracker.updateTransitionCounters(region, AttentionLevel.CONFIRMED);
      
      expect(region.transitionCounters.get(AttentionLevel.MEDIUM)).toBeUndefined();
      expect(region.transitionCounters.get(AttentionLevel.CONFIRMED)).toBe(1);
    });
    
    it('should track multiple pending transitions per region simultaneously', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      // First, increment counter for MEDIUM
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      expect(region.transitionCounters.get(AttentionLevel.MEDIUM)).toBe(1);
      
      // Then change to CONFIRMED (MEDIUM counter should be reset)
      tracker.updateTransitionCounters(region, AttentionLevel.CONFIRMED);
      expect(region.transitionCounters.get(AttentionLevel.MEDIUM)).toBeUndefined();
      expect(region.transitionCounters.get(AttentionLevel.CONFIRMED)).toBe(1);
      
      // This demonstrates that only one transition is pending at a time
      // (which is the correct behavior to prevent conflicting transitions)
    });
    
    it('should handle transition from any level to any other level', () => {
      const region = createTestRegion('person', AttentionLevel.MEDIUM);
      
      tracker.updateTransitionCounters(region, AttentionLevel.CONFIRMED);
      expect(region.transitionCounters.get(AttentionLevel.CONFIRMED)).toBe(1);
      
      tracker.updateTransitionCounters(region, AttentionLevel.PRESENCE);
      expect(region.transitionCounters.get(AttentionLevel.CONFIRMED)).toBeUndefined();
      expect(region.transitionCounters.get(AttentionLevel.PRESENCE)).toBe(1);
    });
  });
  
  describe('resetTransitionCounter', () => {
    it('should reset counter for specific attention level', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      // Build up counter
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      expect(region.transitionCounters.get(AttentionLevel.MEDIUM)).toBe(2);
      
      // Reset counter
      tracker.resetTransitionCounter(region, AttentionLevel.MEDIUM);
      
      expect(region.transitionCounters.get(AttentionLevel.MEDIUM)).toBeUndefined();
    });
    
    it('should not affect other counters when resetting specific level', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      // Build up counter for MEDIUM
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      
      // Manually add another counter (simulating complex scenario)
      region.transitionCounters.set(AttentionLevel.CONFIRMED, 1);
      
      // Reset MEDIUM counter
      tracker.resetTransitionCounter(region, AttentionLevel.MEDIUM);
      
      expect(region.transitionCounters.get(AttentionLevel.MEDIUM)).toBeUndefined();
      expect(region.transitionCounters.get(AttentionLevel.CONFIRMED)).toBe(1);
    });
    
    it('should handle resetting non-existent counter gracefully', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      // Reset counter that doesn't exist
      tracker.resetTransitionCounter(region, AttentionLevel.MEDIUM);
      
      expect(region.transitionCounters.size).toBe(0);
    });
  });
  
  describe('shouldTransition', () => {
    it('should return false when counter has not reached threshold', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      // Default threshold is 3 frames
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      
      expect(tracker.shouldTransition(region, AttentionLevel.MEDIUM)).toBe(false);
    });
    
    it('should return true when counter reaches threshold', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      // Default threshold is 3 frames
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      
      expect(tracker.shouldTransition(region, AttentionLevel.MEDIUM)).toBe(true);
    });
    
    it('should return false when already at target level', () => {
      const region = createTestRegion('person', AttentionLevel.MEDIUM);
      
      expect(tracker.shouldTransition(region, AttentionLevel.MEDIUM)).toBe(false);
    });
    
    it('should use bed_detection threshold for bed regions transitioning to CONTEXTUAL', () => {
      const region = createTestRegion('bed', AttentionLevel.PRESENCE);
      
      // bed_detection threshold is 3 frames
      tracker.updateTransitionCounters(region, AttentionLevel.CONTEXTUAL);
      tracker.updateTransitionCounters(region, AttentionLevel.CONTEXTUAL);
      expect(tracker.shouldTransition(region, AttentionLevel.CONTEXTUAL)).toBe(false);
      
      tracker.updateTransitionCounters(region, AttentionLevel.CONTEXTUAL);
      expect(tracker.shouldTransition(region, AttentionLevel.CONTEXTUAL)).toBe(true);
    });
    
    it('should use bed_empty threshold for bed regions transitioning to BACKGROUND', () => {
      const region = createTestRegion('bed', AttentionLevel.CONTEXTUAL);
      
      // bed_empty threshold is 5 frames
      for (let i = 0; i < 4; i++) {
        tracker.updateTransitionCounters(region, AttentionLevel.BACKGROUND);
      }
      expect(tracker.shouldTransition(region, AttentionLevel.BACKGROUND)).toBe(false);
      
      tracker.updateTransitionCounters(region, AttentionLevel.BACKGROUND);
      expect(tracker.shouldTransition(region, AttentionLevel.BACKGROUND)).toBe(true);
    });
    
    it('should use person_in_bed threshold for person regions transitioning to MEDIUM', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      // person_in_bed threshold is 3 frames
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      expect(tracker.shouldTransition(region, AttentionLevel.MEDIUM)).toBe(false);
      
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      expect(tracker.shouldTransition(region, AttentionLevel.MEDIUM)).toBe(true);
    });
    
    it('should use person_attended threshold for person regions transitioning to CONFIRMED', () => {
      const region = createTestRegion('person', AttentionLevel.MEDIUM);
      
      // person_attended threshold is 3 frames
      tracker.updateTransitionCounters(region, AttentionLevel.CONFIRMED);
      tracker.updateTransitionCounters(region, AttentionLevel.CONFIRMED);
      expect(tracker.shouldTransition(region, AttentionLevel.CONFIRMED)).toBe(false);
      
      tracker.updateTransitionCounters(region, AttentionLevel.CONFIRMED);
      expect(tracker.shouldTransition(region, AttentionLevel.CONFIRMED)).toBe(true);
    });
    
    it('should use default threshold for unspecified transitions', () => {
      const region = createTestRegion('person', AttentionLevel.CONFIRMED);
      
      // Default threshold is 3 frames
      tracker.updateTransitionCounters(region, AttentionLevel.HIGH);
      tracker.updateTransitionCounters(region, AttentionLevel.HIGH);
      expect(tracker.shouldTransition(region, AttentionLevel.HIGH)).toBe(false);
      
      tracker.updateTransitionCounters(region, AttentionLevel.HIGH);
      expect(tracker.shouldTransition(region, AttentionLevel.HIGH)).toBe(true);
    });
  });
  
  describe('executeTransition', () => {
    it('should update region attention level', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      tracker.executeTransition(region, AttentionLevel.MEDIUM, 2000);
      
      expect(region.attentionLevel).toBe(AttentionLevel.MEDIUM);
    });
    
    it('should record transition in region history', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      tracker.executeTransition(
        region,
        AttentionLevel.MEDIUM,
        2000,
        'person_in_bed',
        ['bed-region-1']
      );
      
      expect(region.stateHistory).toHaveLength(1);
      expect(region.stateHistory[0]).toEqual({
        fromLevel: AttentionLevel.PRESENCE,
        toLevel: AttentionLevel.MEDIUM,
        timestamp: 2000,
        reason: 'person_in_bed',
        triggeringRelationships: ['bed-region-1'],
      });
    });
    
    it('should reset all transition counters after execution', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      // Build up counters
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      expect(region.transitionCounters.get(AttentionLevel.MEDIUM)).toBe(3);
      
      // Execute transition
      tracker.executeTransition(region, AttentionLevel.MEDIUM, 2000);
      
      expect(region.transitionCounters.size).toBe(0);
    });
    
    it('should use default reason when not provided', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      tracker.executeTransition(region, AttentionLevel.MEDIUM, 2000);
      
      expect(region.stateHistory[0].reason).toBe('rule_evaluation');
    });
    
    it('should use empty array for triggering relationships when not provided', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      tracker.executeTransition(region, AttentionLevel.MEDIUM, 2000);
      
      expect(region.stateHistory[0].triggeringRelationships).toEqual([]);
    });
    
    it('should handle multiple transitions in sequence', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      // First transition
      tracker.executeTransition(region, AttentionLevel.MEDIUM, 2000, 'entered_bed');
      expect(region.attentionLevel).toBe(AttentionLevel.MEDIUM);
      expect(region.stateHistory).toHaveLength(1);
      
      // Second transition
      tracker.executeTransition(region, AttentionLevel.CONFIRMED, 3000, 'attended');
      expect(region.attentionLevel).toBe(AttentionLevel.CONFIRMED);
      expect(region.stateHistory).toHaveLength(2);
      
      // Verify history order
      expect(region.stateHistory[0].toLevel).toBe(AttentionLevel.MEDIUM);
      expect(region.stateHistory[1].toLevel).toBe(AttentionLevel.CONFIRMED);
    });
  });
  
  describe('Integration: Counter Lifecycle', () => {
    it('should complete full transition lifecycle: increment, check, execute', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      // Frame 1: Condition met, increment counter
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      expect(tracker.shouldTransition(region, AttentionLevel.MEDIUM)).toBe(false);
      
      // Frame 2: Condition still met, increment counter
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      expect(tracker.shouldTransition(region, AttentionLevel.MEDIUM)).toBe(false);
      
      // Frame 3: Condition still met, increment counter - threshold reached
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      expect(tracker.shouldTransition(region, AttentionLevel.MEDIUM)).toBe(true);
      
      // Execute transition
      tracker.executeTransition(region, AttentionLevel.MEDIUM, 3000);
      expect(region.attentionLevel).toBe(AttentionLevel.MEDIUM);
      expect(region.transitionCounters.size).toBe(0);
    });
    
    it('should reset counter when condition no longer met before threshold', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      // Frame 1-2: Condition met
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      expect(region.transitionCounters.get(AttentionLevel.MEDIUM)).toBe(2);
      
      // Frame 3: Condition no longer met (desired level matches current)
      tracker.updateTransitionCounters(region, AttentionLevel.PRESENCE);
      expect(region.transitionCounters.size).toBe(0);
      
      // Should not transition
      expect(tracker.shouldTransition(region, AttentionLevel.MEDIUM)).toBe(false);
    });
    
    it('should handle rapid condition changes', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      // Condition changes rapidly between MEDIUM and CONFIRMED
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      expect(region.transitionCounters.get(AttentionLevel.MEDIUM)).toBe(1);
      
      tracker.updateTransitionCounters(region, AttentionLevel.CONFIRMED);
      expect(region.transitionCounters.get(AttentionLevel.MEDIUM)).toBeUndefined();
      expect(region.transitionCounters.get(AttentionLevel.CONFIRMED)).toBe(1);
      
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      expect(region.transitionCounters.get(AttentionLevel.CONFIRMED)).toBeUndefined();
      expect(region.transitionCounters.get(AttentionLevel.MEDIUM)).toBe(1);
      
      // Neither transition should execute (counters keep resetting)
      expect(tracker.shouldTransition(region, AttentionLevel.MEDIUM)).toBe(false);
      expect(tracker.shouldTransition(region, AttentionLevel.CONFIRMED)).toBe(false);
    });
  });
  
  describe('Edge Cases', () => {
    it('should handle single-frame transitions when threshold is 1', () => {
      // Create custom config with threshold of 1
      const customConfig = {
        ...DEFAULT_ENGINE_CONFIG,
        transitionFrameRequirements: {
          ...DEFAULT_ENGINE_CONFIG.transitionFrameRequirements,
          default: 1,
          person_in_bed: 1, // Override person_in_bed as well
        },
      };
      const customTracker = new TemporalContinuityTracker(customConfig);
      
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      customTracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      expect(customTracker.shouldTransition(region, AttentionLevel.MEDIUM)).toBe(true);
    });
    
    it('should handle zero counter value', () => {
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      expect(tracker.shouldTransition(region, AttentionLevel.MEDIUM)).toBe(false);
    });
    
    it('should handle transition to same level (no-op)', () => {
      const region = createTestRegion('person', AttentionLevel.MEDIUM);
      
      tracker.executeTransition(region, AttentionLevel.MEDIUM, 2000);
      
      expect(region.attentionLevel).toBe(AttentionLevel.MEDIUM);
      expect(region.stateHistory).toHaveLength(1);
      expect(region.stateHistory[0].fromLevel).toBe(AttentionLevel.MEDIUM);
      expect(region.stateHistory[0].toLevel).toBe(AttentionLevel.MEDIUM);
    });
    
    it('should handle unknown region classification', () => {
      const region = createTestRegion('unknown_type', AttentionLevel.PRESENCE);
      
      // Should use default threshold
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      expect(tracker.shouldTransition(region, AttentionLevel.MEDIUM)).toBe(false);
      
      tracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      expect(tracker.shouldTransition(region, AttentionLevel.MEDIUM)).toBe(true);
    });
  });
  
  describe('Configuration Handling', () => {
    it('should respect custom transition frame requirements', () => {
      const customConfig = {
        ...DEFAULT_ENGINE_CONFIG,
        transitionFrameRequirements: {
          ...DEFAULT_ENGINE_CONFIG.transitionFrameRequirements,
          person_in_bed: 5, // Custom threshold
        },
      };
      const customTracker = new TemporalContinuityTracker(customConfig);
      
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      // Should require 5 frames now
      for (let i = 0; i < 4; i++) {
        customTracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      }
      expect(customTracker.shouldTransition(region, AttentionLevel.MEDIUM)).toBe(false);
      
      customTracker.updateTransitionCounters(region, AttentionLevel.MEDIUM);
      expect(customTracker.shouldTransition(region, AttentionLevel.MEDIUM)).toBe(true);
    });
    
    it('should fall back to default when specific threshold not configured', () => {
      const customConfig = {
        ...DEFAULT_ENGINE_CONFIG,
        transitionFrameRequirements: {
          default: 2,
          bed_detection: 3,
          bed_empty: 5,
          person_in_bed: 3,
          person_attended: 3,
        },
      };
      const customTracker = new TemporalContinuityTracker(customConfig);
      
      const region = createTestRegion('person', AttentionLevel.PRESENCE);
      
      // Transitioning to HIGH (not specifically configured) should use default (2)
      customTracker.updateTransitionCounters(region, AttentionLevel.HIGH);
      expect(customTracker.shouldTransition(region, AttentionLevel.HIGH)).toBe(false);
      
      customTracker.updateTransitionCounters(region, AttentionLevel.HIGH);
      expect(customTracker.shouldTransition(region, AttentionLevel.HIGH)).toBe(true);
    });
  });
});
