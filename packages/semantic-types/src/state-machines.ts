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

// ============================================================================
// SCENE STATE MACHINE (Digital Twin / Gemelo Digital)
// ============================================================================

/**
 * Scene Operational Mode
 * The overall operational context of the scene/twin
 * 
 * Industry parallel:
 * - NVR: Recording profile (continuous, motion, scheduled)
 * - Industrial: Operation mode (production, maintenance, idle)
 * - Security: Arm state (armed, disarmed, stay)
 */
export type SceneMode =
    | 'offline'       // No connection to physical world
    | 'standby'       // Connected but minimal processing
    | 'live'          // Real-time monitoring active
    | 'playback'      // Reviewing historical data
    | 'simulation'    // Running simulation (industrial twins)
    | 'maintenance'   // Calibration, testing, setup
    | 'degraded';     // Partial functionality (sensor issues)

/**
 * Scene Activity Level
 * What's happening in the scene right now
 * 
 * Industry parallel:
 * - NVR: Motion level, activity zones
 * - Healthcare: Patient activity level
 * - Industrial: Production rate, equipment utilization
 */
export type SceneActivityLevel =
    | 'idle'          // No relevant activity
    | 'low'           // Minimal activity
    | 'normal'        // Expected activity level
    | 'elevated'      // Higher than normal
    | 'high';         // Significant activity

/**
 * Scene Alert Level
 * Urgency/severity of current situation
 * 
 * Industry parallel:
 * - Security: Alarm priority (low, medium, high, critical)
 * - Industrial: Safety levels (green, yellow, orange, red)
 * - Healthcare: Triage levels
 */
export type SceneAlertLevel =
    | 'nominal'       // Everything normal (green)
    | 'advisory'      // Something to be aware of (blue/info)
    | 'caution'       // Needs monitoring (yellow)
    | 'warning'       // Potential issue (orange)
    | 'alert'         // Confirmed issue, action needed (red)
    | 'critical';     // Immediate action required (flashing red)

/**
 * Scene Interaction State
 * Two-way communication/control status
 * 
 * Industry parallel:
 * - NVR: PTZ control, two-way audio
 * - Industrial: Remote operation, teleoperation
 * - Healthcare: Talk-down, intercom
 */
export type SceneInteractionState =
    | 'none'          // No active interaction
    | 'listening'     // Audio monitoring active
    | 'talking'       // Two-way audio active
    | 'controlling'   // Remote control active (PTZ, actuators)
    | 'session';      // Full interactive session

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

// ============================================================================
// LENS STATE MACHINE (Visualization Layer)
// ============================================================================

/**
 * Lens View Mode
 * How the lens is displaying content
 * 
 * Industry parallel:
 * - visionOS: Passthrough, immersive, mixed
 * - NVR Client: Live, playback, multi-view
 * - Mobile: Portrait, landscape, PiP
 */
export type LensViewMode =
    | 'disconnected'  // No connection to scene
    | 'connecting'    // Establishing connection
    | 'minimal'       // Minimal UI, just video
    | 'standard'      // Normal viewing with basic overlays
    | 'enhanced'      // Full overlays, analytics visualization
    | 'immersive'     // Fullscreen, minimal chrome
    | 'split'         // Multi-view, comparison
    | 'review';       // Reviewing events/playback

/**
 * Lens Attention Mode
 * How the lens is directing user attention
 * 
 * Industry parallel:
 * - visionOS: Ambient, direct gaze, focus
 * - HMI/SCADA: Normal, alarm, acknowledgment required
 * - AR: Passive, active, engaged
 */
export type LensAttentionMode =
    | 'passive'       // Minimal visual treatment, user not engaged
    | 'ambient'       // Subtle information, doesn't demand attention
    | 'observing'     // Active observation, informative overlays
    | 'attentive'     // Focused on detections, reduced context
    | 'alert'         // Alert visualization, drawing attention
    | 'urgent'        // Critical, maximum visual urgency
    | 'privacy';      // Obscuring sensitive content

/**
 * Lens Interaction State
 * User interaction with the lens
 * 
 * Industry parallel:
 * - Mobile: Idle, touch active, gesture
 * - Desktop: Idle, hover, click, drag
 * - visionOS: Gaze, pinch, direct manipulation
 */
export type LensInteractionState =
    | 'idle'          // No user interaction
    | 'hover'         // User attention detected (gaze, mouse)
    | 'active'        // Active interaction (controls visible)
    | 'manipulating'  // Direct manipulation (zoom, pan, select)
    | 'configuring'   // In settings/configuration
    | 'responding';   // Responding to alert (acknowledging)

/**
 * Lens Focus Target
 * What the lens is currently focused on
 */
export interface LensFocusTarget {
    type: 'none' | 'detection' | 'roi' | 'event' | 'point' | 'area';
    id?: string;
    position?: { x: number; y: number };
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
export type LensStateTrigger =
    | { type: 'scene-change'; sceneState: SceneState }
    | { type: 'event'; eventId: string; eventType: string; severity: string }
    | { type: 'user'; action: string; target?: string }
    | { type: 'timeout'; name: string }
    | { type: 'system'; reason: string };

// ============================================================================
// STATE MAPPING: Scene → Lens Reaction
// ============================================================================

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
export const DefaultSceneToLensMappings: SceneToLensMapping[] = [
    // Critical alerts take highest priority
    {
        when: { alertLevel: 'critical' },
        then: { attentionMode: 'urgent', viewMode: 'immersive' },
        priority: 100,
        name: 'Critical → Urgent Attention'
    },
    {
        when: { alertLevel: 'alert' },
        then: { attentionMode: 'alert' },
        priority: 90,
        name: 'Alert → Alert Attention'
    },
    {
        when: { alertLevel: 'warning' },
        then: { attentionMode: 'attentive' },
        priority: 80,
        name: 'Warning → Attentive'
    },
    
    // Interaction states
    {
        when: { interaction: ['talking', 'controlling', 'session'] },
        then: { viewMode: 'enhanced', attentionMode: 'observing' },
        priority: 70,
        name: 'Active Interaction'
    },
    
    // Activity levels
    {
        when: { activity: ['elevated', 'high'], alertLevel: 'nominal' },
        then: { attentionMode: 'observing' },
        priority: 50,
        name: 'High Activity → Observing'
    },
    {
        when: { activity: 'normal' },
        then: { attentionMode: 'ambient' },
        priority: 30,
        name: 'Normal Activity → Ambient'
    },
    {
        when: { activity: ['idle', 'low'] },
        then: { attentionMode: 'passive' },
        priority: 20,
        name: 'Low Activity → Passive'
    },
    
    // Mode-based
    {
        when: { mode: 'playback' },
        then: { viewMode: 'review' },
        priority: 60,
        name: 'Playback → Review Mode'
    },
    {
        when: { mode: 'maintenance' },
        then: { viewMode: 'enhanced', attentionMode: 'ambient' },
        priority: 55,
        name: 'Maintenance Mode'
    },
    {
        when: { mode: 'offline' },
        then: { viewMode: 'disconnected', attentionMode: 'passive' },
        priority: 95,
        name: 'Offline → Disconnected'
    },
    
    // Default
    {
        when: {},  // Matches everything
        then: { viewMode: 'standard', attentionMode: 'ambient' },
        priority: 0,
        name: 'Default'
    }
];

// ============================================================================
// DOMAIN-SPECIFIC PRESETS
// ============================================================================

/**
 * SafelyYou / Healthcare monitoring presets
 */
export const HealthcareSceneToLensMappings: SceneToLensMapping[] = [
    {
        when: { 
            alertLevel: 'critical',
            condition: (s) => s.activeEventIds?.some(id => id.includes('fall')) ?? false
        },
        then: { attentionMode: 'urgent', viewMode: 'immersive' },
        priority: 100,
        name: 'Fall Detected → Maximum Urgency'
    },
    {
        when: { alertLevel: 'warning' },
        then: { attentionMode: 'alert' },
        priority: 85,
        name: 'Patient Risk → Alert'
    },
    {
        when: { 
            activity: 'idle',
            condition: (_scene: SceneState) => {
                // Night mode: more passive during expected sleep hours
                const hour = new Date().getHours();
                return hour >= 22 || hour < 6;
            }
        },
        then: { attentionMode: 'passive', flags: { overlaysEnabled: false } },
        priority: 40,
        name: 'Night Mode → Passive'
    },
    ...DefaultSceneToLensMappings
];

/**
 * Industrial / Manufacturing presets
 */
export const IndustrialSceneToLensMappings: SceneToLensMapping[] = [
    {
        when: { mode: 'simulation' },
        then: { viewMode: 'enhanced', attentionMode: 'observing' },
        priority: 65,
        name: 'Simulation → Enhanced View'
    },
    {
        when: { 
            alertLevel: ['warning', 'alert'],
            condition: (s) => s.flags?.analyticsEnabled === true
        },
        then: { attentionMode: 'attentive', viewMode: 'enhanced' },
        priority: 75,
        name: 'Deviation Detected → Attentive + Analytics'
    },
    {
        when: { mode: 'degraded' },
        then: { attentionMode: 'alert', flags: { showRecording: true } },
        priority: 88,
        name: 'Degraded → Alert + Indicator'
    },
    ...DefaultSceneToLensMappings
];

/**
 * Security / Surveillance presets
 */
export const SecuritySceneToLensMappings: SceneToLensMapping[] = [
    {
        when: { 
            alertLevel: 'alert',
            condition: (s) => s.activeEventIds?.some(id => id.includes('intrusion')) ?? false
        },
        then: { attentionMode: 'urgent', viewMode: 'immersive' },
        priority: 100,
        name: 'Intrusion → Maximum Alert'
    },
    {
        when: { activity: 'high', alertLevel: 'nominal' },
        then: { attentionMode: 'attentive' },
        priority: 60,
        name: 'High Activity (no alarm) → Watch'
    },
    {
        when: { 
            condition: (scene: SceneState) => scene.flags?.privacyMode === true
        },
        then: { attentionMode: 'privacy' },
        priority: 95,
        name: 'Privacy Mode Active'
    },
    ...DefaultSceneToLensMappings
];

/**
 * Retail / Customer analytics presets
 */
export const RetailSceneToLensMappings: SceneToLensMapping[] = [
    {
        when: { activity: 'high' },
        then: { attentionMode: 'observing', viewMode: 'enhanced' },
        priority: 50,
        name: 'High Traffic → Analytics View'
    },
    {
        when: { 
            alertLevel: 'advisory',
            condition: (s) => s.activeEventIds?.some(id => id.includes('dwell')) ?? false
        },
        then: { attentionMode: 'attentive' },
        priority: 45,
        name: 'Customer Dwelling → Attention'
    },
    ...DefaultSceneToLensMappings
];

// ============================================================================
// STATE MACHINE INTERFACES
// ============================================================================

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

// ============================================================================
// ATTENTION MODE → RENDERING EFFECT MAPPING
// ============================================================================

/**
 * Maps Lens attention mode to rendering effects
 * This connects state machines to the rendering layer
 */
export interface AttentionModeEffects {
    mode: LensAttentionMode;
    
    /** Effect on focus regions (detections, ROIs) */
    focus: {
        grayscale: number;      // 0 = color, 1 = B&W
        blur: number;           // 0 = sharp, higher = more blur
        saturation: number;     // 1 = normal, higher = more vivid
        highlight: boolean;     // Show border/glow
        highlightColor?: string;
        highlightAnimation?: 'none' | 'pulse' | 'breathe';
    };
    
    /** Effect on context (everything else) */
    context: {
        grayscale: number;
        blur: number;
        saturation: number;
        opacity: number;        // 1 = fully visible
    };
    
    /** Transition timing */
    transition: {
        duration: number;       // ms
        easing: string;
    };
}

/**
 * Default effect mappings for each attention mode
 */
export const DefaultAttentionModeEffects: AttentionModeEffects[] = [
    {
        mode: 'passive',
        focus: { grayscale: 0, blur: 0, saturation: 1, highlight: false },
        context: { grayscale: 0, blur: 0, saturation: 1, opacity: 1 },
        transition: { duration: 500, easing: 'ease-out' }
    },
    {
        mode: 'ambient',
        focus: { grayscale: 0, blur: 0, saturation: 1, highlight: true, highlightColor: 'rgba(255,255,255,0.3)', highlightAnimation: 'none' },
        context: { grayscale: 0, blur: 0, saturation: 1, opacity: 1 },
        transition: { duration: 400, easing: 'ease-out' }
    },
    {
        mode: 'observing',
        focus: { grayscale: 0, blur: 0, saturation: 1.1, highlight: true, highlightColor: '#00ff88', highlightAnimation: 'none' },
        context: { grayscale: 0.3, blur: 0, saturation: 0.8, opacity: 0.95 },
        transition: { duration: 300, easing: 'ease-out' }
    },
    {
        mode: 'attentive',
        focus: { grayscale: 0, blur: 0, saturation: 1.2, highlight: true, highlightColor: '#ffaa00', highlightAnimation: 'breathe' },
        context: { grayscale: 0.7, blur: 2, saturation: 0.4, opacity: 0.85 },
        transition: { duration: 250, easing: 'ease-out' }
    },
    {
        mode: 'alert',
        focus: { grayscale: 0, blur: 0, saturation: 1.3, highlight: true, highlightColor: '#ff4444', highlightAnimation: 'pulse' },
        context: { grayscale: 0.9, blur: 4, saturation: 0.2, opacity: 0.75 },
        transition: { duration: 150, easing: 'ease-in' }
    },
    {
        mode: 'urgent',
        focus: { grayscale: 0, blur: 0, saturation: 1.5, highlight: true, highlightColor: '#ff0000', highlightAnimation: 'pulse' },
        context: { grayscale: 1, blur: 8, saturation: 0, opacity: 0.6 },
        transition: { duration: 100, easing: 'ease-in' }
    },
    {
        mode: 'privacy',
        focus: { grayscale: 0.5, blur: 20, saturation: 0.5, highlight: false },
        context: { grayscale: 0, blur: 0, saturation: 1, opacity: 1 },
        transition: { duration: 200, easing: 'ease-out' }
    }
];

/**
 * Get effects for an attention mode
 */
export function getEffectsForAttentionMode(mode: LensAttentionMode): AttentionModeEffects {
    return DefaultAttentionModeEffects.find(e => e.mode === mode) 
        ?? DefaultAttentionModeEffects.find(e => e.mode === 'passive')!;
}
