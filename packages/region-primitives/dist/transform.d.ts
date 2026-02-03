import { Point, Bounds, Dimensions } from './types';
export type ObjectFitMode = 'cover' | 'contain' | 'fill' | 'none';
export interface TransformConfig {
    /** Video frame dimensions (intrinsic) */
    frame: Dimensions;
    /** Display container dimensions */
    display: Dimensions;
    /** How video fits in container */
    objectFit: ObjectFitMode;
}
/**
 * Calculates transformation parameters between frame and display space.
 */
export declare class CoordinateTransform {
    private config;
    private result;
    constructor(config: TransformConfig);
    /**
     * Update configuration (e.g., on resize)
     */
    update(config: Partial<TransformConfig>): void;
    /**
     * Transform point from frame space to display space
     */
    frameToDisplay(point: Point): Point;
    /**
     * Transform point from display space to frame space
     */
    displayToFrame(point: Point): Point;
    /**
     * Transform bounds from frame space to display space
     */
    boundsFrameToDisplay(bounds: Bounds): Bounds;
    /**
     * Transform radius from frame space to display space
     */
    radiusFrameToDisplay(radius: number): number;
    /**
     * Get current scale factor
     */
    getScale(): number;
    /**
     * Get current offsets
     */
    getOffset(): Point;
    private calculate;
}
//# sourceMappingURL=transform.d.ts.map