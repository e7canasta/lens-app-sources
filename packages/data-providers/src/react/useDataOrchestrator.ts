/**
 * useDataOrchestrator React hook
 * Manages DataOrchestrator lifecycle in React components
 */

import { useEffect, useState, useCallback, useRef, type RefObject } from 'react';
import type { RegionEngine } from '@webrtc-player/region-primitives';
import { DataOrchestrator } from '../core/Orchestrator';
import { TimeSyncManager } from '../core/TimeSyncManager';
import { Provider } from '../core/Provider';
import type { MergeStrategy } from '../core/types';

export interface UseDataOrchestratorConfig {
    /** Reference to video element for time synchronization */
    videoRef: RefObject<HTMLVideoElement>;

    /** Merge strategy when multiple providers emit data */
    mergeStrategy?: MergeStrategy;

    /** Maximum acceptable latency in milliseconds */
    maxLatencyMs?: number;

    /** Time offset between provider and video clock (ms) */
    timeOffset?: number;
}

export interface UseDataOrchestratorReturn {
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
 * useDataOrchestrator hook
 * Sets up data provider orchestration for a RegionEngine
 */
export function useDataOrchestrator(
    engine: RegionEngine,
    config: UseDataOrchestratorConfig
): UseDataOrchestratorReturn {
    const [orchestrator, setOrchestrator] = useState<DataOrchestrator | null>(null);
    const [timeSyncManager, setTimeSyncManager] = useState<TimeSyncManager | null>(null);
    const [providers, setProviders] = useState<Provider[]>([]);
    const [activeProvidersCount, setActiveProvidersCount] = useState(0);
    const [regionCount, setRegionCount] = useState(0);

    // Use ref to track stats update interval
    const statsIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    // Initialize orchestrator and time sync manager
    useEffect(() => {
        if (!config.videoRef.current) {
            return;
        }

        // Create TimeSyncManager
        const timeSync = new TimeSyncManager({
            videoRef: config.videoRef,
            maxLatencyMs: config.maxLatencyMs ?? 500,
            timeOffset: config.timeOffset ?? 0
        });

        setTimeSyncManager(timeSync);

        // Create DataOrchestrator
        const orch = new DataOrchestrator(engine, {
            timeSyncManager: timeSync,
            mergeStrategy: config.mergeStrategy ?? 'priority',
            maxLatencyMs: config.maxLatencyMs ?? 500
        });

        setOrchestrator(orch);

        // Update stats periodically
        statsIntervalRef.current = setInterval(() => {
            setActiveProvidersCount(orch.getActiveProvidersCount());
            setRegionCount(orch.getRegionCount());
        }, 500);

        // Cleanup
        return () => {
            if (statsIntervalRef.current) {
                clearInterval(statsIntervalRef.current);
                statsIntervalRef.current = null;
            }

            orch.dispose().catch(error => {
                console.error('Error disposing orchestrator:', error);
            });
        };
    }, [engine, config.videoRef, config.mergeStrategy, config.maxLatencyMs, config.timeOffset]);

    // Register provider
    const registerProvider = useCallback((provider: Provider) => {
        if (!orchestrator) {
            console.warn('Orchestrator not initialized yet');
            return;
        }

        orchestrator.registerProvider(provider);
        setProviders(orchestrator.getAllProviders());
    }, [orchestrator]);

    // Unregister provider
    const unregisterProvider = useCallback((providerId: string) => {
        if (!orchestrator) return;

        orchestrator.unregisterProvider(providerId);
        setProviders(orchestrator.getAllProviders());
    }, [orchestrator]);

    // Get provider by ID
    const getProvider = useCallback((providerId: string) => {
        if (!orchestrator) return undefined;

        return orchestrator.getProvider(providerId);
    }, [orchestrator]);

    return {
        orchestrator,
        providers,
        registerProvider,
        unregisterProvider,
        getProvider,
        timeSyncManager,
        activeProvidersCount,
        regionCount
    };
}
