/**
 * useLensControl Hook
 * 
 * React hook for control channel integration.
 * Handles both control commands and agent messages.
 * Supports WebSocket and MQTT transports.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { ControlChannel, type ControlChannelConfigExt } from './ControlChannel';
import type { MqttTransportConfig } from './MqttTransport';
import type {
    ControlChannelState,
    LensCommand,
    LensCommandType,
    CommandHandler,
    CommandPayloads,
    CommandSource,
    AgentMessage,
    AgentMessageType,
    AgentMessageHandler,
} from './types';

export interface UseLensControlConfig extends Partial<ControlChannelConfigExt> {
    url?: string;
    autoConnect?: boolean;
    /** MQTT-specific options */
    mqtt?: Partial<MqttTransportConfig>;
}

export interface UseLensControlReturn {
    /** Current connection state */
    state: ControlChannelState;
    /** Is connected? */
    isConnected: boolean;
    /** Connect to server */
    connect: () => Promise<void>;
    /** Disconnect */
    disconnect: () => void;
    
    /** Publish a command */
    publish: <T extends LensCommandType>(
        type: T,
        payload: CommandPayloads[T],
        options?: { source?: CommandSource }
    ) => LensCommand<T>;
    
    /** Register command handler */
    registerHandler: <T extends LensCommandType>(
        type: T,
        handler: CommandHandler<T>
    ) => () => void;
    
    /** Register agent message handler */
    registerAgentHandler: <T extends AgentMessageType>(
        type: T,
        handler: AgentMessageHandler<T>
    ) => () => void;
    
    /** Last command */
    lastCommand: LensCommand | null;
    /** Last agent message */
    lastAgentMessage: AgentMessage | null;
    /** Channel instance */
    channel: ControlChannel | null;
}

export function useLensControl(config: UseLensControlConfig = {}): UseLensControlReturn {
    const [state, setState] = useState<ControlChannelState>('disconnected');
    const [lastCommand, setLastCommand] = useState<LensCommand | null>(null);
    const [lastAgentMessage, setLastAgentMessage] = useState<AgentMessage | null>(null);
    const channelRef = useRef<ControlChannel | null>(null);
    const commandHandlersRef = useRef<Map<LensCommandType, CommandHandler<any>>>(new Map());
    const agentHandlersRef = useRef<Map<AgentMessageType, AgentMessageHandler<any>>>(new Map());

    useEffect(() => {
        if (!config.url) {
            channelRef.current = null;
            setState('disconnected');
            return;
        }

        const channel = new ControlChannel({
            url: config.url,
            autoReconnect: config.autoReconnect ?? true,
            maxReconnectAttempts: config.maxReconnectAttempts ?? 5,
            reconnectDelayMs: config.reconnectDelayMs ?? 1000,
            heartbeatMs: config.heartbeatMs ?? 30000,
            offlineMode: config.offlineMode ?? true,
            transport: config.transport,
            mqtt: config.mqtt,
        });

        channelRef.current = channel;

        const unsubState = channel.on('state-change', ({ state }) => setState(state));
        const unsubCommand = channel.on('command', ({ command }) => setLastCommand(command));
        const unsubAgent = channel.on('agent-message', ({ message }) => setLastAgentMessage(message));

        if (config.autoConnect !== false) {
            channel.connect().catch(err => {
                console.error('[useLensControl] Auto-connect failed:', err);
            });
        }

        return () => {
            unsubState();
            unsubCommand();
            unsubAgent();
            channel.dispose();
            channelRef.current = null;
        };
    }, [config.url, config.autoConnect, config.autoReconnect, config.maxReconnectAttempts, config.reconnectDelayMs, config.heartbeatMs, config.offlineMode, config.transport, config.mqtt]);

    const connect = useCallback(async () => {
        if (channelRef.current) {
            await channelRef.current.connect();
        }
    }, []);

    const disconnect = useCallback(() => {
        channelRef.current?.disconnect();
    }, []);

    const publish = useCallback(<T extends LensCommandType>(
        type: T,
        payload: CommandPayloads[T],
        options?: { source?: CommandSource }
    ): LensCommand<T> => {
        if (channelRef.current) {
            return channelRef.current.publish(type, payload, options);
        }
        
        // Local-only mode
        const command = {
            id: `local_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
            type,
            payload,
            source: options?.source ?? 'local',
            timestamp: Date.now(),
        } as LensCommand<T>;

        const handler = commandHandlersRef.current.get(type);
        if (handler) {
            handler(payload, command);
        }
        setLastCommand(command);
        return command;
    }, []);

    const registerHandler = useCallback(<T extends LensCommandType>(
        type: T,
        handler: CommandHandler<T>
    ): (() => void) => {
        commandHandlersRef.current.set(type, handler);

        if (channelRef.current) {
            return channelRef.current.registerCommandHandler(type, handler);
        }

        return () => {
            if (commandHandlersRef.current.get(type) === handler) {
                commandHandlersRef.current.delete(type);
            }
        };
    }, []);

    const registerAgentHandler = useCallback(<T extends AgentMessageType>(
        type: T,
        handler: AgentMessageHandler<T>
    ): (() => void) => {
        agentHandlersRef.current.set(type, handler);

        if (channelRef.current) {
            return channelRef.current.registerAgentHandler(type, handler);
        }

        return () => {
            if (agentHandlersRef.current.get(type) === handler) {
                agentHandlersRef.current.delete(type);
            }
        };
    }, []);

    return {
        state,
        isConnected: state === 'connected',
        connect,
        disconnect,
        publish,
        registerHandler,
        registerAgentHandler,
        lastCommand,
        lastAgentMessage,
        channel: channelRef.current,
    };
}
