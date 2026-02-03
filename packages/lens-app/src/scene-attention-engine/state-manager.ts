/**
 * State Manager
 * 
 * Maintains scene state across frames, tracks region history, handles region lifecycle.
 * Implements region ID assignment and matching using spatial proximity.
 * 
 * Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 8.3
 */

import { v4 as uuidv4 } from 'uuid';
import {
  AttentionLevel,
  type Region,
  type TrackedRegion,
  type SceneState,
  type BoundingBox,
  type StateTransition,
  type RegionHistory,
  type EngineConfiguration,
} from './types';

/**
 * Calculate the Euclidean distance between the centers of two bounding boxes.
 * 
 * @param box1 - First bounding box
 * @param box2 - Second bounding box
 * @returns Distance between centers
 */
function calculateCenterDistance(box1: BoundingBox, box2: BoundingBox): number {
  const center1X = box1.x + box1.width / 2;
  const center1Y = box1.y + box1.height / 2;
  const center2X = box2.x + box2.width / 2;
  const center2Y = box2.y + box2.height / 2;
  
  const dx = center1X - center2X;
  const dy = center1Y - center2Y;
  
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Calculate size similarity between two bounding boxes.
 * Returns a value between 0 (completely different) and 1 (identical size).
 * 
 * @param box1 - First bounding box
 * @param box2 - Second bounding box
 * @returns Size similarity score (0-1)
 */
function calculateSizeSimilarity(box1: BoundingBox, box2: BoundingBox): number {
  const area1 = box1.width * box1.height;
  const area2 = box2.width * box2.height;
  
  // Handle zero-area regions
  if (area1 === 0 && area2 === 0) {
    return 1; // Both zero-area, consider them similar
  }
  if (area1 === 0 || area2 === 0) {
    return 0; // One is zero-area, completely different
  }
  
  // Calculate ratio of smaller to larger area
  const smallerArea = Math.min(area1, area2);
  const largerArea = Math.max(area1, area2);
  
  return smallerArea / largerArea;
}

/**
 * Calculate a matching score between a detected region and a tracked region.
 * Uses weighted combination of spatial proximity (70%) and size similarity (30%).
 * 
 * @param detection - Detected region from current frame
 * @param tracked - Tracked region from previous state
 * @param frameDiagonal - Diagonal length of the frame for normalization
 * @returns Matching score (0-1, higher is better match)
 */
function calculateMatchingScore(
  detection: Region,
  tracked: TrackedRegion,
  frameDiagonal: number
): number {
  // Calculate spatial proximity score (normalized by frame diagonal)
  const distance = calculateCenterDistance(detection.boundingBox, tracked.boundingBox);
  const normalizedDistance = distance / frameDiagonal;
  const proximityScore = Math.max(0, 1 - normalizedDistance / 0.2); // 20% of diagonal is threshold
  
  // Calculate size similarity score
  const sizeScore = calculateSizeSimilarity(detection.boundingBox, tracked.boundingBox);
  
  // Weighted combination: 70% proximity, 30% size
  const matchingScore = 0.7 * proximityScore + 0.3 * sizeScore;
  
  return matchingScore;
}

/**
 * State Manager class.
 * Manages scene state across frames, including region tracking and lifecycle.
 */
export class StateManager {
  private state: SceneState;
  private config: EngineConfiguration;
  private frameDiagonal: number;
  
  /**
   * Create a new State Manager.
   * 
   * @param config - Engine configuration
   * @param frameWidth - Width of the frame (for distance normalization)
   * @param frameHeight - Height of the frame (for distance normalization)
   */
  constructor(config: EngineConfiguration, frameWidth: number = 1920, frameHeight: number = 1080) {
    this.config = config;
    this.frameDiagonal = Math.sqrt(frameWidth * frameWidth + frameHeight * frameHeight);
    this.state = {
      regions: new Map(),
      relationships: [],
      lastUpdateTimestamp: 0,
    };
  }
  
  /**
   * Update scene state with new detections from the current frame.
   * Matches detections to existing tracked regions or creates new ones.
   * 
   * Algorithm:
   * 1. For each detection, find best matching tracked region (same classification)
   * 2. If good match found (score > threshold), update existing region
   * 3. If no match found, create new tracked region with UUID
   * 4. Mark all matched regions as seen in this frame
   * 
   * @param currentRegions - Detected regions from current frame
   * @param timestamp - Current timestamp in milliseconds
   * @returns Updated scene state
   * 
   * Validates: Requirements 1.1, 1.5
   */
  updateState(currentRegions: Region[], timestamp: number): SceneState {
    const matchedTrackedIds = new Set<string>();
    const newTrackedRegions: TrackedRegion[] = [];
    
    // Process each detection
    for (const detection of currentRegions) {
      // Find best matching tracked region with same classification
      let bestMatch: TrackedRegion | null = null;
      let bestScore = 0;
      const matchThreshold = 0.4; // Minimum score to consider a match
      
      for (const tracked of this.state.regions.values()) {
        // Only match regions with same classification
        if (tracked.classification !== detection.classification) {
          continue;
        }
        
        // Skip if already matched in this frame
        if (matchedTrackedIds.has(tracked.id)) {
          continue;
        }
        
        // Calculate matching score
        const score = calculateMatchingScore(detection, tracked, this.frameDiagonal);
        
        if (score > bestScore && score >= matchThreshold) {
          bestScore = score;
          bestMatch = tracked;
        }
      }
      
      if (bestMatch) {
        // Update existing tracked region
        bestMatch.boundingBox = detection.boundingBox;
        bestMatch.lastSeenAt = timestamp;
        bestMatch.consecutiveDetections++;
        
        // Update spatial history (keep last 10 positions)
        bestMatch.spatialHistory.push(detection.boundingBox);
        if (bestMatch.spatialHistory.length > 10) {
          bestMatch.spatialHistory.shift();
        }
        
        matchedTrackedIds.add(bestMatch.id);
      } else {
        // Create new tracked region
        const newRegion = this.createTrackedRegion(detection, timestamp);
        newTrackedRegions.push(newRegion);
      }
    }
    
    // Add new regions to state
    for (const newRegion of newTrackedRegions) {
      this.state.regions.set(newRegion.id, newRegion);
    }
    
    // Update timestamp
    this.state.lastUpdateTimestamp = timestamp;
    
    return this.state;
  }
  
  /**
   * Create a new tracked region from a detection.
   * Assigns a unique UUID and initializes all tracking state.
   * 
   * @param detection - Detected region
   * @param timestamp - Current timestamp
   * @returns New tracked region
   * 
   * Validates: Requirements 1.1
   */
  private createTrackedRegion(detection: Region, timestamp: number): TrackedRegion {
    // Determine initial attention level based on classification
    let initialAttentionLevel: AttentionLevel;
    if (detection.classification === 'bed') {
      initialAttentionLevel = AttentionLevel.CONTEXTUAL;
    } else if (detection.classification === 'person') {
      initialAttentionLevel = AttentionLevel.PRESENCE;
    } else {
      initialAttentionLevel = AttentionLevel.PRESENCE; // Default
    }
    
    return {
      id: uuidv4(),
      classification: detection.classification,
      boundingBox: detection.boundingBox,
      attentionLevel: initialAttentionLevel,
      firstDetectedAt: timestamp,
      lastSeenAt: timestamp,
      consecutiveDetections: 1,
      stateHistory: [],
      transitionCounters: new Map(),
      spatialHistory: [detection.boundingBox],
    };
  }
  
  /**
   * Get the current scene state.
   * 
   * @returns Current scene state
   */
  getState(): SceneState {
    return this.state;
  }
  
  /**
   * Remove stale regions that have exceeded their timeout period.
   * Regions not detected within their timeout are removed from state.
   * 
   * @param currentTimestamp - Current timestamp in milliseconds
   * 
   * Validates: Requirements 1.2, 1.3
   */
  pruneStaleRegions(currentTimestamp: number): void {
    const regionsToRemove: string[] = [];
    
    for (const [id, region] of this.state.regions) {
      const timeSinceLastSeen = currentTimestamp - region.lastSeenAt;
      
      // Get timeout for this region type
      const timeout = this.config.regionTimeouts[region.classification] 
        ?? this.config.regionTimeouts.person; // Default to person timeout
      
      if (timeSinceLastSeen > timeout) {
        regionsToRemove.push(id);
      }
    }
    
    // Remove stale regions
    for (const id of regionsToRemove) {
      this.state.regions.delete(id);
    }
  }
  
  /**
   * Get the history for a specific region.
   * 
   * @param regionId - ID of the region
   * @returns Region history, or undefined if region not found
   * 
   * Validates: Requirements 1.4
   */
  getRegionHistory(regionId: string): RegionHistory | undefined {
    const region = this.state.regions.get(regionId);
    
    if (!region) {
      return undefined;
    }
    
    // Build detection timestamps from spatial history
    // For now, we don't track individual detection timestamps,
    // so we'll use firstDetectedAt and lastSeenAt as approximations
    const detectionTimestamps = [region.firstDetectedAt, region.lastSeenAt];
    
    // Get relationships involving this region
    const spatialRelationships = this.state.relationships.filter(
      rel => rel.region1Id === regionId || rel.region2Id === regionId
    );
    
    return {
      detectionTimestamps,
      stateTransitions: region.stateHistory,
      spatialRelationships,
    };
  }
  
  /**
   * Append a state transition to a region's history.
   * Maintains bounded history depth to prevent unbounded memory growth.
   * 
   * @param regionId - ID of the region
   * @param transition - State transition to append
   * 
   * Validates: Requirements 1.4, 8.3
   */
  appendStateTransition(regionId: string, transition: StateTransition): void {
    const region = this.state.regions.get(regionId);
    
    if (!region) {
      return;
    }
    
    // Append transition
    region.stateHistory.push(transition);
    
    // Maintain bounded history depth
    if (region.stateHistory.length > this.config.maxHistoryDepth) {
      region.stateHistory.shift(); // Remove oldest entry
    }
  }
}
