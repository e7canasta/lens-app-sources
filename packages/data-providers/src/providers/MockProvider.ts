/**
 * MockProvider
 * Generates mock region data for testing and demos
 */

import { Provider } from '../core/Provider';
import type { ProviderConfig, ProviderDataPoint } from '../core/types';
import type { RefObject } from 'react';

export interface MockProviderConfig extends ProviderConfig {
    /** Interval between data emissions in milliseconds (default: 100ms = 10Hz) */
    intervalMs?: number;

    /** Number of regions to generate (default: 3) */
    regionCount?: number;

    /** Whether regions should animate (default: true) */
    animate?: boolean;

    /** Frame dimensions for generating coordinates (default: 1920x1080) */
    frameDimensions?: { width: number; height: number };

    /** Optional video element reference for perfect time sync */
    videoRef?: RefObject<HTMLVideoElement>;
}

/**
 * MockProvider generates animated mock regions for testing
 */
export class MockProvider extends Provider<MockProviderConfig> {
    private intervalId: ReturnType<typeof setInterval> | null = null;
    private frameCount = 0;
    private startTime = 0;

    async start(): Promise<void> {
        if (this.state === 'active') {
            console.warn('MockProvider already running');
            return;
        }

        this.setState('connecting');

        // Simulate connection delay
        await new Promise(resolve => setTimeout(resolve, 100));

        const intervalMs = this.config.intervalMs ?? 100;
        const regionCount = this.config.regionCount ?? 3;
        const animate = this.config.animate ?? true;

        // Record start time for relative timestamps
        this.startTime = Date.now();

        this.intervalId = setInterval(() => {
            const regions = this.generateRegions(regionCount, animate);

            // Use video currentTime if available for perfect sync, otherwise use relative time
            let timestamp: number;
            if (this.config.videoRef?.current) {
                // Video currentTime is in seconds, convert to milliseconds
                timestamp = this.config.videoRef.current.currentTime * 1000;
            } else {
                // Fallback: use relative timestamp from start time
                timestamp = Date.now() - this.startTime;
            }

            const dataPoint: ProviderDataPoint = {
                id: `mock-${this.frameCount}`,
                timestamp,
                confidence: 1.0,
                data: { regions }
            };

            this.emit('data', dataPoint);
            this.frameCount++;
        }, intervalMs);

        this.setState('active');
    }

    async stop(): Promise<void> {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }

        this.frameCount = 0;
        this.startTime = 0;
        this.setState('idle');
    }

    async pause(): Promise<void> {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }

        this.setState('paused');
    }

    async resume(): Promise<void> {
        if (this.state !== 'paused') {
            console.warn('Cannot resume: provider not paused');
            return;
        }

        await this.start();
    }

    /**
     * Generate mock regions
     */
    private generateRegions(count: number, animate: boolean) {
        const { width, height } = this.config.frameDimensions ?? { width: 1920, height: 1080 };
        const regions = [];

        // Mock class names for detection pills
        const mockClasses = ['person', 'bed', 'cell phone', 'laptop', 'chair', 'table', 'tv', 'book'];

        for (let i = 0; i < count; i++) {
            const t = animate ? this.frameCount * 0.02 : 0;
            const phase = (i / count) * Math.PI * 2;

            // Animated position
            const centerX = width / 2 + Math.cos(t + phase) * (width * 0.25);
            const centerY = height / 2 + Math.sin(t + phase) * (height * 0.25);

            // Generate different types of regions
            const type = i % 3;
            const classIndex = i % mockClasses.length;
            const className = mockClasses[classIndex];
            const classId = classIndex;

            // Common metadata for all regions
            const metadata = {
                semanticClass: className,
                semanticLayer: 'inference' as const,
                classId: classId,
                confidence: 0.85 + Math.random() * 0.15,
            };

            if (type === 0) {
                // Rectangle
                const w = 150 + Math.sin(t * 2) * 30;
                const h = 200 + Math.cos(t * 2) * 40;

                regions.push({
                    id: `mock-rect-${i}`,
                    type: 'rect',
                    bounds: {
                        x: centerX - w / 2,
                        y: centerY - h / 2,
                        width: w,
                        height: h
                    },
                    label: className,
                    confidence: metadata.confidence,
                    color: this.getColor(i),
                    metadata,
                });
            } else if (type === 1) {
                // Circle
                const r = 80 + Math.sin(t * 1.5) * 20;

                regions.push({
                    id: `mock-circle-${i}`,
                    type: 'circle',
                    center: { x: centerX, y: centerY },
                    radius: r,
                    label: className,
                    confidence: metadata.confidence,
                    color: this.getColor(i),
                    metadata,
                });
            } else {
                // Polygon (triangle)
                const size = 100 + Math.sin(t * 1.8) * 25;
                const rotation = animate ? t * 0.5 : 0;

                regions.push({
                    id: `mock-polygon-${i}`,
                    type: 'polygon',
                    points: [
                        {
                            x: centerX + Math.cos(rotation) * size,
                            y: centerY + Math.sin(rotation) * size
                        },
                        {
                            x: centerX + Math.cos(rotation + (Math.PI * 2) / 3) * size,
                            y: centerY + Math.sin(rotation + (Math.PI * 2) / 3) * size
                        },
                        {
                            x: centerX + Math.cos(rotation + (Math.PI * 4) / 3) * size,
                            y: centerY + Math.sin(rotation + (Math.PI * 4) / 3) * size
                        }
                    ],
                    label: className,
                    confidence: metadata.confidence,
                    color: this.getColor(i),
                    metadata,
                });
            }
        }

        return regions;
    }

    /**
     * Get color for region based on index
     */
    private getColor(index: number): string {
        const colors = [
            'rgba(255, 0, 255, 0.7)',   // Magenta
            'rgba(0, 255, 255, 0.7)',   // Cyan
            'rgba(255, 255, 0, 0.7)',   // Yellow
            'rgba(255, 128, 0, 0.7)',   // Orange
            'rgba(128, 255, 0, 0.7)',   // Lime
        ];

        return colors[index % colors.length];
    }
}
