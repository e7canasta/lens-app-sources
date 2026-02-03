/**
 * useLensControl Hook
 *
 * React hook for control channel integration.
 * Handles both control commands and agent messages.
 * Supports WebSocket and MQTT transports.
 */
import { ControlChannel, type ControlChannelConfigExt } from './ControlChannel';
import type { MqttTransportConfig } from './MqttTransport';
import type { ControlChannelState, LensCommand, LensCommandType, CommandHandler, CommandPayloads, CommandSource, AgentMessage, AgentMessageType, AgentMessageHandler } from './types';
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
    publish: <T extends LensCommandType>(type: T, payload: CommandPayloads[T], options?: {
        source?: CommandSource;
    }) => LensCommand<T>;
    /** Register command handler */
    registerHandler: <T extends LensCommandType>(type: T, handler: CommandHandler<T>) => () => void;
    /** Register agent message handler */
    registerAgentHandler: <T extends AgentMessageType>(type: T, handler: AgentMessageHandler<T>) => () => void;
    /** Last command */
    lastCommand: LensCommand | null;
    /** Last agent message */
    lastAgentMessage: AgentMessage | null;
    /** Channel instance */
    channel: ControlChannel | null;
}
export declare function useLensControl(config?: UseLensControlConfig): UseLensControlReturn;
//# sourceMappingURL=useLensControl.d.ts.map