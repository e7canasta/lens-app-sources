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
 * Default mappings - generic, can be overridden per domain
 */
export const DefaultSceneToLensMappings = [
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
        when: {}, // Matches everything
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
export const HealthcareSceneToLensMappings = [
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
            condition: (_scene) => {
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
export const IndustrialSceneToLensMappings = [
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
export const SecuritySceneToLensMappings = [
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
            condition: (scene) => scene.flags?.privacyMode === true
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
export const RetailSceneToLensMappings = [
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
/**
 * Default effect mappings for each attention mode
 */
export const DefaultAttentionModeEffects = [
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
export function getEffectsForAttentionMode(mode) {
    return DefaultAttentionModeEffects.find(e => e.mode === mode)
        ?? DefaultAttentionModeEffects.find(e => e.mode === 'passive');
}
//# sourceMappingURL=state-machines.js.map