/**
 * Semantic Types: Inference Layer
 * 
 * Types that model what the AI/CV inference server sends.
 * These are PURE DATA types - no rendering logic.
 */

// ============================================================================
// GEOMETRY PRIMITIVES
// ============================================================================

/** 2D Point in frame coordinates */
export interface Point {
    x: number;
    y: number;
}

/** 2D Vector for velocity/direction */
export interface Vector2D {
    x: number;
    y: number;
}

/** Bounding box */
export interface BoundingBox {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** Geometry can be multiple types */
export type GeometryType = 'rect' | 'circle' | 'polygon' | 'point';

export interface RectGeometry {
    type: 'rect';
    bounds: BoundingBox;
}

export interface CircleGeometry {
    type: 'circle';
    center: Point;
    radius: number;
}

export interface PolygonGeometry {
    type: 'polygon';
    points: Point[];
}

export interface PointGeometry {
    type: 'point';
    position: Point;
}

export type Geometry = RectGeometry | CircleGeometry | PolygonGeometry | PointGeometry;

// ============================================================================
// REGIONS OF INTEREST (ROI)
// ============================================================================

/** ROI categories */
export type ROICategory = 
    | 'zone'        // Named area (bedroom, bathroom)
    | 'boundary'    // Edge/perimeter (doorway, window)
    | 'exclusion'   // Area to ignore
    | 'custom';     // Domain-specific

/** Semantic Region of Interest - static or semi-static areas */
export interface SemanticROI {
    /** Unique identifier */
    id: string;
    
    /** Human-readable name */
    name: string;
    
    /** Category of this ROI */
    category: ROICategory;
    
    /** Geometry in frame coordinates */
    geometry: Geometry;
    
    /** Optional metadata */
    metadata?: {
        /** Risk level 0-1 (for safety applications) */
        riskLevel?: number;
        
        /** Description for humans */
        description?: string;
        
        /** Suggested color (hint, not requirement) */
        color?: string;
        
        /** Custom domain-specific data */
        [key: string]: unknown;
    };
}

// ============================================================================
// POINTS OF INTEREST (POI)
// ============================================================================

/** Common keypoint types */
export type KeypointType =
    // Body keypoints
    | 'head' | 'nose' | 'left-eye' | 'right-eye'
    | 'left-ear' | 'right-ear' | 'neck'
    | 'left-shoulder' | 'right-shoulder'
    | 'left-elbow' | 'right-elbow'
    | 'left-wrist' | 'right-wrist'
    | 'left-hip' | 'right-hip'
    | 'left-knee' | 'right-knee'
    | 'left-ankle' | 'right-ankle'
    // Object keypoints
    | 'center' | 'corner-tl' | 'corner-tr' | 'corner-bl' | 'corner-br'
    // Custom
    | 'custom';

/** Semantic Point of Interest - keypoints, landmarks */
export interface SemanticPOI {
    /** Unique identifier */
    id: string;
    
    /** Type of keypoint */
    type: KeypointType;
    
    /** Position in frame coordinates */
    position: Point;
    
    /** Detection confidence 0-1 */
    confidence?: number;
    
    /** Optional metadata */
    metadata?: {
        /** ID of parent detection (for skeleton keypoints) */
        parentId?: string;
        
        /** Visibility state */
        visibility?: 'visible' | 'occluded' | 'out-of-frame';
        
        /** Custom data */
        [key: string]: unknown;
    };
}

// ============================================================================
// DETECTIONS
// ============================================================================

/** Common detection classes */
export type DetectionClass =
    // People
    | 'person' | 'face' | 'hand'
    // Healthcare
    | 'wheelchair' | 'walker' | 'cane' | 'bed' | 'chair'
    // Vehicles
    | 'car' | 'truck' | 'bicycle' | 'motorcycle'
    // Animals
    | 'dog' | 'cat'
    // Objects
    | 'phone' | 'laptop' | 'cup' | 'bottle'
    // Custom
    | string;  // Allow any string for domain-specific classes

/** Detection state */
export type DetectionState = 
    | 'normal'      // Standard detection
    | 'warning'     // Something to monitor
    | 'alert'       // Requires attention
    | 'inactive';   // Detected but not active (e.g., empty wheelchair)

/** Human action/pose states */
export type ActionState =
    | 'standing' | 'sitting' | 'lying' | 'walking' | 'running'
    | 'fallen' | 'falling' | 'getting-up'
    | 'reaching' | 'interacting'
    | 'unknown';

/** Semantic Detection - objects/people detected */
export interface SemanticDetection {
    /** Unique identifier */
    id: string;
    
    /** Detection class */
    class: DetectionClass;
    
    /** Detection confidence 0-1 */
    confidence: number;
    
    /** Geometry (bounding box, segmentation, etc.) */
    geometry: Geometry;
    
    /** Current state */
    state?: DetectionState;
    
    /** Associated keypoints (for pose estimation) */
    keypoints?: SemanticPOI[];
    
    /** Optional metadata */
    metadata?: {
        /** Tracking ID for temporal consistency */
        trackId?: string;
        
        /** Velocity vector */
        velocity?: Vector2D;
        
        /** Current action (for people) */
        action?: ActionState;
        
        /** Age estimate (for people) */
        ageEstimate?: number;
        
        /** Time in seconds since first tracked */
        trackDuration?: number;
        
        /** Custom data */
        [key: string]: unknown;
    };
}

// ============================================================================
// EVENTS
// ============================================================================

/** Event types */
export type EventType =
    // Safety events
    | 'fall-detected' | 'fall-risk' | 'fall-recovered'
    // Zone events
    | 'zone-enter' | 'zone-exit' | 'zone-dwell'
    // Tracking events
    | 'track-new' | 'track-lost' | 'track-id-switch'
    // Object events
    | 'object-placed' | 'object-removed'
    // Custom
    | string;

/** Event severity */
export type EventSeverity = 'info' | 'warning' | 'alert' | 'critical';

/** Semantic Event - something that happened */
export interface SemanticEvent {
    /** Unique identifier */
    id: string;
    
    /** Event type */
    type: EventType;
    
    /** When it happened (ms timestamp) */
    timestamp: number;
    
    /** Severity level */
    severity: EventSeverity;
    
    /** IDs of related entities (detections, ROIs) */
    relatedIds: string[];
    
    /** Optional metadata */
    metadata?: {
        /** Human-readable description */
        description?: string;
        
        /** Duration if applicable (ms) */
        duration?: number;
        
        /** Location if applicable */
        location?: Point;
        
        /** Custom data */
        [key: string]: unknown;
    };
}

// ============================================================================
// INFERENCE FRAME
// ============================================================================

/** Complete inference frame from server */
export interface InferenceFrame {
    /** Unique frame identifier */
    frameId: string;
    
    /** Timestamp in milliseconds */
    timestamp: number;
    
    /** Frame dimensions (video resolution) */
    dimensions?: {
        width: number;
        height: number;
    };
    
    /** Static/semi-static regions of interest */
    rois?: SemanticROI[];
    
    /** Dynamic detections */
    detections?: SemanticDetection[];
    
    /** Individual points of interest */
    pois?: SemanticPOI[];
    
    /** Events that occurred */
    events?: SemanticEvent[];
    
    /** Optional frame-level metadata */
    metadata?: {
        /** Source camera/stream ID */
        sourceId?: string;
        
        /** Model version that produced this */
        modelVersion?: string;
        
        /** Processing latency (ms) */
        processingLatency?: number;
        
        /** Custom data */
        [key: string]: unknown;
    };
}

// ============================================================================
// HELPER TYPES
// ============================================================================

/** Extract geometry type from a geometry object */
export function getGeometryType(geometry: Geometry): GeometryType {
    return geometry.type;
}

/** Check if geometry is a polygon */
export function isPolygon(geometry: Geometry): geometry is PolygonGeometry {
    return geometry.type === 'polygon';
}

/** Check if geometry is a rect */
export function isRect(geometry: Geometry): geometry is RectGeometry {
    return geometry.type === 'rect';
}

/** Check if geometry is a circle */
export function isCircle(geometry: Geometry): geometry is CircleGeometry {
    return geometry.type === 'circle';
}

/** Check if geometry is a point */
export function isPoint(geometry: Geometry): geometry is PointGeometry {
    return geometry.type === 'point';
}
