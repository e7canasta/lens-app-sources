/**
 * Core types for region-primitives
 * All coordinates are in FRAME SPACE (video resolution)
 */

/** 2D Point */
export interface Point {
    x: number;
    y: number;
}

/** Bounding box */
export interface Bounds {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** Dimensions (width × height) */
export interface Dimensions {
    width: number;
    height: number;
}

/** Region types */
export type RegionType = 'rect' | 'circle' | 'polygon';

/** Base region interface */
interface BaseRegion {
    id: string;
    type: RegionType;
    /** Optional label for the region */
    label?: string;
    /** Custom metadata */
    metadata?: Record<string, unknown>;
    /** Timestamp when region was detected (for thermal aging effect) */
    timestamp?: number;
    /** Detection confidence 0-1 (for thermal intensity) */
    confidence?: number;
    /** Opacity override 0-1 (for fading effects) */
    opacity?: number;
}

/** Rectangular region */
export interface RectRegion extends BaseRegion {
    type: 'rect';
    /** Bounds in frame coordinates */
    bounds: Bounds;
}

/** Circular region */
export interface CircleRegion extends BaseRegion {
    type: 'circle';
    /** Center point in frame coordinates */
    center: Point;
    /** Radius in frame pixels */
    radius: number;
}

/** Polygon region */
export interface PolygonRegion extends BaseRegion {
    type: 'polygon';
    /** Points in frame coordinates, ordered */
    points: Point[];
}

/** Union type for all regions */
export type Region = RectRegion | CircleRegion | PolygonRegion;

/** Effect types that can be applied */
export type EffectType =
    | 'grayscale-outside'  // B&W outside ROI, color inside
    | 'blur-outside'       // Blur outside ROI
    | 'highlight'          // Highlight stroke on ROI
    | 'stroke'             // Simple stroke outline
    | 'fill'               // Fill with color
    | 'color-splash'       // Colored fill for color splash effect (grayscale video)
    | 'blur'               // Blur inside region (pixel-level)
    | 'pixelate'           // Pixelate inside region (pixel-level)
    | 'thermal-glow';      // Smooth radial glow (thermal vision style)

/** Effect configuration */
export interface RegionEffect {
    type: EffectType;
    /** Effect intensity 0-1 */
    intensity?: number;
    /** Color for stroke/fill effects */
    color?: string;
    /** Stroke width in display pixels */
    strokeWidth?: number;
    /** Fill opacity 0-1 */
    fillOpacity?: number;
    /** Blur kernel size (for 'blur' effect, default: 5) */
    blurRadius?: number;
    /** Pixelation block size (for 'pixelate' effect, default: 10) */
    pixelBlockSize?: number;
    /** If true, apply effect OUTSIDE regions instead of inside (inverse mode) */
    inverse?: boolean;
    /** Apply grayscale effect (can combine with blur/pixelate) */
    grayscale?: boolean;
    /** If true with grayscale, show color INSIDE regions (grayscale outside) */
    grayscaleInverse?: boolean;

    // Thermal Glow Effect Parameters
    /** Thermal glow blur radius (default: 20px) */
    thermalBlurRadius?: number;
    /** Thermal glow falloff distance 0-1 (default: 0.7) */
    thermalFalloff?: number;
    /** Color temperature scheme for thermal glow */
    thermalColorScheme?: 'thermal' | 'monochrome' | 'custom';
    /** Base hue for custom thermal palette (0-360) */
    thermalBaseHue?: number;
    /** Animate thermal pulse effect */
    thermalPulse?: boolean;
}
