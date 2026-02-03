/**
 * useLensControl Hook
 *
 * React hook for control channel integration.
 * Handles both control commands and agent messages.
 * Supports WebSocket and MQTT transports.
 */
import { useState, useEffect, useRef, useCallback } from 'react';
import { ControlChannel } from './ControlChannel';
export function useLensControl(config = {}) {
    const [state, setState] = useState('disconnected');
    const [lastCommand, setLastCommand] = useState(null);
    const [lastAgentMessage, setLastAgentMessage] = useState(null);
    const channelRef = useRef(null);
    const commandHandlersRef = useRef(new Map());
    const agentHandlersRef = useRef(new Map());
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
    const publish = useCallback((type, payload, options) => {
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
        };
        const handler = commandHandlersRef.current.get(type);
        if (handler) {
            handler(payload, command);
        }
        setLastCommand(command);
        return command;
    }, []);
    const registerHandler = useCallback((type, handler) => {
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
    const registerAgentHandler = useCallback((type, handler) => {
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
//# sourceMappingURL=useLensControl.js.map