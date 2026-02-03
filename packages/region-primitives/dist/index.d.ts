/**
 * @webrtc-player/region-primitives
 *
 * Headless core for rendering regions of interest over video streams.
 */
export type { Region, RegionType, RectRegion, CircleRegion, PolygonRegion, RegionEffect, EffectType, Dimensions, Point, Bounds, } from './types';
export { CoordinateTransform } from './transform';
export type { ObjectFitMode, TransformConfig } from './transform';
export { RegionEngine } from './engine';
export type { RegionEvent, RegionEventHandler } from './engine';
export { SVGAdapter } from './adapters/svg';
export { CanvasAdapter } from './adapters/canvas';
export { CanvasWorkerAdapter } from './adapters/canvas-worker';
export { WebGLAdapter } from './adapters/webgl';
export type { RenderAdapter } from './adapters/base';
export { useRegionEngine } from './react/useRegionEngine';
export { getThermalColor, getThermalOpacity, getThermalRadiusMultiplier, createThermalGradient, createThermalBlurFilter, getRegionAge, DEFAULT_THERMAL_CONFIG, } from './thermal';
export type { ThermalConfig } from './thermal';
//# sourceMappingURL=index.d.ts.map