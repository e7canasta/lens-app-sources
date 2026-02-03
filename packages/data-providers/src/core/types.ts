/**
 * Core types for data providers system
 */

/**
 * Time-synchronized data point from provider
 */
export interface ProviderDataPoint {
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
 * Provider lifecycle states
 */
export type ProviderState =
    | 'idle'         // Not started
    | 'connecting'   // Establishing connection
    | 'active'       // Running and providing data
    | 'paused'       // Temporarily paused
    | 'error'        // Error state
    | 'disposed';    // Cleaned up

/**
 * Provider event types
 */
export type ProviderEvent =
    | 'state-change'      // Provider state changed
    | 'data'              // New data received
    | 'error'             // Error occurred
    | 'reconnecting';     // Attempting reconnection

/**
 * Provider event payloads (type-safe event data)
 */
export interface ProviderEventPayload {
    'state-change': { state: ProviderState; previousState: ProviderState };
    'data': ProviderDataPoint;
    'error': Error;
    'reconnecting': { attempt: number; maxAttempts: number };
}

/**
 * Retry configuration for providers
 */
export interface RetryConfig {
    /** Enable automatic retry on failure */
    enabled: boolean;

    /** Maximum number of retry attempts */
    maxAttempts: number;

    /** Initial backoff delay in milliseconds */
    backoffMs: number;
}

/**
 * Provider configuration (base)
 */
export interface ProviderConfig {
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
 * Time synchronization protocol
 */
export interface TimeSyncProtocol {
    /** Get current video time in milliseconds */
    getCurrentTime(): number;

    /** Map provider timestamp to video timeline */
    mapToVideoTime(providerTimestamp: number): number;

    /** Check if data point is within acceptable latency threshold */
    isInSync(dataPoint: ProviderDataPoint, thresholdMs?: number): boolean;
}

/**
 * Provider merge strategy for handling conflicts
 */
export type MergeStrategy =
    | 'priority'     // Use highest priority provider
    | 'latest'       // Use most recent data
    | 'aggregate';   // Combine all data
