/**
 * Semantic Types: Attention Layer
 *
 * Types that model the ATTENTION state - what deserves visual focus.
 * This is the bridge between raw inference data and visual rendering.
 */
// ============================================================================
// PRESET RULES
// ============================================================================
/** Common rule presets */
export const AttentionRulePresets = {
    /** Focus on all detections in surveillance mode */
    focusAllDetections: {
        id: 'focus-all-detections',
        name: 'Focus All Detections',
        condition: (frame) => (frame.detections?.length ?? 0) > 0,
        action: {
            focusOn: 'all-detections',
            attentionLevel: 0.7,
            mode: 'surveillance'
        },
        priority: 10
    },
    /** Alert mode on fall detection */
    fallAlert: {
        id: 'fall-alert',
        name: 'Fall Alert',
        condition: (frame) => frame.events?.some(e => e.type === 'fall-detected') ?? false,
        action: {
            focusOn: 'related',
            attentionLevel: 1.0,
            mode: 'alert',
            alertAdjustment: 1.0
        },
        priority: 100,
        exclusive: true
    },
    /** Focus on people in risk zones */
    riskZoneAlert: {
        id: 'risk-zone-alert',
        name: 'Risk Zone Alert',
        condition: (frame) => {
            const riskZones = frame.rois?.filter(r => (r.metadata?.riskLevel ?? 0) > 0.5) ?? [];
            // Would need spatial intersection check
            return riskZones.length > 0 && (frame.detections?.length ?? 0) > 0;
        },
        action: {
            focusOn: 'all-detections',
            attentionLevel: 0.9,
            mode: 'surveillance',
            alertAdjustment: 0.5
        },
        priority: 50
    },
    /** Privacy mode - blur all people */
    privacyMode: {
        id: 'privacy-mode',
        name: 'Privacy Mode',
        condition: () => false, // Manually activated
        action: {
            focusOn: [],
            mode: 'privacy'
        },
        priority: 200,
        exclusive: true
    },
    /** Default - normal mode */
    defaultNormal: {
        id: 'default-normal',
        name: 'Default Normal',
        condition: () => true,
        action: {
            mode: 'normal',
            attentionLevel: 0
        },
        priority: 0
    }
};
// ============================================================================
// DOMAIN PRESETS
// ============================================================================
/** SafelyYou-specific rules */
export const SafelyYouRules = [
    AttentionRulePresets.fallAlert,
    AttentionRulePresets.riskZoneAlert,
    AttentionRulePresets.focusAllDetections,
    AttentionRulePresets.defaultNormal
];
/** Generic surveillance rules */
export const SurveillanceRules = [
    AttentionRulePresets.focusAllDetections,
    AttentionRulePresets.defaultNormal
];
//# sourceMappingURL=attention.js.map