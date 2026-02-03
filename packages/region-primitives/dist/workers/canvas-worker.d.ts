/**
 * Canvas Worker
 * Processes blur/pixelate effects in a separate thread using OffscreenCanvas
 *
 * Benefits:
 * - Main thread free for UI interactions
 * - Can utilize additional CPU cores
 * - Transferable ImageData (zero-copy via ArrayBuffer transfer)
 */
interface WorkerMessage {
    type: 'process';
    imageData: ImageData;
    regions: Array<{
        type: 'rect' | 'circle' | 'polygon';
        bounds?: {
            x: number;
            y: number;
            width: number;
            height: number;
        };
        points?: Array<{
            x: number;
            y: number;
        }>;
        center?: {
            x: number;
            y: number;
        };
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
declare const ctx: Worker;
/**
 * Process image data with effects applied to regions
 */
declare function processImageData(imageData: ImageData, regions: WorkerMessage['regions'], effects: WorkerMessage['effects'], inverse: boolean): ImageData;
/**
 * Mark pixels that are inside a region
 */
declare function markRegionPixels(mask: Uint8Array, region: WorkerMessage['regions'][0], width: number, height: number): void;
/**
 * Point-in-polygon test (ray casting algorithm)
 */
declare function isPointInPolygon(x: number, y: number, points: Array<{
    x: number;
    y: number;
}>): boolean;
/**
 * Apply blur effect
 */
declare function applyBlur(data: Uint8ClampedArray, width: number, height: number, mask: Uint8Array, radius: number, inverse: boolean): void;
/**
 * Get blurred pixel value using box blur
 */
declare function getBlurredPixel(data: Uint8ClampedArray, x: number, y: number, width: number, height: number, radius: number): {
    r: number;
    g: number;
    b: number;
};
/**
 * Apply pixelate effect
 */
declare function applyPixelate(data: Uint8ClampedArray, width: number, height: number, mask: Uint8Array, blockSize: number, inverse: boolean): void;
//# sourceMappingURL=canvas-worker.d.ts.map