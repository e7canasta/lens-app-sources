import { Bounds } from '@webrtc-player/region-primitives';
import { IClientOptions } from 'mqtt';
import { Point } from '@webrtc-player/region-primitives';
import { RefObject } from 'react';
import { Region } from '@webrtc-player/region-primitives';
import { RegionEngine } from '@webrtc-player/region-primitives';

/**
 * DataOrchestrator coordinates providers and feeds RegionEngine
 */
export declare class DataOrchestrator {
    private providers;
    private adapter;
    private timeSync;
    private regionEngine;
    private config;
    private regionsByProvider;
    private unsubscribers;
    private calibrated;
    private lastCalibrationTime;
    private readonly RECALIBRATION_INTERVAL_MS;
    private lastWarningTime;
    private readonly WARNING_THROTTLE_MS;
    constructor(regionEngine: RegionEngine, config: OrchestratorConfig);
    /**
     * Provider Registry
     */
    registerProvider(provider: Provider): void;
    unregisterProvider(providerId: string): void;
    getProvider(providerId: string): Provider | undefined;
    getAllProviders(): Provider[];
    /**
     * Lifecycle Control
     */
    startAll(): Promise<void>;
    stopAll(): Promise<void>;
    pauseAll(): Promise<void>;
    dispose(): Promise<void>;
    /**
     * Data Handling
     */
    private handleProviderData;
    private removeProviderRegions;
    /**
     * Utility Methods
     */
    getActiveProvidersCount(): number;
    getRegionCount(): number;
}

/**
 * Provider merge strategy for handling conflicts
 */
export declare type MergeStrategy = 'priority' | 'latest' | 'aggregate';

/**
 * MockProvider generates animated mock regions for testing
 */
export declare class MockProvider extends Provider<MockProviderConfig> {
    private intervalId;
    private frameCount;
    private startTime;
    start(): Promise<void>;
    stop(): Promise<void>;
    pause(): Promise<void>;
    resume(): Promise<void>;
    /**
     * Generate mock regions
     */
    private generateRegions;
    /**
     * Get color for region based on index
     */
    private getColor;
}

export declare interface MockProviderConfig extends ProviderConfig {
    /** Interval between data emissions in milliseconds (default: 100ms = 10Hz) */
    intervalMs?: number;
    /** Number of regions to generate (default: 3) */
    regionCount?: number;
    /** Whether regions should animate (default: true) */
    animate?: boolean;
    /** Frame dimensions for generating coordinates (default: 1920x1080) */
    frameDimensions?: {
        width: number;
        height: number;
    };
    /** Optional video element reference for perfect time sync */
    videoRef?: RefObject<HTMLVideoElement>;
}

/**
 * MqttProvider receives real-time inference predictions via MQTT WebSocket
 */
export declare class MqttProvider extends Provider<MqttProviderConfig> {
    private client;
    private adapter;
    private lastEmitTime;
    private messageCount;
    constructor(config: MqttProviderConfig);
    start(): Promise<void>;
    stop(): Promise<void>;
    pause(): Promise<void>;
    resume(): Promise<void>;
    /**
     * MQTT Connection
     */
    private connect;
    private subscribe;
    private disconnect;
    /**
     * Message Handling
     */
    private handleMessage;
    /**
     * Calculate average confidence across all predictions
     */
    private calculateAverageConfidence;
    /**
     * Get message count for stats
     */
    getMessageCount(): number;
}

export declare interface MqttProviderConfig extends ProviderConfig {
    /** MQTT broker URL (WebSocket), e.g., 'ws://localhost:9001' */
    brokerUrl: string;
    /** MQTT topic to subscribe to (default: 'inference/predictions') */
    topic?: string;
    /** MQTT QoS level (default: 0) */
    qos?: 0 | 1 | 2;
    /** Throttle data emissions to max frequency (default: 33ms = 30fps) */
    throttleMs?: number;
    /** MQTT client options (username, password, etc.) */
    mqttOptions?: Partial<IClientOptions>;
}

export declare interface OrchestratorConfig {
    /** Merge strategy when multiple providers emit data for same region */
    mergeStrategy?: MergeStrategy;
    /** Time synchronization manager */
    timeSyncManager: TimeSyncManager;
    /** Maximum latency tolerance in milliseconds */
    maxLatencyMs?: number;
}

export declare abstract class Provider<TConfig extends ProviderConfig = ProviderConfig> {
    protected config: TConfig;
    protected state: ProviderState;
    protected eventHandlers: Map<ProviderEvent, Set<Function>>;
    constructor(config: TConfig);
    /**
     * Lifecycle Methods (must be implemented by subclasses)
     */
    /** Start the provider (establish connections, begin streaming) */
    abstract start(): Promise<void>;
    /** Stop the provider (close connections, cleanup) */
    abstract stop(): Promise<void>;
    /** Pause data streaming (maintain connection) */
    abstract pause(): Promise<void>;
    /** Resume data streaming */
    abstract resume(): Promise<void>;
    /**
     * State Management
     */
    getState(): ProviderState;
    getConfig(): TConfig;
    protected setState(newState: ProviderState): void;
    /**
     * Event System
     */
    on<E extends ProviderEvent>(event: E, handler: (payload: ProviderEventPayload[E]) => void): () => void;
    protected emit<E extends ProviderEvent>(event: E, payload: ProviderEventPayload[E]): void;
    /**
     * Error Handling & Reconnection
     */
    protected handleError(error: Error): Promise<void>;
    private attemptReconnect;
    /**
     * Cleanup
     */
    dispose(): Promise<void>;
}

/**
 * Provider configuration (base)
 */
export declare interface ProviderConfig {
    /** Unique identifier for this provider instance */
    id: string;
    /** Human-readable name */
    name: string;
    /** Priority for merge strategy (higher = wins conflicts) */
    priority?: number;
    /** Whether to auto-start on mount */
    autoStart?: boolean;
    /** Retry configuration */
    retry?: RetryConfig;
}

/**
 * Core types for data providers system
 */
/**
 * Time-synchronized data point from provider
 */
export declare interface ProviderDataPoint {
    /** Provider-assigned unique ID for this data point */
    id: string;
    /** Timestamp in video timeline (milliseconds) */
    timestamp: number;
    /** Optional confidence score (0-1) */
    confidence?: number;
    /** Raw data payload (provider-specific) */
    data: unknown;
}

/**
 * Provider event types
 */
export declare type ProviderEvent = 'state-change' | 'data' | 'error' | 'reconnecting';

/**
 * Provider event payloads (type-safe event data)
 */
export declare interface ProviderEventPayload {
    'state-change': {
        state: ProviderState;
        previousState: ProviderState;
    };
    'data': ProviderDataPoint;
    'error': Error;
    'reconnecting': {
        attempt: number;
        maxAttempts: number;
    };
}

/**
 * Generic region data format that providers can send
 */
export declare interface ProviderRegionData {
    id: string;
    type: 'rect' | 'circle' | 'polygon';
    bounds?: Bounds;
    center?: Point;
    radius?: number;
    points?: Point[];
    label?: string;
    confidence?: number;
    color?: string;
    metadata?: Record<string, unknown>;
}

/**
 * Provider lifecycle states
 */
export declare type ProviderState = 'idle' | 'connecting' | 'active' | 'paused' | 'error' | 'disposed';

/**
 * RegionDataAdapter transforms and validates provider data
 */
export declare class RegionDataAdapter {
    /**
     * Transform provider data point into Region array
     */
    transform(dataPoint: ProviderDataPoint): Region[];
    /**
     * Extract regions array from provider data
     */
    private extractRegionsData;
    /**
     * Transform single region data into Region object
     */
    private transformRegion;
    /**
     * Validate region data structure
     */
    private validateRegionData;
    /**
     * Validate Point structure
     */
    private isValidPoint;
    /**
     * Validate Bounds structure
     */
    private isValidBounds;
}

/**
 * Retry configuration for providers
 */
export declare interface RetryConfig {
    /** Enable automatic retry on failure */
    enabled: boolean;
    /** Maximum number of retry attempts */
    maxAttempts: number;
    /** Initial backoff delay in milliseconds */
    backoffMs: number;
}

/**
 * RoboflowAdapter transforms Roboflow prediction payloads to ProviderRegionData
 */
export declare class RoboflowAdapter {
    /**
     * Transform Roboflow prediction payload to array of ProviderRegionData
     */
    transform(payload: RoboflowPredictionPayload): ProviderRegionData[];
    /**
     * Transform a single Roboflow prediction to ProviderRegionData
     */
    private transformPrediction;
    /**
     * Filter predictions by class
     */
    filterByClass(payload: RoboflowPredictionPayload, classes: string[]): RoboflowPredictionPayload;
    /**
     * Filter predictions by confidence threshold
     */
    filterByConfidence(payload: RoboflowPredictionPayload, minConfidence: number): RoboflowPredictionPayload;
}

/**
 * Image info from Roboflow payload
 */
export declare interface RoboflowImageInfo {
    width: number;
    height: number;
}

/**
 * Inference metadata from Roboflow payload
 */
export declare interface RoboflowInferenceMetadata {
    source_id: number;
    frame_id: number;
    frame_decoding_time: string;
    emission_time: string;
}

/**
 * Point in Roboflow format
 */
export declare interface RoboflowPoint {
    x: number;
    y: number;
}

/**
 * Single prediction from Roboflow inference
 */
export declare interface RoboflowPrediction {
    /** Center X of bounding box */
    x: number;
    /** Center Y of bounding box */
    y: number;
    /** Bounding box width */
    width: number;
    /** Bounding box height */
    height: number;
    /** Detection class name (Roboflow uses 'class') */
    class?: string;
    /** Detection class name (alternative field name) */
    class_name?: string;
    /** Class ID */
    class_id: number;
    /** Detection confidence (0-1) */
    confidence: number;
    /** Classification confidence */
    class_confidence?: number;
    /** Segmentation polygon points (if instance segmentation) */
    points?: RoboflowPoint[];
    /** Unique detection ID */
    detection_id?: string;
    /** Tracker ID (if tracking enabled) */
    tracker_id?: number;
    /** Parent ID (for cascaded models) */
    parent_id?: string;
}

/**
 * Complete prediction payload from Roboflow inference via MQTT
 */
export declare interface RoboflowPredictionPayload {
    predictions: RoboflowPrediction[];
    image?: RoboflowImageInfo;
    inference_metadata?: RoboflowInferenceMetadata;
    time?: number;
    inference_id?: string;
    frame_id?: number;
    /** Class names mapping (class_id -> class_name) - common in Roboflow payloads */
    class_names?: string[];
    /** Alternative class names mapping */
    classes?: string[];
}

/**
 * Semantic metadata attached to regions
 * Extends Record<string, unknown> to be compatible with ProviderRegionData.metadata
 */
export declare interface SemanticRegionMetadata extends Record<string, unknown> {
    /** Original class from inference */
    semanticClass: string;
    /** Semantic layer type */
    semanticLayer: 'inference' | 'roi' | 'mark';
    /** Tracker ID if available */
    trackerId?: number;
    /** Class ID from model */
    classId?: number;
    /** Frame ID from inference */
    frameId?: number;
    /** Source ID from inference */
    sourceId?: number;
    /** Original detection ID */
    detectionId?: string;
    /** Inference emission time */
    inferenceTime?: string;
    /** Original confidence */
    confidence?: number;
}

export declare interface TimeSyncConfig {
    /** Reference to video element */
    videoRef: RefObject<HTMLVideoElement>;
    /** Maximum acceptable latency in milliseconds (default: 500ms) */
    maxLatencyMs?: number;
    /** Time offset between provider clock and video clock in milliseconds */
    timeOffset?: number;
}

/**
 * TimeSyncManager synchronizes provider data with video playback
 */
export declare class TimeSyncManager implements TimeSyncProtocol {
    private videoRef;
    private maxLatencyMs;
    private timeOffset;
    constructor(config: TimeSyncConfig);
    /**
     * Get current video time in milliseconds
     */
    getCurrentTime(): number;
    /**
     * Map provider timestamp to video timeline
     *
     * For live streams: provider timestamp is usually wall-clock time,
     * so we calculate offset from current time
     *
     * For recorded streams: provider timestamp should match video timeline
     */
    mapToVideoTime(providerTimestamp: number): number;
    /**
     * Check if data point is within acceptable latency threshold
     */
    isInSync(dataPoint: ProviderDataPoint, thresholdMs?: number): boolean;
    /**
     * Calculate current latency in milliseconds
     */
    getLatency(dataPoint: ProviderDataPoint): number;
    /**
     * Update time offset (useful for live stream calibration)
     */
    setTimeOffset(offsetMs: number): void;
    /**
     * Get current time offset
     */
    getTimeOffset(): number;
    /**
     * Update max latency threshold
     */
    setMaxLatency(maxLatencyMs: number): void;
    /**
     * Get max latency threshold
     */
    getMaxLatency(): number;
    /**
     * Auto-calibrate time offset based on data point
     * Assumes dataPoint.timestamp represents "now" in provider's clock
     */
    calibrate(dataPoint: ProviderDataPoint): void;
}

/**
 * Time synchronization protocol
 */
export declare interface TimeSyncProtocol {
    /** Get current video time in milliseconds */
    getCurrentTime(): number;
    /** Map provider timestamp to video timeline */
    mapToVideoTime(providerTimestamp: number): number;
    /** Check if data point is within acceptable latency threshold */
    isInSync(dataPoint: ProviderDataPoint, thresholdMs?: number): boolean;
}

/**
 * useDataOrchestrator hook
 * Sets up data provider orchestration for a RegionEngine
 */
export declare function useDataOrchestrator(engine: RegionEngine, config: UseDataOrchestratorConfig): UseDataOrchestratorReturn;

export declare interface UseDataOrchestratorConfig {
    /** Reference to video element for time synchronization */
    videoRef: RefObject<HTMLVideoElement>;
    /** Merge strategy when multiple providers emit data */
    mergeStrategy?: MergeStrategy;
    /** Maximum acceptable latency in milliseconds */
    maxLatencyMs?: number;
    /** Time offset between provider and video clock (ms) */
    timeOffset?: number;
}

export declare interface UseDataOrchestratorReturn {
    /** DataOrchestrator instance */
    orchestrator: DataOrchestrator | null;
    /** All registered providers */
    providers: Provider[];
    /** Register a provider */
    registerProvider: (provider: Provider) => void;
    /** Unregister a provider by ID */
    unregisterProvider: (providerId: string) => void;
    /** Get provider by ID */
    getProvider: (providerId: string) => Provider | undefined;
    /** TimeSyncManager instance */
    timeSyncManager: TimeSyncManager | null;
    /** Number of active providers */
    activeProvidersCount: number;
    /** Number of regions currently rendered */
    regionCount: number;
}

/**
 * WebSocketProvider receives real-time region data via WebSocket
 */
export declare class WebSocketProvider extends Provider<WebSocketProviderConfig> {
    private ws;
    private heartbeatIntervalId;
    private lastEmitTime;
    private reconnectAttempts;
    start(): Promise<void>;
    stop(): Promise<void>;
    pause(): Promise<void>;
    resume(): Promise<void>;
    /**
     * WebSocket Connection
     */
    private connect;
    private disconnect;
    /**
     * Message Handling
     */
    private handleMessage;
    /**
     * Sending Messages
     */
    private send;
    /**
     * Heartbeat
     */
    private startHeartbeat;
    /**
     * Override error handler to track reconnection attempts
     */
    protected handleError(error: Error): Promise<void>;
}

export declare interface WebSocketProviderConfig extends ProviderConfig {
    /** WebSocket server URL */
    url: string;
    /** WebSocket protocols (optional) */
    protocols?: string | string[];
    /** Authentication token (sent as header if supported, or in first message) */
    authToken?: string;
    /** Heartbeat/ping interval in milliseconds (default: 30000 = 30s) */
    heartbeatMs?: number;
    /** Throttle data emissions to max frequency (default: 33ms = 30fps) */
    throttleMs?: number;
}

export { }
