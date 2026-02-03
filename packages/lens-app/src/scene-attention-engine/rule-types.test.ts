/**
 * Tests for rule definition interfaces and types
 * 
 * Validates: Requirements 7.1, 7.5
 */

import { describe, it, expect } from 'vitest';
import type {
  Rule,
  RuleCondition,
  RuleAction,
  RuleEvaluationContext,
  Scenario,
  SceneState,
  SpatialRelationship,
} from './types';
import { AttentionLevel, DEFAULT_ENGINE_CONFIG } from './types';
import { createTestTrackedRegion } from './test-utils';

describe('Rule Definition Interfaces', () => {
  describe('RuleEvaluationContext', () => {
    it('should contain all required fields for rule evaluation', () => {
      const region = createTestTrackedRegion({
        classification: 'person',
        attentionLevel: AttentionLevel.PRESENCE,
      });
      const sceneState: SceneState = {
        regions: new Map([[region.id, region]]),
        relationships: [],
        lastUpdateTimestamp: 1000,
      };
      
      const context: RuleEvaluationContext = {
        region,
        sceneState,
        relationships: [],
        config: DEFAULT_ENGINE_CONFIG,
        timestamp: 1000,
      };
      
      expect(context.region).toBe(region);
      expect(context.sceneState).toBe(sceneState);
      expect(context.relationships).toEqual([]);
      expect(context.config).toBe(DEFAULT_ENGINE_CONFIG);
      expect(context.timestamp).toBe(1000);
    });
  });

  describe('RuleCondition', () => {
    it('should define a condition with evaluate function and description', () => {
      const condition: RuleCondition = {
        evaluate: (context: RuleEvaluationContext) => {
          return context.region.classification === 'person';
        },
        description: 'Region is a person',
      };
      
      const region = createTestTrackedRegion({
        classification: 'person',
        attentionLevel: AttentionLevel.PRESENCE,
      });
      const context: RuleEvaluationContext = {
        region,
        sceneState: {
          regions: new Map([[region.id, region]]),
          relationships: [],
          lastUpdateTimestamp: 1000,
        },
        relationships: [],
        config: DEFAULT_ENGINE_CONFIG,
        timestamp: 1000,
      };
      
      expect(condition.evaluate(context)).toBe(true);
      expect(condition.description).toBe('Region is a person');
    });

    it('should return false when condition is not met', () => {
      const condition: RuleCondition = {
        evaluate: (context: RuleEvaluationContext) => {
          return context.region.classification === 'bed';
        },
        description: 'Region is a bed',
      };
      
      const region = createTestTrackedRegion({
        classification: 'person',
        attentionLevel: AttentionLevel.PRESENCE,
      });
      const context: RuleEvaluationContext = {
        region,
        sceneState: {
          regions: new Map([[region.id, region]]),
          relationships: [],
          lastUpdateTimestamp: 1000,
        },
        relationships: [],
        config: DEFAULT_ENGINE_CONFIG,
        timestamp: 1000,
      };
      
      expect(condition.evaluate(context)).toBe(false);
    });
  });

  describe('RuleAction', () => {
    it('should define an action with target attention level and affected regions', () => {
      const action: RuleAction = {
        targetAttentionLevel: AttentionLevel.MEDIUM,
        affectedRegions: 'self',
        description: 'Set region to MEDIUM attention',
      };
      
      expect(action.targetAttentionLevel).toBe(AttentionLevel.MEDIUM);
      expect(action.affectedRegions).toBe('self');
      expect(action.description).toBe('Set region to MEDIUM attention');
    });

    it('should support optional getAffectedRegionIds function', () => {
      const action: RuleAction = {
        targetAttentionLevel: AttentionLevel.CONFIRMED,
        affectedRegions: 'related',
        description: 'Set related regions to CONFIRMED',
        getAffectedRegionIds: (context: RuleEvaluationContext) => {
          return context.relationships
            .filter(rel => rel.region1Id === context.region.id)
            .map(rel => rel.region2Id);
        },
      };
      
      const region1 = createTestTrackedRegion({
        id: 'region-1',
        classification: 'person',
        attentionLevel: AttentionLevel.PRESENCE,
      });
      const region2 = createTestTrackedRegion({
        id: 'region-2',
        classification: 'bed',
        attentionLevel: AttentionLevel.CONTEXTUAL,
      });
      
      const relationship: SpatialRelationship = {
        id: 'rel-1',
        region1Id: region1.id,
        region2Id: region2.id,
        relationshipType: 'person_in_bed',
        overlapPercentage: 60,
        detectedAt: 1000,
        lastConfirmedAt: 1000,
        consecutiveFrames: 1,
      };
      
      const context: RuleEvaluationContext = {
        region: region1,
        sceneState: {
          regions: new Map([
            [region1.id, region1],
            [region2.id, region2],
          ]),
          relationships: [relationship],
          lastUpdateTimestamp: 1000,
        },
        relationships: [relationship],
        config: DEFAULT_ENGINE_CONFIG,
        timestamp: 1000,
      };
      
      const affectedIds = action.getAffectedRegionIds?.(context);
      expect(affectedIds).toEqual([region2.id]);
    });
  });

  describe('Rule', () => {
    it('should define a complete rule with all required fields', () => {
      const condition: RuleCondition = {
        evaluate: (context: RuleEvaluationContext) => {
          return context.region.classification === 'person';
        },
        description: 'Region is a person',
      };
      
      const action: RuleAction = {
        targetAttentionLevel: AttentionLevel.PRESENCE,
        affectedRegions: 'self',
        description: 'Set person to PRESENCE',
      };
      
      const rule: Rule = {
        id: 'person-default',
        name: 'Person Default State',
        condition,
        action,
        requiredFrames: 1,
        priority: 10,
        applicableClassifications: ['person'],
      };
      
      expect(rule.id).toBe('person-default');
      expect(rule.name).toBe('Person Default State');
      expect(rule.condition).toBe(condition);
      expect(rule.action).toBe(action);
      expect(rule.requiredFrames).toBe(1);
      expect(rule.priority).toBe(10);
      expect(rule.applicableClassifications).toEqual(['person']);
    });

    it('should allow optional applicableClassifications', () => {
      const rule: Rule = {
        id: 'test-rule',
        name: 'Test Rule',
        condition: {
          evaluate: () => true,
          description: 'Always true',
        },
        action: {
          targetAttentionLevel: AttentionLevel.MEDIUM,
          affectedRegions: 'self',
          description: 'Test action',
        },
        requiredFrames: 3,
        priority: 5,
      };
      
      expect(rule.applicableClassifications).toBeUndefined();
    });
  });

  describe('Scenario', () => {
    it('should define a scenario with multiple rules', () => {
      const rule1: Rule = {
        id: 'rule-1',
        name: 'Rule 1',
        condition: {
          evaluate: () => true,
          description: 'Test condition 1',
        },
        action: {
          targetAttentionLevel: AttentionLevel.PRESENCE,
          affectedRegions: 'self',
          description: 'Test action 1',
        },
        requiredFrames: 1,
        priority: 10,
      };
      
      const rule2: Rule = {
        id: 'rule-2',
        name: 'Rule 2',
        condition: {
          evaluate: () => false,
          description: 'Test condition 2',
        },
        action: {
          targetAttentionLevel: AttentionLevel.MEDIUM,
          affectedRegions: 'self',
          description: 'Test action 2',
        },
        requiredFrames: 3,
        priority: 5,
      };
      
      const scenario: Scenario = {
        id: 'test-scenario',
        name: 'Test Scenario',
        description: 'A test scenario for validation',
        rules: [rule1, rule2],
        priority: 100,
        enabled: true,
      };
      
      expect(scenario.id).toBe('test-scenario');
      expect(scenario.name).toBe('Test Scenario');
      expect(scenario.description).toBe('A test scenario for validation');
      expect(scenario.rules).toHaveLength(2);
      expect(scenario.rules[0]).toBe(rule1);
      expect(scenario.rules[1]).toBe(rule2);
      expect(scenario.priority).toBe(100);
      expect(scenario.enabled).toBe(true);
    });

    it('should support disabled scenarios', () => {
      const scenario: Scenario = {
        id: 'disabled-scenario',
        name: 'Disabled Scenario',
        description: 'A disabled scenario',
        rules: [],
        priority: 50,
        enabled: false,
      };
      
      expect(scenario.enabled).toBe(false);
    });
  });

  describe('Type Compatibility', () => {
    it('should allow rules to be used in scenarios', () => {
      const rules: Rule[] = [
        {
          id: 'rule-1',
          name: 'Rule 1',
          condition: {
            evaluate: () => true,
            description: 'Test',
          },
          action: {
            targetAttentionLevel: AttentionLevel.PRESENCE,
            affectedRegions: 'self',
            description: 'Test',
          },
          requiredFrames: 1,
          priority: 10,
        },
      ];
      
      const scenario: Scenario = {
        id: 'test',
        name: 'Test',
        description: 'Test',
        rules,
        priority: 100,
        enabled: true,
      };
      
      expect(scenario.rules).toBe(rules);
    });

    it('should allow evaluation context to be passed to conditions', () => {
      const region = createTestTrackedRegion({
        classification: 'person',
        attentionLevel: AttentionLevel.PRESENCE,
      });
      const context: RuleEvaluationContext = {
        region,
        sceneState: {
          regions: new Map([[region.id, region]]),
          relationships: [],
          lastUpdateTimestamp: 1000,
        },
        relationships: [],
        config: DEFAULT_ENGINE_CONFIG,
        timestamp: 1000,
      };
      
      const condition: RuleCondition = {
        evaluate: (ctx: RuleEvaluationContext) => {
          return ctx.region.classification === 'person';
        },
        description: 'Test',
      };
      
      expect(condition.evaluate(context)).toBe(true);
    });
  });
});
