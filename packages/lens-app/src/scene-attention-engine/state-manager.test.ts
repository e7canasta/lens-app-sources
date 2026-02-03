/**
 * Unit tests for State Manager
 * 
 * Tests region ID assignment, matching, persistence, and timeout behavior.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { StateManager } from './state-manager';
import { AttentionLevel, DEFAULT_ENGINE_CONFIG } from './types';
import type { Region, EngineConfiguration } from './types';

describe('StateManager', () => {
  let stateManager: StateManager;
  let config: EngineConfiguration;
  
  beforeEach(() => {
    config = { ...DEFAULT_ENGINE_CONFIG };
    stateManager = new StateManager(config, 1920, 1080);
  });
  
  describe('Region ID Assignment and Matching', () => {
    it('should create new region with UUID for first detection', () => {
      const detection: Region = {
        classification: 'person',
        boundingBox: { x: 100, y: 100, width: 50, height: 100 },
        confidence: 0.9,
      };
      
      const state = stateManager.updateState([detection], 1000);
      
      expect(state.regions.size).toBe(1);
      const region = Array.from(state.regions.values())[0];
      expect(region.id).toBeDefined();
      expect(region.id.length).toBeGreaterThan(0);
      expect(region.classification).toBe('person');
      expect(region.attentionLevel).toBe(AttentionLevel.PRESENCE);
    });
    
    it('should match region to same position in next frame', () => {
      // Frame 1: Detect person at position
      const detection1: Region = {
        classification: 'person',
        boundingBox: { x: 100, y: 100, width: 50, height: 100 },
        confidence: 0.9,
      };
      
      const state1 = stateManager.updateState([detection1], 1000);
      const regionId1 = Array.from(state1.regions.values())[0].id;
      
      // Frame 2: Same person, slightly moved
      const detection2: Region = {
        classification: 'person',
        boundingBox: { x: 105, y: 102, width: 50, height: 100 },
        confidence: 0.9,
      };
      
      const state2 = stateManager.updateState([detection2], 1033);
      
      // Should still be 1 region with same ID
      expect(state2.regions.size).toBe(1);
      const region2 = Array.from(state2.regions.values())[0];
      expect(region2.id).toBe(regionId1);
      expect(region2.consecutiveDetections).toBe(2);
    });
    
    it('should create new region when detection is far from existing regions', () => {
      // Frame 1: Person on left side
      const detection1: Region = {
        classification: 'person',
        boundingBox: { x: 100, y: 100, width: 50, height: 100 },
        confidence: 0.9,
      };
      
      stateManager.updateState([detection1], 1000);
      
      // Frame 2: Person on right side (far away)
      const detection2: Region = {
        classification: 'person',
        boundingBox: { x: 1500, y: 100, width: 50, height: 100 },
        confidence: 0.9,
      };
      
      const state2 = stateManager.updateState([detection2], 1033);
      
      // Should have 2 regions now
      expect(state2.regions.size).toBe(2);
    });
    
    it('should only match regions with same classification', () => {
      // Frame 1: Detect person
      const detection1: Region = {
        classification: 'person',
        boundingBox: { x: 100, y: 100, width: 50, height: 100 },
        confidence: 0.9,
      };
      
      stateManager.updateState([detection1], 1000);
      
      // Frame 2: Bed at same position (should not match person)
      const detection2: Region = {
        classification: 'bed',
        boundingBox: { x: 100, y: 100, width: 200, height: 150 },
        confidence: 0.9,
      };
      
      const state2 = stateManager.updateState([detection2], 1033);
      
      // Should have 2 regions (person and bed)
      expect(state2.regions.size).toBe(2);
      const classifications = Array.from(state2.regions.values()).map(r => r.classification);
      expect(classifications).toContain('person');
      expect(classifications).toContain('bed');
    });
    
    it('should match closest region when multiple candidates exist', () => {
      // Frame 1: Two people
      const detections1: Region[] = [
        {
          classification: 'person',
          boundingBox: { x: 100, y: 100, width: 50, height: 100 },
          confidence: 0.9,
        },
        {
          classification: 'person',
          boundingBox: { x: 300, y: 100, width: 50, height: 100 },
          confidence: 0.9,
        },
      ];
      
      const state1 = stateManager.updateState(detections1, 1000);
      const regions1 = Array.from(state1.regions.values());
      const leftPerson = regions1.find(r => r.boundingBox.x === 100);
      const rightPerson = regions1.find(r => r.boundingBox.x === 300);
      
      // Frame 2: Both people moved slightly
      const detections2: Region[] = [
        {
          classification: 'person',
          boundingBox: { x: 105, y: 102, width: 50, height: 100 },
          confidence: 0.9,
        },
        {
          classification: 'person',
          boundingBox: { x: 305, y: 102, width: 50, height: 100 },
          confidence: 0.9,
        },
      ];
      
      const state2 = stateManager.updateState(detections2, 1033);
      
      // Should still have 2 regions with same IDs
      expect(state2.regions.size).toBe(2);
      const regions2 = Array.from(state2.regions.values());
      const ids2 = regions2.map(r => r.id);
      expect(ids2).toContain(leftPerson!.id);
      expect(ids2).toContain(rightPerson!.id);
    });
    
    it('should consider size similarity in matching', () => {
      // Frame 1: Small person
      const detection1: Region = {
        classification: 'person',
        boundingBox: { x: 100, y: 100, width: 30, height: 60 },
        confidence: 0.9,
      };
      
      const state1 = stateManager.updateState([detection1], 1000);
      const regionId1 = Array.from(state1.regions.values())[0].id;
      
      // Frame 2: Same position but much larger (should still match due to proximity)
      const detection2: Region = {
        classification: 'person',
        boundingBox: { x: 100, y: 100, width: 60, height: 120 },
        confidence: 0.9,
      };
      
      const state2 = stateManager.updateState([detection2], 1033);
      
      // Should match (proximity is weighted 70%)
      expect(state2.regions.size).toBe(1);
      expect(Array.from(state2.regions.values())[0].id).toBe(regionId1);
    });
    
    it('should assign CONTEXTUAL attention level to bed regions', () => {
      const detection: Region = {
        classification: 'bed',
        boundingBox: { x: 100, y: 100, width: 200, height: 150 },
        confidence: 0.9,
      };
      
      const state = stateManager.updateState([detection], 1000);
      const region = Array.from(state.regions.values())[0];
      
      expect(region.attentionLevel).toBe(AttentionLevel.CONTEXTUAL);
    });
    
    it('should assign PRESENCE attention level to person regions', () => {
      const detection: Region = {
        classification: 'person',
        boundingBox: { x: 100, y: 100, width: 50, height: 100 },
        confidence: 0.9,
      };
      
      const state = stateManager.updateState([detection], 1000);
      const region = Array.from(state.regions.values())[0];
      
      expect(region.attentionLevel).toBe(AttentionLevel.PRESENCE);
    });
  });
  
  describe('Temporal Tracking', () => {
    it('should update lastSeenAt timestamp on each detection', () => {
      const detection: Region = {
        classification: 'person',
        boundingBox: { x: 100, y: 100, width: 50, height: 100 },
        confidence: 0.9,
      };
      
      const state1 = stateManager.updateState([detection], 1000);
      const region1 = Array.from(state1.regions.values())[0];
      expect(region1.lastSeenAt).toBe(1000);
      
      const state2 = stateManager.updateState([detection], 2000);
      const region2 = Array.from(state2.regions.values())[0];
      expect(region2.lastSeenAt).toBe(2000);
    });
    
    it('should increment consecutiveDetections counter', () => {
      const detection: Region = {
        classification: 'person',
        boundingBox: { x: 100, y: 100, width: 50, height: 100 },
        confidence: 0.9,
      };
      
      stateManager.updateState([detection], 1000);
      stateManager.updateState([detection], 1033);
      const state3 = stateManager.updateState([detection], 1066);
      
      const region = Array.from(state3.regions.values())[0];
      expect(region.consecutiveDetections).toBe(3);
    });
    
    it('should maintain spatial history', () => {
      const detections = [
        { x: 100, y: 100, width: 50, height: 100 },
        { x: 105, y: 102, width: 50, height: 100 },
        { x: 110, y: 104, width: 50, height: 100 },
      ];
      
      for (let i = 0; i < detections.length; i++) {
        const detection: Region = {
          classification: 'person',
          boundingBox: detections[i],
          confidence: 0.9,
        };
        stateManager.updateState([detection], 1000 + i * 33);
      }
      
      const state = stateManager.getState();
      const region = Array.from(state.regions.values())[0];
      
      expect(region.spatialHistory.length).toBe(3);
      expect(region.spatialHistory[0]).toEqual(detections[0]);
      expect(region.spatialHistory[2]).toEqual(detections[2]);
    });
    
    it('should limit spatial history to 10 entries', () => {
      const detection: Region = {
        classification: 'person',
        boundingBox: { x: 100, y: 100, width: 50, height: 100 },
        confidence: 0.9,
      };
      
      // Add 15 detections
      for (let i = 0; i < 15; i++) {
        stateManager.updateState([detection], 1000 + i * 33);
      }
      
      const state = stateManager.getState();
      const region = Array.from(state.regions.values())[0];
      
      expect(region.spatialHistory.length).toBe(10);
    });
  });
  
  describe('Region Persistence and Timeout', () => {
    it('should maintain region when not detected but within timeout', () => {
      const detection: Region = {
        classification: 'person',
        boundingBox: { x: 100, y: 100, width: 50, height: 100 },
        confidence: 0.9,
      };
      
      // Frame 1: Detect person
      const state1 = stateManager.updateState([detection], 1000);
      const regionId = Array.from(state1.regions.values())[0].id;
      
      // Frame 2: No detection, but within timeout (5 seconds for person)
      stateManager.updateState([], 3000);
      stateManager.pruneStaleRegions(3000);
      
      const state2 = stateManager.getState();
      expect(state2.regions.has(regionId)).toBe(true);
    });
    
    it('should remove region after timeout period', () => {
      const detection: Region = {
        classification: 'person',
        boundingBox: { x: 100, y: 100, width: 50, height: 100 },
        confidence: 0.9,
      };
      
      // Frame 1: Detect person
      const state1 = stateManager.updateState([detection], 1000);
      const regionId = Array.from(state1.regions.values())[0].id;
      
      // Frame 2: No detection, beyond timeout (5 seconds for person)
      stateManager.updateState([], 7000);
      stateManager.pruneStaleRegions(7000);
      
      const state2 = stateManager.getState();
      expect(state2.regions.has(regionId)).toBe(false);
    });
    
    it('should use different timeout for bed regions', () => {
      const detection: Region = {
        classification: 'bed',
        boundingBox: { x: 100, y: 100, width: 200, height: 150 },
        confidence: 0.9,
      };
      
      // Frame 1: Detect bed
      const state1 = stateManager.updateState([detection], 1000);
      const regionId = Array.from(state1.regions.values())[0].id;
      
      // Frame 2: No detection, but within bed timeout (30 seconds)
      stateManager.updateState([], 20000);
      stateManager.pruneStaleRegions(20000);
      
      const state2 = stateManager.getState();
      expect(state2.regions.has(regionId)).toBe(true);
      
      // Frame 3: Beyond bed timeout
      stateManager.updateState([], 35000);
      stateManager.pruneStaleRegions(35000);
      
      const state3 = stateManager.getState();
      expect(state3.regions.has(regionId)).toBe(false);
    });
  });
  
  describe('History Tracking', () => {
    it('should return region history', () => {
      const detection: Region = {
        classification: 'person',
        boundingBox: { x: 100, y: 100, width: 50, height: 100 },
        confidence: 0.9,
      };
      
      const state = stateManager.updateState([detection], 1000);
      const regionId = Array.from(state.regions.values())[0].id;
      
      const history = stateManager.getRegionHistory(regionId);
      
      expect(history).toBeDefined();
      expect(history!.detectionTimestamps).toContain(1000);
      expect(history!.stateTransitions).toEqual([]);
    });
    
    it('should return undefined for non-existent region', () => {
      const history = stateManager.getRegionHistory('non-existent-id');
      expect(history).toBeUndefined();
    });
    
    it('should append state transitions to history', () => {
      const detection: Region = {
        classification: 'person',
        boundingBox: { x: 100, y: 100, width: 50, height: 100 },
        confidence: 0.9,
      };
      
      const state = stateManager.updateState([detection], 1000);
      const regionId = Array.from(state.regions.values())[0].id;
      
      const transition = {
        fromLevel: AttentionLevel.PRESENCE,
        toLevel: AttentionLevel.MEDIUM,
        timestamp: 2000,
        reason: 'person_in_bed',
        triggeringRelationships: [],
      };
      
      stateManager.appendStateTransition(regionId, transition);
      
      const history = stateManager.getRegionHistory(regionId);
      expect(history!.stateTransitions).toHaveLength(1);
      expect(history!.stateTransitions[0]).toEqual(transition);
    });
    
    it('should maintain bounded history depth', () => {
      const detection: Region = {
        classification: 'person',
        boundingBox: { x: 100, y: 100, width: 50, height: 100 },
        confidence: 0.9,
      };
      
      const state = stateManager.updateState([detection], 1000);
      const regionId = Array.from(state.regions.values())[0].id;
      
      // Add more transitions than maxHistoryDepth
      const maxDepth = config.maxHistoryDepth;
      for (let i = 0; i < maxDepth + 10; i++) {
        const transition = {
          fromLevel: AttentionLevel.PRESENCE,
          toLevel: AttentionLevel.MEDIUM,
          timestamp: 2000 + i * 100,
          reason: `transition_${i}`,
          triggeringRelationships: [],
        };
        stateManager.appendStateTransition(regionId, transition);
      }
      
      const region = state.regions.get(regionId);
      expect(region!.stateHistory.length).toBe(maxDepth);
      // Should have removed oldest entries
      expect(region!.stateHistory[0].reason).toBe('transition_10');
    });
  });
  
  describe('Edge Cases', () => {
    it('should handle empty detection array', () => {
      const state = stateManager.updateState([], 1000);
      expect(state.regions.size).toBe(0);
    });
    
    it('should handle zero-area regions', () => {
      const detection: Region = {
        classification: 'person',
        boundingBox: { x: 100, y: 100, width: 0, height: 0 },
        confidence: 0.9,
      };
      
      const state = stateManager.updateState([detection], 1000);
      expect(state.regions.size).toBe(1);
    });
    
    it('should handle multiple detections in first frame', () => {
      const detections: Region[] = [
        {
          classification: 'person',
          boundingBox: { x: 100, y: 100, width: 50, height: 100 },
          confidence: 0.9,
        },
        {
          classification: 'bed',
          boundingBox: { x: 200, y: 200, width: 200, height: 150 },
          confidence: 0.9,
        },
      ];
      
      const state = stateManager.updateState(detections, 1000);
      expect(state.regions.size).toBe(2);
    });
  });
});
