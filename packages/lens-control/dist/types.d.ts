/**
 * Lens Control Types
 *
 * Command-based control system for Lens App.
 * Supports multiple channels: control, agent, data, events, state
 */
/** Channel types for multiplexing */
export type ChannelType = 'control' | 'agent' | 'data' | 'events' | 'state';
/** Wire format for messages over WebSocket */
export interface ChannelMessage<T = unknown> {
    channel: ChannelType;
    payload: T;
    timestamp: number;
    /** Optional request ID for correlation */
    requestId?: string;
}
/** Base command structure */
export interface CommandBase {
    id: string;
    timestamp: number;
    source: CommandSource;
}
/** Where the command originated */
export type CommandSource = 'local' | 'remote' | 'system';
/** All available command types */
export type LensCommandType = 'set_stream' | 'set_effect' | 'set_config' | 'fullscreen' | 'navigate' | 'reload' | 'ping' | 'pong' | 'ack' | 'custom';
/** Command payloads by type */
export interface CommandPayloads {
    set_stream: {
        url: string;
    };
    set_effect: {
        enabled: boolean;
    };
    set_config: {
        config: Partial<LensConfig>;
    };
    fullscreen: {
        enter: boolean;
    };
    navigate: {
        route: string;
    };
    reload: Record<string, never>;
    ping: {
        echo?: string;
    };
    pong: {
        echo?: string;
    };
    ack: {
        commandId: string;
        success: boolean;
        error?: string;
    };
    custom: {
        action: string;
        data: unknown;
    };
}
/** Typed command with payload */
export type LensCommand<T extends LensCommandType = LensCommandType> = CommandBase & {
    type: T;
    payload: CommandPayloads[T];
};
/** Command execution scope - determines where command can be executed */
export type CommandScope = 'local' | 'remote' | 'both';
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
export declare const COMMAND_METADATA: Record<LensCommandType, CommandMetadata>;
/** Check if command can be sent to remote */
export declare function isRemotable(type: LensCommandType): boolean;
/** Check if command must execute locally only */
export declare function isLocalOnly(type: LensCommandType): boolean;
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
/** Agent message types */
export type AgentMessageType = 'text' | 'text_delta' | 'text_done' | 'thinking' | 'error' | 'clear';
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
/** Handler function for a command type */
export type CommandHandler<T extends LensCommandType> = (payload: CommandPayloads[T], command: LensCommand<T>) => void | Promise<void>;
/** Map of handlers by command type */
export type CommandHandlerMap = {
    [K in LensCommandType]?: CommandHandler<K>;
};
/** Handler for agent messages */
export type AgentMessageHandler<T extends AgentMessageType> = (payload: AgentPayloads[T], message: AgentMessage<T>) => void;
/** Map of agent handlers */
export type AgentHandlerMap = {
    [K in AgentMessageType]?: AgentMessageHandler<K>;
};
/** Control channel connection state */
export type ControlChannelState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error';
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
    'state-change': {
        state: ControlChannelState;
        previousState: ControlChannelState;
    };
    'command': {
        command: LensCommand;
    };
    'agent-message': {
        message: AgentMessage;
    };
    'error': {
        error: Error;
    };
    'connected': Record<string, never>;
    'disconnected': {
        reason?: string;
    };
}
export type ControlChannelEventType = keyof ControlChannelEvents;
/** Generate a unique command ID */
export declare function generateCommandId(): string;
/** Generate a unique message ID */
export declare function generateMessageId(): string;
/** Create a command with defaults */
export declare function createCommand<T extends LensCommandType>(type: T, payload: CommandPayloads[T], source?: CommandSource): LensCommand<T>;
/** Create an agent message */
export declare function createAgentMessage<T extends AgentMessageType>(type: T, payload: AgentPayloads[T]): AgentMessage<T>;
//# sourceMappingURL=types.d.ts.map