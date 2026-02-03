/**
 * WebSocketProvider
 * Connects to WebSocket server for real-time region data
 */

import { Provider } from '../core/Provider';
import type { ProviderConfig, ProviderDataPoint } from '../core/types';

export interface WebSocketProviderConfig extends ProviderConfig {
    /** WebSocket server URL */
    url: string;

    /** WebSocket protocols (optional) */
    protocols?: string | string[];

    /** Authentication token (sent as header if supported, or in first message) */
    authToken?: string;

    /** Heartbeat/ping interval in milliseconds (default: 30000 = 30s) */
    heartbeatMs?: number;

    /** Throttle data emissions to max frequency (default: 33ms = 30fps) */
    throttleMs?: number;
}

/**
 * WebSocketProvider receives real-time region data via WebSocket
 */
export class WebSocketProvider extends Provider<WebSocketProviderConfig> {
    private ws: WebSocket | null = null;
    private heartbeatIntervalId: ReturnType<typeof setInterval> | null = null;
    private lastEmitTime = 0;
    private reconnectAttempts = 0;

    async start(): Promise<void> {
        if (this.state === 'active' || this.state === 'connecting') {
            console.warn('WebSocketProvider already running or connecting');
            return;
        }

        this.setState('connecting');

        try {
            await this.connect();
            this.setState('active');
            this.reconnectAttempts = 0;
        } catch (error) {
            await this.handleError(error as Error);
        }
    }

    async stop(): Promise<void> {
        this.disconnect();
        this.setState('idle');
        this.reconnectAttempts = 0;
    }

    async pause(): Promise<void> {
        // Keep connection alive but stop emitting data
        // (In this implementation, we'll keep receiving but filter out emissions)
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
     * WebSocket Connection
     */

    private async connect(): Promise<void> {
        return new Promise((resolve, reject) => {
            try {
                const { url, protocols } = this.config;

                this.ws = new WebSocket(url, protocols);

                this.ws.onopen = () => {
                    console.log(`WebSocketProvider connected to ${url}`);

                    // Send auth token if provided
                    if (this.config.authToken) {
                        this.send({
                            type: 'auth',
                            token: this.config.authToken
                        });
                    }

                    // Start heartbeat
                    this.startHeartbeat();

                    resolve();
                };

                this.ws.onmessage = (event) => {
                    this.handleMessage(event);
                };

                this.ws.onerror = (error) => {
                    console.error('WebSocket error:', error);
                    reject(new Error('WebSocket connection failed'));
                };

                this.ws.onclose = () => {
                    console.log('WebSocket closed');
                    this.disconnect();

                    if (this.state === 'active') {
                        // Unexpected close, attempt reconnection
                        this.handleError(new Error('WebSocket connection lost'));
                    }
                };
            } catch (error) {
                reject(error);
            }
        });
    }

    private disconnect(): void {
        if (this.heartbeatIntervalId) {
            clearInterval(this.heartbeatIntervalId);
            this.heartbeatIntervalId = null;
        }

        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
    }

    /**
     * Message Handling
     */

    private handleMessage(event: MessageEvent): void {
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

        try {
            const message = JSON.parse(event.data);

            // Handle different message types
            if (message.type === 'pong') {
                // Heartbeat response, ignore
                return;
            }

            if (message.type === 'auth-success') {
                console.log('WebSocketProvider: Authentication successful');
                return;
            }

            if (message.type === 'error') {
                console.error('WebSocketProvider: Server error:', message.error);
                return;
            }

            // Assume it's region data
            const dataPoint: ProviderDataPoint = {
                id: `ws-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                timestamp: message.timestamp ?? Date.now(),
                confidence: message.confidence,
                data: message.regions ?? message // Support both { regions: [...] } and direct array
            };

            this.emit('data', dataPoint);
        } catch (error) {
            console.error('Failed to parse WebSocket message:', error);
        }
    }

    /**
     * Sending Messages
     */

    private send(data: unknown): void {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(data));
        }
    }

    /**
     * Heartbeat
     */

    private startHeartbeat(): void {
        const heartbeatMs = this.config.heartbeatMs ?? 30000;

        this.heartbeatIntervalId = setInterval(() => {
            this.send({ type: 'ping' });
        }, heartbeatMs);
    }

    /**
     * Override error handler to track reconnection attempts
     */
    protected async handleError(error: Error): Promise<void> {
        this.reconnectAttempts++;
        console.log(
            `WebSocketProvider: Reconnection attempt ${this.reconnectAttempts}/${this.config.retry?.maxAttempts ?? 3}`
        );

        await super.handleError(error);
    }
}
