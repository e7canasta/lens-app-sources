/**
 * MqttTransport
 *
 * MQTT over WebSocket transport for Lens control channel.
 * Uses Mosquitto broker with WebSocket listener.
 *
 * Topic structure:
 *   {prefix}/control    - Control commands (publish/subscribe)
 *   {prefix}/agent      - Agent messages (subscribe)
 *   {prefix}/data       - Region/detection data (subscribe)
 *   {prefix}/events     - System events (subscribe)
 *   {prefix}/state      - State machine updates (subscribe)
 */
import type { ChannelType, LensCommand, AgentMessage } from './types';
export interface MqttTransportConfig {
    /** MQTT broker WebSocket URL (e.g., ws://localhost:9001) */
    url: string;
    /** Topic prefix (default: 'lens') */
    topicPrefix?: string;
    /** Client ID (auto-generated if not provided) */
    clientId?: string;
    /** Auto-reconnect on disconnect */
    autoReconnect?: boolean;
    /** Reconnect delay in ms */
    reconnectDelayMs?: number;
    /** Keep alive interval in seconds */
    keepAliveSeconds?: number;
    /** QoS level for messages (0, 1, or 2) */
    qos?: 0 | 1 | 2;
    /** Username for authentication */
    username?: string;
    /** Password for authentication */
    password?: string;
}
export type MqttTransportState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error';
export interface MqttTransportEvents {
    'state-change': {
        state: MqttTransportState;
        previousState: MqttTransportState;
    };
    'message': {
        channel: ChannelType;
        payload: unknown;
    };
    'control': {
        command: LensCommand;
    };
    'agent': {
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
type EventCallback<K extends keyof MqttTransportEvents> = (payload: MqttTransportEvents[K]) => void;
/**
 * MQTT Transport for Lens Control Channel
 */
export declare class MqttTransport {
    private config;
    private client;
    private state;
    private eventListeners;
    constructor(config: MqttTransportConfig);
    getState(): MqttTransportState;
    isConnected(): boolean;
    /**
     * Get topic for a channel
     */
    getTopic(channel: ChannelType): string;
    /**
     * Connect to MQTT broker
     */
    connect(): Promise<void>;
    /**
     * Disconnect from MQTT broker
     */
    disconnect(): void;
    /**
     * Publish a message to a channel
     */
    publish(channel: ChannelType, payload: unknown): void;
    /**
     * Publish a control command
     */
    publishCommand(command: LensCommand): void;
    /**
     * Subscribe to channel events
     */
    on<K extends keyof MqttTransportEvents>(event: K, callback: EventCallback<K>): () => void;
    /**
     * Dispose the transport
     */
    dispose(): void;
    private setState;
    private emit;
    private subscribeToChannels;
    private handleMessage;
    private extractChannel;
}
export {};
//# sourceMappingURL=MqttTransport.d.ts.map