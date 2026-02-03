/**
 * CanvasAdapter
 * CPU-based pixel manipulation for blur/pixelate effects
 *
 * Performance: ~30fps @ 1920x1080 with 5 regions
 * Use for: MVP, <10 regions, <720p
 * Upgrade to: WebGLAdapter for production (60fps)
 */

import type { RenderAdapter } from './base';
import type { Region, RegionEffect, Dimensions } from '../types';
import type { CoordinateTransform } from '../transform';

export class CanvasAdapter implements RenderAdapter {
    private container: HTMLElement | null = null;
    private canvas: HTMLCanvasElement | null = null;
    private ctx: CanvasRenderingContext2D | null = null;
    private transform: CoordinateTransform | null = null;
    private videoElement: HTMLVideoElement | null = null;
    private animationFrameId: number | null = null;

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
            willReadFrequently: true  // Optimize for getImageData
        });

        container.appendChild(this.canvas);
    }

    unmount(): void {
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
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
        if (!this.ctx || !this.videoElement || !this.transform) return;

        const { width, height } = this.canvas!;

        // Clear canvas
        this.ctx.clearRect(0, 0, width, height);

        // Draw video frame to canvas
        this.ctx.drawImage(this.videoElement, 0, 0, width, height);

        // Get pixel data
        const imageData = this.ctx.getImageData(0, 0, width, height);

        // Apply effects to regions
        for (const region of regions) {
            for (const effect of effects) {
                if (effect.type === 'blur' || effect.type === 'pixelate') {
                    this.applyPixelEffect(imageData, region, effect);
                }
            }
        }

        // Put modified pixels back
        this.ctx.putImageData(imageData, 0, 0);
    }

    clear(): void {
        if (this.ctx && this.canvas) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
    }

    private applyPixelEffect(
        imageData: ImageData,
        region: Region,
        effect: RegionEffect
    ): void {
        if (!this.ctx || !this.transform) return;

        const { width, height, data } = imageData;

        // Create path from region (transformed to display space)
        const path = this.createPath2DFromRegion(region);

        // Get bounding box to avoid checking pixels outside region
        const bounds = this.getRegionBounds(region);
        if (!bounds) return;

        const minX = Math.max(0, Math.floor(bounds.x));
        const minY = Math.max(0, Math.floor(bounds.y));
        const maxX = Math.min(width, Math.ceil(bounds.x + bounds.width));
        const maxY = Math.min(height, Math.ceil(bounds.y + bounds.height));

        // Process only pixels inside bounding box
        for (let y = minY; y < maxY; y++) {
            for (let x = minX; x < maxX; x++) {
                if (this.ctx.isPointInPath(path, x, y)) {
                    const i = (y * width + x) * 4;

                    if (effect.type === 'blur') {
                        const blurred = this.getBlurredPixel(
                            data,
                            x,
                            y,
                            width,
                            height,
                            effect.blurRadius || 5
                        );
                        data[i] = blurred.r;
                        data[i + 1] = blurred.g;
                        data[i + 2] = blurred.b;
                        // Alpha unchanged
                    } else if (effect.type === 'pixelate') {
                        const blockSize = effect.pixelBlockSize || 10;
                        const blockX = Math.floor(x / blockSize) * blockSize;
                        const blockY = Math.floor(y / blockSize) * blockSize;
                        const blockIndex = (blockY * width + blockX) * 4;

                        data[i] = data[blockIndex];
                        data[i + 1] = data[blockIndex + 1];
                        data[i + 2] = data[blockIndex + 2];
                    }
                }
            }
        }
    }

    /**
     * Get bounding box for a region in display space
     */
    private getRegionBounds(region: Region): { x: number; y: number; width: number; height: number } | null {
        if (!this.transform) return null;

        switch (region.type) {
            case 'rect': {
                return this.transform.boundsFrameToDisplay(region.bounds);
            }
            case 'circle': {
                const center = this.transform.frameToDisplay(region.center);
                const radius = this.transform.radiusFrameToDisplay(region.radius);
                return {
                    x: center.x - radius,
                    y: center.y - radius,
                    width: radius * 2,
                    height: radius * 2
                };
            }
            case 'polygon': {
                const points = region.points.map(p => this.transform!.frameToDisplay(p));
                if (points.length === 0) return null;

                const xs = points.map(p => p.x);
                const ys = points.map(p => p.y);
                const minX = Math.min(...xs);
                const minY = Math.min(...ys);
                const maxX = Math.max(...xs);
                const maxY = Math.max(...ys);

                return {
                    x: minX,
                    y: minY,
                    width: maxX - minX,
                    height: maxY - minY
                };
            }
        }
    }

    private createPath2DFromRegion(region: Region): Path2D {
        if (!this.transform) throw new Error('Transform not set');

        const path = new Path2D();

        switch (region.type) {
            case 'rect': {
                const bounds = this.transform.boundsFrameToDisplay(region.bounds);
                path.rect(bounds.x, bounds.y, bounds.width, bounds.height);
                break;
            }
            case 'circle': {
                const center = this.transform.frameToDisplay(region.center);
                const radius = this.transform.radiusFrameToDisplay(region.radius);
                path.arc(center.x, center.y, radius, 0, Math.PI * 2);
                break;
            }
            case 'polygon': {
                const points = region.points.map(p => this.transform!.frameToDisplay(p));
                if (points.length > 0) {
                    path.moveTo(points[0].x, points[0].y);
                    for (let i = 1; i < points.length; i++) {
                        path.lineTo(points[i].x, points[i].y);
                    }
                    path.closePath();
                }
                break;
            }
        }

        return path;
    }

    private getBlurredPixel(
        data: Uint8ClampedArray,
        x: number,
        y: number,
        width: number,
        height: number,
        radius: number
    ): { r: number; g: number; b: number } {
        let r = 0,
            g = 0,
            b = 0,
            count = 0;

        // Box blur (simple, fast)
        for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
                const nx = x + dx;
                const ny = y + dy;

                // Bounds check
                if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
                    const i = (ny * width + nx) * 4;
                    r += data[i];
                    g += data[i + 1];
                    b += data[i + 2];
                    count++;
                }
            }
        }

        return {
            r: Math.round(r / count),
            g: Math.round(g / count),
            b: Math.round(b / count)
        };
    }
}
