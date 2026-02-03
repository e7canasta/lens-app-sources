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
/**
 * MQTT Transport for Lens Control Channel
 */
export class MqttTransport {
    constructor(config) {
        this.client = null;
        this.state = 'disconnected';
        this.eventListeners = new Map();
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
    getState() {
        return this.state;
    }
    isConnected() {
        return this.state === 'connected';
    }
    /**
     * Get topic for a channel
     */
    getTopic(channel) {
        return `${this.config.topicPrefix}/${channel}`;
    }
    /**
     * Connect to MQTT broker
     */
    async connect() {
        if (this.state === 'connected' || this.state === 'connecting') {
            return;
        }
        this.setState('connecting');
        return new Promise((resolve, reject) => {
            const options = {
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
            }
            catch (error) {
                this.setState('error');
                reject(error);
            }
        });
    }
    /**
     * Disconnect from MQTT broker
     */
    disconnect() {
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
    publish(channel, payload) {
        if (!this.client || !this.isConnected()) {
            console.warn('[MqttTransport] Not connected, cannot publish');
            return;
        }
        const topic = this.getTopic(channel);
        const message = {
            channel,
            payload,
            timestamp: Date.now(),
        };
        this.client.publish(topic, JSON.stringify(message), { qos: this.config.qos }, (err) => {
            if (err) {
                console.error('[MqttTransport] Publish error:', err);
                this.emit('error', { error: err });
            }
        });
    }
    /**
     * Publish a control command
     */
    publishCommand(command) {
        this.publish('control', command);
    }
    /**
     * Subscribe to channel events
     */
    on(event, callback) {
        if (!this.eventListeners.has(event)) {
            this.eventListeners.set(event, new Set());
        }
        this.eventListeners.get(event).add(callback);
        return () => {
            this.eventListeners.get(event)?.delete(callback);
        };
    }
    /**
     * Dispose the transport
     */
    dispose() {
        this.disconnect();
        this.eventListeners.clear();
    }
    // =========================================================================
    // PRIVATE METHODS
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
                console.error(`[MqttTransport] Error in event handler for ${event}:`, err);
            }
        });
    }
    subscribeToChannels() {
        if (!this.client)
            return;
        const channels = ['control', 'agent', 'data', 'events', 'state'];
        const topics = channels.map(ch => this.getTopic(ch));
        this.client.subscribe(topics, { qos: this.config.qos }, (err, granted) => {
            if (err) {
                console.error('[MqttTransport] Subscribe error:', err);
                this.emit('error', { error: err });
            }
            else {
                console.log('[MqttTransport] Subscribed to:', granted?.map(g => g.topic).join(', '));
            }
        });
    }
    handleMessage(topic, payload) {
        try {
            const rawPayload = payload.toString();
            console.log('[MqttTransport] Received on', topic, ':', rawPayload.substring(0, 200));
            const data = JSON.parse(rawPayload);
            const channel = this.extractChannel(topic);
            if (!channel) {
                console.warn('[MqttTransport] Unknown topic:', topic);
                return;
            }
            console.log('[MqttTransport] Channel:', channel, 'Payload type:', data.payload?.type);
            // Emit generic message event
            this.emit('message', { channel, payload: data.payload });
            // Emit channel-specific events
            switch (channel) {
                case 'control':
                    console.log('[MqttTransport] Emitting control command:', data.payload.type);
                    this.emit('control', { command: data.payload });
                    break;
                case 'agent':
                    console.log('[MqttTransport] Emitting agent message:', data.payload.type);
                    this.emit('agent', { message: data.payload });
                    break;
                // Future: handle data, events, state
            }
        }
        catch (error) {
            console.error('[MqttTransport] Failed to parse message:', error);
        }
    }
    extractChannel(topic) {
        const prefix = this.config.topicPrefix + '/';
        if (!topic.startsWith(prefix))
            return null;
        return topic.substring(prefix.length);
    }
}
//# sourceMappingURL=MqttTransport.js.map