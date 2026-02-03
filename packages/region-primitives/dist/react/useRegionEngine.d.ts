import { RegionEngine } from '../engine';
import { Region, RegionEffect } from '../types';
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
export declare function useRegionEngine(options?: UseRegionEngineOptions): UseRegionEngineReturn;
//# sourceMappingURL=useRegionEngine.d.ts.map