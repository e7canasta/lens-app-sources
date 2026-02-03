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

import mqtt from 'mqtt';
import type { MqttClient, IClientOptions } from 'mqtt';
import type {
    ChannelType,
    ChannelMessage,
    LensCommand,
    AgentMessage,
} from './types';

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

export type MqttTransportState = 
    | 'disconnected'
    | 'connecting'
    | 'connected'
    | 'reconnecting'
    | 'error';

export interface MqttTransportEvents {
    'state-change': { state: MqttTransportState; previousState: MqttTransportState };
    'message': { channel: ChannelType; payload: unknown };
    'control': { command: LensCommand };
    'agent': { message: AgentMessage };
    'error': { error: Error };
    'connected': Record<string, never>;
    'disconnected': { reason?: string };
}

type EventCallback<K extends keyof MqttTransportEvents> = (payload: MqttTransportEvents[K]) => void;

/**
 * MQTT Transport for Lens Control Channel
 */
export class MqttTransport {
    private config: Required<Omit<MqttTransportConfig, 'username' | 'password'>> & Pick<MqttTransportConfig, 'username' | 'password'>;
    private client: MqttClient | null = null;
    private state: MqttTransportState = 'disconnected';
    private eventListeners: Map<keyof MqttTransportEvents, Set<EventCallback<any>>> = new Map();

    constructor(config: MqttTransportConfig) {
        this.config = {
            url: config.url,
            topicPrefix: config.topicPrefix ?? 'lens',
            clientId: config.clientId ?? `lens_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            autoReconnect: config.autoReconnect ?? true,
            reconnectDelayMs: config.reconnectDelayMs ?? 1000,
            keepAliveSeconds: config.keepAliveSeconds ?? 30,
            qos: config.qos ?? 1,
            username: config.username,
            password: config.password,
        };
    }

    // =========================================================================
    // PUBLIC API
    // =========================================================================

    getState(): MqttTransportState {
        return this.state;
    }

    isConnected(): boolean {
        return this.state === 'connected';
    }

    /**
     * Get topic for a channel
     */
    getTopic(channel: ChannelType): string {
        return `${this.config.topicPrefix}/${channel}`;
    }

    /**
     * Connect to MQTT broker
     */
    async connect(): Promise<void> {
        if (this.state === 'connected' || this.state === 'connecting') {
            return;
        }

        this.setState('connecting');

        return new Promise((resolve, reject) => {
            const options: IClientOptions = {
                clientId: this.config.clientId,
                keepalive: this.config.keepAliveSeconds,
                reconnectPeriod: this.config.autoReconnect ? this.config.reconnectDelayMs : 0,
                connectTimeout: 10000,
                username: this.config.username,
                password: this.config.password,
            };

            try {
                this.client = mqtt.connect(this.config.url, options);

                this.client.on('connect', () => {
                    this.setState('connected');
                    this.subscribeToChannels();
                    this.emit('connected', {});
                    resolve();
                });

                this.client.on('reconnect', () => {
                    this.setState('reconnecting');
                });

                this.client.on('close', () => {
                    if (this.state !== 'disconnected') {
                        this.emit('disconnected', { reason: 'connection closed' });
                    }
                    if (!this.config.autoReconnect) {
                        this.setState('disconnected');
                    }
                });

                this.client.on('error', (error) => {
                    this.emit('error', { error });
                    if (this.state === 'connecting') {
                        this.setState('error');
                        reject(error);
                    }
                });

                this.client.on('message', (topic, payload) => {
                    this.handleMessage(topic, payload);
                });

            } catch (error) {
                this.setState('error');
                reject(error);
            }
        });
    }

    /**
     * Disconnect from MQTT broker
     */
    disconnect(): void {
        if (this.client) {
            this.client.end(true);
            this.client = null;
        }
        this.setState('disconnected');
        this.emit('disconnected', { reason: 'manual' });
    }

    /**
     * Publish a message to a channel
     */
    publish(channel: ChannelType, payload: unknown): void {
        if (!this.client || !this.isConnected()) {
            console.warn('[MqttTransport] Not connected, cannot publish');
            return;
        }

        const topic = this.getTopic(channel);
        const message: ChannelMessage = {
            channel,
            payload,
            timestamp: Date.now(),
        };

        this.client.publish(
            topic,
            JSON.stringify(message),
            { qos: this.config.qos },
            (err) => {
                if (err) {
                    console.error('[MqttTransport] Publish error:', err);
                    this.emit('error', { error: err });
                }
            }
        );
    }

    /**
     * Publish a control command
     */
    publishCommand(command: LensCommand): void {
        this.publish('control', command);
    }

    /**
     * Subscribe to channel events
     */
    on<K extends keyof MqttTransportEvents>(
        event: K,
        callback: EventCallback<K>
    ): () => void {
        if (!this.eventListeners.has(event)) {
            this.eventListeners.set(event, new Set());
        }
        this.eventListeners.get(event)!.add(callback);
        return () => {
            this.eventListeners.get(event)?.delete(callback);
        };
    }

    /**
     * Dispose the transport
     */
    dispose(): void {
        this.disconnect();
        this.eventListeners.clear();
    }

    // =========================================================================
    // PRIVATE METHODS
    // =========================================================================

    private setState(newState: MqttTransportState): void {
        if (this.state === newState) return;
        const previousState = this.state;
        this.state = newState;
        this.emit('state-change', { state: newState, previousState });
    }

    private emit<K extends keyof MqttTransportEvents>(
        event: K,
        payload: MqttTransportEvents[K]
    ): void {
        this.eventListeners.get(event)?.forEach(callback => {
            try {
                callback(payload);
            } catch (err) {
                console.error(`[MqttTransport] Error in event handler for ${event}:`, err);
            }
        });
    }

    private subscribeToChannels(): void {
        if (!this.client) return;

        const channels: ChannelType[] = ['control', 'agent', 'data', 'events', 'state'];
        const topics = channels.map(ch => this.getTopic(ch));

        this.client.subscribe(topics, { qos: this.config.qos }, (err, granted) => {
            if (err) {
                console.error('[MqttTransport] Subscribe error:', err);
                this.emit('error', { error: err });
            } else {
                console.log('[MqttTransport] Subscribed to:', granted?.map(g => g.topic).join(', '));
            }
        });
    }

    private handleMessage(topic: string, payload: Buffer): void {
        try {
            const rawPayload = payload.toString();
            console.log('[MqttTransport] Received on', topic, ':', rawPayload.substring(0, 200));
            
            const data = JSON.parse(rawPayload) as ChannelMessage;
            const channel = this.extractChannel(topic);

            if (!channel) {
                console.warn('[MqttTransport] Unknown topic:', topic);
                return;
            }

            console.log('[MqttTransport] Channel:', channel, 'Payload type:', (data.payload as any)?.type);

            // Emit generic message event
            this.emit('message', { channel, payload: data.payload });

            // Emit channel-specific events
            switch (channel) {
                case 'control':
                    console.log('[MqttTransport] Emitting control command:', (data.payload as LensCommand).type);
                    this.emit('control', { command: data.payload as LensCommand });
                    break;
                case 'agent':
                    console.log('[MqttTransport] Emitting agent message:', (data.payload as AgentMessage).type);
                    this.emit('agent', { message: data.payload as AgentMessage });
                    break;
                // Future: handle data, events, state
            }
        } catch (error) {
            console.error('[MqttTransport] Failed to parse message:', error);
        }
    }

    private extractChannel(topic: string): ChannelType | null {
        const prefix = this.config.topicPrefix + '/';
        if (!topic.startsWith(prefix)) return null;
        return topic.substring(prefix.length) as ChannelType;
    }
}
