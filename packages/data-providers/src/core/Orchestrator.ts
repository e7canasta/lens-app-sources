/**
 * DataOrchestrator
 * Manages provider lifecycle and coordinates data flow to RegionEngine
 */

import type { RegionEngine } from '@webrtc-player/region-primitives';
import type { MergeStrategy, ProviderDataPoint } from './types';
import { Provider } from './Provider';
import { RegionDataAdapter } from './RegionDataAdapter';
import { TimeSyncManager } from './TimeSyncManager';

export interface OrchestratorConfig {
    /** Merge strategy when multiple providers emit data for same region */
    mergeStrategy?: MergeStrategy;

    /** Time synchronization manager */
    timeSyncManager: TimeSyncManager;

    /** Maximum latency tolerance in milliseconds */
    maxLatencyMs?: number;
}

/**
 * DataOrchestrator coordinates providers and feeds RegionEngine
 */
export class DataOrchestrator {
    private providers = new Map<string, Provider>();
    private adapter: RegionDataAdapter;
    private timeSync: TimeSyncManager;
    private regionEngine: RegionEngine;
    private config: OrchestratorConfig;
    private regionsByProvider = new Map<string, Set<string>>(); // provider id -> region ids
    private unsubscribers = new Map<string, (() => void)[]>();
    private calibrated = false; // Track if time sync has been calibrated
    private lastCalibrationTime = 0; // Track last calibration timestamp
    private readonly RECALIBRATION_INTERVAL_MS = 10000; // Recalibrate every 10 seconds
    private lastWarningTime = new Map<string, number>(); // provider id -> last warning timestamp
    private readonly WARNING_THROTTLE_MS = 5000; // Only show warning every 5 seconds per provider

    constructor(
        regionEngine: RegionEngine,
        config: OrchestratorConfig
    ) {
        this.regionEngine = regionEngine;
        this.config = config;
        this.timeSync = config.timeSyncManager;
        this.adapter = new RegionDataAdapter();
    }

    /**
     * Provider Registry
     */

    registerProvider(provider: Provider): void {
        const providerId = provider.getConfig().id;

        if (this.providers.has(providerId)) {
            console.warn(`Provider ${providerId} already registered`);
            return;
        }

        this.providers.set(providerId, provider);
        this.regionsByProvider.set(providerId, new Set());

        // Subscribe to provider events
        const unsubs: (() => void)[] = [];

        unsubs.push(
            provider.on('data', (dataPoint) => {
                this.handleProviderData(providerId, dataPoint);
            })
        );

        unsubs.push(
            provider.on('error', (error) => {
                console.error(`Provider ${providerId} error:`, error);
            })
        );

        unsubs.push(
            provider.on('state-change', ({ state }) => {
                console.log(`Provider ${providerId} state changed to:`, state);

                // Clean up regions when provider stops
                if (state === 'idle' || state === 'error' || state === 'disposed') {
                    this.removeProviderRegions(providerId);
                }
            })
        );

        this.unsubscribers.set(providerId, unsubs);

        // Auto-start if configured
        if (provider.getConfig().autoStart) {
            provider.start().catch(error => {
                console.error(`Failed to auto-start provider ${providerId}:`, error);
            });
        }
    }

    unregisterProvider(providerId: string): void {
        const provider = this.providers.get(providerId);
        if (!provider) return;

        // Unsubscribe from events
        const unsubs = this.unsubscribers.get(providerId);
        if (unsubs) {
            unsubs.forEach(unsub => unsub());
            this.unsubscribers.delete(providerId);
        }

        // Remove provider's regions from engine
        this.removeProviderRegions(providerId);

        // Stop and dispose provider
        provider.dispose().catch(error => {
            console.error(`Error disposing provider ${providerId}:`, error);
        });

        this.providers.delete(providerId);
        this.regionsByProvider.delete(providerId);
    }

    getProvider(providerId: string): Provider | undefined {
        return this.providers.get(providerId);
    }

    getAllProviders(): Provider[] {
        return Array.from(this.providers.values());
    }

    /**
     * Lifecycle Control
     */

    async startAll(): Promise<void> {
        const promises = Array.from(this.providers.values()).map(provider =>
            provider.start().catch(error => {
                console.error(`Failed to start provider ${provider.getConfig().id}:`, error);
            })
        );

        await Promise.all(promises);
    }

    async stopAll(): Promise<void> {
        const promises = Array.from(this.providers.values()).map(provider =>
            provider.stop().catch(error => {
                console.error(`Failed to stop provider ${provider.getConfig().id}:`, error);
            })
        );

        await Promise.all(promises);

        // Clear all regions
        this.regionEngine.clear();
        this.regionsByProvider.forEach(set => set.clear());
    }

    async pauseAll(): Promise<void> {
        const promises = Array.from(this.providers.values()).map(provider =>
            provider.pause().catch(error => {
                console.error(`Failed to pause provider ${provider.getConfig().id}:`, error);
            })
        );

        await Promise.all(promises);
    }

    async dispose(): Promise<void> {
        // Unregister all providers
        const providerIds = Array.from(this.providers.keys());
        for (const providerId of providerIds) {
            this.unregisterProvider(providerId);
        }
    }

    /**
     * Data Handling
     */

    private handleProviderData(providerId: string, dataPoint: ProviderDataPoint): void {
        const now = Date.now();

        // Auto-calibrate time sync on first data point or periodically
        const needsCalibration = !this.calibrated || (now - this.lastCalibrationTime) > this.RECALIBRATION_INTERVAL_MS;

        if (needsCalibration) {
            const isInitial = !this.calibrated;
            this.timeSync.calibrate(dataPoint);
            this.calibrated = true;
            this.lastCalibrationTime = now;

            if (isInitial) {
                console.log(`DataOrchestrator: Initial calibration with data from ${providerId}`);
            }
        }

        // Check time synchronization
        // CRITICAL: Strict time sync to prevent "ghosting" effect
        // See ADR-0021: Computer Vision Latency Optimization
        if (!this.timeSync.isInSync(dataPoint, this.config.maxLatencyMs)) {
            const latency = this.timeSync.getLatency(dataPoint);
            const now = Date.now();
            const lastWarning = this.lastWarningTime.get(providerId) || 0;

            // Throttle warnings to avoid console spam (especially on tablets)
            if (now - lastWarning > this.WARNING_THROTTLE_MS) {
                console.warn(
                    `[LATENCY] Provider ${providerId} data REJECTED (${latency.toFixed(0)}ms > ${this.config.maxLatencyMs}ms) - video: ${this.timeSync.getCurrentTime().toFixed(0)}ms, data: ${dataPoint.timestamp.toFixed(0)}ms`
                );
                this.lastWarningTime.set(providerId, now);
            }

            // REJECT stale data immediately - no lenient threshold
            // This prevents "ghosting" where old detections are rendered on current frames
            return;
        } else {
            // Log latency for monitoring (only when in-sync)
            const latency = this.timeSync.getLatency(dataPoint);
            if (latency > 100) {
                // Log detections with >100ms latency for debugging
                console.log(`[LATENCY] Provider ${providerId}: ${latency.toFixed(0)}ms (within threshold)`);
            }
        }

        // Transform provider data to regions
        const regions = this.adapter.transform(dataPoint);

        if (regions.length === 0) {
            return;
        }

        // Track which regions belong to this provider
        const providerRegionIds = this.regionsByProvider.get(providerId);
        if (!providerRegionIds) return;

        // Remove old regions from this provider
        providerRegionIds.forEach(regionId => {
            this.regionEngine.remove(regionId);
        });
        providerRegionIds.clear();

        // Add new regions
        for (const region of regions) {
            this.regionEngine.add(region);
            providerRegionIds.add(region.id);
        }
    }

    private removeProviderRegions(providerId: string): void {
        const regionIds = this.regionsByProvider.get(providerId);
        if (!regionIds) return;

        regionIds.forEach(regionId => {
            this.regionEngine.remove(regionId);
        });

        regionIds.clear();
    }

    /**
     * Utility Methods
     */

    getActiveProvidersCount(): number {
        return Array.from(this.providers.values()).filter(
            p => p.getState() === 'active'
        ).length;
    }

    getRegionCount(): number {
        return this.regionEngine.count();
    }
}
