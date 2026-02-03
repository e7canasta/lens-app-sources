/**
 * @webrtc-player/lens-control
 *
 * Multi-channel control system for Lens App.
 * Supports: control commands, agent messages.
 * Transports: WebSocket (raw), MQTT over WebSocket.
 */
// Core
export { ControlChannel } from './ControlChannel';
// MQTT Transport
export { MqttTransport } from './MqttTransport';
// React
export { useLensControl } from './useLensControl';
// Utilities
export { createCommand, createAgentMessage, generateCommandId, generateMessageId, } from './types';
//# sourceMappingURL=index.js.map