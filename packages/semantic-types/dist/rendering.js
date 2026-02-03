/**
 * Semantic Types: Rendering Layer
 *
 * Types that model HOW to render the attention state.
 * These are EFFECT configurations, not data.
 */
// ============================================================================
// DEFAULT PRESETS
// ============================================================================
/** Default effect presets for each mode */
export const DefaultEffectPresets = {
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
//# sourceMappingURL=rendering.js.map