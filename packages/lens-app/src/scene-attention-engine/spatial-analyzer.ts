/**
 * Spatial Relationship Analyzer
 * 
 * Calculates geometric relationships between regions, detects overlaps,
 * and classifies spatial relationships based on configurable thresholds.
 * 
 * Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5
 */

import type { BoundingBox, SpatialRelationship, TrackedRegion } from './types';
import type { EngineConfiguration } from './types';

/**
 * Calculate the overlap percentage between two bounding boxes.
 * 
 * Uses the formula: (intersection_area / smaller_area) * 100
 * 
 * Edge cases handled:
 * - Zero-area regions: Returns 0% overlap
 * - Fully contained regions: Returns 100% overlap
 * - No overlap: Returns 0%
 * - Touching edges (zero intersection area): Returns 0%
 * 
 * @param box1 - First bounding box
 * @param box2 - Second bounding box
 * @returns Overlap percentage (0-100)
 * 
 * Validates: Requirements 2.1, 2.2
 */
export function calculateOverlap(box1: BoundingBox, box2: BoundingBox): number {
  // Handle edge case: zero-area regions
  const area1 = box1.width * box1.height;
  const area2 = box2.width * box2.height;
  
  if (area1 === 0 || area2 === 0) {
    return 0;
  }
  
  // Calculate intersection bounds
  const x1 = Math.max(box1.x, box2.x);
  const y1 = Math.max(box1.y, box2.y);
  const x2 = Math.min(box1.x + box1.width, box2.x + box2.width);
  const y2 = Math.min(box1.y + box1.height, box2.y + box2.height);
  
  // Calculate intersection area
  const intersectionWidth = Math.max(0, x2 - x1);
  const intersectionHeight = Math.max(0, y2 - y1);
  const intersectionArea = intersectionWidth * intersectionHeight;
  
  // Handle edge case: no overlap
  if (intersectionArea === 0) {
    return 0;
  }
  
  // Calculate overlap percentage using smaller area as denominator
  const smallerArea = Math.min(area1, area2);
  const overlapPercentage = (intersectionArea / smallerArea) * 100;
  
  return overlapPercentage;
}

/**
 * Spatial Relationship Analyzer class.
 * Analyzes spatial relationships between regions in a scene.
 */
export class SpatialRelationshipAnalyzer {
  private config: EngineConfiguration;
  
  constructor(config: EngineConfiguration) {
    this.config = config;
  }
  
  /**
   * Analyze all spatial relationships in the current scene.
   * Detects overlaps between all region pairs and classifies relationships.
   * 
   * @param regions - Array of tracked regions to analyze
   * @returns Array of detected spatial relationships
   * 
   * Validates: Requirements 2.1, 2.4, 2.5
   */
  analyzeRelationships(regions: TrackedRegion[]): SpatialRelationship[] {
    const relationships: SpatialRelationship[] = [];
    const now = Date.now();
    
    // Check all pairs of regions
    for (let i = 0; i < regions.length; i++) {
      for (let j = i + 1; j < regions.length; j++) {
        const region1 = regions[i];
        const region2 = regions[j];
        
        // Calculate overlap
        const overlapPercentage = calculateOverlap(
          region1.boundingBox,
          region2.boundingBox
        );
        
        // Determine relationship type based on classifications and overlap
        const relationshipType = this.classifyRelationship(
          region1,
          region2,
          overlapPercentage
        );
        
        // Only create relationship if one was detected
        if (relationshipType) {
          relationships.push({
            id: `${region1.id}-${region2.id}`,
            region1Id: region1.id,
            region2Id: region2.id,
            relationshipType,
            overlapPercentage,
            detectedAt: now,
            lastConfirmedAt: now,
            consecutiveFrames: 1,
          });
        }
      }
    }
    
    return relationships;
  }
  
  /**
   * Classify the relationship type between two regions based on their
   * classifications and overlap percentage.
   * 
   * @param region1 - First region
   * @param region2 - Second region
   * @param overlapPercentage - Calculated overlap percentage
   * @returns Relationship type string, or null if no relationship detected
   * 
   * Validates: Requirements 2.3, 2.4
   */
  private classifyRelationship(
    region1: TrackedRegion,
    region2: TrackedRegion,
    overlapPercentage: number
  ): string | null {
    // Check person-bed relationship
    const isPerson1 = region1.classification === 'person';
    const isPerson2 = region2.classification === 'person';
    const isBed1 = region1.classification === 'bed';
    const isBed2 = region2.classification === 'bed';
    
    if ((isPerson1 && isBed2) || (isPerson2 && isBed1)) {
      const threshold = this.config.overlapThresholds.person_in_bed;
      if (overlapPercentage >= threshold * 100) {
        return 'person_in_bed';
      }
    }
    
    // Future: Add more relationship types here (person-shelf, person-zone, etc.)
    
    return null;
  }
  
  /**
   * Check if an overlap percentage meets the threshold for a specific relationship type.
   * 
   * @param overlap - Overlap percentage (0-100)
   * @param relationshipType - Type of relationship to check
   * @returns True if overlap meets or exceeds threshold
   * 
   * Validates: Requirements 2.3
   */
  meetsOverlapThreshold(overlap: number, relationshipType: string): boolean {
    const threshold = this.config.overlapThresholds[relationshipType];
    
    if (threshold === undefined) {
      // If no threshold configured, use default from person_in_bed
      const defaultThreshold = this.config.overlapThresholds.person_in_bed;
      return overlap >= defaultThreshold * 100;
    }
    
    return overlap >= threshold * 100;
  }
}
