/**
 * Base Render Adapter interface
 * 
 * Adapters implement the "how to render" while being
 * agnostic of the business logic.
 */

import type { Region, RegionEffect, Dimensions } from '../types';
import type { CoordinateTransform } from '../transform';

export interface RenderAdapter {
    /**
     * Mount the adapter to a container element
     */
    mount(container: HTMLElement): void;

    /**
     * Unmount and cleanup
     */
    unmount(): void;

    /**
     * Set the coordinate transform for frame→display conversion
     */
    setTransform(transform: CoordinateTransform): void;

    /**
     * Update container dimensions (e.g., on resize)
     */
    setDimensions(dimensions: Dimensions): void;

    /**
     * Render regions with effects
     */
    render(regions: Region[], effects: RegionEffect[]): void;

    /**
     * Clear all rendered content
     */
    clear(): void;
}
