/**
 * @webrtc-player/lens-control
 * 
 * Multi-channel control system for Lens App.
 * Supports: control commands, agent messages.
 * Transports: WebSocket (raw), MQTT over WebSocket.
 */

// Core
export { ControlChannel } from './ControlChannel';
export type { TransportType, ControlChannelConfigExt } from './ControlChannel';

// MQTT Transport
export { MqttTransport } from './MqttTransport';
export type { MqttTransportConfig, MqttTransportState, MqttTransportEvents } from './MqttTransport';

// React
export { useLensControl } from './useLensControl';
export type { UseLensControlConfig, UseLensControlReturn } from './useLensControl';

// Types - Commands
export type {
    LensCommand,
    LensCommandType,
    CommandPayloads,
    CommandBase,
    CommandSource,
    CommandHandler,
    CommandHandlerMap,
} from './types';

// Types - Agent
export type {
    AgentMessage,
    AgentMessageType,
    AgentPayloads,
    AgentMessageHandler,
    AgentHandlerMap,
    AgentChannelMessage,
} from './types';

// Types - Channel
export type {
    ChannelType,
    ChannelMessage,
    ControlMessage,
} from './types';

// Types - Config & State
export type {
    ControlChannelConfig,
    ControlChannelState,
    ControlChannelEvents,
    ControlChannelEventType,
    LensConfig,
} from './types';

// Utilities
export {
    createCommand,
    createAgentMessage,
    generateCommandId,
    generateMessageId,
} from './types';
