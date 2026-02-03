/**
 * ControlChannel
 *
 * Multi-channel communication for Lens.
 * Supports: WebSocket (raw) and MQTT transports.
 */
import type { ControlChannelConfig, ControlChannelState, ControlChannelEvents, ControlChannelEventType, LensCommand, LensCommandType, CommandHandler, AgentMessageType, AgentMessageHandler, CommandSource } from './types';
import { createCommand } from './types';
import type { MqttTransportConfig } from './MqttTransport';
type EventCallback<T extends ControlChannelEventType> = (payload: ControlChannelEvents[T]) => void;
/** Transport type */
export type TransportType = 'websocket' | 'mqtt';
/** Extended config with transport selection */
export interface ControlChannelConfigExt extends ControlChannelConfig {
    /** Transport type (default: 'mqtt' if url starts with mqtt/ws, otherwise 'websocket') */
    transport?: TransportType;
    /** MQTT-specific options */
    mqtt?: Partial<MqttTransportConfig>;
}
export declare class ControlChannel {
    private config;
    private ws;
    private mqtt;
    private state;
    private commandHandlers;
    private agentHandlers;
    private eventListeners;
    private reconnectAttempts;
    private reconnectTimeout;
    private heartbeatInterval;
    constructor(config: ControlChannelConfigExt);
    getState(): ControlChannelState;
    isConnected(): boolean;
    getTransportType(): TransportType;
    connect(): Promise<void>;
    disconnect(): void;
    /** Publish a control command */
    publish<T extends LensCommandType>(type: T, payload: Parameters<typeof createCommand<T>>[1], options?: {
        source?: CommandSource;
        forceLocal?: boolean;
    }): LensCommand<T>;
    /** Register a handler for a command type */
    registerCommandHandler<T extends LensCommandType>(type: T, handler: CommandHandler<T>): () => void;
    /** Register a handler for agent messages */
    registerAgentHandler<T extends AgentMessageType>(type: T, handler: AgentMessageHandler<T>): () => void;
    /** Subscribe to channel events */
    on<T extends ControlChannelEventType>(event: T, callback: EventCallback<T>): () => void;
    /** Send acknowledgment for a command */
    sendAck(commandId: string, success: boolean, error?: string): void;
    dispose(): void;
    private detectTransport;
    private connectMqtt;
    private mapMqttState;
    private connectWebSocket;
    private setState;
    private emit;
    private handleWebSocketMessage;
    private handleControlMessage;
    private handleAgentMessage;
    private executeCommand;
    private executeAgentHandler;
    private handleDisconnect;
    private scheduleReconnect;
    private clearReconnectTimeout;
    private startHeartbeat;
    private stopHeartbeat;
}
export {};
//# sourceMappingURL=ControlChannel.d.ts.map