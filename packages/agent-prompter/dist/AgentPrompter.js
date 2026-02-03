import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * AgentPrompter - visionOS Liquid Glass AI Text Overlay
 *
 * Displays agent/AI text responses as a floating prompter overlay.
 * Supports streaming text (delta updates), thinking indicator, and auto-dismiss.
 *
 * Design: Inspired by visionOS subtitles/captions - minimal, readable, non-intrusive.
 */
import { useState, useEffect, useRef, useCallback } from 'react';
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
export function AgentPrompter({ visible = true, registerAgentHandler, position = 'bottom', maxWidth = '80%', }) {
    const [state, setState] = useState({
        text: '',
        isThinking: false,
        isStreaming: false,
        error: null,
    });
    const streamingTextRef = useRef(new Map());
    // Keep timeout ref for cleanup
    const dismissTimeoutRef = useRef(null);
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
        const unsubscribers = [];
        // Handle full text message
        unsubscribers.push(registerAgentHandler('text', ({ content, dismissAfterMs }) => {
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
        }));
        // Handle streaming text delta
        unsubscribers.push(registerAgentHandler('text_delta', ({ delta, messageId }) => {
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
        }));
        // Handle streaming complete
        unsubscribers.push(registerAgentHandler('text_done', ({ messageId, content }) => {
            console.log('[AgentPrompter] TEXT_DONE received');
            streamingTextRef.current.delete(messageId);
            setState(prev => ({
                ...prev,
                text: content,
                isStreaming: false,
            }));
        }));
        // Handle thinking state
        unsubscribers.push(registerAgentHandler('thinking', ({ active }) => {
            console.log('[AgentPrompter] THINKING received:', active);
            setState(prev => ({
                ...prev,
                isThinking: active,
                error: null,
            }));
        }));
        // Handle error
        unsubscribers.push(registerAgentHandler('error', ({ message }) => {
            console.log('[AgentPrompter] ERROR received:', message);
            setState(prev => ({
                ...prev,
                error: message,
                isThinking: false,
                isStreaming: false,
            }));
        }));
        // Handle clear
        unsubscribers.push(registerAgentHandler('clear', () => {
            console.log('[AgentPrompter] CLEAR received');
            clearDismissTimeout();
            streamingTextRef.current.clear();
            setState({
                text: '',
                isThinking: false,
                isStreaming: false,
                error: null,
            });
        }));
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
    return (_jsx("div", { className: `agent-prompter ${positionClass}`, style: { maxWidth }, children: _jsxs("div", { className: "prompter-glass", children: [state.isThinking && (_jsxs("div", { className: "prompter-thinking", children: [_jsx("span", { className: "thinking-dot" }), _jsx("span", { className: "thinking-dot" }), _jsx("span", { className: "thinking-dot" })] })), state.error && (_jsxs("div", { className: "prompter-error", children: [_jsx("span", { className: "prompter-error-icon", children: "\u26A0" }), _jsx("span", { className: "prompter-error-text", children: state.error })] })), state.text && !state.error && (_jsx("div", { className: "prompter-content", children: _jsxs("p", { className: "prompter-text", children: [state.text, state.isStreaming && _jsx("span", { className: "prompter-cursor", children: "\u258C" })] }) }))] }) }));
}
export default AgentPrompter;
//# sourceMappingURL=AgentPrompter.js.map