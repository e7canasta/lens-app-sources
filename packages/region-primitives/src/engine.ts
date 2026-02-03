/**
 * RegionEngine
 * 
 * Headless core for managing regions. Emits events and coordinates
 * with render adapters without knowing how rendering happens.
 */

import type { Region, RegionEffect } from './types';

export type RegionEvent = 'add' | 'update' | 'remove' | 'clear' | 'render';
export type RegionEventHandler = (event: RegionEvent, data?: unknown) => void;

type Unsubscribe = () => void;

export class RegionEngine {
    private regions: Map<string, Region> = new Map();
    private effects: RegionEffect[] = [];
    private handlers: Map<RegionEvent, Set<RegionEventHandler>> = new Map();
    private pendingRender = false;

    /**
     * Add a region
     */
    add(region: Region): void {
        this.regions.set(region.id, region);
        this.emit('add', region);
        this.scheduleRender();
    }

    /**
     * Add multiple regions at once
     */
    addBatch(regions: Region[]): void {
        for (const region of regions) {
            this.regions.set(region.id, region);
        }
        this.emit('add', regions);
        this.scheduleRender();
    }

    /**
     * Update an existing region
     */
    update(id: string, partial: Partial<Region>): void {
        const existing = this.regions.get(id);
        if (!existing) return;

        const updated = { ...existing, ...partial, id } as Region;
        this.regions.set(id, updated);
        this.emit('update', updated);
        this.scheduleRender();
    }

    /**
     * Remove a region by ID
     */
    remove(id: string): void {
        if (this.regions.delete(id)) {
            this.emit('remove', id);
            this.scheduleRender();
        }
    }

    /**
     * Clear all regions
     */
    clear(): void {
        this.regions.clear();
        this.emit('clear');
        this.scheduleRender();
    }

    /**
     * Get a region by ID
     */
    get(id: string): Region | undefined {
        return this.regions.get(id);
    }

    /**
     * Get all regions as array
     */
    getAll(): Region[] {
        return Array.from(this.regions.values());
    }

    /**
     * Get region count
     */
    count(): number {
        return this.regions.size;
    }

    /**
     * Set effects to apply during rendering
     */
    setEffects(effects: RegionEffect[]): void {
        this.effects = effects;
        this.scheduleRender();
    }

    /**
     * Get current effects
     */
    getEffects(): RegionEffect[] {
        return this.effects;
    }

    /**
     * Subscribe to events
     */
    on(event: RegionEvent, handler: RegionEventHandler): Unsubscribe {
        if (!this.handlers.has(event)) {
            this.handlers.set(event, new Set());
        }
        this.handlers.get(event)!.add(handler);

        return () => {
            this.handlers.get(event)?.delete(handler);
        };
    }

    /**
     * Emit an event
     */
    private emit(event: RegionEvent, data?: unknown): void {
        const handlers = this.handlers.get(event);
        if (handlers) {
            for (const handler of handlers) {
                handler(event, data);
            }
        }
    }

    /**
     * Schedule a render on next animation frame
     */
    private scheduleRender(): void {
        if (this.pendingRender) return;

        this.pendingRender = true;
        requestAnimationFrame(() => {
            this.pendingRender = false;
            this.emit('render', {
                regions: this.getAll(),
                effects: this.effects,
            });
        });
    }

    /**
     * Force immediate render
     */
    forceRender(): void {
        this.emit('render', {
            regions: this.getAll(),
            effects: this.effects,
        });
    }

    /**
     * Cleanup
     */
    dispose(): void {
        this.regions.clear();
        this.handlers.clear();
        this.effects = [];
    }
}
