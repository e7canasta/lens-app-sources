/**
 * State Machines: Scene (Twin) and Lens
 *
 * Based on industry patterns from:
 * - NVR/VMS: Milestone XProtect, Genetec Security Center
 * - Spatial Computing: Apple visionOS, Snap Lens Studio
 * - Healthcare: SafelyYou, care monitoring systems
 * - Industrial: NVIDIA Omniverse, Siemens Digital Twin, Azure Digital Twins
 * - Security: ONVIF, SIA standards, alarm systems
 *
 * Two independent but related state machines:
 * - Scene State: What's happening in the physical/digital twin world
 * - Lens State: What the visualization layer is doing
 */
/**
 * Scene Operational Mode
 * The overall operational context of the scene/twin
 *
 * Industry parallel:
 * - NVR: Recording profile (continuous, motion, scheduled)
 * - Industrial: Operation mode (production, maintenance, idle)
 * - Security: Arm state (armed, disarmed, stay)
 */
export type SceneMode = 'offline' | 'standby' | 'live' | 'playback' | 'simulation' | 'maintenance' | 'degraded';
/**
 * Scene Activity Level
 * What's happening in the scene right now
 *
 * Industry parallel:
 * - NVR: Motion level, activity zones
 * - Healthcare: Patient activity level
 * - Industrial: Production rate, equipment utilization
 */
export type SceneActivityLevel = 'idle' | 'low' | 'normal' | 'elevated' | 'high';
/**
 * Scene Alert Level
 * Urgency/severity of current situation
 *
 * Industry parallel:
 * - Security: Alarm priority (low, medium, high, critical)
 * - Industrial: Safety levels (green, yellow, orange, red)
 * - Healthcare: Triage levels
 */
export type SceneAlertLevel = 'nominal' | 'advisory' | 'caution' | 'warning' | 'alert' | 'critical';
/**
 * Scene Interaction State
 * Two-way communication/control status
 *
 * Industry parallel:
 * - NVR: PTZ control, two-way audio
 * - Industrial: Remote operation, teleoperation
 * - Healthcare: Talk-down, intercom
 */
export type SceneInteractionState = 'none' | 'listening' | 'talking' | 'controlling' | 'session';
/**
 * Complete Scene State
 * Multi-dimensional state representation
 */
export interface SceneState {
    /** Operational mode */
    mode: SceneMode;
    /** Current activity level */
    activity: SceneActivityLevel;
    /** Alert/severity level */
    alertLevel: SceneAlertLevel;
    /** Interaction state */
    interaction: SceneInteractionState;
    /** When this state was entered */
    since: number;
    /** Reason for current state */
    reason?: string;
    /** Active event IDs (if any) */
    activeEventIds?: string[];
    /** Scene-specific flags */
    flags?: {
        /** Recording active */
        recording?: boolean;
        /** Analytics running */
        analyticsEnabled?: boolean;
        /** Privacy mode (blur faces, etc.) */
        privacyMode?: boolean;
        /** Audio enabled */
        audioEnabled?: boolean;
        /** Custom flags */
        [key: string]: unknown;
    };
}
/**
 * Lens View Mode
 * How the lens is displaying content
 *
 * Industry parallel:
 * - visionOS: Passthrough, immersive, mixed
 * - NVR Client: Live, playback, multi-view
 * - Mobile: Portrait, landscape, PiP
 */
export type LensViewMode = 'disconnected' | 'connecting' | 'minimal' | 'standard' | 'enhanced' | 'immersive' | 'split' | 'review';
/**
 * Lens Attention Mode
 * How the lens is directing user attention
 *
 * Industry parallel:
 * - visionOS: Ambient, direct gaze, focus
 * - HMI/SCADA: Normal, alarm, acknowledgment required
 * - AR: Passive, active, engaged
 */
export type LensAttentionMode = 'passive' | 'ambient' | 'observing' | 'attentive' | 'alert' | 'urgent' | 'privacy';
/**
 * Lens Interaction State
 * User interaction with the lens
 *
 * Industry parallel:
 * - Mobile: Idle, touch active, gesture
 * - Desktop: Idle, hover, click, drag
 * - visionOS: Gaze, pinch, direct manipulation
 */
export type LensInteractionState = 'idle' | 'hover' | 'active' | 'manipulating' | 'configuring' | 'responding';
/**
 * Lens Focus Target
 * What the lens is currently focused on
 */
export interface LensFocusTarget {
    type: 'none' | 'detection' | 'roi' | 'event' | 'point' | 'area';
    id?: string;
    position?: {
        x: number;
        y: number;
    };
    zoom?: number;
}
/**
 * Complete Lens State
 */
export interface LensState {
    /** View mode */
    viewMode: LensViewMode;
    /** Attention mode (affects rendering) */
    attentionMode: LensAttentionMode;
    /** User interaction state */
    interaction: LensInteractionState;
    /** Current focus */
    focus: LensFocusTarget;
    /** When this state combination started */
    since: number;
    /** What triggered current state */
    trigger?: LensStateTrigger;
    /** Lens-specific flags */
    flags?: {
        /** Controls visible */
        controlsVisible?: boolean;
        /** Overlays enabled */
        overlaysEnabled?: boolean;
        /** Audio muted */
        audioMuted?: boolean;
        /** Fullscreen */
        fullscreen?: boolean;
        /** Recording indicator */
        showRecording?: boolean;
        /** Custom flags */
        [key: string]: unknown;
    };
}
/**
 * What triggered a lens state change
 */
export type LensStateTrigger = {
    type: 'scene-change';
    sceneState: SceneState;
} | {
    type: 'event';
    eventId: string;
    eventType: string;
    severity: string;
} | {
    type: 'user';
    action: string;
    target?: string;
} | {
    type: 'timeout';
    name: string;
} | {
    type: 'system';
    reason: string;
};
/**
 * How lens should react to scene state changes
 *
 * This is where business logic lives:
 * - SafelyYou: Fall detected → urgent attention
 * - Retail: Customer detected → observing
 * - Industrial: Deviation detected → alert
 */
export interface SceneToLensMapping {
    /** Conditions to match */
    when: {
        mode?: SceneMode | SceneMode[];
        activity?: SceneActivityLevel | SceneActivityLevel[];
        alertLevel?: SceneAlertLevel | SceneAlertLevel[];
        interaction?: SceneInteractionState | SceneInteractionState[];
        /** Custom condition */
        condition?: (scene: SceneState) => boolean;
    };
    /** Lens state to apply */
    then: {
        viewMode?: LensViewMode;
        attentionMode?: LensAttentionMode;
        flags?: Partial<LensState['flags']>;
    };
    /** Priority (higher wins) */
    priority: number;
    /** Human-readable name */
    name: string;
}
/**
 * Default mappings - generic, can be overridden per domain
 */
export declare const DefaultSceneToLensMappings: SceneToLensMapping[];
/**
 * SafelyYou / Healthcare monitoring presets
 */
export declare const HealthcareSceneToLensMappings: SceneToLensMapping[];
/**
 * Industrial / Manufacturing presets
 */
export declare const IndustrialSceneToLensMappings: SceneToLensMapping[];
/**
 * Security / Surveillance presets
 */
export declare const SecuritySceneToLensMappings: SceneToLensMapping[];
/**
 * Retail / Customer analytics presets
 */
export declare const RetailSceneToLensMappings: SceneToLensMapping[];
/**
 * Scene state machine interface (read-only from Lens perspective)
 * The Lens observes scene state, doesn't control it
 */
export interface ISceneStateObserver {
    /** Get current scene state */
    getState(): SceneState;
    /** Subscribe to state changes */
    onStateChange(callback: (state: SceneState, previous: SceneState) => void): () => void;
    /** Check if specific condition is met */
    is(condition: Partial<SceneState>): boolean;
}
/**
 * Lens state machine interface
 */
export interface ILensStateMachine {
    /** Get current state */
    getState(): LensState;
    /** Process scene state change */
    onSceneStateChange(sceneState: SceneState): void;
    /** Process user action */
    onUserAction(action: string, data?: unknown): void;
    /** Process event */
    onEvent(eventId: string, eventType: string, severity: string): void;
    /** Subscribe to state changes */
    onStateChange(callback: (state: LensState, previous: LensState) => void): () => void;
    /** Set custom mappings */
    setMappings(mappings: SceneToLensMapping[]): void;
    /** Force a specific attention mode (overrides mappings) */
    forceAttentionMode(mode: LensAttentionMode | null): void;
}
/**
 * Maps Lens attention mode to rendering effects
 * This connects state machines to the rendering layer
 */
export interface AttentionModeEffects {
    mode: LensAttentionMode;
    /** Effect on focus regions (detections, ROIs) */
    focus: {
        grayscale: number;
        blur: number;
        saturation: number;
        highlight: boolean;
        highlightColor?: string;
        highlightAnimation?: 'none' | 'pulse' | 'breathe';
    };
    /** Effect on context (everything else) */
    context: {
        grayscale: number;
        blur: number;
        saturation: number;
        opacity: number;
    };
    /** Transition timing */
    transition: {
        duration: number;
        easing: string;
    };
}
/**
 * Default effect mappings for each attention mode
 */
export declare const DefaultAttentionModeEffects: AttentionModeEffects[];
/**
 * Get effects for an attention mode
 */
export declare function getEffectsForAttentionMode(mode: LensAttentionMode): AttentionModeEffects;
//# sourceMappingURL=state-machines.d.ts.map