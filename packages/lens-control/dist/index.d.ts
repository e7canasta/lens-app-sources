/**
 * @webrtc-player/lens-control
 *
 * Multi-channel control system for Lens App.
 * Supports: control commands, agent messages.
 * Transports: WebSocket (raw), MQTT over WebSocket.
 */
export { ControlChannel } from './ControlChannel';
export type { TransportType, ControlChannelConfigExt } from './ControlChannel';
export { MqttTransport } from './MqttTransport';
export type { MqttTransportConfig, MqttTransportState, MqttTransportEvents } from './MqttTransport';
export { useLensControl } from './useLensControl';
export type { UseLensControlConfig, UseLensControlReturn } from './useLensControl';
export type { LensCommand, LensCommandType, CommandPayloads, CommandBase, CommandSource, CommandHandler, CommandHandlerMap, } from './types';
export type { AgentMessage, AgentMessageType, AgentPayloads, AgentMessageHandler, AgentHandlerMap, AgentChannelMessage, } from './types';
export type { ChannelType, ChannelMessage, ControlMessage, } from './types';
export type { ControlChannelConfig, ControlChannelState, ControlChannelEvents, ControlChannelEventType, LensConfig, } from './types';
export { createCommand, createAgentMessage, generateCommandId, generateMessageId, } from './types';
//# sourceMappingURL=index.d.ts.map