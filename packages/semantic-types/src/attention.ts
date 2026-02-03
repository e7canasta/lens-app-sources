/**
 * Semantic Types: Attention Layer
 * 
 * Types that model the ATTENTION state - what deserves visual focus.
 * This is the bridge between raw inference data and visual rendering.
 */

import type {
    Geometry,
    Point,
    InferenceFrame
} from './inference';

// ============================================================================
// ATTENTION MODES
// ============================================================================

/** Attention modes determine overall visualization strategy */
export type AttentionMode =
    | 'normal'       // Everything visible, minimal effects
    | 'surveillance' // Focus on detections, context dimmed
    | 'alert'        // High priority focus, strong dimming
    | 'privacy'      // Blur sensitive areas
    | 'custom';      // Domain-specific mode

// ============================================================================
// FOCUS REGIONS
// ============================================================================

/** Source of a focus region */
export type FocusSource = 'roi' | 'detection' | 'poi' | 'event' | 'manual';

/** A region that deserves visual focus */
export interface FocusRegion {
    /** Unique identifier */
    id: string;
    
    /** Geometry in frame coordinates */
    geometry: Geometry;
    
    /** Attention level 0-1 (higher = more focus) */
    attentionLevel: number;
    
    /** What produced this focus region */
    source: FocusSource;
    
    /** ID of the source entity (detection, ROI, etc.) */
    sourceId: string;
    
    /** Optional priority for z-ordering (higher = on top) */
    priority?: number;
    
    /** Optional label to display */
    label?: string;
    
    /** Optional color hint */
    color?: string;
}

/** A region that is context (not focus) */
export interface ContextRegion {
    /** Unique identifier */
    id: string;
    
    /** Geometry in frame coordinates */
    geometry: Geometry;
    
    /** Source entity ID */
    sourceId?: string;
}

// ============================================================================
// ANNOTATIONS
// ============================================================================

/** Annotation types */
export type AnnotationType =
    | 'label'       // Text label
    | 'indicator'   // Visual indicator (dot, arrow)
    | 'line'        // Connecting line (for skeleton, etc.)
    | 'badge'       // Status badge
    | 'custom';

/** Annotation to overlay on video */
export interface Annotation {
    /** Unique identifier */
    id: string;
    
    /** Annotation type */
    type: AnnotationType;
    
    /** Position in frame coordinates */
    position: Point;
    
    /** Optional end position (for lines) */
    endPosition?: Point;
    
    /** Text content (for labels) */
    text?: string;
    
    /** Icon name (for indicators) */
    icon?: string;
    
    /** Color */
    color?: string;
    
    /** Associated entity ID */
    sourceId?: string;
}

// ============================================================================
// ATTENTION STATE
// ============================================================================

/** Complete attention state for rendering */
export interface AttentionState {
    /** Current attention mode */
    mode: AttentionMode;
    
    /** Regions that deserve focus (color, sharpness) */
    focusRegions: FocusRegion[];
    
    /** Regions that are context (dimmed, blurred) */
    contextRegions: ContextRegion[];
    
    /** Annotations to overlay */
    annotations: Annotation[];
    
    /** Global alert level 0-1 (affects effect intensity) */
    alertLevel: number;
    
    /** Timestamp of the source frame */
    timestamp: number;
    
    /** Frame ID from source */
    frameId?: string;
}

// ============================================================================
// ATTENTION RULES
// ============================================================================

/** Condition function type */
export type AttentionCondition = (frame: InferenceFrame) => boolean;

/** Action to take when condition matches */
export interface AttentionAction {
    /** IDs to focus on (or 'all-detections', 'all-rois', etc.) */
    focusOn?: string[] | 'all-detections' | 'all-rois' | 'related';
    
    /** Attention level for focused items */
    attentionLevel?: number;
    
    /** Mode to switch to */
    mode?: AttentionMode;
    
    /** Additional alert level adjustment (-1 to 1) */
    alertAdjustment?: number;
    
    /** Annotations to add */
    annotations?: Omit<Annotation, 'id'>[];
}

/** Attention rule */
export interface AttentionRule {
    /** Rule identifier */
    id: string;
    
    /** Human-readable name */
    name: string;
    
    /** Condition that triggers this rule */
    condition: AttentionCondition;
    
    /** Action to take when triggered */
    action: AttentionAction;
    
    /** Priority (higher = evaluated first, wins on conflict) */
    priority: number;
    
    /** Whether this rule can combine with others */
    exclusive?: boolean;
}

// ============================================================================
// ATTENTION MODEL
// ============================================================================

/** Configuration for AttentionModel */
export interface AttentionModelConfig {
    /** Default mode when no rules match */
    defaultMode: AttentionMode;
    
    /** Default attention level for focus regions */
    defaultAttentionLevel: number;
    
    /** Rules to evaluate */
    rules: AttentionRule[];
    
    /** Whether to include all detections as focus by default */
    autoFocusDetections?: boolean;
    
    /** Whether to include all ROIs as context by default */
    autoContextROIs?: boolean;
}

/** Interface for AttentionModel */
export interface IAttentionModel {
    /** Process an inference frame and produce attention state */
    process(frame: InferenceFrame): AttentionState;
    
    /** Add a rule dynamically */
    addRule(rule: AttentionRule): void;
    
    /** Remove a rule */
    removeRule(ruleId: string): void;
    
    /** Set mode manually (overrides rules temporarily) */
    setMode(mode: AttentionMode): void;
    
    /** Reset to rules-based mode */
    resetMode(): void;
    
    /** Get current configuration */
    getConfig(): AttentionModelConfig;
}

// ============================================================================
// PRESET RULES
// ============================================================================

/** Common rule presets */
export const AttentionRulePresets = {
    /** Focus on all detections in surveillance mode */
    focusAllDetections: {
        id: 'focus-all-detections',
        name: 'Focus All Detections',
        condition: (frame: InferenceFrame) => 
            (frame.detections?.length ?? 0) > 0,
        action: {
            focusOn: 'all-detections' as const,
            attentionLevel: 0.7,
            mode: 'surveillance' as AttentionMode
        },
        priority: 10
    } satisfies AttentionRule,
    
    /** Alert mode on fall detection */
    fallAlert: {
        id: 'fall-alert',
        name: 'Fall Alert',
        condition: (frame: InferenceFrame) =>
            frame.events?.some(e => e.type === 'fall-detected') ?? false,
        action: {
            focusOn: 'related' as const,
            attentionLevel: 1.0,
            mode: 'alert' as AttentionMode,
            alertAdjustment: 1.0
        },
        priority: 100,
        exclusive: true
    } satisfies AttentionRule,
    
    /** Focus on people in risk zones */
    riskZoneAlert: {
        id: 'risk-zone-alert',
        name: 'Risk Zone Alert',
        condition: (frame: InferenceFrame) => {
            const riskZones = frame.rois?.filter(r => 
                (r.metadata?.riskLevel ?? 0) > 0.5
            ) ?? [];
            // Would need spatial intersection check
            return riskZones.length > 0 && (frame.detections?.length ?? 0) > 0;
        },
        action: {
            focusOn: 'all-detections' as const,
            attentionLevel: 0.9,
            mode: 'surveillance' as AttentionMode,
            alertAdjustment: 0.5
        },
        priority: 50
    } satisfies AttentionRule,
    
    /** Privacy mode - blur all people */
    privacyMode: {
        id: 'privacy-mode',
        name: 'Privacy Mode',
        condition: () => false, // Manually activated
        action: {
            focusOn: [],
            mode: 'privacy' as AttentionMode
        },
        priority: 200,
        exclusive: true
    } satisfies AttentionRule,
    
    /** Default - normal mode */
    defaultNormal: {
        id: 'default-normal',
        name: 'Default Normal',
        condition: () => true,
        action: {
            mode: 'normal' as AttentionMode,
            attentionLevel: 0
        },
        priority: 0
    } satisfies AttentionRule
};

// ============================================================================
// DOMAIN PRESETS
// ============================================================================

/** SafelyYou-specific rules */
export const SafelyYouRules: AttentionRule[] = [
    AttentionRulePresets.fallAlert,
    AttentionRulePresets.riskZoneAlert,
    AttentionRulePresets.focusAllDetections,
    AttentionRulePresets.defaultNormal
];

/** Generic surveillance rules */
export const SurveillanceRules: AttentionRule[] = [
    AttentionRulePresets.focusAllDetections,
    AttentionRulePresets.defaultNormal
];
