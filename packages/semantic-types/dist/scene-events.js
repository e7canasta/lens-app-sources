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
/**
 * Default visualization handlers for common events
 */
export const DefaultEventHandlers = [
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
//# sourceMappingURL=scene-events.js.map