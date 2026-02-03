/**
 * RoboflowAdapter
 * Transforms Roboflow inference prediction payloads to ProviderRegionData
 */

import type { ProviderRegionData } from '../core/RegionDataAdapter';

/**
 * Point in Roboflow format
 */
export interface RoboflowPoint {
    x: number;
    y: number;
}

/**
 * Single prediction from Roboflow inference
 */
export interface RoboflowPrediction {
    /** Center X of bounding box */
    x: number;
    /** Center Y of bounding box */
    y: number;
    /** Bounding box width */
    width: number;
    /** Bounding box height */
    height: number;
    /** Detection class name (Roboflow uses 'class') */
    class?: string;
    /** Detection class name (alternative field name) */
    class_name?: string;
    /** Class ID */
    class_id: number;
    /** Detection confidence (0-1) */
    confidence: number;
    /** Classification confidence */
    class_confidence?: number;
    /** Segmentation polygon points (if instance segmentation) */
    points?: RoboflowPoint[];
    /** Unique detection ID */
    detection_id?: string;
    /** Tracker ID (if tracking enabled) */
    tracker_id?: number;
    /** Parent ID (for cascaded models) */
    parent_id?: string;
}

/**
 * Image info from Roboflow payload
 */
export interface RoboflowImageInfo {
    width: number;
    height: number;
}

/**
 * Inference metadata from Roboflow payload
 */
export interface RoboflowInferenceMetadata {
    source_id: number;
    frame_id: number;
    frame_decoding_time: string;
    emission_time: string;
}

/**
 * Complete prediction payload from Roboflow inference via MQTT
 */
export interface RoboflowPredictionPayload {
    predictions: RoboflowPrediction[];
    image?: RoboflowImageInfo;
    inference_metadata?: RoboflowInferenceMetadata;
    time?: number;
    inference_id?: string;
    frame_id?: number;
    /** Class names mapping (class_id -> class_name) - common in Roboflow payloads */
    class_names?: string[];
    /** Alternative class names mapping */
    classes?: string[];
}

/**
 * Semantic metadata attached to regions
 * Extends Record<string, unknown> to be compatible with ProviderRegionData.metadata
 */
export interface SemanticRegionMetadata extends Record<string, unknown> {
    /** Original class from inference */
    semanticClass: string;
    /** Semantic layer type */
    semanticLayer: 'inference' | 'roi' | 'mark';
    /** Tracker ID if available */
    trackerId?: number;
    /** Class ID from model */
    classId?: number;
    /** Frame ID from inference */
    frameId?: number;
    /** Source ID from inference */
    sourceId?: number;
    /** Original detection ID */
    detectionId?: string;
    /** Inference emission time */
    inferenceTime?: string;
    /** Original confidence */
    confidence?: number;
}

/**
 * RoboflowAdapter transforms Roboflow prediction payloads to ProviderRegionData
 */
export class RoboflowAdapter {
    /**
     * Transform Roboflow prediction payload to array of ProviderRegionData
     */
    transform(payload: RoboflowPredictionPayload): ProviderRegionData[] {
        const predictions = payload.predictions ?? [];
        const regions: ProviderRegionData[] = [];

        console.log('[RoboflowAdapter] transform called with', predictions.length, 'predictions');

        for (const prediction of predictions) {
            const region = this.transformPrediction(prediction, payload);
            if (region) {
                regions.push(region);
            }
        }

        console.log('[RoboflowAdapter] transform returning', regions.length, 'regions');
        return regions;
    }

    /**
     * Transform a single Roboflow prediction to ProviderRegionData
     */
    private transformPrediction(
        prediction: RoboflowPrediction,
        payload: RoboflowPredictionPayload
    ): ProviderRegionData | null {
        // Generate ID from detection_id or create one
        const id = prediction.detection_id ??
            `rf-${prediction.class_id}-${prediction.tracker_id ?? Date.now()}-${Math.random().toString(36).substr(2, 5)}`;

        // DEBUG: Log prediction fields to see what we're working with
        console.log('[RoboflowAdapter] Prediction fields:', {
            has_class: 'class' in prediction,
            has_class_name: 'class_name' in prediction,
            class: prediction.class,
            class_name: prediction.class_name,
            class_id: prediction.class_id,
            prediction_keys: Object.keys(prediction),
        });

        // Extract class name (support both 'class' and 'class_name' fields)
        // If neither is present, try to get from payload class_names mapping or use fallback
        let className = prediction.class ?? prediction.class_name;
        
        console.log('[RoboflowAdapter] After first extraction:', {
            className,
            classNameType: typeof className,
        });
        
        // If still no class name, try payload class_names mapping (common in Roboflow)
        if (!className && payload.class_names && Array.isArray(payload.class_names)) {
            className = payload.class_names[prediction.class_id];
        }
        
        // Final fallback: use class_id-based name (ALWAYS ensure we have a valid string)
        // This ensures semanticClass is never undefined
        if (!className || typeof className !== 'string') {
            const classId = prediction.class_id ?? 0;
            className = `class_${classId}`;
        }

        // Debug log if class name was missing (before fallback)
        if (!prediction.class && !prediction.class_name) {
            console.log('[RoboflowAdapter] Using fallback class name:', {
                class_id: prediction.class_id,
                generated_className: className,
                has_class: !!prediction.class,
                has_class_name: !!prediction.class_name,
            });
        }

        // CRITICAL: Ensure className is always a valid string
        if (!className || typeof className !== 'string') {
            console.error('[RoboflowAdapter] Failed to generate class name!', {
                prediction,
                payload_keys: Object.keys(payload),
            });
            className = 'unknown';
        }

        // Final safety check - ensure className is definitely a string
        const finalClassName = String(className || `class_${prediction.class_id ?? 0}`);
        
        // CRITICAL DEBUG: Log right before creating metadata
        if (!finalClassName || finalClassName === 'undefined' || finalClassName === 'null') {
            console.error('[RoboflowAdapter] className is invalid right before metadata creation!', {
                original_className: className,
                finalClassName,
                class_id: prediction.class_id,
                prediction_keys: Object.keys(prediction),
            });
        }

        // Build semantic metadata - ensure semanticClass is ALWAYS a valid string
        const metadata: SemanticRegionMetadata = {
            semanticClass: finalClassName || `class_${prediction.class_id ?? 0}`, // Double-check fallback
            semanticLayer: 'inference',
            classId: prediction.class_id,
            confidence: prediction.confidence,
            trackerId: prediction.tracker_id,
            detectionId: prediction.detection_id,
            frameId: payload.inference_metadata?.frame_id,
            sourceId: payload.inference_metadata?.source_id,
            inferenceTime: payload.inference_metadata?.emission_time,
        } as SemanticRegionMetadata;

        // CRITICAL: Force semanticClass to be a string if it's somehow undefined
        if (!metadata.semanticClass || typeof metadata.semanticClass !== 'string') {
            metadata.semanticClass = `class_${prediction.class_id ?? 0}`;
        }

        // Debug: Verify metadata is correct BEFORE returning
        if (!metadata.semanticClass || metadata.semanticClass === 'undefined' || metadata.semanticClass === 'null') {
            console.error('[RoboflowAdapter] CRITICAL: metadata.semanticClass is invalid!', {
                finalClassName,
                finalClassNameType: typeof finalClassName,
                metadata_semanticClass: metadata.semanticClass,
                metadata_semanticClassType: typeof metadata.semanticClass,
                prediction: { 
                    class_id: prediction.class_id, 
                    class: prediction.class, 
                    class_name: prediction.class_name,
                    has_class: !!prediction.class,
                    has_class_name: !!prediction.class_name,
                },
            });
            // Force a valid value
            metadata.semanticClass = `class_${prediction.class_id ?? 0}`;
        }

        console.log('[RoboflowAdapter] Created metadata:', {
            semanticClass: metadata.semanticClass,
            semanticClassType: typeof metadata.semanticClass,
            classId: metadata.classId,
            finalClassName,
        });

        // If has segmentation points, create polygon
        if (prediction.points && prediction.points.length >= 3) {
            return {
                id,
                type: 'polygon',
                points: prediction.points.map(p => ({ x: p.x, y: p.y })),
                label: className,
                confidence: prediction.confidence,
                metadata,
            };
        }

        // Otherwise create rect from bounding box
        // Roboflow uses center coordinates, convert to top-left
        const bounds = {
            x: prediction.x - prediction.width / 2,
            y: prediction.y - prediction.height / 2,
            width: prediction.width,
            height: prediction.height,
        };

        return {
            id,
            type: 'rect',
            bounds,
            label: className,
            confidence: prediction.confidence,
            metadata,
        };
    }

    /**
     * Filter predictions by class
     */
    filterByClass(
        payload: RoboflowPredictionPayload,
        classes: string[]
    ): RoboflowPredictionPayload {
        return {
            ...payload,
            predictions: payload.predictions.filter(p => {
                const className = p.class ?? p.class_name ?? '';
                return classes.includes(className);
            }),
        };
    }

    /**
     * Filter predictions by confidence threshold
     */
    filterByConfidence(
        payload: RoboflowPredictionPayload,
        minConfidence: number
    ): RoboflowPredictionPayload {
        return {
            ...payload,
            predictions: payload.predictions.filter(p => p.confidence >= minConfidence),
        };
    }
}
