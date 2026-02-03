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
    inverse?: boolean; // If true, apply effect OUTSIDE regions
}

interface WorkerResponse {
    type: 'processed';
    imageData: ImageData;
}

// Worker context
const ctx = self as unknown as Worker;

ctx.onmessage = (e: MessageEvent<WorkerMessage>) => {
    const { type, imageData, regions, effects, inverse } = e.data;

    if (type !== 'process') {
        return;
    }

    // Process image data
    const processedData = processImageData(imageData, regions, effects, inverse || false);

    // Send back to main thread (transfer ArrayBuffer for zero-copy)
    const response: WorkerResponse = {
        type: 'processed',
        imageData: processedData
    };

    ctx.postMessage(response, [processedData.data.buffer]);
};

/**
 * Process image data with effects applied to regions
 */
function processImageData(
    imageData: ImageData,
    regions: WorkerMessage['regions'],
    effects: WorkerMessage['effects'],
    inverse: boolean
): ImageData {
    const { width, height, data } = imageData;

    // Create a mask to track which pixels are inside regions
    const insideRegionMask = new Uint8Array(width * height);

    // Build mask for all regions
    for (const region of regions) {
        markRegionPixels(insideRegionMask, region, width, height);
    }

    // Apply effects
    for (const effect of effects) {
        if (effect.type === 'blur') {
            applyBlur(data, width, height, insideRegionMask, effect.blurRadius || 5, inverse);
        } else if (effect.type === 'pixelate') {
            applyPixelate(data, width, height, insideRegionMask, effect.pixelBlockSize || 10, inverse);
        }
    }

    return imageData;
}

/**
 * Mark pixels that are inside a region
 */
function markRegionPixels(
    mask: Uint8Array,
    region: WorkerMessage['regions'][0],
    width: number,
    height: number
): void {
    if (region.type === 'rect' && region.bounds) {
        const { x, y, width: w, height: h } = region.bounds;
        const minX = Math.max(0, Math.floor(x));
        const minY = Math.max(0, Math.floor(y));
        const maxX = Math.min(width, Math.ceil(x + w));
        const maxY = Math.min(height, Math.ceil(y + h));

        for (let py = minY; py < maxY; py++) {
            for (let px = minX; px < maxX; px++) {
                mask[py * width + px] = 1;
            }
        }
    } else if (region.type === 'circle' && region.center && region.radius) {
        const { x: cx, y: cy } = region.center;
        const r = region.radius;
        const minX = Math.max(0, Math.floor(cx - r));
        const minY = Math.max(0, Math.floor(cy - r));
        const maxX = Math.min(width, Math.ceil(cx + r));
        const maxY = Math.min(height, Math.ceil(cy + r));

        for (let py = minY; py < maxY; py++) {
            for (let px = minX; px < maxX; px++) {
                const dx = px - cx;
                const dy = py - cy;
                if (dx * dx + dy * dy <= r * r) {
                    mask[py * width + px] = 1;
                }
            }
        }
    } else if (region.type === 'polygon' && region.points && region.points.length > 0) {
        // Get bounding box
        const xs = region.points.map(p => p.x);
        const ys = region.points.map(p => p.y);
        const minX = Math.max(0, Math.floor(Math.min(...xs)));
        const minY = Math.max(0, Math.floor(Math.min(...ys)));
        const maxX = Math.min(width, Math.ceil(Math.max(...xs)));
        const maxY = Math.min(height, Math.ceil(Math.max(...ys)));

        // Point-in-polygon test
        for (let py = minY; py < maxY; py++) {
            for (let px = minX; px < maxX; px++) {
                if (isPointInPolygon(px, py, region.points)) {
                    mask[py * width + px] = 1;
                }
            }
        }
    }
}

/**
 * Point-in-polygon test (ray casting algorithm)
 */
function isPointInPolygon(x: number, y: number, points: Array<{ x: number; y: number }>): boolean {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const xi = points[i].x, yi = points[i].y;
        const xj = points[j].x, yj = points[j].y;

        const intersect = ((yi > y) !== (yj > y)) &&
            (x < (xj - xi) * (y - yi) / (yj - yi) + xi);

        if (intersect) inside = !inside;
    }
    return inside;
}

/**
 * Apply blur effect
 */
function applyBlur(
    data: Uint8ClampedArray,
    width: number,
    height: number,
    mask: Uint8Array,
    radius: number,
    inverse: boolean
): void {
    // Create a copy of original data for reading
    const original = new Uint8ClampedArray(data);

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const idx = y * width + x;
            const insideRegion = mask[idx] === 1;

            // Apply blur if: (inside region AND not inverse) OR (outside region AND inverse)
            const shouldBlur = inverse ? !insideRegion : insideRegion;

            if (shouldBlur) {
                const blurred = getBlurredPixel(original, x, y, width, height, radius);
                const i = idx * 4;
                data[i] = blurred.r;
                data[i + 1] = blurred.g;
                data[i + 2] = blurred.b;
            }
        }
    }
}

/**
 * Get blurred pixel value using box blur
 */
function getBlurredPixel(
    data: Uint8ClampedArray,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number
): { r: number; g: number; b: number } {
    let r = 0, g = 0, b = 0, count = 0;

    for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
            const nx = x + dx;
            const ny = y + dy;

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

/**
 * Apply pixelate effect
 */
function applyPixelate(
    data: Uint8ClampedArray,
    width: number,
    height: number,
    mask: Uint8Array,
    blockSize: number,
    inverse: boolean
): void {
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const idx = y * width + x;
            const insideRegion = mask[idx] === 1;

            // Apply pixelate if: (inside region AND not inverse) OR (outside region AND inverse)
            const shouldPixelate = inverse ? !insideRegion : insideRegion;

            if (shouldPixelate) {
                const blockX = Math.floor(x / blockSize) * blockSize;
                const blockY = Math.floor(y / blockSize) * blockSize;
                const blockIndex = (blockY * width + blockX) * 4;
                const i = idx * 4;

                data[i] = data[blockIndex];
                data[i + 1] = data[blockIndex + 1];
                data[i + 2] = data[blockIndex + 2];
            }
        }
    }
}

// Log worker ready
console.log('Canvas worker initialized');
