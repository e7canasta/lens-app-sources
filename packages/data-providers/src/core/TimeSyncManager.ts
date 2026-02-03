/**
 * TimeSyncManager
 * Handles synchronization between video timeline and provider timestamps
 */

import type { TimeSyncProtocol, ProviderDataPoint } from './types';
import type { RefObject } from 'react';

export interface TimeSyncConfig {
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
export class TimeSyncManager implements TimeSyncProtocol {
    private videoRef: RefObject<HTMLVideoElement>;
    private maxLatencyMs: number;
    private timeOffset: number;

    constructor(config: TimeSyncConfig) {
        this.videoRef = config.videoRef;
        this.maxLatencyMs = config.maxLatencyMs ?? 500;
        this.timeOffset = config.timeOffset ?? 0;
    }

    /**
     * Get current video time in milliseconds
     */
    getCurrentTime(): number {
        const video = this.videoRef.current;
        if (!video) return 0;

        // Convert video.currentTime (seconds) to milliseconds
        return video.currentTime * 1000;
    }

    /**
     * Map provider timestamp to video timeline
     *
     * For live streams: provider timestamp is usually wall-clock time,
     * so we calculate offset from current time
     *
     * For recorded streams: provider timestamp should match video timeline
     */
    mapToVideoTime(providerTimestamp: number): number {
        // Simple mapping: apply configured offset
        return providerTimestamp - this.timeOffset;
    }

    /**
     * Check if data point is within acceptable latency threshold
     */
    isInSync(dataPoint: ProviderDataPoint, thresholdMs?: number): boolean {
        const threshold = thresholdMs ?? this.maxLatencyMs;
        const videoTime = this.getCurrentTime();
        const dataTime = this.mapToVideoTime(dataPoint.timestamp);

        // Calculate absolute difference
        const latency = Math.abs(videoTime - dataTime);

        return latency <= threshold;
    }

    /**
     * Calculate current latency in milliseconds
     */
    getLatency(dataPoint: ProviderDataPoint): number {
        const videoTime = this.getCurrentTime();
        const dataTime = this.mapToVideoTime(dataPoint.timestamp);

        return Math.abs(videoTime - dataTime);
    }

    /**
     * Update time offset (useful for live stream calibration)
     */
    setTimeOffset(offsetMs: number): void {
        this.timeOffset = offsetMs;
    }

    /**
     * Get current time offset
     */
    getTimeOffset(): number {
        return this.timeOffset;
    }

    /**
     * Update max latency threshold
     */
    setMaxLatency(maxLatencyMs: number): void {
        this.maxLatencyMs = maxLatencyMs;
    }

    /**
     * Get max latency threshold
     */
    getMaxLatency(): number {
        return this.maxLatencyMs;
    }

    /**
     * Auto-calibrate time offset based on data point
     * Assumes dataPoint.timestamp represents "now" in provider's clock
     */
    calibrate(dataPoint: ProviderDataPoint): void {
        const videoTime = this.getCurrentTime();
        const providerTime = dataPoint.timestamp;

        // Calculate offset: how much to subtract from provider time to get video time
        this.timeOffset = providerTime - videoTime;

        console.log(`TimeSyncManager: Calibrated offset to ${this.timeOffset}ms`);
    }
}
