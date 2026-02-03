/**
 * Semantic Types: Attention Layer
 *
 * Types that model the ATTENTION state - what deserves visual focus.
 * This is the bridge between raw inference data and visual rendering.
 */
import type { Geometry, Point, InferenceFrame } from './inference';
/** Attention modes determine overall visualization strategy */
export type AttentionMode = 'normal' | 'surveillance' | 'alert' | 'privacy' | 'custom';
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
/** Annotation types */
export type AnnotationType = 'label' | 'indicator' | 'line' | 'badge' | 'custom';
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
/** Common rule presets */
export declare const AttentionRulePresets: {
    /** Focus on all detections in surveillance mode */
    focusAllDetections: {
        id: string;
        name: string;
        condition: (frame: InferenceFrame) => boolean;
        action: {
            focusOn: "all-detections";
            attentionLevel: number;
            mode: AttentionMode;
        };
        priority: number;
    };
    /** Alert mode on fall detection */
    fallAlert: {
        id: string;
        name: string;
        condition: (frame: InferenceFrame) => boolean;
        action: {
            focusOn: "related";
            attentionLevel: number;
            mode: AttentionMode;
            alertAdjustment: number;
        };
        priority: number;
        exclusive: true;
    };
    /** Focus on people in risk zones */
    riskZoneAlert: {
        id: string;
        name: string;
        condition: (frame: InferenceFrame) => boolean;
        action: {
            focusOn: "all-detections";
            attentionLevel: number;
            mode: AttentionMode;
            alertAdjustment: number;
        };
        priority: number;
    };
    /** Privacy mode - blur all people */
    privacyMode: {
        id: string;
        name: string;
        condition: () => false;
        action: {
            focusOn: never[];
            mode: AttentionMode;
        };
        priority: number;
        exclusive: true;
    };
    /** Default - normal mode */
    defaultNormal: {
        id: string;
        name: string;
        condition: () => true;
        action: {
            mode: AttentionMode;
            attentionLevel: number;
        };
        priority: number;
    };
};
/** SafelyYou-specific rules */
export declare const SafelyYouRules: AttentionRule[];
/** Generic surveillance rules */
export declare const SurveillanceRules: AttentionRule[];
//# sourceMappingURL=attention.d.ts.map