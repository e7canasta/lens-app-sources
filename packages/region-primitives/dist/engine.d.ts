import { Region, RegionEffect } from './types';
export type RegionEvent = 'add' | 'update' | 'remove' | 'clear' | 'render';
export type RegionEventHandler = (event: RegionEvent, data?: unknown) => void;
type Unsubscribe = () => void;
export declare class RegionEngine {
    private regions;
    private effects;
    private handlers;
    private pendingRender;
    /**
     * Add a region
     */
    add(region: Region): void;
    /**
     * Add multiple regions at once
     */
    addBatch(regions: Region[]): void;
    /**
     * Update an existing region
     */
    update(id: string, partial: Partial<Region>): void;
    /**
     * Remove a region by ID
     */
    remove(id: string): void;
    /**
     * Clear all regions
     */
    clear(): void;
    /**
     * Get a region by ID
     */
    get(id: string): Region | undefined;
    /**
     * Get all regions as array
     */
    getAll(): Region[];
    /**
     * Get region count
     */
    count(): number;
    /**
     * Set effects to apply during rendering
     */
    setEffects(effects: RegionEffect[]): void;
    /**
     * Get current effects
     */
    getEffects(): RegionEffect[];
    /**
     * Subscribe to events
     */
    on(event: RegionEvent, handler: RegionEventHandler): Unsubscribe;
    /**
     * Emit an event
     */
    private emit;
    /**
     * Schedule a render on next animation frame
     */
    private scheduleRender;
    /**
     * Force immediate render
     */
    forceRender(): void;
    /**
     * Cleanup
     */
    dispose(): void;
}
export {};
//# sourceMappingURL=engine.d.ts.map