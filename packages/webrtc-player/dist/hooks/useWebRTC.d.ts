import { UseWebRTCProps, UseWebRTCReturn } from '../types';
interface ExtendedUseWebRTCProps extends UseWebRTCProps {
    onError?: (error: string) => void;
    onConnected?: () => void;
    onDisconnected?: () => void;
    onPlay?: () => void;
    onPause?: () => void;
    onFullscreenChange?: (isFullscreen: boolean) => void;
}
export declare const useWebRTC: ({ url, autoPlay, onError, onConnected, onDisconnected, onPlay, onPause, onFullscreenChange }: ExtendedUseWebRTCProps) => UseWebRTCReturn;
export {};
