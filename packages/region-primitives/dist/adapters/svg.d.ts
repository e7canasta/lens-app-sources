import { RenderAdapter } from './base';
import { Region, RegionEffect, Dimensions } from '../types';
import { CoordinateTransform } from '../transform';
export declare class SVGAdapter implements RenderAdapter {
    private container;
    private svg;
    private transform;
    private dimensions;
    mount(container: HTMLElement): void;
    unmount(): void;
    setTransform(transform: CoordinateTransform): void;
    setDimensions(dimensions: Dimensions): void;
    render(regions: Region[], effects: RegionEffect[]): void;
    clear(): void;
    private renderRegion;
    private renderRect;
    private renderCircle;
    private renderPolygon;
    private applyEffects;
    /**
     * Apply thermal glow effect to region
     * Smooth, thermal-vision-style visualization with color temperature mapping
     */
    private applyThermalGlow;
    /**
     * Create SVG filter definitions for visual effects on region overlays
     */
    private createFilterDefs;
    /**
     * Create inverse mask for backdrop-filter effects
     * White = show effect, Black (regions) = transparent (no effect)
     */
    private createBackdropMask;
    /**
     * Render the backdrop-filter overlay rect
     * Uses CSS backdrop-filter for GPU-accelerated blur/grayscale
     */
    private renderBackdropOverlay;
    /**
     * Create legacy mask for grayscale-outside effect
     */
    private createLegacyMask;
    /**
     * Render just the shape without effects (for masks)
     */
    private renderRegionShape;
    /**
     * Get the SVG mask ID for use with CSS
     */
    getMaskId(): string;
    /**
     * Get the backdrop mask ID
     */
    getBackdropMaskId(): string;
}
//# sourceMappingURL=svg.d.ts.map