/**
 * Coordinate Transform
 * 
 * Handles transformation between frame space (video resolution)
 * and display space (container/viewport).
 * 
 * Considers objectFit mode (cover/contain) for accurate mapping.
 */

import type { Point, Bounds, Dimensions } from './types';

export type ObjectFitMode = 'cover' | 'contain' | 'fill' | 'none';

export interface TransformConfig {
    /** Video frame dimensions (intrinsic) */
    frame: Dimensions;
    /** Display container dimensions */
    display: Dimensions;
    /** How video fits in container */
    objectFit: ObjectFitMode;
}

interface TransformResult {
    /** Scale factor applied to frame */
    scale: number;
    /** Offset X in display pixels (for contain/cover letterboxing) */
    offsetX: number;
    /** Offset Y in display pixels */
    offsetY: number;
    /** Visible area of frame in display coordinates */
    visibleArea: Bounds;
}

/**
 * Calculates transformation parameters between frame and display space.
 */
export class CoordinateTransform {
    private config: TransformConfig;
    private result: TransformResult;

    constructor(config: TransformConfig) {
        this.config = config;
        this.result = this.calculate();
    }

    /**
     * Update configuration (e.g., on resize)
     */
    update(config: Partial<TransformConfig>): void {
        this.config = { ...this.config, ...config };
        this.result = this.calculate();
    }

    /**
     * Transform point from frame space to display space
     */
    frameToDisplay(point: Point): Point {
        const { scale, offsetX, offsetY } = this.result;
        return {
            x: point.x * scale + offsetX,
            y: point.y * scale + offsetY,
        };
    }

    /**
     * Transform point from display space to frame space
     */
    displayToFrame(point: Point): Point {
        const { scale, offsetX, offsetY } = this.result;
        return {
            x: (point.x - offsetX) / scale,
            y: (point.y - offsetY) / scale,
        };
    }

    /**
     * Transform bounds from frame space to display space
     */
    boundsFrameToDisplay(bounds: Bounds): Bounds {
        const topLeft = this.frameToDisplay({ x: bounds.x, y: bounds.y });
        const { scale } = this.result;
        return {
            x: topLeft.x,
            y: topLeft.y,
            width: bounds.width * scale,
            height: bounds.height * scale,
        };
    }

    /**
     * Transform radius from frame space to display space
     */
    radiusFrameToDisplay(radius: number): number {
        return radius * this.result.scale;
    }

    /**
     * Get current scale factor
     */
    getScale(): number {
        return this.result.scale;
    }

    /**
     * Get current offsets
     */
    getOffset(): Point {
        return { x: this.result.offsetX, y: this.result.offsetY };
    }

    private calculate(): TransformResult {
        const { frame, display, objectFit } = this.config;

        if (objectFit === 'fill') {
            // Stretch to fill, no offset
            return {
                scale: display.width / frame.width, // Non-uniform but we use X
                offsetX: 0,
                offsetY: 0,
                visibleArea: { x: 0, y: 0, width: display.width, height: display.height },
            };
        }

        const frameAspect = frame.width / frame.height;
        const displayAspect = display.width / display.height;

        let scale: number;
        let offsetX = 0;
        let offsetY = 0;

        if (objectFit === 'contain') {
            // Fit entirely, may letterbox
            if (displayAspect > frameAspect) {
                // Display is wider, letterbox horizontal
                scale = display.height / frame.height;
                offsetX = (display.width - frame.width * scale) / 2;
            } else {
                // Display is taller, letterbox vertical
                scale = display.width / frame.width;
                offsetY = (display.height - frame.height * scale) / 2;
            }
        } else if (objectFit === 'cover') {
            // Fill entirely, may crop
            if (displayAspect > frameAspect) {
                // Display is wider, crop vertical
                scale = display.width / frame.width;
                offsetY = (display.height - frame.height * scale) / 2;
            } else {
                // Display is taller, crop horizontal
                scale = display.height / frame.height;
                offsetX = (display.width - frame.width * scale) / 2;
            }
        } else {
            // 'none' - no scaling
            scale = 1;
            offsetX = (display.width - frame.width) / 2;
            offsetY = (display.height - frame.height) / 2;
        }

        return {
            scale,
            offsetX,
            offsetY,
            visibleArea: {
                x: offsetX,
                y: offsetY,
                width: frame.width * scale,
                height: frame.height * scale,
            },
        };
    }
}
