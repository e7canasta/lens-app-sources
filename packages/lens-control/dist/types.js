/**
 * Lens Control Types
 *
 * Command-based control system for Lens App.
 * Supports multiple channels: control, agent, data, events, state
 */
/** Command registry with metadata */
export const COMMAND_METADATA = {
    // Remotable commands - can be controlled by external systems
    set_stream: {
        scope: 'remote',
        description: 'Change video stream source',
    },
    set_effect: {
        scope: 'remote',
        description: 'Toggle visual effects',
    },
    // Local-only commands - client-specific operations
    fullscreen: {
        scope: 'local',
        description: 'Enter/exit fullscreen (browser API, device-specific)',
    },
    navigate: {
        scope: 'local',
        description: 'Navigate routes (client-specific UI)',
    },
    reload: {
        scope: 'local',
        description: 'Reload application (disruptive, local only)',
    },
    // Hybrid commands - some aspects remote, some local
    set_config: {
        scope: 'both',
        description: 'Update configuration (mixed local/remote fields)',
    },
    // Infrastructure commands
    ping: {
        scope: 'remote',
        description: 'Heartbeat ping',
    },
    pong: {
        scope: 'remote',
        description: 'Heartbeat pong response',
    },
    ack: {
        scope: 'remote',
        description: 'Command acknowledgment',
    },
    custom: {
        scope: 'both',
        description: 'Custom extension point',
    },
};
/** Check if command can be sent to remote */
export function isRemotable(type) {
    const meta = COMMAND_METADATA[type];
    return meta.scope === 'remote' || meta.scope === 'both';
}
/** Check if command must execute locally only */
export function isLocalOnly(type) {
    return COMMAND_METADATA[type].scope === 'local';
}
// ============================================================================
// UTILITIES
// ============================================================================
/** Generate a unique command ID */
export function generateCommandId() {
    return `cmd_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}
/** Generate a unique message ID */
export function generateMessageId() {
    return `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}
/** Create a command with defaults */
export function createCommand(type, payload, source = 'local') {
    return {
        id: generateCommandId(),
        type,
        payload,
        source,
        timestamp: Date.now(),
    };
}
/** Create an agent message */
export function createAgentMessage(type, payload) {
    return {
        type,
        payload,
        timestamp: Date.now(),
    };
}
//# sourceMappingURL=types.js.map