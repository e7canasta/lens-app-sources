/**
 * Base abstract provider class
 * All providers must extend this and implement abstract methods
 */

import type { ProviderConfig, ProviderState, ProviderEvent, ProviderEventPayload } from './types';

export abstract class Provider<TConfig extends ProviderConfig = ProviderConfig> {
    protected config: TConfig;
    protected state: ProviderState = 'idle';
    protected eventHandlers = new Map<ProviderEvent, Set<Function>>();

    constructor(config: TConfig) {
        this.config = config;
    }

    /**
     * Lifecycle Methods (must be implemented by subclasses)
     */

    /** Start the provider (establish connections, begin streaming) */
    abstract start(): Promise<void>;

    /** Stop the provider (close connections, cleanup) */
    abstract stop(): Promise<void>;

    /** Pause data streaming (maintain connection) */
    abstract pause(): Promise<void>;

    /** Resume data streaming */
    abstract resume(): Promise<void>;

    /**
     * State Management
     */

    getState(): ProviderState {
        return this.state;
    }

    getConfig(): TConfig {
        return this.config;
    }

    protected setState(newState: ProviderState): void {
        const previousState = this.state;
        this.state = newState;
        this.emit('state-change', { state: newState, previousState });
    }

    /**
     * Event System
     */

    on<E extends ProviderEvent>(
        event: E,
        handler: (payload: ProviderEventPayload[E]) => void
    ): () => void {
        if (!this.eventHandlers.has(event)) {
            this.eventHandlers.set(event, new Set());
        }
        this.eventHandlers.get(event)!.add(handler);

        // Return unsubscribe function
        return () => {
            this.eventHandlers.get(event)?.delete(handler);
        };
    }

    protected emit<E extends ProviderEvent>(
        event: E,
        payload: ProviderEventPayload[E]
    ): void {
        const handlers = this.eventHandlers.get(event);
        if (handlers) {
            for (const handler of handlers) {
                handler(payload);
            }
        }
    }

    /**
     * Error Handling & Reconnection
     */

    protected async handleError(error: Error): Promise<void> {
        this.setState('error');
        this.emit('error', error);

        if (this.config.retry?.enabled) {
            await this.attemptReconnect();
        }
    }

    private async attemptReconnect(): Promise<void> {
        const { maxAttempts = 3, backoffMs = 1000 } = this.config.retry || {};

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            this.emit('reconnecting', { attempt, maxAttempts });

            await new Promise(resolve => setTimeout(resolve, backoffMs * attempt));

            try {
                await this.stop();
                await this.start();
                return; // Success
            } catch (error) {
                if (attempt === maxAttempts) {
                    await this.handleError(error as Error);
                }
            }
        }
    }

    /**
     * Cleanup
     */

    async dispose(): Promise<void> {
        await this.stop();
        this.eventHandlers.clear();
        this.setState('disposed');
    }
}
