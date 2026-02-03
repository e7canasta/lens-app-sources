/** CSS object-fit values for video display */
export type ObjectFitMode = 'cover' | 'contain' | 'fill' | 'none';
export interface UseWebRTCProps {
    url: string;
    autoPlay?: boolean;
}
export interface UseWebRTCReturn {
    videoRef: React.RefObject<HTMLVideoElement>;
    containerRef: React.RefObject<HTMLDivElement>;
    isConnected: boolean;
    isPlaying: boolean;
    isFullscreen: boolean;
    error: string | null;
    play: () => Promise<void>;
    pause: () => void;
    togglePlay: () => void;
    disconnect: () => void;
    requestFullscreen: () => Promise<void>;
    exitFullscreen: () => Promise<void>;
    toggleFullscreen: () => Promise<void>;
}
export interface WebRTCPlayerProps {
    url: string;
    autoPlay?: boolean;
    className?: string;
    /** CSS object-fit for video element (default: 'contain') */
    objectFit?: ObjectFitMode;
    /** Show/hide player controls (default: true) */
    showControls?: boolean;
    /** Enable fullscreen button (default: true) */
    fullscreenEnabled?: boolean;
    /** Callbacks */
    onError?: (error: string) => void;
    onConnected?: () => void;
    onDisconnected?: () => void;
    onPlay?: () => void;
    onPause?: () => void;
    onFullscreenChange?: (isFullscreen: boolean) => void;
}
