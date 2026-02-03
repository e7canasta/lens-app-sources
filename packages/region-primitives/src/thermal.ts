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

export const DEFAULT_THERMAL_CONFIG: ThermalConfig = {
    blurRadius: 25,
    falloffDistance: 0.8,
    colorScheme: 'thermal',
    baseHue: 0,  // Red base
    minOpacity: 0.3,
    maxOpacity: 0.95,
    pulse: true,
};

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
export function getThermalColor(
    ageMs: number,
    config: Partial<ThermalConfig> = {}
): string {
    const cfg = { ...DEFAULT_THERMAL_CONFIG, ...config };

    if (cfg.colorScheme === 'monochrome') {
        // Simple white glow, opacity varies with age
        const opacity = 1 - (ageMs / 200);
        return `rgba(255, 255, 255, ${Math.max(0, Math.min(1, opacity))})`;
    }

    if (cfg.colorScheme === 'custom') {
        // Use baseHue, vary lightness/saturation with age
        const lightness = 50 + (1 - ageMs / 200) * 30; // 50-80%
        const saturation = 70 + (1 - ageMs / 200) * 30; // 70-100%
        return `hsl(${cfg.baseHue}, ${saturation}%, ${lightness}%)`;
    }

    // Default: Enhanced thermal spectrum (red → orange → yellow → green → blue)
    if (ageMs < 30) {
        // Bright red-hot (very fresh)
        return 'rgba(255, 30, 0, 0.95)';
    } else if (ageMs < 60) {
        // Red-hot (fresh)
        return 'rgba(255, 60, 0, 0.9)';
    } else if (ageMs < 100) {
        // Orange
        return 'rgba(255, 120, 0, 0.85)';
    } else if (ageMs < 140) {
        // Yellow-orange
        return 'rgba(255, 180, 0, 0.8)';
    } else if (ageMs < 180) {
        // Yellow
        return 'rgba(255, 220, 0, 0.75)';
    } else if (ageMs < 200) {
        // Green-yellow (cooling)
        return 'rgba(180, 255, 30, 0.7)';
    } else {
        // Blue-green (cold, fading)
        return 'rgba(30, 180, 255, 0.4)';
    }
}

/**
 * Calculate thermal glow opacity
 * Based on confidence and age
 */
export function getThermalOpacity(
    ageMs: number,
    confidence: number = 1.0,
    config: Partial<ThermalConfig> = {}
): number {
    const cfg = { ...DEFAULT_THERMAL_CONFIG, ...config };

    // Age factor (0-1, newer = higher)
    const ageFactor = Math.max(0, 1 - (ageMs / 200));

    // Combine confidence and age
    const opacity = confidence * ageFactor;

    // Clamp to min/max
    return Math.max(
        cfg.minOpacity,
        Math.min(cfg.maxOpacity, opacity)
    );
}

/**
 * Get thermal glow radius multiplier
 * Higher confidence = larger glow
 */
export function getThermalRadiusMultiplier(confidence: number = 1.0): number {
    // Confidence 0.5 → 0.8x radius
    // Confidence 1.0 → 1.2x radius
    return 0.8 + (confidence * 0.4);
}

/**
 * Create SVG radial gradient for thermal glow
 */
export function createThermalGradient(
    id: string,
    color: string,
    falloff: number = 0.7
): SVGRadialGradientElement {
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const gradient = document.createElementNS(SVG_NS, 'radialGradient');
    gradient.setAttribute('id', id);

    // Parse color to extract RGBA components
    const rgba = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (!rgba) {
        console.warn('[Thermal] Invalid color format:', color);
        return gradient;
    }

    const [, r, g, b, a = '1'] = rgba;
    const alpha = parseFloat(a);

    // Create gradient stops
    // Center: full intensity
    const stop1 = document.createElementNS(SVG_NS, 'stop');
    stop1.setAttribute('offset', '0%');
    stop1.setAttribute('stop-color', `rgb(${r}, ${g}, ${b})`);
    stop1.setAttribute('stop-opacity', String(alpha));

    // Mid: falloff point
    const stop2 = document.createElementNS(SVG_NS, 'stop');
    stop2.setAttribute('offset', `${falloff * 100}%`);
    stop2.setAttribute('stop-color', `rgb(${r}, ${g}, ${b})`);
    stop2.setAttribute('stop-opacity', String(alpha * 0.5));

    // Edge: fade to transparent
    const stop3 = document.createElementNS(SVG_NS, 'stop');
    stop3.setAttribute('offset', '100%');
    stop3.setAttribute('stop-color', `rgb(${r}, ${g}, ${b})`);
    stop3.setAttribute('stop-opacity', '0');

    gradient.appendChild(stop1);
    gradient.appendChild(stop2);
    gradient.appendChild(stop3);

    return gradient;
}

/**
 * Create SVG gaussian blur filter for smooth glow
 */
export function createThermalBlurFilter(
    id: string,
    blurRadius: number = 20
): SVGFilterElement {
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const filter = document.createElementNS(SVG_NS, 'filter');
    filter.setAttribute('id', id);
    filter.setAttribute('x', '-50%');
    filter.setAttribute('y', '-50%');
    filter.setAttribute('width', '200%');
    filter.setAttribute('height', '200%');

    // Gaussian blur
    const blur = document.createElementNS(SVG_NS, 'feGaussianBlur');
    blur.setAttribute('in', 'SourceGraphic');
    blur.setAttribute('stdDeviation', String(blurRadius));

    filter.appendChild(blur);

    return filter;
}

/**
 * Calculate region age from timestamp
 */
export function getRegionAge(timestamp?: number): number {
    if (!timestamp) return 0;
    return Date.now() - timestamp;
}
