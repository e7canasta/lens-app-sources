import { RenderAdapter } from './base';
import { Region, RegionEffect, Dimensions } from '../types';
import { CoordinateTransform } from '../transform';
export declare class CanvasAdapter implements RenderAdapter {
    private container;
    private canvas;
    private ctx;
    private transform;
    private videoElement;
    private animationFrameId;
    mount(container: HTMLElement): void;
    unmount(): void;
    setTransform(transform: CoordinateTransform): void;
    setDimensions(dimensions: Dimensions): void;
    render(regions: Region[], effects: RegionEffect[]): void;
    clear(): void;
    private applyPixelEffect;
    /**
     * Get bounding box for a region in display space
     */
    private getRegionBounds;
    private createPath2DFromRegion;
    private getBlurredPixel;
}
//# sourceMappingURL=canvas.d.ts.map