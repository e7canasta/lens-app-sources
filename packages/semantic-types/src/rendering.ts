/**
 * Semantic Types: Rendering Layer
 * 
 * Types that model HOW to render the attention state.
 * These are EFFECT configurations, not data.
 */

import type { AttentionMode, AttentionState } from './attention';

// ============================================================================
// EFFECT PRIMITIVES
// ============================================================================

/** Color manipulation */
export interface ColorEffect {
    /** Grayscale intensity 0-1 (0 = color, 1 = B&W) */
    grayscale?: number;
    
    /** Saturation multiplier (1 = normal, 0 = grayscale, 2 = vivid) */
    saturation?: number;
    
    /** Brightness adjustment (-1 to 1) */
    brightness?: number;
    
    /** Contrast adjustment (-1 to 1) */
    contrast?: number;
    
    /** Opacity 0-1 */
    opacity?: number;
}

/** Blur effect */
export interface BlurEffect {
    /** Blur radius in pixels */
    radius: number;
    
    /** Blur type */
    type?: 'gaussian' | 'box' | 'motion';
    
    /** Motion blur direction (degrees) if type is 'motion' */
    direction?: number;
}

/** Highlight/stroke effect */
export interface HighlightEffect {
    /** Stroke color */
    color: string;
    
    /** Stroke width in pixels */
    width: number;
    
    /** Dash pattern (CSS stroke-dasharray) */
    dashArray?: string;
    
    /** Glow effect */
    glow?: {
        color: string;
        blur: number;
        spread?: number;
    };
    
    /** Animation */
    animation?: 'none' | 'pulse' | 'march' | 'breathe';
    
    /** Animation duration (ms) */
    animationDuration?: number;
}

/** Fill effect */
export interface FillEffect {
    /** Fill color */
    color: string;
    
    /** Fill opacity 0-1 */
    opacity: number;
    
    /** Pattern (future: for hatch patterns, etc.) */
    pattern?: string;
}

// ============================================================================
// FOCUS & CONTEXT EFFECTS
// ============================================================================

/** Effect configuration for focus regions */
export interface FocusEffectConfig {
    /** Color manipulation (default: no change) */
    color?: ColorEffect;
    
    /** Blur (default: none) */
    blur?: BlurEffect;
    
    /** Highlight stroke around region */
    highlight?: HighlightEffect;
    
    /** Fill inside region */
    fill?: FillEffect;
    
    /** Scale factor (1 = normal, 1.1 = slight zoom) */
    scale?: number;
}

/** Effect configuration for context (non-focus) areas */
export interface ContextEffectConfig {
    /** Color manipulation (default: grayscale) */
    color?: ColorEffect;
    
    /** Blur (default: slight blur) */
    blur?: BlurEffect;
    
    /** Overall opacity */
    opacity?: number;
}

// ============================================================================
// ANNOTATION STYLES
// ============================================================================

/** Label annotation style */
export interface LabelStyle {
    /** Font family */
    fontFamily?: string;
    
    /** Font size in pixels */
    fontSize?: number;
    
    /** Font weight */
    fontWeight?: 'normal' | 'bold' | number;
    
    /** Text color */
    color?: string;
    
    /** Background color */
    backgroundColor?: string;
    
    /** Background padding in pixels */
    padding?: number;
    
    /** Border radius in pixels */
    borderRadius?: number;
    
    /** Text shadow */
    textShadow?: string;
}

/** Indicator annotation style */
export interface IndicatorStyle {
    /** Indicator size in pixels */
    size?: number;
    
    /** Indicator color */
    color?: string;
    
    /** Border color */
    borderColor?: string;
    
    /** Border width */
    borderWidth?: number;
    
    /** Animation */
    animation?: 'none' | 'pulse' | 'bounce';
}

/** Line annotation style */
export interface LineStyle {
    /** Line color */
    color?: string;
    
    /** Line width */
    width?: number;
    
    /** Dash pattern */
    dashArray?: string;
    
    /** End caps */
    lineCap?: 'butt' | 'round' | 'square';
}

/** Annotation style configuration */
export interface AnnotationStyles {
    label?: LabelStyle;
    indicator?: IndicatorStyle;
    line?: LineStyle;
    badge?: LabelStyle;
}

// ============================================================================
// EFFECT PRESET
// ============================================================================

/** Complete effect configuration for an attention mode */
export interface EffectPreset {
    /** Mode this preset applies to */
    mode: AttentionMode;
    
    /** Effect for focus regions */
    focus: FocusEffectConfig;
    
    /** Effect for context (non-focus) areas */
    context: ContextEffectConfig;
    
    /** Annotation styles */
    annotations?: AnnotationStyles;
    
    /** Transition timing */
    transitions?: {
        /** Duration in milliseconds */
        duration: number;
        
        /** Easing function */
        easing: 'linear' | 'ease' | 'ease-in' | 'ease-out' | 'ease-in-out';
        
        /** Delay before transition */
        delay?: number;
    };
}

// ============================================================================
// DEFAULT PRESETS
// ============================================================================

/** Default effect presets for each mode */
export const DefaultEffectPresets: Record<AttentionMode, EffectPreset> = {
    normal: {
        mode: 'normal',
        focus: {
            color: { grayscale: 0, saturation: 1 }
        },
        context: {
            color: { grayscale: 0, saturation: 1 },
            opacity: 1
        },
        transitions: { duration: 300, easing: 'ease-out' }
    },
    
    surveillance: {
        mode: 'surveillance',
        focus: {
            color: { grayscale: 0, saturation: 1.1, brightness: 0.05 },
            highlight: {
                color: '#00ff88',
                width: 2,
                glow: { color: '#00ff8844', blur: 8 }
            }
        },
        context: {
            color: { grayscale: 0.8, saturation: 0.2, brightness: -0.1 },
            blur: { radius: 3 },
            opacity: 0.9
        },
        annotations: {
            label: {
                fontFamily: 'system-ui, sans-serif',
                fontSize: 12,
                fontWeight: 'bold',
                color: '#ffffff',
                backgroundColor: 'rgba(0, 0, 0, 0.7)',
                padding: 4,
                borderRadius: 4
            }
        },
        transitions: { duration: 200, easing: 'ease-out' }
    },
    
    alert: {
        mode: 'alert',
        focus: {
            color: { grayscale: 0, saturation: 1.2, brightness: 0.1 },
            highlight: {
                color: '#ff0044',
                width: 4,
                glow: { color: '#ff004488', blur: 16, spread: 4 },
                animation: 'pulse',
                animationDuration: 1000
            }
        },
        context: {
            color: { grayscale: 1, saturation: 0, brightness: -0.2 },
            blur: { radius: 8 },
            opacity: 0.7
        },
        annotations: {
            label: {
                fontFamily: 'system-ui, sans-serif',
                fontSize: 14,
                fontWeight: 'bold',
                color: '#ffffff',
                backgroundColor: 'rgba(255, 0, 68, 0.9)',
                padding: 6,
                borderRadius: 4,
                textShadow: '0 0 8px rgba(255, 0, 68, 0.8)'
            }
        },
        transitions: { duration: 100, easing: 'ease-in' }
    },
    
    privacy: {
        mode: 'privacy',
        focus: {
            // Focus regions are what we BLUR in privacy mode
            blur: { radius: 20 },
            color: { grayscale: 0.5 }
        },
        context: {
            color: { grayscale: 0, saturation: 1 },
            opacity: 1
        },
        transitions: { duration: 300, easing: 'ease-out' }
    },
    
    custom: {
        mode: 'custom',
        focus: {},
        context: {},
        transitions: { duration: 200, easing: 'ease-out' }
    }
};

// ============================================================================
// RENDERER INTERFACE
// ============================================================================

/** Render command for a single region */
export interface RegionRenderCommand {
    /** Region identifier */
    id: string;
    
    /** Whether this is focus (true) or context (false) */
    isFocus: boolean;
    
    /** Geometry to render (already transformed to display space) */
    geometry: {
        type: 'rect' | 'circle' | 'polygon';
        // Display-space coordinates
        data: unknown;
    };
    
    /** Effects to apply */
    effects: FocusEffectConfig | ContextEffectConfig;
    
    /** z-index for layering */
    zIndex: number;
}

/** Render command for an annotation */
export interface AnnotationRenderCommand {
    /** Annotation identifier */
    id: string;
    
    /** Annotation type */
    type: 'label' | 'indicator' | 'line' | 'badge';
    
    /** Position in display space */
    position: { x: number; y: number };
    
    /** End position for lines */
    endPosition?: { x: number; y: number };
    
    /** Content (text, icon name, etc.) */
    content?: string;
    
    /** Style to apply */
    style: LabelStyle | IndicatorStyle | LineStyle;
}

/** Complete render batch */
export interface RenderBatch {
    /** Timestamp */
    timestamp: number;
    
    /** Current mode */
    mode: AttentionMode;
    
    /** Background effect (applied to whole video) */
    background?: ContextEffectConfig;
    
    /** Region render commands */
    regions: RegionRenderCommand[];
    
    /** Annotation render commands */
    annotations: AnnotationRenderCommand[];
    
    /** Transition configuration */
    transition?: {
        duration: number;
        easing: string;
    };
}

/** Interface for immersive renderer */
export interface IImmersiveRenderer {
    /** Set effect presets */
    setPresets(presets: Partial<Record<AttentionMode, EffectPreset>>): void;
    
    /** Get current presets */
    getPresets(): Record<AttentionMode, EffectPreset>;
    
    /** Render attention state */
    render(state: AttentionState): void;
    
    /** Force a specific mode's effects (ignores state.mode) */
    forceMode(mode: AttentionMode): void;
    
    /** Clear forced mode */
    clearForcedMode(): void;
    
    /** Mount to container */
    mount(container: HTMLElement): void;
    
    /** Unmount */
    unmount(): void;
}
