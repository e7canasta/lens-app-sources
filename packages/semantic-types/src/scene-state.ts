/**
 * Scene State Types (State-based, Frame t replaces Frame t-1)
 * 
 * These represent the CURRENT state of the scene.
 * When a new frame arrives, it completely replaces the previous one.
 * If no new frame arrives, we keep rendering the last known state.
 * 
 * Source: Digital Twin / Gemelo Digital
 * Consumer: Lens (read-only observer)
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

/** Geometry types */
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
// ROI - REGIONS OF INTEREST (Static/Semi-static scene regions)
// ============================================================================

/** ROI categories */
export type ROICategory = 
    | 'zone'        // Named area (bedroom, bathroom)
    | 'boundary'    // Edge/perimeter (doorway, threshold)
    | 'exclusion'   // Area to ignore in processing
    | 'risk'        // Risk area (fall risk, hazard)
    | 'custom';

/**
 * Region of Interest
 * Static or semi-static areas defined in the scene.
 * These rarely change (room layout, designated zones).
 */
export interface ROI {
    id: string;
    name: string;
    category: ROICategory;
    geometry: Geometry;
    
    /** Optional properties */
    properties?: {
        color?: string;          // Suggested visualization color
        riskLevel?: number;      // 0-1 for risk zones
        description?: string;
        [key: string]: unknown;
    };
}

// ============================================================================
// MARKS - FIXED POINTS/LANDMARKS IN THE SCENE
// ============================================================================

/** Mark types */
export type MarkType =
    | 'landmark'    // Fixed reference point
    | 'poi'         // Point of interest
    | 'sensor'      // Sensor location
    | 'anchor'      // AR anchor point
    | 'waypoint'    // Navigation waypoint
    | 'custom';

/**
 * Mark / Landmark
 * Fixed points in the scene that serve as references.
 * Example: door position, bed corner, sensor location.
 */
export interface Mark {
    id: string;
    name: string;
    type: MarkType;
    position: Point;
    
    /** Optional properties */
    properties?: {
        icon?: string;           // Icon to display
        color?: string;
        description?: string;
        [key: string]: unknown;
    };
}

// ============================================================================
// POINTS - DYNAMIC KEYPOINTS (from pose estimation, object detection)
// ============================================================================

/** Common keypoint types */
export type KeypointType =
    // Body keypoints (pose estimation)
    | 'head' | 'nose' | 'left-eye' | 'right-eye'
    | 'left-ear' | 'right-ear' | 'neck'
    | 'left-shoulder' | 'right-shoulder'
    | 'left-elbow' | 'right-elbow'
    | 'left-wrist' | 'right-wrist'
    | 'left-hip' | 'right-hip'
    | 'left-knee' | 'right-knee'
    | 'left-ankle' | 'right-ankle'
    // Object keypoints
    | 'center' | 'centroid'
    | 'corner-tl' | 'corner-tr' | 'corner-bl' | 'corner-br'
    // Generic
    | 'custom';

/**
 * Dynamic Point / Keypoint
 * Points that change frame to frame (pose keypoints, object centers).
 * These are linked to a parent inference/detection.
 */
export interface DynamicPoint {
    id: string;
    type: KeypointType;
    position: Point;
    confidence?: number;
    
    /** Parent detection this point belongs to */
    parentId?: string;
    
    /** Optional properties */
    properties?: {
        visibility?: 'visible' | 'occluded' | 'out-of-frame';
        [key: string]: unknown;
    };
}

// ============================================================================
// INFERENCES - DETECTION RESULTS (objects, people, etc.)
// ============================================================================

/** Detection classes */
export type InferenceClass =
    // People
    | 'person' | 'face' | 'hand' | 'body'
    // Healthcare
    | 'wheelchair' | 'walker' | 'cane' | 'bed' | 'chair'
    // Vehicles
    | 'car' | 'truck' | 'bicycle'
    // Animals
    | 'dog' | 'cat'
    // Generic
    | string;

/** Inference state */
export type InferenceState = 
    | 'tracked'     // Actively being tracked
    | 'detected'    // Just detected, not yet tracked
    | 'lost'        // Was tracked, now lost
    | 'predicted';  // Predicted position (no detection this frame)

/** Action state for people */
export type ActionState =
    | 'standing' | 'sitting' | 'lying' | 'walking' | 'running'
    | 'falling' | 'fallen' | 'getting-up'
    | 'reaching' | 'crouching'
    | 'unknown';

/**
 * Inference / Detection
 * Results from CV/AI models. Changes every frame.
 * Example: person detected, wheelchair detected.
 */
export interface Inference {
    id: string;
    class: InferenceClass;
    confidence: number;
    geometry: Geometry;
    state?: InferenceState;
    
    /** Associated keypoints (for pose estimation) */
    keypoints?: DynamicPoint[];
    
    /** Optional properties */
    properties?: {
        trackId?: string;        // Persistent tracking ID
        trackDuration?: number;  // Seconds since first tracked
        velocity?: Vector2D;
        action?: ActionState;    // For people
        [key: string]: unknown;
    };
}

// ============================================================================
// SCENE STATE FRAME
// ============================================================================

// ============================================================================
// SCENE STATE SUMMARY (included in frame for sync)
// Full definitions in state-machines.ts
// ============================================================================

/**
 * Scene operational mode (simplified)
 */
export type SceneModeSummary =
    | 'offline'
    | 'standby'
    | 'live'
    | 'playback'
    | 'simulation'
    | 'maintenance'
    | 'degraded';

/**
 * Scene alert level (simplified)
 */
export type SceneAlertLevelSummary =
    | 'nominal'
    | 'advisory'
    | 'caution'
    | 'warning'
    | 'alert'
    | 'critical';

/**
 * Scene state summary for frame inclusion
 * Compact version of full SceneState for wire efficiency
 */
export interface SceneStateSummary {
    /** Operational mode */
    mode: SceneModeSummary;
    
    /** Alert level */
    alertLevel: SceneAlertLevelSummary;
    
    /** Activity level: 0 (idle) to 4 (high) */
    activity: number;
    
    /** When this state started */
    since: number;
    
    /** Active event IDs */
    activeEventIds?: string[];
    
    /** Flags (compact) */
    flags?: number;  // Bitfield for efficiency
}

// ============================================================================
// SCENE STATE FRAME
// ============================================================================

/**
 * Scene State Frame
 * Complete state of the scene at time t.
 * Replaces previous frame entirely.
 * 
 * Sent by: Digital Twin / Gemelo Digital
 * Consumed by: Lens (read-only)
 */
export interface SceneStateFrame {
    /** Frame identifier */
    frameId: string;
    
    /** Timestamp (ms since epoch) */
    timestamp: number;
    
    /** Sequence number for ordering */
    sequence?: number;
    
    /** Frame dimensions (video resolution) */
    dimensions?: {
        width: number;
        height: number;
    };
    
    /** Current scene state (optional, can also come as event) */
    sceneState?: SceneStateSummary;
    
    /** Static/semi-static regions of interest */
    rois?: ROI[];
    
    /** Fixed landmarks/marks in the scene */
    marks?: Mark[];
    
    /** Dynamic keypoints (not attached to inferences) */
    points?: DynamicPoint[];
    
    /** Detection results from CV/AI */
    inferences?: Inference[];
    
    /** Source metadata */
    source?: {
        twinId?: string;         // Digital twin identifier
        cameraId?: string;       // Source camera
        modelVersion?: string;   // Inference model version
    };
}

// ============================================================================
// HELPERS
// ============================================================================

/** Check geometry type */
export function isPolygonGeometry(g: Geometry): g is PolygonGeometry {
    return g.type === 'polygon';
}

export function isRectGeometry(g: Geometry): g is RectGeometry {
    return g.type === 'rect';
}

export function isCircleGeometry(g: Geometry): g is CircleGeometry {
    return g.type === 'circle';
}

export function isPointGeometry(g: Geometry): g is PointGeometry {
    return g.type === 'point';
}

/** Get bounding box of any geometry */
export function getGeometryBounds(g: Geometry): BoundingBox {
    switch (g.type) {
        case 'rect':
            return g.bounds;
        case 'circle':
            return {
                x: g.center.x - g.radius,
                y: g.center.y - g.radius,
                width: g.radius * 2,
                height: g.radius * 2
            };
        case 'polygon': {
            const xs = g.points.map(p => p.x);
            const ys = g.points.map(p => p.y);
            const minX = Math.min(...xs);
            const minY = Math.min(...ys);
            return {
                x: minX,
                y: minY,
                width: Math.max(...xs) - minX,
                height: Math.max(...ys) - minY
            };
        }
        case 'point':
            return {
                x: g.position.x,
                y: g.position.y,
                width: 0,
                height: 0
            };
    }
}

/** Get centroid of any geometry */
export function getGeometryCentroid(g: Geometry): Point {
    switch (g.type) {
        case 'rect':
            return {
                x: g.bounds.x + g.bounds.width / 2,
                y: g.bounds.y + g.bounds.height / 2
            };
        case 'circle':
            return g.center;
        case 'polygon': {
            const n = g.points.length;
            return {
                x: g.points.reduce((sum, p) => sum + p.x, 0) / n,
                y: g.points.reduce((sum, p) => sum + p.y, 0) / n
            };
        }
        case 'point':
            return g.position;
    }
}
