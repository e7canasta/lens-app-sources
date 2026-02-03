/**
 * Thermal Attention Mode Utilities
 *
 * Provides color temperature mapping and glow effect helpers
 * for creating smooth, thermal-vision-style attention visualization
 */
export interface ThermalConfig {
    /** Blur radius for smooth edges (px) */
    blurRadius: number;
    /** Falloff distance (0-1, how far glow extends) */
    falloffDistance: number;
    /** Color scheme */
    colorScheme: 'thermal' | 'monochrome' | 'custom';
    /** Base hue for custom scheme (0-360) */
    baseHue: number;
    /** Min opacity for oldest detections */
    minOpacity: number;
    /** Max opacity for freshest detections */
    maxOpacity: number;
    /** Enable pulse animation */
    pulse: boolean;
}
export declare const DEFAULT_THERMAL_CONFIG: ThermalConfig;
/**
 * Map data age to thermal color
 *
 * Thermal palette (FLIR-inspired):
 * - 0-50ms: Red-hot (fresh, high priority)
 * - 50-100ms: Orange (recent)
 * - 100-150ms: Yellow (warm, acceptable)
 * - 150-200ms: Green-yellow (cooling)
 * - >200ms: Blue (cold, fading out)
 */
export declare function getThermalColor(ageMs: number, config?: Partial<ThermalConfig>): string;
/**
 * Calculate thermal glow opacity
 * Based on confidence and age
 */
export declare function getThermalOpacity(ageMs: number, confidence?: number, config?: Partial<ThermalConfig>): number;
/**
 * Get thermal glow radius multiplier
 * Higher confidence = larger glow
 */
export declare function getThermalRadiusMultiplier(confidence?: number): number;
/**
 * Create SVG radial gradient for thermal glow
 */
export declare function createThermalGradient(id: string, color: string, falloff?: number): SVGRadialGradientElement;
/**
 * Create SVG gaussian blur filter for smooth glow
 */
export declare function createThermalBlurFilter(id: string, blurRadius?: number): SVGFilterElement;
/**
 * Calculate region age from timestamp
 */
export declare function getRegionAge(timestamp?: number): number;
//# sourceMappingURL=thermal.d.ts.map