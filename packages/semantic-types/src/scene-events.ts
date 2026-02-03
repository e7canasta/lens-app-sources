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

// ============================================================================
// EVENT TYPES
// ============================================================================

/** Event categories */
export type EventCategory =
    | 'safety'      // Fall, hazard, risk events
    | 'zone'        // Zone enter/exit/dwell
    | 'tracking'    // Track new/lost/switch
    | 'interaction' // Object interaction
    | 'system'      // System events (camera offline, etc.)
    | 'custom';

/** Specific event types */
export type SceneEventType =
    // Safety events
    | 'fall-detected'
    | 'fall-risk'           // Person in risky position/area
    | 'fall-recovered'      // Person got up after fall
    | 'hazard-detected'     // Generic hazard
    // Zone events
    | 'zone-enter'
    | 'zone-exit'
    | 'zone-dwell'          // Person dwelling in zone > threshold
    // Tracking events
    | 'track-new'           // New object/person tracked
    | 'track-lost'          // Lost track of object/person
    | 'track-id-switch'     // ID reassignment (re-identification)
    // Interaction events
    | 'object-interaction'  // Person interacting with object
    | 'proximity-alert'     // Objects too close
    // Custom
    | string;

/** Event severity */
export type EventSeverity = 
    | 'info'        // Informational, no action needed
    | 'warning'     // Should be noticed, may need action
    | 'alert'       // Requires attention
    | 'critical';   // Requires immediate action

// ============================================================================
// EVENT LIFECYCLE
// ============================================================================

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
export type EventLifecycleState =
    | 'active'          // Event is active, needs attention
    | 'acknowledged'    // User has seen it, working on it
    | 'resolved'        // Event condition has been resolved
    | 'expired'         // Event auto-expired (timeout)
    | 'dismissed';      // User dismissed without resolving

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

// ============================================================================
// SCENE EVENT
// ============================================================================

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

// ============================================================================
// EVENT STATE (Lens-managed)
// ============================================================================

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

// ============================================================================
// EVENT MANAGER INTERFACE
// ============================================================================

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
    processAutoResolve(currentFrame: { timestamp: number; entityIds: string[] }): void;
    
    /** Subscribe to event changes */
    onEventChange(callback: (events: EventState[]) => void): () => void;
}

// ============================================================================
// EVENT HANDLERS (Lens visualization)
// ============================================================================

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
export const DefaultEventHandlers: EventVisualizationHandler[] = [
    {
        eventType: 'fall-detected',
        attentionMode: 'alert',
        autoFocus: true,
        indicator: {
            type: 'pulse',
            color: '#ff0044',
            persistent: true
        },
        notification: {
            title: 'Caída Detectada',
            body: 'Se ha detectado una posible caída',
            actions: [
                { label: 'Ver', action: 'focus' },
                { label: 'Revisar', action: 'acknowledge' }
            ]
        }
    },
    {
        eventType: 'fall-risk',
        attentionMode: 'surveillance',
        autoFocus: false,
        indicator: {
            type: 'highlight',
            color: '#ff8800',
            persistent: false
        }
    },
    {
        eventType: 'zone-enter',
        attentionMode: 'surveillance',
        autoFocus: false,
        indicator: {
            type: 'flash',
            color: '#00ff88',
            duration: 1000
        }
    },
    {
        eventType: 'zone-dwell',
        attentionMode: 'surveillance',
        autoFocus: false,
        indicator: {
            type: 'badge',
            color: '#ffaa00'
        }
    },
    {
        eventType: 'track-lost',
        attentionMode: 'normal',
        indicator: {
            type: 'none'
        }
    }
];

// ============================================================================
// WEBSOCKET MESSAGE TYPES
// ============================================================================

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
