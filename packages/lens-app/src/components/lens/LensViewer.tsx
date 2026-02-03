import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { useWebRTC } from '@webrtc-player/core';
import { RegionEngine, SVGAdapter, CoordinateTransform } from '@webrtc-player/region-primitives';
import type { Region, RegionEffect } from '@webrtc-player/region-primitives';
import { useDataOrchestrator, MockProvider, MqttProvider } from '@webrtc-player/data-providers';
import type { ControlChannelState } from '@webrtc-player/lens-control';
import type { InferenceEffectMode } from '../../stores/useSettingsStore';
import { useDetectionHistoryStore } from '../../stores/useDetectionHistoryStore';
import { DetectionPills } from '../ui/DetectionPills';

export type EffectMode = 'none' | 'grayscale-blur';

/** Build default MQTT URL using current hostname */
function getDefaultMqttUrl(): string {
    const hostname = window.location.hostname || 'localhost';
    const port = 9001; // Mosquitto WebSocket port
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${hostname}:${port}`;
}

export interface LensViewerProps {
    streamUrl?: string;
    autoPlay?: boolean;
    enableEffects?: boolean;
    enableMockProvider?: boolean;
    /** Enable MQTT inference provider */
    enableInference?: boolean;
    /** MQTT broker URL for inference (empty = auto-detect) */
    inferenceBrokerUrl?: string;
    /** MQTT topic for inference predictions */
    inferenceTopic?: string;
    /** Effect mode for inference regions */
    inferenceEffect?: InferenceEffectMode;
    /** Minimum confidence threshold for inference regions */
    inferenceConfidenceThreshold?: number;
    /** Callback when fullscreen button is clicked (publishes command) */
    onFullscreen?: () => void;
    /** Callback when settings button is clicked (publishes command) */
    onNavigateSettings?: () => void;
    /** Control channel state for status display */
    controlState?: ControlChannelState;
}

/**
 * LensViewer - Immersive fullscreen video experience
 * 
 * All actions are handled via callbacks that publish commands.
 * The component itself doesn't execute actions directly.
 */
export function LensViewer({
    streamUrl = '/api/webrtc?src=live.3',
    autoPlay = true,
    enableEffects = true,
    enableMockProvider = true,
    enableInference = false,
    inferenceBrokerUrl = '',
    inferenceTopic = 'inference/predictions',
    inferenceEffect = 'color-splash',
    inferenceConfidenceThreshold: _inferenceConfidenceThreshold = 0.5, // TODO: Use for filtering
    onFullscreen,
    onNavigateSettings,
    controlState,
}: LensViewerProps) {
    console.log('[LensViewer] Render with props:', {
        enableInference,
        inferenceBrokerUrl,
        inferenceTopic,
        inferenceEffect,
        enableMockProvider,
    });
    const [showControls, setShowControls] = useState(false);
    const [frameDimensions, setFrameDimensions] = useState<{ width: number; height: number } | null>(null);
    const [displayDimensions, setDisplayDimensions] = useState({ width: window.innerWidth, height: window.innerHeight });
    const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const adapterRef = useRef<SVGAdapter | null>(null);

    const engineRef = useRef<RegionEngine>(new RegionEngine());
    const engine = engineRef.current;

    // Detection history store
    const addDetections = useDetectionHistoryStore(state => state.addDetections);
    const incrementFrame = useDetectionHistoryStore(state => state.incrementFrame);

    const {
        videoRef,
        containerRef,
        isConnected,
        isPlaying,
        error,
        play,
    } = useWebRTC({
        url: streamUrl,
        autoPlay,
    });

    // CRITICAL FIX: Reduce latency threshold to minimize "ghosting" effect
    // Old value (10000ms = 10 seconds) was way too permissive, accepting stale detections
    // New value: 200ms for live streams = ~6 frames @ 30fps
    // See: ADR-0021 Computer Vision Latency Optimization
    const { orchestrator, registerProvider, unregisterProvider } = useDataOrchestrator(engine, {
        videoRef,
        mergeStrategy: 'priority',
        maxLatencyMs: 200 // 200ms - rejects detections >6 frames old (reduces ghosting)
    });

    // Get display dimensions from container
    const getDisplayDimensions = useCallback(() => {
        const container = containerRef.current;
        if (container) {
            return {
                width: container.clientWidth || window.innerWidth,
                height: container.clientHeight || window.innerHeight
            };
        }
        return { width: window.innerWidth, height: window.innerHeight };
    }, [containerRef]);

    // Update transform and adapter dimensions
    const updateDisplayDimensions = useCallback(() => {
        const dims = getDisplayDimensions();
        setDisplayDimensions(dims);

        if (frameDimensions && adapterRef.current) {
            const transform = new CoordinateTransform({
                frame: frameDimensions,
                display: dims,
                objectFit: 'cover'
            });
            adapterRef.current.setTransform(transform);
            adapterRef.current.setDimensions(dims);
            engine.forceRender();
        }
    }, [frameDimensions, getDisplayDimensions, engine]);

    // Auto-detect video dimensions
    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        const detectDimensions = () => {
            if (video.videoWidth > 0 && video.videoHeight > 0) {
                const newDims = { width: video.videoWidth, height: video.videoHeight };
                setFrameDimensions(prev => {
                    if (prev?.width === newDims.width && prev?.height === newDims.height) return prev;
                    return newDims;
                });
            }
        };

        detectDimensions();
        video.addEventListener('loadedmetadata', detectDimensions);
        video.addEventListener('resize', detectDimensions);

        return () => {
            video.removeEventListener('loadedmetadata', detectDimensions);
            video.removeEventListener('resize', detectDimensions);
        };
    }, [videoRef]);

    // Listen for resize and fullscreen changes
    useEffect(() => {
        const handleResize = () => requestAnimationFrame(() => updateDisplayDimensions());
        const handleFullscreenChange = () => setTimeout(() => updateDisplayDimensions(), 100);

        window.addEventListener('resize', handleResize);
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

        return () => {
            window.removeEventListener('resize', handleResize);
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
            document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
        };
    }, [updateDisplayDimensions]);

    // Register mock provider
    useEffect(() => {
        if (!orchestrator || !enableMockProvider || !frameDimensions) return;

        console.log('[LensViewer] Registering mock provider');

        const mockProvider = new MockProvider({
            id: 'mock-regions',
            name: 'Mock Data',
            priority: 1,
            autoStart: true,
            intervalMs: 100,
            regionCount: 5,
            animate: true,
            frameDimensions,
            videoRef
        });

        registerProvider(mockProvider);

        return () => {
            console.log('[LensViewer] Cleanup: Stopping and unregistering mock provider');
            mockProvider.stop().catch(err => {
                console.error('[LensViewer] Error stopping mock provider:', err);
            });
            unregisterProvider('mock-regions');
        };
    }, [orchestrator, registerProvider, unregisterProvider, videoRef, enableMockProvider, frameDimensions]);

    // Compute resolved MQTT broker URL
    const resolvedBrokerUrl = useMemo(() => {
        const url = inferenceBrokerUrl || getDefaultMqttUrl();
        console.log('[LensViewer] Resolved broker URL:', url, 'from input:', inferenceBrokerUrl);
        return url;
    }, [inferenceBrokerUrl]);

    // Register MQTT inference provider
    useEffect(() => {
        if (!orchestrator) return;

        // Always cleanup any existing provider first
        console.log(`[LensViewer] MQTT inference effect triggered - enabled: ${enableInference}`);

        if (!enableInference) {
            console.log('[LensViewer] MQTT inference disabled - skipping provider registration');
            return;
        }

        console.log(`[LensViewer] Registering MQTT inference provider: ${resolvedBrokerUrl}, topic: ${inferenceTopic}`);

        const mqttProvider = new MqttProvider({
            id: 'mqtt-inference',
            name: 'MQTT Inference',
            priority: 10, // Higher than mock (1)
            autoStart: true,
            brokerUrl: resolvedBrokerUrl,
            topic: inferenceTopic,
            // LATENCY OPTIMIZATION: Remove throttling to minimize delay
            // Inference server typically sends at 5-15fps, throttling to 30fps adds no value
            // Only adds up to 33ms of artificial latency
            // See: ADR-0021
            throttleMs: 0, // No throttling - let inference rate dictate update rate
            retry: {
                enabled: true,
                maxAttempts: 5,
                backoffMs: 1000,
            },
        });

        console.log('[LensViewer] Provider created, calling registerProvider...');
        registerProvider(mqttProvider);
        console.log('[LensViewer] Provider registered successfully');

        return () => {
            console.log('[LensViewer] Cleanup: Stopping and unregistering MQTT inference provider');
            mqttProvider.stop().catch(err => {
                console.error('[LensViewer] Error stopping provider:', err);
            });
            // CRITICAL: Also unregister the provider to clean it up from orchestrator
            unregisterProvider('mqtt-inference');
            console.log('[LensViewer] Provider unregistered successfully');
        };
    }, [orchestrator, registerProvider, unregisterProvider, enableInference, resolvedBrokerUrl, inferenceTopic]);

    // Compute the active effect mode (inference takes precedence when enabled)
    const activeEffectMode = useMemo((): InferenceEffectMode | 'default' => {
        if (enableInference && inferenceEffect !== 'none') {
            return inferenceEffect;
        }
        if (enableEffects) {
            return 'default';
        }
        return 'none';
    }, [enableInference, inferenceEffect, enableEffects]);

    // Setup effects based on active mode
    useEffect(() => {
        if (!engine || !frameDimensions) return;

        // Remove demo ROI if inference is enabled (real regions come from provider)
        if (enableInference) {
            engine.remove('demo-roi-center');
        }

        switch (activeEffectMode) {
            case 'thermal-attention':
                // Thermal vision style - smooth glow + grayscale background
                // See: THERMAL-ATTENTION-DESIGN.md
                engine.setEffects([
                    {
                        // Grayscale background (cold, anonymous)
                        type: 'blur',
                        blurRadius: 2,
                        inverse: true,
                        grayscale: true,
                        grayscaleInverse: true,  // Color inside regions
                    },
                    {
                        // Thermal glow on regions (heat map of attention)
                        type: 'thermal-glow',
                        thermalBlurRadius: 25,
                        thermalFalloff: 0.8,
                        thermalColorScheme: 'thermal',  // Red-hot → blue-cold
                        thermalPulse: true,  // Subtle breathing (enabled by default)
                    }
                ]);
                break;

            case 'color-splash':
                // Grayscale outside, color inside regions
                engine.setEffects([{
                    type: 'blur',
                    blurRadius: 0, // No blur, just grayscale
                    inverse: true,
                    grayscale: true,
                    grayscaleInverse: true, // Color INSIDE regions
                }]);
                break;

            case 'blur':
                // Blur inside regions (privacy mode) with glass effect
                engine.setEffects([{
                    type: 'blur',
                    blurRadius: 15,
                    inverse: false, // Blur INSIDE regions
                    grayscale: true, // Add grayscale for enhanced privacy
                }]);
                break;

            case 'stroke':
                // Just stroke/highlight around regions
                engine.setEffects([{
                    type: 'stroke',
                    color: 'rgba(59, 130, 246, 0.8)',
                    strokeWidth: 2,
                }]);
                break;

            case 'default':
                // Original demo effect: grayscale + blur outside
                engine.setEffects([{
                    type: 'blur',
                    blurRadius: 8,
                    inverse: true,
                    grayscale: true,
                    grayscaleInverse: true,
                }]);

                // Add demo ROI only if mock provider is not providing regions
                if (!enableMockProvider && !enableInference) {
                    const rectWidth = frameDimensions.width / 5;
                    const rectHeight = frameDimensions.height * 0.8;
                    engine.add({
                        id: 'demo-roi-center',
                        type: 'rect',
                        bounds: {
                            x: (frameDimensions.width - rectWidth) / 2,
                            y: (frameDimensions.height - rectHeight) / 2,
                            width: rectWidth,
                            height: rectHeight
                        },
                        metadata: { fixed: true }
                    });
                }
                break;

            case 'none':
            default:
                engine.setEffects([]);
                engine.remove('demo-roi-center');
                break;
        }
    }, [engine, activeEffectMode, frameDimensions, enableMockProvider, enableInference]);

    // Mount SVG adapter
    useEffect(() => {
        if (!containerRef.current || !frameDimensions || !enableEffects) {
            if (adapterRef.current) {
                adapterRef.current.unmount();
                adapterRef.current = null;
            }
            return;
        }

        const adapter = new SVGAdapter();
        adapter.mount(containerRef.current);
        adapterRef.current = adapter;

        const dims = getDisplayDimensions();
        const transform = new CoordinateTransform({
            frame: frameDimensions,
            display: dims,
            objectFit: 'cover'
        });
        adapter.setTransform(transform);
        adapter.setDimensions(dims);

        const unsubscribe = engine.on('render', (_event, data) => {
            const renderData = data as { regions: Region[]; effects: RegionEffect[] };
            adapter.render(renderData.regions, renderData.effects);
        });

        engine.forceRender();

        return () => {
            unsubscribe();
            adapter.unmount();
            adapterRef.current = null;
        };
    }, [engine, containerRef, frameDimensions, enableEffects, getDisplayDimensions]);

    // Detection history tracking - listen to engine render events
    useEffect(() => {
        if (!engine) return;

        const unsubscribe = engine.on('render', (_event, data) => {
            const renderData = data as { regions: Region[] };
            const regions = renderData.regions ?? [];

            // Debug: log ALL regions to see what metadata they have
            if (regions.length > 0) {
                regions.forEach(r => {
                    console.log('[LensViewer] Region metadata:', {
                        id: r.id,
                        hasMetadata: !!r.metadata,
                        metadataKeys: r.metadata ? Object.keys(r.metadata) : [],
                        semanticClass: r.metadata?.semanticClass,
                        classId: r.metadata?.classId,
                    });
                    if (r.metadata) {
                        console.log('[LensViewer] Metadata entries:', 
                            Object.entries(r.metadata).map(([key, value]) => ({ key, value, type: typeof value }))
                        );
                    }
                });
            }

            // Add detections to history store
            if (regions.length > 0) {
                addDetections(regions);
            }

            // Increment frame counter
            incrementFrame();
        });

        return unsubscribe;
    }, [engine, addDetections, incrementFrame]);

    // Auto-hide controls
    const scheduleHide = useCallback(() => {
        if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
        hideTimeoutRef.current = setTimeout(() => setShowControls(false), 3000);
    }, []);

    const handleInteraction = useCallback(() => {
        setShowControls(true);
        scheduleHide();
    }, [scheduleHide]);

    useEffect(() => {
        return () => {
            if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
        };
    }, []);

    const isLive = isPlaying && isConnected;
    const hasError = !!error;

    return (
        <div
            ref={containerRef}
            className="lens-immersive"
            onClick={handleInteraction}
            onTouchStart={handleInteraction}
        >
            <video
                ref={videoRef}
                className="lens-video"
                playsInline
                muted
                autoPlay
            />

            {/* Live indicator with control status */}
            {isLive && !showControls && (
                <div className="lens-live-indicator">
                    <span className="lens-live-dot" />
                    {controlState === 'connected' && (
                        <span className="lens-control-dot" />
                    )}
                </div>
            )}

            {/* Debug info */}
            {enableEffects && frameDimensions && (
                <div className="lens-debug">
                    {frameDimensions.width}x{frameDimensions.height} → {displayDimensions.width}x{displayDimensions.height}
                </div>
            )}

            {/* Detection pills widget - always visible for UX */}
            <DetectionPills
                position="top-left"
                showClassIds={false}
                visible={true}
            />

            {/* Error state */}
            {hasError && (
                <div className="lens-error-overlay">
                    <div className="lens-error-content">
                        <span className="lens-error-icon">⚠</span>
                        <p className="lens-error-text">{error}</p>
                        <button className="lens-retry-btn" onClick={() => play()}>
                            Retry
                        </button>
                    </div>
                </div>
            )}

            {/* Controls overlay */}
            <div className={`lens-controls-overlay ${showControls ? 'visible' : ''}`}>
                {/* Settings button - publishes navigate command */}
                <button className="lens-settings-btn" onClick={onNavigateSettings}>
                    <span>⚙</span>
                </button>

                {/* Fullscreen button - publishes fullscreen command */}
                <button className="lens-fullscreen-btn" onClick={onFullscreen}>
                    ⛶
                </button>

                {/* Action bar - empty for now */}
                <div className="lens-action-bar">
                    {/* Future actions will publish commands */}
                </div>
            </div>
        </div>
    );
}

export default LensViewer;
