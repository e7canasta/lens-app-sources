import React, { StrictMode, useState, useEffect, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import {
    RouterProvider,
    createRouter,
    createRootRoute,
    createRoute,
} from '@tanstack/react-router';

import './styles/glass.css';
import './styles/animations.css';
import './index.css';

import { Shell } from './components/layout';
import { LensViewer } from './components/lens';
import { AgentPrompter } from '@webrtc-player/agent-prompter';
import '@webrtc-player/agent-prompter/styles/agent-prompter.css';
import { LensControlProvider, useControl } from './context';
import { useLocalActions } from './hooks/useLocalActions';
import {
    useSettingsStore,
    selectEnableControlChannel,
    selectControlChannelUrl,
    DEFAULT_SETTINGS,
    type Settings,
    type InferenceEffectMode,
} from './stores/useSettingsStore';

// ============================================
// Environment Config
// ============================================

/** App version for debugging */
const APP_VERSION = '0.2.0-thermal-attention';

/** MQTT topic prefix */
const MQTT_TOPIC_PREFIX = typeof __MQTT_TOPIC_PREFIX__ !== 'undefined' ? __MQTT_TOPIC_PREFIX__ : 'lens';

/** Build default MQTT URL using current hostname (for tablet/remote access) */
function getDefaultMqttUrl(): string {
    const hostname = window.location.hostname || 'localhost';
    const port = 9001; // Mosquitto WebSocket port
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${hostname}:${port}`;
}

console.log('═══════════════════════════════════════════════════════');
console.log(`[Lens App v${APP_VERSION}] Initializing...`);
console.log('═══════════════════════════════════════════════════════');
console.log('[Lens] Default MQTT URL:', getDefaultMqttUrl());
console.log('[Lens] MQTT Topic Prefix:', MQTT_TOPIC_PREFIX);
console.log('[Lens] User Agent:', navigator.userAgent);
console.log('[Lens] Platform:', navigator.platform);

// Check localStorage availability (important for mobile/incognito mode)
try {
    const testKey = '__lens_storage_test__';
    localStorage.setItem(testKey, 'test');
    localStorage.removeItem(testKey);
    console.log('[Lens] localStorage is available ✓');
} catch (error) {
    console.error('[Lens] localStorage NOT available - settings will not persist:', error);
    console.error('[Lens] This can happen in private/incognito mode or due to browser restrictions');
}

// ============================================
// Settings - Migrated to Zustand
// ============================================
// Settings state is now managed by useSettingsStore in ./stores/useSettingsStore.ts
// - Automatic localStorage persistence via Zustand persist middleware
// - Cross-tab sync automatically handled by Zustand
// - No more manual getSettings/saveSettings/event listeners needed

// ============================================
// Router
// ============================================

const rootRoute = createRootRoute({ component: ShellWithControl });
const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: LensPage });
const settingsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/settings', component: SettingsPage });

const routeTree = rootRoute.addChildren([indexRoute, settingsRoute]);
const router = createRouter({ routeTree });

declare module '@tanstack/react-router' {
    interface Register { router: typeof router; }
}

function ShellWithControl() {
    // Zustand store - use selectors for optimized re-renders
    // Only re-renders when these specific values change
    const enableControlChannel = useSettingsStore(selectEnableControlChannel);
    const controlChannelUrl = useSettingsStore(selectControlChannelUrl);

    // ✅ No more useState, no more event listeners
    // Zustand persist middleware automatically handles cross-tab sync

    // Determine control URL: use custom if provided, otherwise auto-detect
    const controlUrl = enableControlChannel
        ? (controlChannelUrl || getDefaultMqttUrl())
        : undefined;

    console.log('[Lens] Control Channel:', enableControlChannel ? `enabled (${controlUrl})` : 'disabled (local mode)');

    // CRITICAL FIX: useMemo to prevent object recreation on every render
    // This prevents unnecessary re-renders in LensControlProvider
    const mqttOptions = React.useMemo(() => ({
        topicPrefix: MQTT_TOPIC_PREFIX
    }), []);

    return (
        <LensControlProvider
            key={controlUrl || 'local-mode'}  // Force re-mount when URL changes
            controlUrl={controlUrl}
            mqttOptions={mqttOptions}
        >
            <Shell />
        </LensControlProvider>
    );
}

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <RouterProvider router={router} />
    </StrictMode>,
);

// ============================================
// Lens Page
// ============================================

function LensPage() {
    // Zustand store - global state with automatic persistence
    // CRITICAL: Use the full selector to ensure we get updates
    const settings = useSettingsStore((state) => {
        console.log('[LensPage] Zustand selector called, enableInference:', state.settings.enableInference);
        return state.settings;
    });
    const setStreamUrl = useSettingsStore((state) => state.setStreamUrl);
    const setEnableEffects = useSettingsStore((state) => state.setEnableEffects);
    const updateSettings = useSettingsStore((state) => state.updateSettings);

    const { publish, registerHandler, registerAgentHandler, state: controlState } = useControl();
    const localActions = useLocalActions();

    // DEBUG: Log when component re-renders
    console.log('[LensPage] Rendered with settings:', {
        enableInference: settings.enableInference,
        enableControlChannel: settings.enableControlChannel,
        inferenceBrokerUrl: settings.inferenceBrokerUrl,
    });

    // DEBUG: Log settings changes
    useEffect(() => {
        console.log('[LensPage] useEffect triggered - Settings changed:', {
            enableInference: settings.enableInference,
            inferenceBrokerUrl: settings.inferenceBrokerUrl,
            inferenceTopic: settings.inferenceTopic,
            inferenceEffect: settings.inferenceEffect,
        });
    }, [settings.enableInference, settings.inferenceBrokerUrl, settings.inferenceTopic, settings.inferenceEffect]);

    // Register REMOTE command handlers
    // These handlers allow external systems to control the Lens
    useEffect(() => {
        const unsubs = [
            // Remotable commands - stream and effect control
            registerHandler('set_stream', ({ url }) => {
                setStreamUrl(url);  // ✅ Direct to store, automatic persist
            }),
            registerHandler('set_effect', ({ enabled }) => {
                setEnableEffects(enabled);  // ✅ Direct to store
            }),
            registerHandler('set_config', ({ config }) => {
                updateSettings(config);  // ✅ Bulk update to store
            }),

            // Infrastructure - heartbeat
            registerHandler('ping', ({ echo }) => {
                publish('pong', { echo });
            }),

            // Optional: Allow remote control of local actions (with caution)
            // These handlers enable remote systems to trigger local operations
            registerHandler('navigate', ({ route }) => {
                localActions.navigateTo(route);
            }),
            registerHandler('fullscreen', ({ enter }) => {
                if (enter) localActions.enterFullscreen();
                else localActions.exitFullscreen();
            }),
            registerHandler('reload', () => {
                localActions.reloadApp();
            }),
        ];
        return () => unsubs.forEach(unsub => unsub());
    }, [registerHandler, publish, localActions, setStreamUrl, setEnableEffects, updateSettings]);

    // Local UI actions - these do NOT publish to MQTT
    const handleFullscreen = useCallback(() => {
        localActions.toggleFullscreen();
    }, [localActions]);

    const handleNavigateSettings = useCallback(() => {
        localActions.navigateTo('/settings');
    }, [localActions]);

    return (
        <>
            <LensViewer
                streamUrl={settings.streamUrl}
                autoPlay={settings.autoPlay}
                enableEffects={settings.enableEffects}
                enableMockProvider={settings.enableMockProvider}
                enableInference={settings.enableInference}
                inferenceBrokerUrl={settings.inferenceBrokerUrl}
                inferenceTopic={settings.inferenceTopic}
                inferenceEffect={settings.inferenceEffect}
                inferenceConfidenceThreshold={settings.inferenceConfidenceThreshold}
                onFullscreen={handleFullscreen}
                onNavigateSettings={handleNavigateSettings}
                controlState={controlState}
            />

            {/* Agent Prompter Overlay */}
            <AgentPrompter
                visible={settings.enableAgentPrompter}
                registerAgentHandler={registerAgentHandler}
                position="bottom"
                maxWidth="70%"
            />
        </>
    );
}

// ============================================
// Settings Page
// ============================================

interface Stream {
    id: string;
    name: string;
    url: string;
    status: 'active' | 'idle' | 'error';
}

const MOCK_STREAMS: Stream[] = [
    { id: 'live.1', name: 'Camera 1 - Entrance', url: '/api/webrtc?src=live.1', status: 'active' },
    { id: 'live.2', name: 'Camera 2 - Parking', url: '/api/webrtc?src=live.2', status: 'active' },
    { id: 'live.3', name: 'Camera 3 - Main Hall', url: '/api/webrtc?src=live.3', status: 'active' },
    { id: 'live.4', name: 'Camera 4 - Office', url: '/api/webrtc?src=live.4', status: 'idle' },
    { id: 'live.5', name: 'Camera 5 - Server Room', url: '/api/webrtc?src=live.5', status: 'error' },
];

/** Reusable toggle component with proper touch support */
function SettingsToggle({
    label,
    description,
    isActive,
    onToggle
}: {
    label: string;
    description: string;
    isActive: boolean;
    onToggle: () => void;
}) {
    const handleClick = useCallback((e: React.MouseEvent | React.TouchEvent) => {
        e.preventDefault();
        e.stopPropagation();
        console.log(`[SettingsToggle] ${label} clicked (current: ${isActive})`);
        try {
            onToggle();
            console.log(`[SettingsToggle] ${label} toggle executed successfully`);
        } catch (error) {
            console.error(`[SettingsToggle] ${label} toggle error:`, error);
        }
    }, [onToggle, label, isActive]);

    // Also handle touch events explicitly for mobile
    const handleTouchEnd = useCallback((e: React.TouchEvent) => {
        e.preventDefault();
        e.stopPropagation();
        console.log(`[SettingsToggle] ${label} touch end (current: ${isActive})`);
        try {
            onToggle();
            console.log(`[SettingsToggle] ${label} toggle executed via touch`);
        } catch (error) {
            console.error(`[SettingsToggle] ${label} toggle error (touch):`, error);
        }
    }, [onToggle, label, isActive]);

    return (
        <button
            type="button"
            className="settings-item settings-item-btn"
            onClick={handleClick}
            onTouchEnd={handleTouchEnd}
            aria-pressed={isActive}
            aria-label={`${label}: ${isActive ? 'enabled' : 'disabled'}`}
        >
            <div className="settings-item-info">
                <div className="settings-item-label">{label}</div>
                <div className="settings-item-description">{description}</div>
            </div>
            <div className={`settings-toggle ${isActive ? 'active' : ''}`} aria-hidden="true" />
        </button>
    );
}

function SettingsPage() {
    console.log('[SettingsPage] Rendered');

    // Zustand store - global state with automatic persistence
    const settings = useSettingsStore((state) => state.settings);
    const setStreamUrl = useSettingsStore((state) => state.setStreamUrl);
    const updateSettings = useSettingsStore((state) => state.updateSettings);
    const resetSettings = useSettingsStore((state) => state.resetSettings);

    const [streams] = useState<Stream[]>(MOCK_STREAMS);
    const { publish, registerHandler, state: controlState, isConnected } = useControl();
    const localActions = useLocalActions();

    // DEBUG: Log current settings on render
    console.log('[SettingsPage] Current settings:', {
        enableControlChannel: settings.enableControlChannel,
        enableInference: settings.enableInference,
        inferenceBrokerUrl: settings.inferenceBrokerUrl,
    });

    // Categorize settings: which ones are remotable vs local-only
    const REMOTE_SETTINGS: (keyof Settings)[] = ['streamUrl', 'enableEffects', 'enableMockProvider'];
    // LOCAL_SETTINGS (for reference): 'enableAgentPrompter', 'autoPlay', 'enableControlChannel', 'controlChannelUrl'

    useEffect(() => {
        const unsubs = [
            // Remotable commands
            registerHandler('set_stream', ({ url }) => {
                setStreamUrl(url);  // ✅ Direct to store
            }),
            registerHandler('set_config', ({ config }) => {
                updateSettings(config);  // ✅ Bulk update to store
            }),

            // Local-only command (optional: allow remote navigation)
            registerHandler('navigate', ({ route }) => {
                localActions.navigateTo(route);
            }),
        ];
        return () => unsubs.forEach(unsub => unsub());
    }, [registerHandler, localActions, setStreamUrl, updateSettings]);

    const handleStreamSelect = (stream: Stream) => {
        // Stream selection is remotable
        publish('set_stream', { url: stream.url });
    };

    const handleToggle = useCallback((key: keyof Settings) => {
        const current = settings[key];
        if (typeof current !== 'boolean') {
            console.warn(`[SettingsPage] Toggle failed - ${key} is not boolean:`, current);
            return;
        }

        const newValue = !current;

        console.log(`[SettingsPage] ====== TOGGLE START ======`);
        console.log(`[SettingsPage] Key: ${key}`);
        console.log(`[SettingsPage] Current value: ${current}`);
        console.log(`[SettingsPage] New value: ${newValue}`);
        console.log(`[SettingsPage] Full settings before:`, settings);

        // Update store (automatically persists to localStorage)
        updateSettings({ [key]: newValue });

        // Verify update immediately
        setTimeout(() => {
            const updatedSettings = useSettingsStore.getState().settings;
            console.log(`[SettingsPage] Settings after update (${key}):`, updatedSettings[key]);
            console.log(`[SettingsPage] Full settings after:`, updatedSettings);
        }, 0);

        // Only publish to MQTT if this is a remotable setting
        if (REMOTE_SETTINGS.includes(key)) {
            console.log(`[SettingsPage] Publishing remotable setting: ${key}`);
            publish('set_config', { config: { [key]: newValue } });
        } else {
            console.log(`[SettingsPage] Local-only setting: ${key}`);
        }

        // Show reload prompt for control channel changes
        if (key === 'enableControlChannel' && newValue) {
            console.log(`[SettingsPage] Control channel enabled - connection will start automatically`);
        }
        if (key === 'enableInference' && newValue) {
            console.log(`[SettingsPage] Inference enabled - provider will start automatically`);
        }

        console.log(`[SettingsPage] ====== TOGGLE END ======`);
    }, [settings, updateSettings, publish, REMOTE_SETTINGS]);

    const handleReset = () => {
        if (!confirm('Reset all settings to defaults? This will reload the page.')) {
            return;
        }
        // Reset store to defaults
        resetSettings();
        // Optionally publish to sync remote state
        publish('set_config', { config: DEFAULT_SETTINGS });
        // Reload to ensure clean state
        setTimeout(() => {
            window.location.reload();
        }, 500);
    };

    const handleClearCache = useCallback(() => {
        if (!confirm('Clear cache and reload? This will fix issues caused by old cached code.')) {
            return;
        }
        console.log('[SettingsPage] Clearing cache and reloading...');

        // Clear localStorage
        try {
            const currentSettings = useSettingsStore.getState().settings;
            console.log('[SettingsPage] Backing up settings:', currentSettings);
            localStorage.clear();
            console.log('[SettingsPage] localStorage cleared');

            // Restore settings with new schema
            useSettingsStore.getState().updateSettings(currentSettings);
            console.log('[SettingsPage] Settings restored');
        } catch (error) {
            console.error('[SettingsPage] Error clearing cache:', error);
        }

        // Hard reload (bypass cache)
        window.location.reload();
    }, []);

    const selectedStreamId = streams.find(s => s.url === settings.streamUrl)?.id;

    return (
        <div className="settings-page">
            <div className="settings-container">
                <header className="settings-header">
                    <h1 className="settings-title">Settings</h1>
                    <p className="settings-subtitle">
                        Configure your Lens experience
                        {isConnected && <span className="settings-connected"> • Connected</span>}
                    </p>
                    <p className="settings-hint" style={{ marginTop: '0.5rem', color: '#3b82f6' }}>
                        Version: {APP_VERSION} • Device: {navigator.userAgent.includes('Mobile') ? 'Mobile' : 'Desktop'}
                    </p>
                </header>

                {/* Control Channel */}
                <section className="settings-section">
                    <h2 className="settings-section-title">Control Channel</h2>
                    <div className="settings-card">
                        <SettingsToggle
                            label="Enable Remote Control"
                            description="Connect to MQTT broker for remote commands"
                            isActive={settings.enableControlChannel}
                            onToggle={() => handleToggle('enableControlChannel')}
                        />
                        <div className="settings-item">
                            <div className="settings-item-info">
                                <div className="settings-item-label">Status</div>
                                <div className="settings-item-description">
                                    {!settings.enableControlChannel ? 'Local mode (disabled)' :
                                     controlState === 'connected' ? 'Connected' :
                                     controlState === 'connecting' ? 'Connecting...' :
                                     controlState === 'reconnecting' ? 'Reconnecting...' :
                                     controlState === 'error' ? 'Connection error' :
                                     'Disconnected'}
                                </div>
                            </div>
                            <div className={`settings-status-dot ${settings.enableControlChannel ? controlState : 'disconnected'}`} />
                        </div>
                    </div>
                    {settings.enableControlChannel && (
                        <div style={{ marginTop: '0.75rem' }}>
                            <input
                                type="text"
                                className="settings-input"
                                value={settings.controlChannelUrl}
                                onChange={e => {
                                    updateSettings({ controlChannelUrl: e.target.value });
                                }}
                                placeholder={`Auto: ${getDefaultMqttUrl()}`}
                            />
                            <p className="settings-hint">
                                Leave empty to auto-detect from hostname (auto: {getDefaultMqttUrl()}). Connection will restart automatically when URL changes.
                            </p>
                        </div>
                    )}
                </section>

                {/* Stream Selection */}
                <section className="settings-section">
                    <h2 className="settings-section-title">Video Source</h2>
                    <div>
                        {streams.map(stream => (
                            <div
                                key={stream.id}
                                className={`stream-card ${selectedStreamId === stream.id ? 'selected' : ''}`}
                                onClick={() => handleStreamSelect(stream)}
                            >
                                <div className="stream-card-preview">📹</div>
                                <div className="stream-card-info">
                                    <div className="stream-card-name">{stream.name}</div>
                                    <div className="stream-card-id">{stream.id}</div>
                                </div>
                                <div className={`stream-card-status ${stream.status}`} />
                            </div>
                        ))}
                    </div>
                    <div style={{ marginTop: '1rem' }}>
                        <input
                            type="text"
                            className="settings-input"
                            value={settings.streamUrl}
                            onChange={e => publish('set_stream', { url: e.target.value })}
                            placeholder="Custom stream URL..."
                        />
                        <p className="settings-hint">Frame dimensions are auto-detected</p>
                    </div>
                </section>

                {/* Visual */}
                <section className="settings-section">
                    <h2 className="settings-section-title">Visual</h2>
                    <div className="settings-card">
                        <SettingsToggle
                            label="Region Effects"
                            description="Grayscale + blur outside regions"
                            isActive={settings.enableEffects}
                            onToggle={() => handleToggle('enableEffects')}
                        />
                    </div>
                </section>

                {/* Agent */}
                <section className="settings-section">
                    <h2 className="settings-section-title">Agent</h2>
                    <div className="settings-card">
                        <SettingsToggle
                            label="Agent Prompter"
                            description="Show AI text overlay on video"
                            isActive={settings.enableAgentPrompter}
                            onToggle={() => handleToggle('enableAgentPrompter')}
                        />
                    </div>
                </section>

                {/* Playback */}
                <section className="settings-section">
                    <h2 className="settings-section-title">Playback</h2>
                    <div className="settings-card">
                        <SettingsToggle
                            label="Auto-Play"
                            description="Start stream automatically"
                            isActive={settings.autoPlay}
                            onToggle={() => handleToggle('autoPlay')}
                        />
                    </div>
                </section>

                {/* Data */}
                <section className="settings-section">
                    <h2 className="settings-section-title">Data</h2>
                    <div className="settings-card">
                        <SettingsToggle
                            label="Mock Provider"
                            description="Animated demo regions"
                            isActive={settings.enableMockProvider}
                            onToggle={() => handleToggle('enableMockProvider')}
                        />
                    </div>
                </section>

                {/* Inference */}
                <section className="settings-section">
                    <h2 className="settings-section-title">Inference</h2>
                    <div className="settings-card">
                        <SettingsToggle
                            label="MQTT Inference Provider"
                            description="Connect to inference server via MQTT"
                            isActive={settings.enableInference}
                            onToggle={() => handleToggle('enableInference')}
                        />
                    </div>
                    {settings.enableInference && (
                        <>
                            <div style={{ marginTop: '0.75rem' }}>
                                <label className="settings-label">Broker URL</label>
                                <input
                                    type="text"
                                    className="settings-input"
                                    value={settings.inferenceBrokerUrl}
                                    onChange={e => updateSettings({ inferenceBrokerUrl: e.target.value })}
                                    placeholder={`Auto: ${getDefaultMqttUrl()}`}
                                />
                                <p className="settings-hint">
                                    Leave empty to auto-detect from hostname (ws://hostname:9001)
                                </p>
                            </div>
                            <div style={{ marginTop: '0.75rem' }}>
                                <label className="settings-label">Topic</label>
                                <input
                                    type="text"
                                    className="settings-input"
                                    value={settings.inferenceTopic}
                                    onChange={e => updateSettings({ inferenceTopic: e.target.value })}
                                    placeholder="inference/predictions"
                                />
                            </div>
                            <div style={{ marginTop: '0.75rem' }}>
                                <label className="settings-label">Effect Mode</label>
                                <div className="settings-effect-buttons">
                                    {(['thermal-attention', 'color-splash', 'blur', 'stroke', 'none'] as InferenceEffectMode[]).map(effect => (
                                        <button
                                            key={effect}
                                            className={`settings-effect-btn ${settings.inferenceEffect === effect ? 'active' : ''}`}
                                            onClick={() => updateSettings({ inferenceEffect: effect })}
                                        >
                                            {effect === 'thermal-attention' ? '🔥 Thermal' :
                                             effect === 'color-splash' ? '🎨 Color Splash' :
                                             effect === 'blur' ? '🔵 Blur' :
                                             effect === 'stroke' ? '✏️ Stroke' :
                                             '⚪ None'}
                                        </button>
                                    ))}
                                </div>
                                <p className="settings-hint">
                                    {settings.inferenceEffect === 'thermal-attention' && '🔥 Smooth thermal glow - hides jitter, color temperature shows freshness (visionOS style)'}
                                    {settings.inferenceEffect === 'color-splash' && 'Grayscale video with color inside detected regions'}
                                    {settings.inferenceEffect === 'blur' && 'Blur inside detected regions (privacy mode)'}
                                    {settings.inferenceEffect === 'stroke' && 'Outline stroke around detected regions'}
                                    {settings.inferenceEffect === 'none' && 'No visual effect, regions used for data only'}
                                </p>
                            </div>
                            <div style={{ marginTop: '0.75rem' }}>
                                <label className="settings-label">
                                    Confidence Threshold: {Math.round(settings.inferenceConfidenceThreshold * 100)}%
                                </label>
                                <input
                                    type="range"
                                    className="settings-slider"
                                    min="0"
                                    max="100"
                                    value={settings.inferenceConfidenceThreshold * 100}
                                    onChange={e => updateSettings({ inferenceConfidenceThreshold: Number(e.target.value) / 100 })}
                                />
                                <p className="settings-hint">
                                    Only show regions with confidence above this threshold
                                </p>
                            </div>
                        </>
                    )}
                </section>

                {/* Reset & Cache */}
                <div style={{ marginTop: '2rem', textAlign: 'center', display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                    <button className="settings-btn" onClick={handleClearCache}>
                        🔄 Clear Cache & Reload
                    </button>
                    <button className="settings-btn" onClick={handleReset}>
                        ↺ Reset to Defaults
                    </button>
                </div>
                <p className="settings-hint" style={{ textAlign: 'center', marginTop: '0.5rem' }}>
                    If toggles don't work, try "Clear Cache & Reload" first
                </p>
            </div>
        </div>
    );
}
