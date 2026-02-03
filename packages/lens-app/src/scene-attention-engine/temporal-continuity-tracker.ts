/**
 * Temporal Continuity Tracker
 * 
 * Enforces N-frame requirements for state transitions to prevent flickering.
 * Manages transition counters and executes transitions when thresholds are met.
 * 
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5
 */

import {
  AttentionLevel,
  type TrackedRegion,
  type StateTransition,
  type EngineConfiguration,
} from './types';

/**
 * Temporal Continuity Tracker class.
 * Manages transition counters and enforces temporal continuity requirements.
 */
export class TemporalContinuityTracker {
  private config: EngineConfiguration;
  
  /**
   * Create a new Temporal Continuity Tracker.
   * 
   * @param config - Engine configuration
   */
  constructor(config: EngineConfiguration) {
    this.config = config;
  }
  
  /**
   * Update transition counters based on desired attention level.
   * 
   * Algorithm:
   * 1. If desired level matches current level, no transition needed - reset all counters
   * 2. If desired level differs from current level:
   *    - Increment counter for desired level
   *    - Reset counters for all other levels
   * 
   * This ensures that only one transition is pending at a time, and counters
   * are reset when conditions change.
   * 
   * @param region - Tracked region to update
   * @param desiredAttentionLevel - Desired attention level based on current rules
   * 
   * Validates: Requirements 3.1, 3.3
   */
  updateTransitionCounters(
    region: TrackedRegion,
    desiredAttentionLevel: AttentionLevel
  ): void {
    // If desired level matches current level, reset all counters
    if (desiredAttentionLevel === region.attentionLevel) {
      region.transitionCounters.clear();
      return;
    }
    
    // Increment counter for desired level
    const currentCount = region.transitionCounters.get(desiredAttentionLevel) ?? 0;
    region.transitionCounters.set(desiredAttentionLevel, currentCount + 1);
    
    // Reset counters for all other levels
    for (const [level, _count] of region.transitionCounters) {
      if (level !== desiredAttentionLevel) {
        region.transitionCounters.delete(level);
      }
    }
  }
  
  /**
   * Check if a transition should be executed.
   * 
   * A transition should execute when:
   * 1. The target level differs from current level
   * 2. The counter for target level has reached the required threshold
   * 
   * @param region - Tracked region to check
   * @param targetAttentionLevel - Target attention level
   * @returns True if transition should execute, false otherwise
   * 
   * Validates: Requirements 3.2, 3.4
   */
  shouldTransition(
    region: TrackedRegion,
    targetAttentionLevel: AttentionLevel
  ): boolean {
    // No transition if already at target level
    if (region.attentionLevel === targetAttentionLevel) {
      return false;
    }
    
    // Get counter for target level
    const counter = region.transitionCounters.get(targetAttentionLevel) ?? 0;
    
    // Get required frame count for this transition
    const requiredFrames = this.getRequiredFrameCount(region, targetAttentionLevel);
    
    // Transition should execute if counter reached threshold
    return counter >= requiredFrames;
  }
  
  /**
   * Execute a transition and update region state.
   * 
   * This function:
   * 1. Updates the region's attention level
   * 2. Records the transition in the region's history
   * 3. Resets all transition counters
   * 
   * @param region - Tracked region to transition
   * @param newAttentionLevel - New attention level
   * @param timestamp - Current timestamp in milliseconds
   * @param reason - Human-readable reason for transition
   * @param triggeringRelationships - IDs of regions that triggered this transition
   * 
   * Validates: Requirements 3.2, 3.5
   */
  executeTransition(
    region: TrackedRegion,
    newAttentionLevel: AttentionLevel,
    timestamp: number,
    reason: string = 'rule_evaluation',
    triggeringRelationships: string[] = []
  ): void {
    // Create state transition record
    const transition: StateTransition = {
      fromLevel: region.attentionLevel,
      toLevel: newAttentionLevel,
      timestamp,
      reason,
      triggeringRelationships,
    };
    
    // Update region attention level
    region.attentionLevel = newAttentionLevel;
    
    // Record transition in history
    region.stateHistory.push(transition);
    
    // Reset all transition counters
    region.transitionCounters.clear();
  }
  
  /**
   * Reset the transition counter for a specific attention level.
   * 
   * This is called when a transition condition is no longer met,
   * ensuring the counter starts from zero when the condition becomes true again.
   * 
   * @param region - Tracked region
   * @param attentionLevel - Attention level to reset counter for
   * 
   * Validates: Requirements 3.3
   */
  resetTransitionCounter(
    region: TrackedRegion,
    attentionLevel: AttentionLevel
  ): void {
    region.transitionCounters.delete(attentionLevel);
  }
  
  /**
   * Get the required frame count for a specific transition.
   * 
   * Determines the number of consecutive frames required based on:
   * 1. Region classification (bed vs person)
   * 2. Target attention level
   * 3. Configuration settings
   * 
   * @param region - Tracked region
   * @param targetLevel - Target attention level
   * @returns Required number of consecutive frames
   * 
   * Validates: Requirements 3.4
   */
  private getRequiredFrameCount(
    region: TrackedRegion,
    targetLevel: AttentionLevel
  ): number {
    const requirements = this.config.transitionFrameRequirements;
    
    // Bed-specific transitions
    if (region.classification === 'bed') {
      if (targetLevel === AttentionLevel.CONTEXTUAL) {
        return requirements.bed_detection ?? requirements.default;
      }
      if (targetLevel === AttentionLevel.BACKGROUND) {
        return requirements.bed_empty ?? requirements.default;
      }
      if (targetLevel === AttentionLevel.MEDIUM) {
        return requirements.default;
      }
    }
    
    // Person-specific transitions
    if (region.classification === 'person') {
      if (targetLevel === AttentionLevel.MEDIUM) {
        return requirements.person_in_bed ?? requirements.default;
      }
      if (targetLevel === AttentionLevel.CONFIRMED) {
        return requirements.person_attended ?? requirements.default;
      }
      if (targetLevel === AttentionLevel.PRESENCE) {
        return requirements.default;
      }
    }
    
    // Default for all other transitions
    return requirements.default;
  }
}
