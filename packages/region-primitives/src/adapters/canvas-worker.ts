/**
 * CanvasWorkerAdapter
 * CPU-based pixel manipulation using Web Worker for non-blocking processing
 *
 * Performance: ~15-20fps @ 1920x1080 with 5 regions
 * Benefits over CanvasAdapter:
 * - Main thread free (no UI blocking)
 * - Better CPU utilization (worker on separate core)
 * - Zero-copy ImageData transfer (transferable)
 *
 * Use for: MVP+, <20 regions, <1080p
 * Upgrade to: WebGLAdapter for production (60fps)
 */

import type { RenderAdapter } from './base';
import type { Region, RegionEffect, Dimensions } from '../types';
import type { CoordinateTransform } from '../transform';
import { getWorkerCode } from '../workers/canvas-worker-inline';

interface WorkerMessage {
    type: 'process';
    imageData: ImageData;
    regions: Array<{
        type: 'rect' | 'circle' | 'polygon';
        bounds?: { x: number; y: number; width: number; height: number };
        points?: Array<{ x: number; y: number }>;
        center?: { x: number; y: number };
        radius?: number;
    }>;
    effects: Array<{
        type: 'blur' | 'pixelate';
        blurRadius?: number;
        pixelBlockSize?: number;
    }>;
    inverse?: boolean;
}

interface WorkerResponse {
    type: 'processed';
    imageData: ImageData;
}

export class CanvasWorkerAdapter implements RenderAdapter {
    private container: HTMLElement | null = null;
    private canvas: HTMLCanvasElement | null = null;
    private ctx: CanvasRenderingContext2D | null = null;
    private transform: CoordinateTransform | null = null;
    private videoElement: HTMLVideoElement | null = null;
    private worker: Worker | null = null;
    private processing = false;
    private pendingRender: { regions: Region[]; effects: RegionEffect[] } | null = null;

    mount(container: HTMLElement): void {
        this.container = container;

        // Find video element in container
        const video = container.querySelector('video');
        if (video) {
            this.videoElement = video;
        }

        // Create canvas overlay
        this.canvas = document.createElement('canvas');
        this.canvas.style.position = 'absolute';
        this.canvas.style.top = '0';
        this.canvas.style.left = '0';
        this.canvas.style.width = '100%';
        this.canvas.style.height = '100%';
        this.canvas.style.pointerEvents = 'none';
        this.canvas.style.zIndex = '1';  // Below UI controls but above video
        this.canvas.className = 'lens-canvas-overlay';

        this.ctx = this.canvas.getContext('2d', {
            willReadFrequently: true
        });

        container.appendChild(this.canvas);

        // Initialize worker
        this.initWorker();
    }

    unmount(): void {
        // Terminate worker
        if (this.worker) {
            this.worker.terminate();
            this.worker = null;
        }

        if (this.canvas && this.container) {
            this.container.removeChild(this.canvas);
        }

        this.canvas = null;
        this.ctx = null;
        this.container = null;
    }

    setTransform(transform: CoordinateTransform): void {
        this.transform = transform;
    }

    setDimensions(dimensions: Dimensions): void {
        if (this.canvas) {
            // Render at 50% resolution for better performance
            const scale = 0.5;
            this.canvas.width = dimensions.width * scale;
            this.canvas.height = dimensions.height * scale;

            // CSS will scale it back up to full size
            this.canvas.style.width = `${dimensions.width}px`;
            this.canvas.style.height = `${dimensions.height}px`;
        }
    }

    render(regions: Region[], effects: RegionEffect[]): void {
        // If worker is busy, store pending render and skip
        if (this.processing) {
            this.pendingRender = { regions, effects };
            return;
        }

        this.processFrame(regions, effects);
    }

    clear(): void {
        if (this.ctx && this.canvas) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
    }

    private initWorker(): void {
        try {
            // Create inline worker from worker code
            const workerCode = getWorkerCode();
            const blob = new Blob([workerCode], { type: 'application/javascript' });
            const workerUrl = URL.createObjectURL(blob);

            this.worker = new Worker(workerUrl);

            this.worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
                this.handleWorkerResponse(e.data);
            };

            this.worker.onerror = (error) => {
                console.error('Canvas worker error:', error);
                this.processing = false;
            };

        } catch (error) {
            console.error('Failed to create worker:', error);
        }
    }

    private processFrame(regions: Region[], effects: RegionEffect[]): void {
        if (!this.ctx || !this.videoElement || !this.transform || !this.worker) {
            return;
        }

        const { width, height } = this.canvas!;

        // Draw video frame to canvas
        this.ctx.drawImage(this.videoElement, 0, 0, width, height);

        // Get pixel data
        const imageData = this.ctx.getImageData(0, 0, width, height);

        // Check if there are pixel effects
        const pixelEffects = effects.filter(e => e.type === 'blur' || e.type === 'pixelate');
        if (pixelEffects.length === 0) {
            return;
        }

        // Transform regions to display space
        const transformedRegions = regions.map(region => this.transformRegion(region));

        // Check if this is inverse mode (blur OUTSIDE regions)
        const inverse = pixelEffects.some(e => (e as any).inverse === true);

        // Send to worker (transfer ImageData buffer for zero-copy)
        const message: WorkerMessage = {
            type: 'process',
            imageData,
            regions: transformedRegions,
            effects: pixelEffects.map(e => ({
                type: e.type as 'blur' | 'pixelate',
                blurRadius: e.blurRadius,
                pixelBlockSize: e.pixelBlockSize
            })),
            inverse
        };

        this.processing = true;
        this.worker.postMessage(message, [imageData.data.buffer]);
    }

    private handleWorkerResponse(response: WorkerResponse): void {
        if (!this.ctx || !this.canvas) {
            this.processing = false;
            return;
        }

        if (response.type === 'processed') {
            // Draw processed image data
            this.ctx.putImageData(response.imageData, 0, 0);
        }

        this.processing = false;

        // Process pending render if any
        if (this.pendingRender) {
            const { regions, effects } = this.pendingRender;
            this.pendingRender = null;
            this.processFrame(regions, effects);
        }
    }

    private transformRegion(region: Region): WorkerMessage['regions'][0] {
        if (!this.transform) {
            throw new Error('Transform not set');
        }

        switch (region.type) {
            case 'rect': {
                const bounds = this.transform.boundsFrameToDisplay(region.bounds);
                return { type: 'rect', bounds };
            }
            case 'circle': {
                const center = this.transform.frameToDisplay(region.center);
                const radius = this.transform.radiusFrameToDisplay(region.radius);
                return { type: 'circle', center, radius };
            }
            case 'polygon': {
                const points = region.points.map(p => this.transform!.frameToDisplay(p));
                return { type: 'polygon', points };
            }
        }
    }
}
