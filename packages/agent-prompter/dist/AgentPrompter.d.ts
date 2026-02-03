/**
 * AgentPrompter - visionOS Liquid Glass AI Text Overlay
 *
 * Displays agent/AI text responses as a floating prompter overlay.
 * Supports streaming text (delta updates), thinking indicator, and auto-dismiss.
 *
 * Design: Inspired by visionOS subtitles/captions - minimal, readable, non-intrusive.
 */
import type { AgentMessageType, AgentMessageHandler } from '@webrtc-player/lens-control';
export interface AgentPrompterProps {
    /** Is the prompter visible? */
    visible?: boolean;
    /** Register handler function from useLensControl */
    registerAgentHandler: <T extends AgentMessageType>(type: T, handler: AgentMessageHandler<T>) => () => void;
    /** Position on screen */
    position?: 'bottom' | 'top' | 'center';
    /** Max width (CSS value) */
    maxWidth?: string;
}
/**
 * AgentPrompter Component
 *
 * Shows AI/agent text in a floating glass panel.
 * Supports:
 * - Full text messages
 * - Streaming text (character by character)
 * - Thinking indicator
 * - Auto-dismiss
 */
export declare function AgentPrompter({ visible, registerAgentHandler, position, maxWidth, }: AgentPrompterProps): import("react/jsx-runtime").JSX.Element | null;
export default AgentPrompter;
//# sourceMappingURL=AgentPrompter.d.ts.map