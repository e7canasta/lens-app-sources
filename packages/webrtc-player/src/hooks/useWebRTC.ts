import { useEffect, useRef, useState, useCallback } from 'react';
import type { UseWebRTCProps, UseWebRTCReturn } from '../types';

interface ExtendedUseWebRTCProps extends UseWebRTCProps {
  onError?: (error: string) => void;
  onConnected?: () => void;
  onDisconnected?: () => void;
  onPlay?: () => void;
  onPause?: () => void;
  onFullscreenChange?: (isFullscreen: boolean) => void;
}

export const useWebRTC = ({
  url,
  autoPlay = false,
  onError,
  onConnected,
  onDisconnected,
  onPlay,
  onPause,
  onFullscreenChange
}: ExtendedUseWebRTCProps): UseWebRTCReturn => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fullscreen API methods
  const requestFullscreen = useCallback(async () => {
    const element = containerRef.current;
    if (!element) return;

    try {
      if (element.requestFullscreen) {
        await element.requestFullscreen();
      } else if ((element as any).webkitRequestFullscreen) {
        await (element as any).webkitRequestFullscreen();
      } else if ((element as any).mozRequestFullScreen) {
        await (element as any).mozRequestFullScreen();
      } else if ((element as any).msRequestFullscreen) {
        await (element as any).msRequestFullscreen();
      }
    } catch (err) {
      console.error('Error entering fullscreen:', err);
      onError?.('Error al entrar en pantalla completa');
    }
  }, [onError]);

  const exitFullscreen = useCallback(async () => {
    try {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if ((document as any).webkitExitFullscreen) {
        await (document as any).webkitExitFullscreen();
      } else if ((document as any).mozCancelFullScreen) {
        await (document as any).mozCancelFullScreen();
      } else if ((document as any).msExitFullscreen) {
        await (document as any).msExitFullscreen();
      }
    } catch (err) {
      console.error('Error exiting fullscreen:', err);
    }
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (isFullscreen) {
      await exitFullscreen();
    } else {
      await requestFullscreen();
    }
  }, [isFullscreen, exitFullscreen, requestFullscreen]);

  // Handle fullscreen change events
  useEffect(() => {
    const handleFullscreenChange = () => {
      const fullscreenElement =
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement;

      const newIsFullscreen = fullscreenElement === containerRef.current;
      setIsFullscreen(newIsFullscreen);
      onFullscreenChange?.(newIsFullscreen);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, [onFullscreenChange]);

  const connect = async () => {
    try {
      setError(null);

      // Create peer connection
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });

      pcRef.current = pc;

      // Add transceivers for receiving video and audio
      pc.addTransceiver('video', { direction: 'recvonly' });
      pc.addTransceiver('audio', { direction: 'recvonly' });

      // Handle incoming tracks
      pc.ontrack = (event) => {
        if (videoRef.current && event.streams[0]) {
          videoRef.current.srcObject = event.streams[0];
          setIsConnected(true);
          onConnected?.();

          if (autoPlay) {
            videoRef.current.play().catch(e => {
              console.error('Error playing video:', e);
              const errorMsg = 'No se pudo reproducir el video automáticamente';
              setError(errorMsg);
              onError?.(errorMsg);
            });
          }
        }
      };

      // Handle connection state changes
      pc.onconnectionstatechange = () => {
        console.log('Connection state:', pc.connectionState);
        if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
          setIsConnected(false);
          setIsPlaying(false);
          onDisconnected?.();
        }
      };

      // Create offer
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      // Send offer to go2rtc
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/sdp',
        },
        body: offer.sdp,
      });

      if (!response.ok) {
        throw new Error(`Error al conectar con go2rtc: ${response.status}`);
      }

      const answerSDP = await response.text();

      // Set remote description
      await pc.setRemoteDescription({
        type: 'answer',
        sdp: answerSDP,
      });

    } catch (err) {
      console.error('Error connecting to WebRTC:', err);
      const errorMsg = err instanceof Error ? err.message : 'Error desconocido';
      setError(errorMsg);
      onError?.(errorMsg);
      disconnect();
    }
  };

  const disconnect = () => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsConnected(false);
    setIsPlaying(false);
    onDisconnected?.();
  };

  const play = async () => {
    if (!isConnected) {
      await connect();
    }

    if (videoRef.current) {
      try {
        await videoRef.current.play();
        setIsPlaying(true);
        onPlay?.();
      } catch (err) {
        console.error('Error playing video:', err);
        const errorMsg = 'Error al reproducir el video';
        setError(errorMsg);
        onError?.(errorMsg);
      }
    }
  };

  const pause = () => {
    if (videoRef.current) {
      videoRef.current.pause();
      setIsPlaying(false);
      onPause?.();
    }
  };

  const togglePlay = () => {
    if (isPlaying) {
      pause();
    } else {
      play();
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, []);

  // Auto-connect if autoPlay is enabled
  useEffect(() => {
    if (autoPlay) {
      connect();
    }
  }, [autoPlay]);

  return {
    videoRef,
    containerRef,
    isConnected,
    isPlaying,
    isFullscreen,
    error,
    play,
    pause,
    togglePlay,
    disconnect,
    requestFullscreen,
    exitFullscreen,
    toggleFullscreen,
  };
};

