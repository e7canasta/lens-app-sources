/**
 * Semantic Types: Inference Layer
 *
 * Types that model what the AI/CV inference server sends.
 * These are PURE DATA types - no rendering logic.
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
/** ROI categories */
export type ROICategory = 'zone' | 'boundary' | 'exclusion' | 'custom';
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
/** Common keypoint types */
export type KeypointType = 'head' | 'nose' | 'left-eye' | 'right-eye' | 'left-ear' | 'right-ear' | 'neck' | 'left-shoulder' | 'right-shoulder' | 'left-elbow' | 'right-elbow' | 'left-wrist' | 'right-wrist' | 'left-hip' | 'right-hip' | 'left-knee' | 'right-knee' | 'left-ankle' | 'right-ankle' | 'center' | 'corner-tl' | 'corner-tr' | 'corner-bl' | 'corner-br' | 'custom';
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
/** Common detection classes */
export type DetectionClass = 'person' | 'face' | 'hand' | 'wheelchair' | 'walker' | 'cane' | 'bed' | 'chair' | 'car' | 'truck' | 'bicycle' | 'motorcycle' | 'dog' | 'cat' | 'phone' | 'laptop' | 'cup' | 'bottle' | string;
/** Detection state */
export type DetectionState = 'normal' | 'warning' | 'alert' | 'inactive';
/** Human action/pose states */
export type ActionState = 'standing' | 'sitting' | 'lying' | 'walking' | 'running' | 'fallen' | 'falling' | 'getting-up' | 'reaching' | 'interacting' | 'unknown';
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
/** Event types */
export type EventType = 'fall-detected' | 'fall-risk' | 'fall-recovered' | 'zone-enter' | 'zone-exit' | 'zone-dwell' | 'track-new' | 'track-lost' | 'track-id-switch' | 'object-placed' | 'object-removed' | string;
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
/** Extract geometry type from a geometry object */
export declare function getGeometryType(geometry: Geometry): GeometryType;
/** Check if geometry is a polygon */
export declare function isPolygon(geometry: Geometry): geometry is PolygonGeometry;
/** Check if geometry is a rect */
export declare function isRect(geometry: Geometry): geometry is RectGeometry;
/** Check if geometry is a circle */
export declare function isCircle(geometry: Geometry): geometry is CircleGeometry;
/** Check if geometry is a point */
export declare function isPoint(geometry: Geometry): geometry is PointGeometry;
//# sourceMappingURL=inference.d.ts.map