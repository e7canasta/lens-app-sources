/**
 * AgentPrompter - visionOS Liquid Glass AI Text Overlay
 * 
 * Displays agent/AI text responses as a floating prompter overlay.
 * Supports streaming text (delta updates), thinking indicator, and auto-dismiss.
 * 
 * Design: Inspired by visionOS subtitles/captions - minimal, readable, non-intrusive.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import type { AgentMessageType, AgentMessageHandler } from '@webrtc-player/lens-control';

export interface AgentPrompterProps {
    /** Is the prompter visible? */
    visible?: boolean;
    /** Register handler function from useLensControl */
    registerAgentHandler: <T extends AgentMessageType>(
        type: T,
        handler: AgentMessageHandler<T>
    ) => () => void;
    /** Position on screen */
    position?: 'bottom' | 'top' | 'center';
    /** Max width (CSS value) */
    maxWidth?: string;
}

interface PrompterState {
    /** Current displayed text */
    text: string;
    /** Is agent thinking? */
    isThinking: boolean;
    /** Is currently streaming? */
    isStreaming: boolean;
    /** Error message */
    error: string | null;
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
export function AgentPrompter({
    visible = true,
    registerAgentHandler,
    position = 'bottom',
    maxWidth = '80%',
}: AgentPrompterProps) {
    const [state, setState] = useState<PrompterState>({
        text: '',
        isThinking: false,
        isStreaming: false,
        error: null,
    });
    const streamingTextRef = useRef<Map<string, string>>(new Map());

    // Keep timeout ref for cleanup
    const dismissTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Clear any pending dismiss timeout
    const clearDismissTimeout = useCallback(() => {
        if (dismissTimeoutRef.current) {
            clearTimeout(dismissTimeoutRef.current);
            dismissTimeoutRef.current = null;
        }
    }, []);

    // Register all agent handlers
    useEffect(() => {
        console.log('[AgentPrompter] Registering handlers...');
        const unsubscribers: (() => void)[] = [];

        // Handle full text message
        unsubscribers.push(
            registerAgentHandler('text', ({ content, dismissAfterMs }) => {
                console.log('[AgentPrompter] TEXT received:', content);
                clearDismissTimeout();
                
                // Set auto-dismiss if configured
                if (dismissAfterMs && dismissAfterMs > 0) {
                    dismissTimeoutRef.current = setTimeout(() => {
                        console.log('[AgentPrompter] Auto-dismissing');
                        setState(p => ({ ...p, text: '' }));
                    }, dismissAfterMs);
                }
                
                setState(prev => ({
                    ...prev,
                    text: content,
                    isThinking: false,
                    isStreaming: false,
                    error: null,
                }));
            })
        );

        // Handle streaming text delta
        unsubscribers.push(
            registerAgentHandler('text_delta', ({ delta, messageId }) => {
                console.log('[AgentPrompter] TEXT_DELTA received:', delta);
                clearDismissTimeout();
                
                // Accumulate streaming text by messageId
                const current = streamingTextRef.current.get(messageId) || '';
                const updated = current + delta;
                streamingTextRef.current.set(messageId, updated);
                
                setState(prev => ({
                    ...prev,
                    text: updated,
                    isThinking: false,
                    isStreaming: true,
                    error: null,
                }));
            })
        );

        // Handle streaming complete
        unsubscribers.push(
            registerAgentHandler('text_done', ({ messageId, content }) => {
                console.log('[AgentPrompter] TEXT_DONE received');
                streamingTextRef.current.delete(messageId);
                
                setState(prev => ({
                    ...prev,
                    text: content,
                    isStreaming: false,
                }));
            })
        );

        // Handle thinking state
        unsubscribers.push(
            registerAgentHandler('thinking', ({ active }) => {
                console.log('[AgentPrompter] THINKING received:', active);
                setState(prev => ({
                    ...prev,
                    isThinking: active,
                    error: null,
                }));
            })
        );

        // Handle error
        unsubscribers.push(
            registerAgentHandler('error', ({ message }) => {
                console.log('[AgentPrompter] ERROR received:', message);
                setState(prev => ({
                    ...prev,
                    error: message,
                    isThinking: false,
                    isStreaming: false,
                }));
            })
        );

        // Handle clear
        unsubscribers.push(
            registerAgentHandler('clear', () => {
                console.log('[AgentPrompter] CLEAR received');
                clearDismissTimeout();
                streamingTextRef.current.clear();
                setState({
                    text: '',
                    isThinking: false,
                    isStreaming: false,
                    error: null,
                });
            })
        );

        console.log('[AgentPrompter] Handlers registered:', unsubscribers.length);

        return () => {
            console.log('[AgentPrompter] Cleaning up handlers');
            unsubscribers.forEach(unsub => unsub());
            clearDismissTimeout();
        };
    }, [registerAgentHandler, clearDismissTimeout]);

    // Don't render if not visible or no content
    const hasContent = state.text || state.isThinking || state.error;
    if (!visible || !hasContent) {
        return null;
    }

    const positionClass = `prompter--${position}`;

    return (
        <div className={`agent-prompter ${positionClass}`} style={{ maxWidth }}>
            <div className="prompter-glass">
                {/* Thinking indicator */}
                {state.isThinking && (
                    <div className="prompter-thinking">
                        <span className="thinking-dot" />
                        <span className="thinking-dot" />
                        <span className="thinking-dot" />
                    </div>
                )}

                {/* Error state */}
                {state.error && (
                    <div className="prompter-error">
                        <span className="prompter-error-icon">⚠</span>
                        <span className="prompter-error-text">{state.error}</span>
                    </div>
                )}

                {/* Text content */}
                {state.text && !state.error && (
                    <div className="prompter-content">
                        <p className="prompter-text">
                            {state.text}
                            {state.isStreaming && <span className="prompter-cursor">▌</span>}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}

export default AgentPrompter;
