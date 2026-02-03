/**
 * useLocalActions - Local UI Actions Hook
 *
 * Provides direct access to browser APIs and React Router for local-only operations.
 * These actions should NOT go through the control channel (no MQTT publishing).
 *
 * Use this for:
 * - Navigation (routing)
 * - Fullscreen (browser API)
 * - Application reload
 *
 * DO NOT use for remotable commands like set_stream, set_effect, etc.
 */

import { useCallback } from 'react';
import { useNavigate } from '@tanstack/react-router';

export interface LocalActions {
    /** Navigate to a route (TanStack Router) */
    navigateTo: (route: string) => void;
    /** Toggle fullscreen (browser API) */
    toggleFullscreen: () => void;
    /** Enter fullscreen */
    enterFullscreen: () => void;
    /** Exit fullscreen */
    exitFullscreen: () => void;
    /** Reload application (window.location.reload) */
    reloadApp: () => void;
}

export function useLocalActions(): LocalActions {
    const navigate = useNavigate();

    const navigateTo = useCallback((route: string) => {
        console.log(`[LocalActions] Navigating to: ${route}`);
        navigate({ to: route });
    }, [navigate]);

    const enterFullscreen = useCallback(() => {
        console.log('[LocalActions] Entering fullscreen');
        document.documentElement.requestFullscreen?.().catch((err) => {
            console.error('[LocalActions] Fullscreen request failed:', err);
        });
    }, []);

    const exitFullscreen = useCallback(() => {
        console.log('[LocalActions] Exiting fullscreen');
        document.exitFullscreen?.().catch((err) => {
            console.error('[LocalActions] Exit fullscreen failed:', err);
        });
    }, []);

    const toggleFullscreen = useCallback(() => {
        if (document.fullscreenElement) {
            exitFullscreen();
        } else {
            enterFullscreen();
        }
    }, [enterFullscreen, exitFullscreen]);

    const reloadApp = useCallback(() => {
        console.log('[LocalActions] Reloading application');
        window.location.reload();
    }, []);

    return {
        navigateTo,
        toggleFullscreen,
        enterFullscreen,
        exitFullscreen,
        reloadApp,
    };
}
