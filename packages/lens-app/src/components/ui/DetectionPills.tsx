/**
 * DetectionPills - visionOS Liquid Glass widget for detected classes
 *
 * Displays unique detection classes as pills in a glass container.
 * Connected to detection history store (Zustand).
 */

import { useDetectionHistoryStore } from '../../stores/useDetectionHistoryStore';
import type { HTMLAttributes } from 'react';
import { useEffect, useMemo } from 'react';

/**
 * Convert confidence (0-1) to color (cold → hot)
 * Returns HSL color string for smooth gradient
 */
function confidenceToColor(confidence: number): string {
    // Clamp confidence to 0-1
    const clamped = Math.max(0, Math.min(1, confidence));
    
    // Cold (blue) at 0 → Hot (red) at 1
    // Hue: 240 (blue) → 0 (red) through green/yellow
    // We'll use: blue (240) → cyan (180) → green (120) → yellow (60) → red (0)
    const hue = 240 - (clamped * 240);
    
    // Saturation: 70% for good color vibrancy
    // Lightness: 50% for good contrast
    return `hsl(${hue}, 70%, 50%)`;
}

/**
 * Get border color for widget based on max confidence
 * Subtle glow effect
 */
function getWidgetBorderColor(maxConfidence: number): string {
    if (maxConfidence === 0) return 'rgba(255, 255, 255, 0.18)'; // Default glass border
    const color = confidenceToColor(maxConfidence);
    // Convert HSL to RGBA with transparency
    const hue = 240 - (maxConfidence * 240);
    // Use a more subtle opacity for the border
    return `hsla(${hue}, 70%, 50%, 0.4)`;
}

export type DetectionPillsPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface DetectionPillsProps extends HTMLAttributes<HTMLDivElement> {
    /** Position on screen (default: top-left) */
    position?: DetectionPillsPosition;
    /** Show class IDs in pills (default: false) */
    showClassIds?: boolean;
    /** Maximum number of pills to display (default: unlimited) */
    maxPills?: number;
    /** Show when visible (default: true) */
    visible?: boolean;
}

/**
 * DetectionPills - visionOS style widget showing detected classes
 */
export function DetectionPills({
    position = 'top-left',
    showClassIds = false,
    maxPills,
    visible = true,
    className = '',
    ...props
}: DetectionPillsProps) {
    // Subscribe to store - get Map size and classes separately to avoid creating new arrays
    const classesMap = useDetectionHistoryStore((state) => state.classes);
    const classesSize = useDetectionHistoryStore((state) => state.classes.size);
    const getMaxConfidence = useDetectionHistoryStore((state) => state.getMaxConfidence);
    
    // Convert to array only when Map size changes, memoized
    const activeClasses = useMemo(() => {
        return Array.from(classesMap.values());
    }, [classesMap, classesSize]);

    // Calculate max confidence for widget styling
    const maxConfidence = useMemo(() => {
        return getMaxConfidence();
    }, [getMaxConfidence, activeClasses]);

    // Apply max pills limit
    const displayClasses = useMemo(() => {
        return maxPills ? activeClasses.slice(0, maxPills) : activeClasses;
    }, [activeClasses, maxPills]);

    // Debug log in useEffect to avoid render loops
    useEffect(() => {
        console.log('[DetectionPills] Render - visible:', visible, 'classes:', activeClasses.length, 'classesMap.size:', classesMap.size);
        if (activeClasses.length > 0) {
            console.log('[DetectionPills] Classes updated:', activeClasses.map(c => c.className));
        } else {
            console.log('[DetectionPills] No classes - showing empty state');
        }
    }, [activeClasses, visible, classesMap.size]);

    const positionClasses = {
        'top-left': 'detection-pills--top-left',
        'top-right': 'detection-pills--top-right',
        'bottom-left': 'detection-pills--bottom-left',
        'bottom-right': 'detection-pills--bottom-right',
    };

    const containerClass = [
        'detection-pills',
        positionClasses[position],
        className,
    ]
        .filter(Boolean)
        .join(' ');

    // Always render widget for UX - show empty state if no classes
    // FORCE VISIBLE for debugging
    if (!visible) {
        console.log('[DetectionPills] Not rendering - visible is false');
        return null;
    }

    console.log('[DetectionPills] Rendering widget with', displayClasses.length, 'classes');

    // Widget border color based on max confidence
    const widgetBorderColor = maxConfidence > 0 ? getWidgetBorderColor(maxConfidence) : 'rgba(255, 255, 255, 0.18)';

    return (
        <div 
            className={containerClass} 
            style={{ 
                borderColor: widgetBorderColor,
                boxShadow: maxConfidence > 0 
                    ? `0 8px 40px rgba(0, 0, 0, 0.4), 0 0 20px ${widgetBorderColor}40`
                    : undefined,
            }}
            {...props}
        >
            <div className="detection-pills__header">
                <span className="detection-pills__title">Detected</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {maxConfidence > 0 && (
                        <span 
                            className="detection-pills__confidence"
                            style={{
                                fontSize: '0.625rem',
                                color: confidenceToColor(maxConfidence),
                                fontWeight: 600,
                            }}
                        >
                            {Math.round(maxConfidence * 100)}%
                        </span>
                    )}
                    <span className="detection-pills__count">{activeClasses.length}</span>
                </div>
            </div>
            <div className="detection-pills__list">
                {displayClasses.length > 0 ? (
                    displayClasses.map((classInfo) => {
                        const pillColor = confidenceToColor(classInfo.maxConfidence);
                        return (
                            <div 
                                key={classInfo.className} 
                                className="detection-pill"
                                style={{
                                    borderColor: pillColor,
                                    background: pillColor.replace('hsl(', 'hsla(').replace(')', ', 0.15)'),
                                }}
                            >
                                <span className="detection-pill__name">{classInfo.className}</span>
                                <span 
                                    className="detection-pill__confidence"
                                    style={{
                                        fontSize: '0.625rem',
                                        color: pillColor,
                                        fontWeight: 600,
                                        marginLeft: '0.25rem',
                                    }}
                                >
                                    {Math.round(classInfo.maxConfidence * 100)}%
                                </span>
                                {showClassIds && (
                                    <span className="detection-pill__id">#{classInfo.classId}</span>
                                )}
                            </div>
                        );
                    })
                ) : (
                    <div className="detection-pill detection-pill--empty">
                        <span className="detection-pill__name">No classes yet</span>
                    </div>
                )}
            </div>
        </div>
    );
}
