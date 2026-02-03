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
/** ROI categories */
export type ROICategory = 'zone' | 'boundary' | 'exclusion' | 'risk' | 'custom';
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
        color?: string;
        riskLevel?: number;
        description?: string;
        [key: string]: unknown;
    };
}
/** Mark types */
export type MarkType = 'landmark' | 'poi' | 'sensor' | 'anchor' | 'waypoint' | 'custom';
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
        icon?: string;
        color?: string;
        description?: string;
        [key: string]: unknown;
    };
}
/** Common keypoint types */
export type KeypointType = 'head' | 'nose' | 'left-eye' | 'right-eye' | 'left-ear' | 'right-ear' | 'neck' | 'left-shoulder' | 'right-shoulder' | 'left-elbow' | 'right-elbow' | 'left-wrist' | 'right-wrist' | 'left-hip' | 'right-hip' | 'left-knee' | 'right-knee' | 'left-ankle' | 'right-ankle' | 'center' | 'centroid' | 'corner-tl' | 'corner-tr' | 'corner-bl' | 'corner-br' | 'custom';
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
/** Detection classes */
export type InferenceClass = 'person' | 'face' | 'hand' | 'body' | 'wheelchair' | 'walker' | 'cane' | 'bed' | 'chair' | 'car' | 'truck' | 'bicycle' | 'dog' | 'cat' | string;
/** Inference state */
export type InferenceState = 'tracked' | 'detected' | 'lost' | 'predicted';
/** Action state for people */
export type ActionState = 'standing' | 'sitting' | 'lying' | 'walking' | 'running' | 'falling' | 'fallen' | 'getting-up' | 'reaching' | 'crouching' | 'unknown';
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
        trackId?: string;
        trackDuration?: number;
        velocity?: Vector2D;
        action?: ActionState;
        [key: string]: unknown;
    };
}
/**
 * Scene operational mode (simplified)
 */
export type SceneModeSummary = 'offline' | 'standby' | 'live' | 'playback' | 'simulation' | 'maintenance' | 'degraded';
/**
 * Scene alert level (simplified)
 */
export type SceneAlertLevelSummary = 'nominal' | 'advisory' | 'caution' | 'warning' | 'alert' | 'critical';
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
    flags?: number;
}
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
        twinId?: string;
        cameraId?: string;
        modelVersion?: string;
    };
}
/** Check geometry type */
export declare function isPolygonGeometry(g: Geometry): g is PolygonGeometry;
export declare function isRectGeometry(g: Geometry): g is RectGeometry;
export declare function isCircleGeometry(g: Geometry): g is CircleGeometry;
export declare function isPointGeometry(g: Geometry): g is PointGeometry;
/** Get bounding box of any geometry */
export declare function getGeometryBounds(g: Geometry): BoundingBox;
/** Get centroid of any geometry */
export declare function getGeometryCentroid(g: Geometry): Point;
//# sourceMappingURL=scene-state.d.ts.map