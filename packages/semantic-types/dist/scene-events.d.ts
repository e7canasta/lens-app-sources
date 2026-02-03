/**
 * Scene Events Types (Event-based, Accumulative, Own Lifecycle)
 *
 * Events are DISCRETE occurrences that happen in the scene.
 * Unlike state, events ACCUMULATE - they don't replace each other.
 * Each event has its own lifecycle and may require user interaction.
 *
 * Source: Digital Twin / Gemelo Digital
 * Consumer: Lens (subscribes and reacts, manages visualization)
 *
 * Lifecycle: emitted → active → [acknowledged] → resolved/expired
 */
import type { Point, Geometry } from './scene-state';
/** Event categories */
export type EventCategory = 'safety' | 'zone' | 'tracking' | 'interaction' | 'system' | 'custom';
/** Specific event types */
export type SceneEventType = 'fall-detected' | 'fall-risk' | 'fall-recovered' | 'hazard-detected' | 'zone-enter' | 'zone-exit' | 'zone-dwell' | 'track-new' | 'track-lost' | 'track-id-switch' | 'object-interaction' | 'proximity-alert' | string;
/** Event severity */
export type EventSeverity = 'info' | 'warning' | 'alert' | 'critical';
/**
 * Event lifecycle states
 *
 * Flow:
 *
 *   emitted ──► active ──┬──► acknowledged ──► resolved
 *                        │
 *                        └──► expired (auto-timeout)
 *                        │
 *                        └──► dismissed (user ignored)
 */
export type EventLifecycleState = 'active' | 'acknowledged' | 'resolved' | 'expired' | 'dismissed';
/**
 * Conditions for automatic event resolution
 */
export interface EventAutoResolveCondition {
    /** Auto-resolve after N milliseconds */
    timeoutMs?: number;
    /** Auto-resolve when related entity leaves scene */
    onEntityLost?: boolean;
    /** Auto-resolve when related entity exits zone */
    onZoneExit?: boolean;
    /** Custom condition (evaluated by Lens) */
    custom?: string;
}
/**
 * Scene Event
 * A discrete occurrence in the scene that requires attention or tracking.
 *
 * Emitted by: Digital Twin
 * Lifecycle managed by: Lens (with optional user interaction)
 */
export interface SceneEvent {
    /** Unique event identifier */
    id: string;
    /** Event type */
    type: SceneEventType;
    /** Event category */
    category: EventCategory;
    /** Severity level */
    severity: EventSeverity;
    /** When the event was detected (ms timestamp) */
    timestamp: number;
    /** IDs of related entities (inferences, ROIs, marks) */
    relatedIds: string[];
    /** Location where the event occurred */
    location?: Point;
    /** Optional geometry (area affected by event) */
    geometry?: Geometry;
    /** Event-specific data */
    data?: {
        /** Human-readable description from the twin */
        description?: string;
        /** Duration if it's an ongoing event (ms) */
        duration?: number;
        /** Confidence from the detection model */
        confidence?: number;
        /** Zone ID if zone-related */
        zoneId?: string;
        /** Track ID if tracking-related */
        trackId?: string;
        /** Custom data */
        [key: string]: unknown;
    };
    /** Auto-resolve conditions (optional) */
    autoResolve?: EventAutoResolveCondition;
}
/**
 * Event State
 * Lens-side tracking of an event's lifecycle.
 * This is what the Lens maintains, not what the Twin sends.
 */
export interface EventState {
    /** The original event from the Twin */
    event: SceneEvent;
    /** Current lifecycle state (managed by Lens) */
    lifecycleState: EventLifecycleState;
    /** When the event was received by Lens */
    receivedAt: number;
    /** When the lifecycle state last changed */
    stateChangedAt: number;
    /** Who acknowledged it (if acknowledged) */
    acknowledgedBy?: string;
    /** Resolution notes (if resolved/dismissed) */
    resolution?: {
        type: 'resolved' | 'expired' | 'dismissed';
        reason?: string;
        at: number;
    };
    /** Visual representation state (Lens-managed) */
    visualization?: {
        /** Is the visual indicator currently shown? */
        visible: boolean;
        /** Animation state */
        animationState?: 'idle' | 'attention' | 'acknowledged';
        /** Position in display coordinates (after transform) */
        displayPosition?: Point;
    };
}
/**
 * Interface for the Lens's event manager
 * Handles event lifecycle and user interactions
 */
export interface IEventManager {
    /** Receive a new event from the Twin */
    receiveEvent(event: SceneEvent): void;
    /** Get all active events */
    getActiveEvents(): EventState[];
    /** Get events by severity */
    getEventsBySeverity(severity: EventSeverity): EventState[];
    /** Get events related to a specific entity */
    getEventsForEntity(entityId: string): EventState[];
    /** Acknowledge an event */
    acknowledge(eventId: string, userId?: string): void;
    /** Resolve an event */
    resolve(eventId: string, reason?: string): void;
    /** Dismiss an event */
    dismiss(eventId: string, reason?: string): void;
    /** Process auto-resolve conditions (called periodically) */
    processAutoResolve(currentFrame: {
        timestamp: number;
        entityIds: string[];
    }): void;
    /** Subscribe to event changes */
    onEventChange(callback: (events: EventState[]) => void): () => void;
}
/**
 * Event visualization handler
 * Defines how the Lens should visualize a specific event type
 */
export interface EventVisualizationHandler {
    /** Event type this handler applies to */
    eventType: SceneEventType;
    /** Attention mode to switch to when event is active */
    attentionMode?: 'normal' | 'surveillance' | 'alert';
    /** Whether to auto-focus on the event location */
    autoFocus?: boolean;
    /** Visual indicator configuration */
    indicator?: {
        type: 'pulse' | 'flash' | 'highlight' | 'badge' | 'none';
        color?: string;
        duration?: number;
        persistent?: boolean;
    };
    /** Audio alert (optional) */
    audio?: {
        sound: string;
        loop?: boolean;
    };
    /** Whether to show a notification/toast */
    notification?: {
        title: string;
        body?: string;
        actions?: Array<{
            label: string;
            action: 'acknowledge' | 'dismiss' | 'focus' | 'custom';
        }>;
    };
}
/**
 * Default visualization handlers for common events
 */
export declare const DefaultEventHandlers: EventVisualizationHandler[];
/**
 * WebSocket message for scene events
 * Can be sent on same channel as state or separate channel
 */
export interface SceneEventMessage {
    type: 'scene-event';
    event: SceneEvent;
}
/**
 * Batch of events (for replay or bulk send)
 */
export interface SceneEventBatch {
    type: 'scene-event-batch';
    events: SceneEvent[];
}
//# sourceMappingURL=scene-events.d.ts.map