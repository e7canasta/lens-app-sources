/**
 * MqttProvider
 * Connects to MQTT broker over WebSocket for real-time inference data
 */

import mqtt from 'mqtt';
import type { MqttClient, IClientOptions } from 'mqtt';
import { Provider } from '../core/Provider';
import type { ProviderConfig, ProviderDataPoint } from '../core/types';
import { RoboflowAdapter, type RoboflowPredictionPayload } from '../adapters/RoboflowAdapter';

export interface MqttProviderConfig extends ProviderConfig {
    /** MQTT broker URL (WebSocket), e.g., 'ws://localhost:9001' */
    brokerUrl: string;

    /** MQTT topic to subscribe to (default: 'inference/predictions') */
    topic?: string;

    /** MQTT QoS level (default: 0) */
    qos?: 0 | 1 | 2;

    /** Throttle data emissions to max frequency (default: 33ms = 30fps) */
    throttleMs?: number;

    /** MQTT client options (username, password, etc.) */
    mqttOptions?: Partial<IClientOptions>;
}

/**
 * MqttProvider receives real-time inference predictions via MQTT WebSocket
 */
export class MqttProvider extends Provider<MqttProviderConfig> {
    private client: MqttClient | null = null;
    private adapter: RoboflowAdapter;
    private lastEmitTime = 0;
    private messageCount = 0;

    constructor(config: MqttProviderConfig) {
        super(config);
        this.adapter = new RoboflowAdapter();
    }

    async start(): Promise<void> {
        if (this.state === 'active' || this.state === 'connecting') {
            console.warn('MqttProvider already running or connecting');
            return;
        }

        this.setState('connecting');

        try {
            await this.connect();
            this.setState('active');
        } catch (error) {
            await this.handleError(error as Error);
        }
    }

    async stop(): Promise<void> {
        this.disconnect();
        this.setState('idle');
        this.messageCount = 0;
    }

    async pause(): Promise<void> {
        // Keep connection alive but stop emitting data
        this.setState('paused');
    }

    async resume(): Promise<void> {
        if (this.state !== 'paused') {
            console.warn('Cannot resume: provider not paused');
            return;
        }
        this.setState('active');
    }

    /**
     * MQTT Connection
     */

    private async connect(): Promise<void> {
        return new Promise((resolve, reject) => {
            const { brokerUrl, mqttOptions } = this.config;

            const options: IClientOptions = {
                clientId: `lens-app-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                clean: true,
                reconnectPeriod: this.config.retry?.enabled ? (this.config.retry.backoffMs ?? 1000) : 0,
                connectTimeout: 10000,
                ...mqttOptions,
            };

            this.client = mqtt.connect(brokerUrl, options);

            this.client.on('connect', () => {
                console.log(`MqttProvider: Connected to ${brokerUrl}`);
                this.subscribe();
                resolve();
            });

            this.client.on('message', (topic, message) => {
                this.handleMessage(topic, message);
            });

            this.client.on('error', (error) => {
                console.error('MqttProvider: Connection error', error);
                if (this.state === 'connecting') {
                    reject(error);
                } else {
                    this.handleError(error);
                }
            });

            this.client.on('close', () => {
                console.log('MqttProvider: Connection closed');
                if (this.state === 'active') {
                    this.handleError(new Error('MQTT connection lost'));
                }
            });

            this.client.on('reconnect', () => {
                console.log('MqttProvider: Attempting reconnection...');
                this.emit('reconnecting', { attempt: 1, maxAttempts: this.config.retry?.maxAttempts ?? 3 });
            });

            // Timeout for initial connection
            setTimeout(() => {
                if (this.state === 'connecting') {
                    reject(new Error('MQTT connection timeout'));
                }
            }, 10000);
        });
    }

    private subscribe(): void {
        if (!this.client) return;

        const topic = this.config.topic ?? 'inference/predictions';
        const qos = this.config.qos ?? 0;

        this.client.subscribe(topic, { qos }, (error) => {
            if (error) {
                console.error(`MqttProvider: Failed to subscribe to ${topic}`, error);
            } else {
                console.log(`MqttProvider: Subscribed to ${topic} (QoS ${qos})`);
            }
        });
    }

    private disconnect(): void {
        if (this.client) {
            this.client.end(true);
            this.client = null;
        }
    }

    /**
     * Message Handling
     */

    private handleMessage(_topic: string, message: Buffer): void {
        // Only emit data if active (not paused)
        if (this.state !== 'active') {
            return;
        }

        // Throttle emissions if configured
        const throttleMs = this.config.throttleMs ?? 33; // 30fps default
        const now = Date.now();

        if (now - this.lastEmitTime < throttleMs) {
            return; // Skip this message (throttled)
        }

        this.lastEmitTime = now;
        this.messageCount++;

        try {
            const payload = JSON.parse(message.toString()) as RoboflowPredictionPayload;

            // DEBUG: Log payload to see what we're receiving
            console.log('[MqttProvider] Received payload:', {
                predictions_count: payload.predictions?.length ?? 0,
                first_prediction: payload.predictions?.[0] ? {
                    has_class: 'class' in payload.predictions[0],
                    has_class_name: 'class_name' in payload.predictions[0],
                    class: payload.predictions[0].class,
                    class_name: payload.predictions[0].class_name,
                    class_id: payload.predictions[0].class_id,
                } : null,
            });

            // Transform Roboflow payload to regions
            const regions = this.adapter.transform(payload);
            
            console.log('[MqttProvider] Adapter returned', regions.length, 'regions');
            if (regions.length > 0) {
                console.log('[MqttProvider] First region metadata:', {
                    hasMetadata: !!regions[0].metadata,
                    semanticClass: regions[0].metadata?.semanticClass,
                    classId: regions[0].metadata?.classId,
                });
            }

            if (regions.length === 0) {
                return;
            }

            // Create data point with transformed regions
            // For live inference data, use current time - the TimeSyncManager will calibrate
            // Using payload timestamp can cause sync issues if clocks are slightly off
            const dataPoint: ProviderDataPoint = {
                id: `mqtt-${this.messageCount}-${payload.inference_metadata?.frame_id ?? now}`,
                timestamp: now, // Use current time for live data - sync manager will calibrate
                confidence: this.calculateAverageConfidence(payload),
                data: { regions }
            };

            this.emit('data', dataPoint);
        } catch (error) {
            console.error('MqttProvider: Failed to parse message', error);
        }
    }

    // Note: extractTimestamp removed - using Date.now() for live data
    // The TimeSyncManager will auto-calibrate the offset

    /**
     * Calculate average confidence across all predictions
     */
    private calculateAverageConfidence(payload: RoboflowPredictionPayload): number {
        const predictions = payload.predictions ?? [];
        if (predictions.length === 0) return 0;

        const sum = predictions.reduce((acc, pred) => acc + (pred.confidence ?? 0), 0);
        return sum / predictions.length;
    }

    /**
     * Get message count for stats
     */
    getMessageCount(): number {
        return this.messageCount;
    }
}
