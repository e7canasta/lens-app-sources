import { RenderAdapter } from './base';
import { Region, RegionEffect, Dimensions } from '../types';
import { CoordinateTransform } from '../transform';
export declare class CanvasWorkerAdapter implements RenderAdapter {
    private container;
    private canvas;
    private ctx;
    private transform;
    private videoElement;
    private worker;
    private processing;
    private pendingRender;
    mount(container: HTMLElement): void;
    unmount(): void;
    setTransform(transform: CoordinateTransform): void;
    setDimensions(dimensions: Dimensions): void;
    render(regions: Region[], effects: RegionEffect[]): void;
    clear(): void;
    private initWorker;
    private processFrame;
    private handleWorkerResponse;
    private transformRegion;
}
//# sourceMappingURL=canvas-worker.d.ts.map