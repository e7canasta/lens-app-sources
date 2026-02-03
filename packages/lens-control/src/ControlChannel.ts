/**
 * ControlChannel
 * 
 * Multi-channel communication for Lens.
 * Supports: WebSocket (raw) and MQTT transports.
 */

import type {
    ControlChannelConfig,
    ControlChannelState,
    ControlChannelEvents,
    ControlChannelEventType,
    LensCommand,
    LensCommandType,
    CommandHandler,
    CommandHandlerMap,
    AgentMessage,
    AgentMessageType,
    AgentMessageHandler,
    AgentHandlerMap,
    ChannelMessage,
    CommandSource,
} from './types';
import { createCommand, isRemotable, isLocalOnly } from './types';
import { MqttTransport } from './MqttTransport';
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

export class ControlChannel {
    private config: Required<ControlChannelConfig> & { transport: TransportType; mqtt: Partial<MqttTransportConfig> };
    private ws: WebSocket | null = null;
    private mqtt: MqttTransport | null = null;
    private state: ControlChannelState = 'disconnected';
    private commandHandlers: CommandHandlerMap = {};
    private agentHandlers: AgentHandlerMap = {};
    private eventListeners: Map<ControlChannelEventType, Set<EventCallback<any>>> = new Map();
    private reconnectAttempts = 0;
    private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
    private heartbeatInterval: ReturnType<typeof setInterval> | null = null;

    constructor(config: ControlChannelConfigExt) {
        // Auto-detect transport from URL
        const detectedTransport = this.detectTransport(config.url);
        
        this.config = {
            url: config.url,
            agentUrl: config.agentUrl ?? config.url,
            autoReconnect: config.autoReconnect ?? true,
            maxReconnectAttempts: config.maxReconnectAttempts ?? 5,
            reconnectDelayMs: config.reconnectDelayMs ?? 1000,
            heartbeatMs: config.heartbeatMs ?? 30000,
            offlineMode: config.offlineMode ?? true,
            transport: config.transport ?? detectedTransport,
            mqtt: config.mqtt ?? {},
        };
    }

    // =========================================================================
    // PUBLIC API
    // =========================================================================

    getState(): ControlChannelState {
        return this.state;
    }

    isConnected(): boolean {
        return this.state === 'connected';
    }

    getTransportType(): TransportType {
        return this.config.transport;
    }

    async connect(): Promise<void> {
        if (this.state === 'connected' || this.state === 'connecting') {
            return;
        }

        this.setState('connecting');

        if (this.config.transport === 'mqtt') {
            return this.connectMqtt();
        } else {
            return this.connectWebSocket();
        }
    }

    disconnect(): void {
        this.stopHeartbeat();
        this.clearReconnectTimeout();
        
        if (this.mqtt) {
            this.mqtt.dispose();
            this.mqtt = null;
        }

        if (this.ws) {
            this.ws.onclose = null;
            this.ws.close();
            this.ws = null;
        }

        this.setState('disconnected');
        this.emit('disconnected', { reason: 'manual' });
    }

    /** Publish a control command */
    publish<T extends LensCommandType>(
        type: T,
        payload: Parameters<typeof createCommand<T>>[1],
        options?: { source?: CommandSource; forceLocal?: boolean }
    ): LensCommand<T> {
        const command = createCommand(type, payload, options?.source ?? 'local');

        // Check if command should be published to remote
        const shouldPublishToRemote =
            this.isConnected() &&
            !options?.forceLocal &&
            isRemotable(type) &&
            options?.source !== 'remote';  // Don't echo remote commands back

        if (shouldPublishToRemote) {
            console.log(`[ControlChannel] Publishing to remote: ${type}`);
            if (this.config.transport === 'mqtt' && this.mqtt) {
                this.mqtt.publishCommand(command);
            } else if (this.ws) {
                const message: ChannelMessage<LensCommand<T>> = {
                    channel: 'control',
                    payload: command,
                    timestamp: Date.now(),
                    requestId: command.id,
                };
                this.ws.send(JSON.stringify(message));
            }
        } else if (isLocalOnly(type)) {
            console.log(`[ControlChannel] Local-only command: ${type}`);
        }

        // Always execute locally for immediate feedback
        this.executeCommand(command);

        return command;
    }

    /** Register a handler for a command type */
    registerCommandHandler<T extends LensCommandType>(
        type: T,
        handler: CommandHandler<T>
    ): () => void {
        this.commandHandlers[type] = handler as CommandHandler<any>;
        return () => {
            if (this.commandHandlers[type] === handler) {
                delete this.commandHandlers[type];
            }
        };
    }

    /** Register a handler for agent messages */
    registerAgentHandler<T extends AgentMessageType>(
        type: T,
        handler: AgentMessageHandler<T>
    ): () => void {
        this.agentHandlers[type] = handler as AgentMessageHandler<any>;
        return () => {
            if (this.agentHandlers[type] === handler) {
                delete this.agentHandlers[type];
            }
        };
    }

    /** Subscribe to channel events */
    on<T extends ControlChannelEventType>(
        event: T,
        callback: EventCallback<T>
    ): () => void {
        if (!this.eventListeners.has(event)) {
            this.eventListeners.set(event, new Set());
        }
        this.eventListeners.get(event)!.add(callback);
        return () => {
            this.eventListeners.get(event)?.delete(callback);
        };
    }

    /** Send acknowledgment for a command */
    sendAck(commandId: string, success: boolean, error?: string): void {
        this.publish('ack', { commandId, success, error }, { source: 'system' });
    }

    dispose(): void {
        this.disconnect();
        this.commandHandlers = {};
        this.agentHandlers = {};
        this.eventListeners.clear();
    }

    // =========================================================================
    // TRANSPORT CONNECTIONS
    // =========================================================================

    private detectTransport(url: string): TransportType {
        // Default to WebSocket for web/tablet compatibility
        // Only use MQTT if explicitly configured or URL contains mqtt indicator
        if (url.includes('/mqtt') || url.startsWith('mqtt://') || url.startsWith('mqtts://')) {
            return 'mqtt';
        }
        // For Mosquitto WebSocket on port 9001, still default to MQTT
        if (url.includes(':9001')) {
            return 'mqtt';
        }
        return 'websocket';
    }

    private async connectMqtt(): Promise<void> {
        return new Promise((resolve, reject) => {
            const mqttConfig: MqttTransportConfig = {
                url: this.config.url,
                autoReconnect: this.config.autoReconnect,
                reconnectDelayMs: this.config.reconnectDelayMs,
                ...this.config.mqtt,
            };

            this.mqtt = new MqttTransport(mqttConfig);

            this.mqtt.on('state-change', ({ state }) => {
                const mappedState = this.mapMqttState(state);
                this.setState(mappedState);
            });

            this.mqtt.on('connected', () => {
                this.reconnectAttempts = 0;
                this.emit('connected', {});
                resolve();
            });

            this.mqtt.on('disconnected', ({ reason }) => {
                this.emit('disconnected', { reason });
            });

            this.mqtt.on('error', ({ error }) => {
                this.emit('error', { error });
                if (this.state === 'connecting') {
                    reject(error);
                }
            });

            this.mqtt.on('control', ({ command }) => {
                this.handleControlMessage(command);
            });

            this.mqtt.on('agent', ({ message }) => {
                this.handleAgentMessage(message);
            });

            this.mqtt.connect().catch(reject);
        });
    }

    private mapMqttState(mqttState: string): ControlChannelState {
        switch (mqttState) {
            case 'connected': return 'connected';
            case 'connecting': return 'connecting';
            case 'reconnecting': return 'reconnecting';
            case 'error': return 'error';
            default: return 'disconnected';
        }
    }

    private async connectWebSocket(): Promise<void> {
        return new Promise((resolve, reject) => {
            try {
                this.ws = new WebSocket(this.config.url);

                this.ws.onopen = () => {
                    this.setState('connected');
                    this.reconnectAttempts = 0;
                    this.startHeartbeat();
                    this.emit('connected', {});
                    resolve();
                };

                this.ws.onclose = (event) => {
                    this.handleDisconnect(event.reason);
                };

                this.ws.onerror = (error) => {
                    this.emit('error', { error: new Error('WebSocket error') });
                    if (this.state === 'connecting') {
                        reject(error);
                    }
                };

                this.ws.onmessage = (event) => {
                    this.handleWebSocketMessage(event.data);
                };
            } catch (error) {
                this.setState('error');
                reject(error);
            }
        });
    }

    // =========================================================================
    // MESSAGE HANDLING
    // =========================================================================

    private setState(newState: ControlChannelState): void {
        if (this.state === newState) return;
        const previousState = this.state;
        this.state = newState;
        this.emit('state-change', { state: newState, previousState });
    }

    private emit<T extends ControlChannelEventType>(
        event: T,
        payload: ControlChannelEvents[T]
    ): void {
        this.eventListeners.get(event)?.forEach(callback => {
            try {
                callback(payload);
            } catch (err) {
                console.error(`[ControlChannel] Error in event handler for ${event}:`, err);
            }
        });
    }

    private handleWebSocketMessage(data: string): void {
        try {
            const message = JSON.parse(data) as ChannelMessage;
            
            switch (message.channel) {
                case 'control':
                    this.handleControlMessage(message.payload as LensCommand);
                    break;
                case 'agent':
                    this.handleAgentMessage(message.payload as AgentMessage);
                    break;
                default:
                    console.log(`[ControlChannel] Unknown channel: ${message.channel}`);
            }
        } catch (error) {
            console.error('[ControlChannel] Failed to parse message:', error);
        }
    }

    private handleControlMessage(command: LensCommand): void {
        this.emit('command', { command });
        this.executeCommand(command);
    }

    private handleAgentMessage(message: AgentMessage): void {
        console.log('[ControlChannel] Agent message received:', message.type, message);
        this.emit('agent-message', { message });
        this.executeAgentHandler(message);
    }

    private executeCommand(command: LensCommand): void {
        const handler = this.commandHandlers[command.type];
        if (handler) {
            try {
                console.log(`[ControlChannel] Executing command: ${command.type}`);
                const result = handler(command.payload as any, command as any);
                if (result instanceof Promise) {
                    result.catch(err => {
                        console.error(`[ControlChannel] Handler error for ${command.type}:`, err);
                    });
                }
            } catch (err) {
                console.error(`[ControlChannel] Handler error for ${command.type}:`, err);
            }
        }
    }

    private executeAgentHandler(message: AgentMessage): void {
        const handler = this.agentHandlers[message.type];
        console.log('[ControlChannel] executeAgentHandler:', message.type, 'handler found:', !!handler);
        if (handler) {
            try {
                console.log('[ControlChannel] Calling agent handler with payload:', message.payload);
                handler(message.payload as any, message as any);
            } catch (err) {
                console.error(`[ControlChannel] Agent handler error for ${message.type}:`, err);
            }
        } else {
            console.warn('[ControlChannel] No handler registered for agent message type:', message.type);
        }
    }

    // =========================================================================
    // WEBSOCKET RECONNECTION & HEARTBEAT
    // =========================================================================

    private handleDisconnect(reason?: string): void {
        this.stopHeartbeat();
        this.ws = null;

        if (this.config.autoReconnect && this.reconnectAttempts < this.config.maxReconnectAttempts) {
            this.setState('reconnecting');
            this.scheduleReconnect();
        } else {
            this.setState('disconnected');
        }

        this.emit('disconnected', { reason });
    }

    private scheduleReconnect(): void {
        this.clearReconnectTimeout();
        const delay = this.config.reconnectDelayMs * Math.pow(2, this.reconnectAttempts);
        console.log(`[ControlChannel] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts + 1})`);
        
        this.reconnectTimeout = setTimeout(() => {
            this.reconnectAttempts++;
            this.connect().catch(() => {});
        }, delay);
    }

    private clearReconnectTimeout(): void {
        if (this.reconnectTimeout) {
            clearTimeout(this.reconnectTimeout);
            this.reconnectTimeout = null;
        }
    }

    private startHeartbeat(): void {
        if (this.config.transport !== 'websocket') return; // MQTT has its own keepalive
        
        this.stopHeartbeat();
        this.heartbeatInterval = setInterval(() => {
            if (this.isConnected()) {
                this.publish('ping', { echo: Date.now().toString() }, { source: 'system' });
            }
        }, this.config.heartbeatMs);
    }

    private stopHeartbeat(): void {
        if (this.heartbeatInterval) {
            clearInterval(this.heartbeatInterval);
            this.heartbeatInterval = null;
        }
    }
}
