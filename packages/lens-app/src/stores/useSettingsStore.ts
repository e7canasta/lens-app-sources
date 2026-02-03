/**
 * Settings Store - Zustand with Persist Middleware
 *
 * Global state management for lens-app settings with:
 * - Automatic localStorage persistence
 * - Cross-tab synchronization
 * - Type-safe selectors
 * - Granular setters for MQTT handlers
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { LensConfig } from '@webrtc-player/lens-control';

// ============================================================================
// TYPES
// ============================================================================

/** Effect mode for inference regions */
export type InferenceEffectMode = 'thermal-attention' | 'color-splash' | 'blur' | 'stroke' | 'none';

/** Settings interface - extends LensConfig with control channel settings */
export interface Settings extends LensConfig {
    /** Enable MQTT control channel connection */
    enableControlChannel: boolean;
    /** Custom MQTT broker URL (empty = auto-detect from hostname) */
    controlChannelUrl: string;
    /** Enable MQTT inference provider */
    enableInference: boolean;
    /** MQTT broker URL for inference data (empty = auto-detect from hostname) */
    inferenceBrokerUrl: string;
    /** MQTT topic for inference predictions */
    inferenceTopic: string;
    /** Effect mode for inference regions */
    inferenceEffect: InferenceEffectMode;
    /** Minimum confidence threshold for showing inference regions (0-1) */
    inferenceConfidenceThreshold: number;
}

/** Schema version for localStorage migration */
const SETTINGS_SCHEMA_VERSION = 2;

/** Default settings */
export const DEFAULT_SETTINGS: Settings = {
    streamUrl: '/api/webrtc?src=live.3',
    autoPlay: true,
    enableEffects: true,
    enableMockProvider: false, // Disabled by default - use real inference instead
    enableAgentPrompter: true,
    enableControlChannel: false,
    controlChannelUrl: '',
    enableInference: true, // Enabled by default - connect to MQTT inference
    inferenceBrokerUrl: '',
    inferenceTopic: 'inference/predictions',
    inferenceEffect: 'thermal-attention',  // Default to enhanced thermal mode for best UX
    inferenceConfidenceThreshold: 0.5,
};

/**
 * Migrate old settings to new schema
 * This handles cases where localStorage has old/incomplete settings
 */
function migrateSettings(stored: any): Settings {
    console.log('[SettingsStore] Migrating settings from storage:', stored);

    // Start with defaults
    const migrated = { ...DEFAULT_SETTINGS };

    // If stored is valid, merge it
    if (stored && typeof stored === 'object') {
        // Copy all valid fields from stored
        Object.keys(DEFAULT_SETTINGS).forEach(key => {
            if (key in stored && stored[key] !== undefined && stored[key] !== null) {
                (migrated as any)[key] = stored[key];
            }
        });
    }

    console.log('[SettingsStore] Migrated settings:', migrated);
    return migrated;
}

/** Settings store interface */
interface SettingsStore {
    // State
    settings: Settings;
    schemaVersion: number;

    // Granular setters (one per field)
    setStreamUrl: (url: string) => void;
    setAutoPlay: (enabled: boolean) => void;
    setEnableEffects: (enabled: boolean) => void;
    setEnableMockProvider: (enabled: boolean) => void;
    setEnableAgentPrompter: (enabled: boolean) => void;
    setEnableControlChannel: (enabled: boolean) => void;
    setControlChannelUrl: (url: string) => void;
    setEnableInference: (enabled: boolean) => void;
    setInferenceBrokerUrl: (url: string) => void;
    setInferenceTopic: (topic: string) => void;
    setInferenceEffect: (effect: InferenceEffectMode) => void;
    setInferenceConfidenceThreshold: (threshold: number) => void;

    // Bulk update (for MQTT set_config handler)
    updateSettings: (partial: Partial<Settings>) => void;

    // Reset to defaults
    resetSettings: () => void;
}

// ============================================================================
// STORE
// ============================================================================

/**
 * Settings store with persist middleware
 *
 * Features:
 * - Automatically syncs to localStorage
 * - Cross-tab sync via storage events (Zustand handles this)
 * - Type-safe with full TypeScript support
 */
export const useSettingsStore = create<SettingsStore>()(
    persist(
        (set) => ({
            // Initial state
            settings: DEFAULT_SETTINGS,
            schemaVersion: SETTINGS_SCHEMA_VERSION,

            // Granular setters
            setStreamUrl: (url) =>
                set((state) => ({
                    settings: { ...state.settings, streamUrl: url },
                })),

            setAutoPlay: (enabled) =>
                set((state) => ({
                    settings: { ...state.settings, autoPlay: enabled },
                })),

            setEnableEffects: (enabled) =>
                set((state) => ({
                    settings: { ...state.settings, enableEffects: enabled },
                })),

            setEnableMockProvider: (enabled) =>
                set((state) => ({
                    settings: { ...state.settings, enableMockProvider: enabled },
                })),

            setEnableAgentPrompter: (enabled) =>
                set((state) => ({
                    settings: { ...state.settings, enableAgentPrompter: enabled },
                })),

            setEnableControlChannel: (enabled) =>
                set((state) => ({
                    settings: { ...state.settings, enableControlChannel: enabled },
                })),

            setControlChannelUrl: (url) =>
                set((state) => ({
                    settings: { ...state.settings, controlChannelUrl: url },
                })),

            setEnableInference: (enabled) =>
                set((state) => ({
                    settings: { ...state.settings, enableInference: enabled },
                })),

            setInferenceBrokerUrl: (url) =>
                set((state) => ({
                    settings: { ...state.settings, inferenceBrokerUrl: url },
                })),

            setInferenceTopic: (topic) =>
                set((state) => ({
                    settings: { ...state.settings, inferenceTopic: topic },
                })),

            setInferenceEffect: (effect) =>
                set((state) => ({
                    settings: { ...state.settings, inferenceEffect: effect },
                })),

            setInferenceConfidenceThreshold: (threshold) =>
                set((state) => ({
                    settings: { ...state.settings, inferenceConfidenceThreshold: threshold },
                })),

            // Bulk update (for set_config MQTT handler)
            updateSettings: (partial) =>
                set((state) => ({
                    settings: { ...state.settings, ...partial },
                })),

            // Reset to defaults
            resetSettings: () =>
                set({ settings: DEFAULT_SETTINGS }),
        }),
        {
            name: 'lens-settings', // localStorage key (same as before)
            storage: createJSONStorage(() => localStorage),
            // Zustand persist automatically handles cross-tab sync via storage events
            partialize: (state) => ({
                settings: state.settings,
                schemaVersion: state.schemaVersion,
            }),
            // Migration: Handle old/corrupted localStorage
            migrate: (persistedState: any, version: number) => {
                console.log('[SettingsStore] Migrate called - version:', version, 'stored version:', persistedState?.schemaVersion);

                // If no version or old version, migrate settings
                if (!persistedState || !persistedState.schemaVersion || persistedState.schemaVersion < SETTINGS_SCHEMA_VERSION) {
                    console.warn('[SettingsStore] Old/corrupted settings detected - migrating...');
                    return {
                        settings: migrateSettings(persistedState?.settings),
                        schemaVersion: SETTINGS_SCHEMA_VERSION,
                    };
                }

                return persistedState;
            },
            version: SETTINGS_SCHEMA_VERSION, // Zustand persist version
        }
    )
);

// ============================================================================
// SELECTORS (for optimized re-renders)
// ============================================================================

/** Select full settings object */
export const selectSettings = (state: SettingsStore) => state.settings;

/** Select streamUrl */
export const selectStreamUrl = (state: SettingsStore) => state.settings.streamUrl;

/** Select autoPlay */
export const selectAutoPlay = (state: SettingsStore) => state.settings.autoPlay;

/** Select enableEffects */
export const selectEnableEffects = (state: SettingsStore) => state.settings.enableEffects;

/** Select enableMockProvider */
export const selectEnableMockProvider = (state: SettingsStore) => state.settings.enableMockProvider;

/** Select enableAgentPrompter */
export const selectEnableAgentPrompter = (state: SettingsStore) => state.settings.enableAgentPrompter;

/** Select enableControlChannel */
export const selectEnableControlChannel = (state: SettingsStore) => state.settings.enableControlChannel;

/** Select controlChannelUrl */
export const selectControlChannelUrl = (state: SettingsStore) => state.settings.controlChannelUrl;

/** Select enableInference */
export const selectEnableInference = (state: SettingsStore) => state.settings.enableInference;

/** Select inferenceBrokerUrl */
export const selectInferenceBrokerUrl = (state: SettingsStore) => state.settings.inferenceBrokerUrl;

/** Select inferenceTopic */
export const selectInferenceTopic = (state: SettingsStore) => state.settings.inferenceTopic;

/** Select inferenceEffect */
export const selectInferenceEffect = (state: SettingsStore) => state.settings.inferenceEffect;

/** Select inferenceConfidenceThreshold */
export const selectInferenceConfidenceThreshold = (state: SettingsStore) => state.settings.inferenceConfidenceThreshold;
