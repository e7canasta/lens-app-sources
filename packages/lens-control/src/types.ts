/**
 * Lens Control Types
 * 
 * Command-based control system for Lens App.
 * Supports multiple channels: control, agent, data, events, state
 */

// ============================================================================
// CHANNELS
// ============================================================================

/** Channel types for multiplexing */
export type ChannelType = 
    | 'control'    // Commands for Lens
    | 'agent'      // Agent/AI text responses
    | 'data'       // Region/detection data
    | 'events'     // System events
    | 'state';     // State machine updates

/** Wire format for messages over WebSocket */
export interface ChannelMessage<T = unknown> {
    channel: ChannelType;
    payload: T;
    timestamp: number;
    /** Optional request ID for correlation */
    requestId?: string;
}

// ============================================================================
// CONTROL COMMANDS
// ============================================================================

/** Base command structure */
export interface CommandBase {
    id: string;
    timestamp: number;
    source: CommandSource;
}

/** Where the command originated */
export type CommandSource = 
    | 'local'      // User interaction in this Lens instance
    | 'remote'     // From server/external system
    | 'system';    // Internal system command

/** All available command types */
export type LensCommandType =
    | 'set_stream'
    | 'set_effect'
    | 'set_config'
    | 'fullscreen'
    | 'navigate'
    | 'reload'
    | 'ping'
    | 'pong'
    | 'ack'
    | 'custom';

/** Command payloads by type */
export interface CommandPayloads {
    set_stream: { url: string };
    set_effect: { enabled: boolean };
    set_config: { config: Partial<LensConfig> };
    fullscreen: { enter: boolean };
    navigate: { route: string };
    reload: Record<string, never>;
    ping: { echo?: string };
    pong: { echo?: string };
    ack: { commandId: string; success: boolean; error?: string };
    custom: { action: string; data: unknown };
}

/** Typed command with payload */
export type LensCommand<T extends LensCommandType = LensCommandType> = CommandBase & {
    type: T;
    payload: CommandPayloads[T];
};

// ============================================================================
// COMMAND SCOPE & METADATA
// ============================================================================

/** Command execution scope - determines where command can be executed */
export type CommandScope =
    | 'local'      // Never sent to remote (local-only UI operations)
    | 'remote'     // Can be sent to remote (control plane operations)
    | 'both';      // Hybrid (some fields local, some remote)

/** Command metadata for routing and security */
export interface CommandMetadata {
    /** Execution scope */
    scope: CommandScope;
    /** Human-readable description */
    description: string;
    /** Security level (future use) */
    securityLevel?: 'public' | 'authenticated' | 'admin';
}

/** Command registry with metadata */
export const COMMAND_METADATA: Record<LensCommandType, CommandMetadata> = {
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
export function isRemotable(type: LensCommandType): boolean {
    const meta = COMMAND_METADATA[type];
    return meta.scope === 'remote' || meta.scope === 'both';
}

/** Check if command must execute locally only */
export function isLocalOnly(type: LensCommandType): boolean {
    return COMMAND_METADATA[type].scope === 'local';
}

// ============================================================================
// LENS CONFIGURATION
// ============================================================================

/** Lens configuration */
export interface LensConfig {
    streamUrl: string;
    autoPlay: boolean;
    enableEffects: boolean;
    enableMockProvider: boolean;
    /** Enable agent prompter overlay */
    enableAgentPrompter: boolean;
}

/** Control channel message */
export type ControlMessage = ChannelMessage<LensCommand>;

// ============================================================================
// AGENT CHANNEL
// ============================================================================

/** Agent message types */
export type AgentMessageType =
    | 'text'           // Plain text response
    | 'text_delta'     // Streaming text chunk
    | 'text_done'      // End of streaming
    | 'thinking'       // Agent is thinking
    | 'error'          // Agent error
    | 'clear';         // Clear prompter

/** Agent message payloads */
export interface AgentPayloads {
    text: {
        content: string;
        /** Optional speaker/role */
        role?: string;
        /** Auto-dismiss after ms (0 = manual) */
        dismissAfterMs?: number;
    };
    text_delta: {
        /** Incremental text chunk */
        delta: string;
        /** Message ID for grouping deltas */
        messageId: string;
    };
    text_done: {
        messageId: string;
        /** Final complete text */
        content: string;
    };
    thinking: {
        /** Is agent thinking? */
        active: boolean;
    };
    error: {
        message: string;
    };
    clear: Record<string, never>;
}

/** Agent message */
export type AgentMessage<T extends AgentMessageType = AgentMessageType> = {
    type: T;
    payload: AgentPayloads[T];
    timestamp: number;
};

/** Agent channel message */
export type AgentChannelMessage = ChannelMessage<AgentMessage>;

// ============================================================================
// HANDLERS
// ============================================================================

/** Handler function for a command type */
export type CommandHandler<T extends LensCommandType> = (
    payload: CommandPayloads[T],
    command: LensCommand<T>
) => void | Promise<void>;

/** Map of handlers by command type */
export type CommandHandlerMap = {
    [K in LensCommandType]?: CommandHandler<K>;
};

/** Handler for agent messages */
export type AgentMessageHandler<T extends AgentMessageType> = (
    payload: AgentPayloads[T],
    message: AgentMessage<T>
) => void;

/** Map of agent handlers */
export type AgentHandlerMap = {
    [K in AgentMessageType]?: AgentMessageHandler<K>;
};

// ============================================================================
// CONTROL CHANNEL STATE
// ============================================================================

/** Control channel connection state */
export type ControlChannelState = 
    | 'disconnected'
    | 'connecting'
    | 'connected'
    | 'reconnecting'
    | 'error';

/** Control channel configuration */
export interface ControlChannelConfig {
    /** WebSocket server URL for control channel */
    url: string;
    /** WebSocket URL for agent channel (optional, can share same URL) */
    agentUrl?: string;
    /** Reconnect on disconnect */
    autoReconnect?: boolean;
    /** Max reconnect attempts */
    maxReconnectAttempts?: number;
    /** Reconnect delay in ms */
    reconnectDelayMs?: number;
    /** Heartbeat interval in ms */
    heartbeatMs?: number;
    /** Execute commands locally when disconnected */
    offlineMode?: boolean;
}

/** Events emitted by ControlChannel */
export interface ControlChannelEvents {
    'state-change': { state: ControlChannelState; previousState: ControlChannelState };
    'command': { command: LensCommand };
    'agent-message': { message: AgentMessage };
    'error': { error: Error };
    'connected': Record<string, never>;
    'disconnected': { reason?: string };
}

export type ControlChannelEventType = keyof ControlChannelEvents;

// ============================================================================
// UTILITIES
// ============================================================================

/** Generate a unique command ID */
export function generateCommandId(): string {
    return `cmd_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/** Generate a unique message ID */
export function generateMessageId(): string {
    return `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/** Create a command with defaults */
export function createCommand<T extends LensCommandType>(
    type: T,
    payload: CommandPayloads[T],
    source: CommandSource = 'local'
): LensCommand<T> {
    return {
        id: generateCommandId(),
        type,
        payload,
        source,
        timestamp: Date.now(),
    };
}

/** Create an agent message */
export function createAgentMessage<T extends AgentMessageType>(
    type: T,
    payload: AgentPayloads[T]
): AgentMessage<T> {
    return {
        type,
        payload,
        timestamp: Date.now(),
    };
}
