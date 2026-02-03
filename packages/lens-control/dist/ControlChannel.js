/**
 * ControlChannel
 *
 * Multi-channel communication for Lens.
 * Supports: WebSocket (raw) and MQTT transports.
 */
import { createCommand, isRemotable, isLocalOnly } from './types';
import { MqttTransport } from './MqttTransport';
export class ControlChannel {
    constructor(config) {
        this.ws = null;
        this.mqtt = null;
        this.state = 'disconnected';
        this.commandHandlers = {};
        this.agentHandlers = {};
        this.eventListeners = new Map();
        this.reconnectAttempts = 0;
        this.reconnectTimeout = null;
        this.heartbeatInterval = null;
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
    getState() {
        return this.state;
    }
    isConnected() {
        return this.state === 'connected';
    }
    getTransportType() {
        return this.config.transport;
    }
    async connect() {
        if (this.state === 'connected' || this.state === 'connecting') {
            return;
        }
        this.setState('connecting');
        if (this.config.transport === 'mqtt') {
            return this.connectMqtt();
        }
        else {
            return this.connectWebSocket();
        }
    }
    disconnect() {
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
    publish(type, payload, options) {
        const command = createCommand(type, payload, options?.source ?? 'local');
        // Check if command should be published to remote
        const shouldPublishToRemote = this.isConnected() &&
            !options?.forceLocal &&
            isRemotable(type) &&
            options?.source !== 'remote'; // Don't echo remote commands back
        if (shouldPublishToRemote) {
            console.log(`[ControlChannel] Publishing to remote: ${type}`);
            if (this.config.transport === 'mqtt' && this.mqtt) {
                this.mqtt.publishCommand(command);
            }
            else if (this.ws) {
                const message = {
                    channel: 'control',
                    payload: command,
                    timestamp: Date.now(),
                    requestId: command.id,
                };
                this.ws.send(JSON.stringify(message));
            }
        }
        else if (isLocalOnly(type)) {
            console.log(`[ControlChannel] Local-only command: ${type}`);
        }
        // Always execute locally for immediate feedback
        this.executeCommand(command);
        return command;
    }
    /** Register a handler for a command type */
    registerCommandHandler(type, handler) {
        this.commandHandlers[type] = handler;
        return () => {
            if (this.commandHandlers[type] === handler) {
                delete this.commandHandlers[type];
            }
        };
    }
    /** Register a handler for agent messages */
    registerAgentHandler(type, handler) {
        this.agentHandlers[type] = handler;
        return () => {
            if (this.agentHandlers[type] === handler) {
                delete this.agentHandlers[type];
            }
        };
    }
    /** Subscribe to channel events */
    on(event, callback) {
        if (!this.eventListeners.has(event)) {
            this.eventListeners.set(event, new Set());
        }
        this.eventListeners.get(event).add(callback);
        return () => {
            this.eventListeners.get(event)?.delete(callback);
        };
    }
    /** Send acknowledgment for a command */
    sendAck(commandId, success, error) {
        this.publish('ack', { commandId, success, error }, { source: 'system' });
    }
    dispose() {
        this.disconnect();
        this.commandHandlers = {};
        this.agentHandlers = {};
        this.eventListeners.clear();
    }
    // =========================================================================
    // TRANSPORT CONNECTIONS
    // =========================================================================
    detectTransport(url) {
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
    async connectMqtt() {
        return new Promise((resolve, reject) => {
            const mqttConfig = {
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
    mapMqttState(mqttState) {
        switch (mqttState) {
            case 'connected': return 'connected';
            case 'connecting': return 'connecting';
            case 'reconnecting': return 'reconnecting';
            case 'error': return 'error';
            default: return 'disconnected';
        }
    }
    async connectWebSocket() {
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
            }
            catch (error) {
                this.setState('error');
                reject(error);
            }
        });
    }
    // =========================================================================
    // MESSAGE HANDLING
    // =========================================================================
    setState(newState) {
        if (this.state === newState)
            return;
        const previousState = this.state;
        this.state = newState;
        this.emit('state-change', { state: newState, previousState });
    }
    emit(event, payload) {
        this.eventListeners.get(event)?.forEach(callback => {
            try {
                callback(payload);
            }
            catch (err) {
                console.error(`[ControlChannel] Error in event handler for ${event}:`, err);
            }
        });
    }
    handleWebSocketMessage(data) {
        try {
            const message = JSON.parse(data);
            switch (message.channel) {
                case 'control':
                    this.handleControlMessage(message.payload);
                    break;
                case 'agent':
                    this.handleAgentMessage(message.payload);
                    break;
                default:
                    console.log(`[ControlChannel] Unknown channel: ${message.channel}`);
            }
        }
        catch (error) {
            console.error('[ControlChannel] Failed to parse message:', error);
        }
    }
    handleControlMessage(command) {
        this.emit('command', { command });
        this.executeCommand(command);
    }
    handleAgentMessage(message) {
        console.log('[ControlChannel] Agent message received:', message.type, message);
        this.emit('agent-message', { message });
        this.executeAgentHandler(message);
    }
    executeCommand(command) {
        const handler = this.commandHandlers[command.type];
        if (handler) {
            try {
                console.log(`[ControlChannel] Executing command: ${command.type}`);
                const result = handler(command.payload, command);
                if (result instanceof Promise) {
                    result.catch(err => {
                        console.error(`[ControlChannel] Handler error for ${command.type}:`, err);
                    });
                }
            }
            catch (err) {
                console.error(`[ControlChannel] Handler error for ${command.type}:`, err);
            }
        }
    }
    executeAgentHandler(message) {
        const handler = this.agentHandlers[message.type];
        console.log('[ControlChannel] executeAgentHandler:', message.type, 'handler found:', !!handler);
        if (handler) {
            try {
                console.log('[ControlChannel] Calling agent handler with payload:', message.payload);
                handler(message.payload, message);
            }
            catch (err) {
                console.error(`[ControlChannel] Agent handler error for ${message.type}:`, err);
            }
        }
        else {
            console.warn('[ControlChannel] No handler registered for agent message type:', message.type);
        }
    }
    // =========================================================================
    // WEBSOCKET RECONNECTION & HEARTBEAT
    // =========================================================================
    handleDisconnect(reason) {
        this.stopHeartbeat();
        this.ws = null;
        if (this.config.autoReconnect && this.reconnectAttempts < this.config.maxReconnectAttempts) {
            this.setState('reconnecting');
            this.scheduleReconnect();
        }
        else {
            this.setState('disconnected');
        }
        this.emit('disconnected', { reason });
    }
    scheduleReconnect() {
        this.clearReconnectTimeout();
        const delay = this.config.reconnectDelayMs * Math.pow(2, this.reconnectAttempts);
        console.log(`[ControlChannel] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts + 1})`);
        this.reconnectTimeout = setTimeout(() => {
            this.reconnectAttempts++;
            this.connect().catch(() => { });
        }, delay);
    }
    clearReconnectTimeout() {
        if (this.reconnectTimeout) {
            clearTimeout(this.reconnectTimeout);
            this.reconnectTimeout = null;
        }
    }
    startHeartbeat() {
        if (this.config.transport !== 'websocket')
            return; // MQTT has its own keepalive
        this.stopHeartbeat();
        this.heartbeatInterval = setInterval(() => {
            if (this.isConnected()) {
                this.publish('ping', { echo: Date.now().toString() }, { source: 'system' });
            }
        }, this.config.heartbeatMs);
    }
    stopHeartbeat() {
        if (this.heartbeatInterval) {
            clearInterval(this.heartbeatInterval);
            this.heartbeatInterval = null;
        }
    }
}
//# sourceMappingURL=ControlChannel.js.map