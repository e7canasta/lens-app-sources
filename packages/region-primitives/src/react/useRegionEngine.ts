/**
 * React hook for RegionEngine
 * 
 * Provides reactive access to the region engine state.
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { RegionEngine } from '../engine';
import type { Region, RegionEffect } from '../types';

export interface UseRegionEngineOptions {
    /** Initial regions */
    initialRegions?: Region[];
    /** Initial effects */
    effects?: RegionEffect[];
}

export interface UseRegionEngineReturn {
    /** The engine instance */
    engine: RegionEngine;
    /** Current regions (reactive) */
    regions: Region[];
    /** Add a region */
    add: (region: Region) => void;
    /** Update a region */
    update: (id: string, partial: Partial<Region>) => void;
    /** Remove a region */
    remove: (id: string) => void;
    /** Clear all regions */
    clear: () => void;
    /** Set effects */
    setEffects: (effects: RegionEffect[]) => void;
}

export function useRegionEngine(options: UseRegionEngineOptions = {}): UseRegionEngineReturn {
    const engineRef = useRef<RegionEngine | null>(null);
    const [regions, setRegions] = useState<Region[]>(options.initialRegions || []);

    // Initialize engine once
    if (!engineRef.current) {
        engineRef.current = new RegionEngine();

        // Add initial regions
        if (options.initialRegions) {
            engineRef.current.addBatch(options.initialRegions);
        }

        // Set initial effects
        if (options.effects) {
            engineRef.current.setEffects(options.effects);
        }
    }

    const engine = engineRef.current;

    // Subscribe to engine events for reactive updates
    useEffect(() => {
        const updateRegions = () => {
            setRegions(engine.getAll());
        };

        const unsubAdd = engine.on('add', updateRegions);
        const unsubUpdate = engine.on('update', updateRegions);
        const unsubRemove = engine.on('remove', updateRegions);
        const unsubClear = engine.on('clear', updateRegions);

        return () => {
            unsubAdd();
            unsubUpdate();
            unsubRemove();
            unsubClear();
        };
    }, [engine]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            engine.dispose();
        };
    }, [engine]);

    // Memoized methods
    const add = useCallback((region: Region) => {
        engine.add(region);
    }, [engine]);

    const update = useCallback((id: string, partial: Partial<Region>) => {
        engine.update(id, partial);
    }, [engine]);

    const remove = useCallback((id: string) => {
        engine.remove(id);
    }, [engine]);

    const clear = useCallback(() => {
        engine.clear();
    }, [engine]);

    const setEffects = useCallback((effects: RegionEffect[]) => {
        engine.setEffects(effects);
    }, [engine]);

    return {
        engine,
        regions,
        add,
        update,
        remove,
        clear,
        setEffects,
    };
}
