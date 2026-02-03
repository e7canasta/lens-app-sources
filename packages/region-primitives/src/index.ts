/**
 * @webrtc-player/region-primitives
 * 
 * Headless core for rendering regions of interest over video streams.
 */

// Types
export type {
    Region,
    RegionType,
    RectRegion,
    CircleRegion,
    PolygonRegion,
    RegionEffect,
    EffectType,
    Dimensions,
    Point,
    Bounds,
} from './types';

// Coordinate Transform
export { CoordinateTransform } from './transform';
export type { ObjectFitMode, TransformConfig } from './transform';

// Engine
export { RegionEngine } from './engine';
export type { RegionEvent, RegionEventHandler } from './engine';

// Adapters
export { SVGAdapter } from './adapters/svg';
export { CanvasAdapter } from './adapters/canvas';
export { CanvasWorkerAdapter } from './adapters/canvas-worker';
export { WebGLAdapter } from './adapters/webgl';
export type { RenderAdapter } from './adapters/base';

// React bindings
export { useRegionEngine } from './react/useRegionEngine';

// Thermal Attention utilities
export {
    getThermalColor,
    getThermalOpacity,
    getThermalRadiusMultiplier,
    createThermalGradient,
    createThermalBlurFilter,
    getRegionAge,
    DEFAULT_THERMAL_CONFIG,
} from './thermal';
export type { ThermalConfig } from './thermal';
