/**
 * @webrtc-player/agent-prompter
 *
 * visionOS Liquid Glass AI text overlay component.
 */

export { AgentPrompter } from './AgentPrompter';
export type { AgentPrompterProps } from './AgentPrompter';

// Re-export types from lens-control for convenience
export type {
    AgentMessageType,
    AgentMessageHandler,
    AgentPayloads,
    AgentMessage,
} from '@webrtc-player/lens-control';
