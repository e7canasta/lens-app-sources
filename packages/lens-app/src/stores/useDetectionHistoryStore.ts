/**
 * Detection History Store - Zustand
 *
 * Tracks unique detection classes seen in the session with frame-based TTL.
 *
 * Architecture:
 * - Simple accumulator of unique classes (not individual object tracking)
 * - Each class has a "last seen frame" timestamp
 * - Classes expire after N frames without re-detection (default: 30)
 * - Connected to RegionEngine render events
 */

import { create } from 'zustand';
import type { Region } from '@webrtc-player/region-primitives';

export interface DetectedClassInfo {
    /** Class name (e.g., "person", "bed") */
    className: string;
    /** Class ID from model */
    classId: number;
    /** Frame when first detected in session */
    firstSeenFrame: number;
    /** Frame when last detected */
    lastSeenFrame: number;
    /** Maximum confidence seen for this class (0-1) */
    maxConfidence: number;
}

export interface DetectionHistoryState {
    /** Map of className -> DetectedClassInfo */
    classes: Map<string, DetectedClassInfo>;

    /** Current frame counter */
    currentFrame: number;

    /** TTL in frames (default: 30) */
    framesTTL: number;

    /** Add or update detected classes from regions */
    addDetections: (regions: Region[]) => void;

    /** Increment frame counter and cleanup expired classes */
    incrementFrame: () => void;

    /** Clear all detected classes */
    clear: () => void;

    /** Set TTL in frames */
    setFramesTTL: (frames: number) => void;

    /** Get maximum confidence across all classes */
    getMaxConfidence: () => number;
}

/**
 * Zustand store for detection class history
 */
export const useDetectionHistoryStore = create<DetectionHistoryState>((set, get) => ({
    classes: new Map(),
    currentFrame: 0,
    framesTTL: 30,

    addDetections: (regions: Region[]) => {
        const { currentFrame, classes: prevClasses } = get();
        const updatedClasses = new Map(prevClasses);
        let hasChanges = false;

        for (const region of regions) {
            // Extract semantic metadata
            const metadata = region.metadata as Record<string, unknown> | undefined;

            if (metadata) {
                const className = metadata.semanticClass as string | undefined;
                const classId = metadata.classId as number | undefined;
                const confidence = (metadata.confidence as number | undefined) ?? 0;

                // Debug log - show full metadata to understand what's missing
                if (!className) {
                    console.log('[DetectionHistory] Region missing semanticClass:', {
                        id: region.id,
                        className,
                        classId,
                        hasMetadata: !!metadata,
                        metadataKeys: Object.keys(metadata),
                    });
                    // Log metadata entries separately for clarity
                    console.log('[DetectionHistory] Full metadata entries:', 
                        Object.entries(metadata).map(([key, value]) => ({ key, value, type: typeof value }))
                    );
                }

                // Only track if we have both class name and ID
                if (className && classId !== undefined) {
                    const existing = updatedClasses.get(className);

                    if (existing) {
                        // Update last seen frame and track max confidence
                        updatedClasses.set(className, {
                            ...existing,
                            lastSeenFrame: currentFrame,
                            maxConfidence: Math.max(existing.maxConfidence, confidence),
                        });
                        hasChanges = true;
                    } else {
                        // Add new class
                        console.log('[DetectionHistory] New class detected:', className, '(ID:', classId, ', confidence:', confidence, ')');
                        updatedClasses.set(className, {
                            className,
                            classId,
                            firstSeenFrame: currentFrame,
                            lastSeenFrame: currentFrame,
                            maxConfidence: confidence,
                        });
                        hasChanges = true;
                    }
                } else {
                    // This log is redundant now - we log above if className is missing
                    // Keep it for now but with less detail
                }
            }
        }

        // Always create a new Map reference to ensure Zustand detects the change
        if (hasChanges) {
            console.log('[DetectionHistory] Updating store with', updatedClasses.size, 'classes');
            set({ classes: new Map(updatedClasses) });
        }
    },

    incrementFrame: () => {
        const { currentFrame, framesTTL, classes: prevClasses } = get();
        const newFrame = currentFrame + 1;
        const updatedClasses = new Map(prevClasses);

        // Cleanup expired classes
        const keysToDelete: string[] = [];
        updatedClasses.forEach((classInfo, key) => {
            if (newFrame - classInfo.lastSeenFrame > framesTTL) {
                keysToDelete.push(key);
            }
        });
        keysToDelete.forEach(key => updatedClasses.delete(key));

        // Always create a new Map reference to ensure Zustand detects the change
        set({
            currentFrame: newFrame,
            classes: new Map(updatedClasses),
        });
    },

    clear: () => {
        set({
            classes: new Map(),
            currentFrame: 0,
        });
    },

    /** Get maximum confidence across all classes */
    getMaxConfidence: () => {
        const { classes } = get();
        let max = 0;
        classes.forEach(classInfo => {
            if (classInfo.maxConfidence > max) {
                max = classInfo.maxConfidence;
            }
        });
        return max;
    },

    setFramesTTL: (frames: number) => {
        set({ framesTTL: frames });
    },
}));
