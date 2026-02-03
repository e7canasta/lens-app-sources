/**
 * RegionDataAdapter
 * Transforms provider-specific data into Region objects for RegionEngine
 */

import type { Region, Point, Bounds } from '@webrtc-player/region-primitives';
import type { ProviderDataPoint } from './types';

/**
 * Generic region data format that providers can send
 */
export interface ProviderRegionData {
    id: string;
    type: 'rect' | 'circle' | 'polygon';
    bounds?: Bounds;
    center?: Point;
    radius?: number;
    points?: Point[];
    label?: string;
    confidence?: number;
    color?: string;
    metadata?: Record<string, unknown>;
}

/**
 * Validation result
 */
interface ValidationResult {
    valid: boolean;
    errors?: string[];
}

/**
 * RegionDataAdapter transforms and validates provider data
 */
export class RegionDataAdapter {
    /**
     * Transform provider data point into Region array
     */
    transform(dataPoint: ProviderDataPoint): Region[] {
        try {
            // Validate and extract regions array from data
            const regionsData = this.extractRegionsData(dataPoint.data);

            if (!regionsData) {
                return [];
            }

            // Transform each region data into proper Region type
            const regions: Region[] = [];

            for (const regionData of regionsData) {
                const region = this.transformRegion(regionData);
                if (region) {
                    regions.push(region);
                }
            }

            return regions;
        } catch (error) {
            console.error('RegionDataAdapter: Failed to transform data', error);
            return [];
        }
    }

    /**
     * Extract regions array from provider data
     */
    private extractRegionsData(data: unknown): ProviderRegionData[] | null {
        if (!data) return null;

        // Support different data formats
        if (Array.isArray(data)) {
            return data;
        }

        if (typeof data === 'object' && data !== null) {
            // Check for { regions: [...] } format
            if ('regions' in data && Array.isArray(data.regions)) {
                return data.regions;
            }

            // Single region object
            return [data as ProviderRegionData];
        }

        return null;
    }

    /**
     * Transform single region data into Region object
     */
    private transformRegion(data: ProviderRegionData): Region | null {
        const validation = this.validateRegionData(data);

        if (!validation.valid) {
            console.warn('Invalid region data:', validation.errors?.join(', '));
            return null;
        }

        switch (data.type) {
            case 'rect':
                if (!data.bounds) return null;
                return {
                    id: data.id,
                    type: 'rect',
                    bounds: data.bounds,
                    label: data.label,
                    metadata: data.metadata
                };

            case 'circle':
                if (!data.center || !data.radius) return null;
                return {
                    id: data.id,
                    type: 'circle',
                    center: data.center,
                    radius: data.radius,
                    label: data.label,
                    metadata: data.metadata
                };

            case 'polygon':
                if (!data.points || data.points.length < 3) return null;
                return {
                    id: data.id,
                    type: 'polygon',
                    points: data.points,
                    label: data.label,
                    metadata: data.metadata
                };

            default:
                return null;
        }
    }

    /**
     * Validate region data structure
     */
    private validateRegionData(data: ProviderRegionData): ValidationResult {
        const errors: string[] = [];

        if (!data.id) {
            errors.push('Missing required field: id');
        }

        if (!data.type || !['rect', 'circle', 'polygon'].includes(data.type)) {
            errors.push('Invalid or missing type field');
        }

        // Type-specific validation
        switch (data.type) {
            case 'rect':
                if (!data.bounds) {
                    errors.push('rect type requires bounds');
                } else if (!this.isValidBounds(data.bounds)) {
                    errors.push('Invalid bounds format');
                }
                break;

            case 'circle':
                if (!data.center) {
                    errors.push('circle type requires center');
                } else if (!this.isValidPoint(data.center)) {
                    errors.push('Invalid center format');
                }
                if (typeof data.radius !== 'number' || data.radius <= 0) {
                    errors.push('circle type requires positive radius');
                }
                break;

            case 'polygon':
                if (!data.points) {
                    errors.push('polygon type requires points array');
                } else if (!Array.isArray(data.points) || data.points.length < 3) {
                    errors.push('polygon requires at least 3 points');
                } else if (!data.points.every(p => this.isValidPoint(p))) {
                    errors.push('Invalid point format in polygon');
                }
                break;
        }

        return {
            valid: errors.length === 0,
            errors: errors.length > 0 ? errors : undefined
        };
    }

    /**
     * Validate Point structure
     */
    private isValidPoint(point: unknown): point is Point {
        return (
            typeof point === 'object' &&
            point !== null &&
            'x' in point &&
            'y' in point &&
            typeof point.x === 'number' &&
            typeof point.y === 'number'
        );
    }

    /**
     * Validate Bounds structure
     */
    private isValidBounds(bounds: unknown): bounds is Bounds {
        return (
            typeof bounds === 'object' &&
            bounds !== null &&
            'x' in bounds &&
            'y' in bounds &&
            'width' in bounds &&
            'height' in bounds &&
            typeof bounds.x === 'number' &&
            typeof bounds.y === 'number' &&
            typeof bounds.width === 'number' &&
            typeof bounds.height === 'number'
        );
    }
}
