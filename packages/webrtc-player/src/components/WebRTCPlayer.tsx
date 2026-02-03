import { useWebRTC } from '../hooks/useWebRTC';
import type { WebRTCPlayerProps } from '../types';

export const WebRTCPlayer = ({
  url,
  autoPlay = false,
  className = '',
  objectFit = 'contain',
  showControls = true,
  fullscreenEnabled = true,
  onError,
  onConnected,
  onDisconnected,
  onPlay,
  onPause,
  onFullscreenChange
}: WebRTCPlayerProps) => {
  const {
    videoRef,
    containerRef,
    isConnected,
    isPlaying,
    isFullscreen,
    error,
    togglePlay,
    disconnect,
    toggleFullscreen
  } = useWebRTC({
    url,
    autoPlay,
    onError,
    onConnected,
    onDisconnected,
    onPlay,
    onPause,
    onFullscreenChange
  });

  return (
    <div ref={containerRef} className={`flex flex-col gap-4 ${className}`}>
      <div className="relative bg-black rounded-lg overflow-hidden shadow-xl">
        <video
          ref={videoRef}
          className="w-full aspect-video"
          style={{ objectFit }}
          playsInline
          muted
        />

        {!isConnected && !error && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-900 bg-opacity-75">
            <p className="text-white text-lg">Listo para conectar</p>
          </div>
        )}

        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-red-900 bg-opacity-75">
            <div className="text-center px-4">
              <p className="text-white text-lg font-semibold mb-2">Error</p>
              <p className="text-white text-sm">{error}</p>
            </div>
          </div>
        )}
      </div>

      {showControls && (
        <>
          <div className="flex gap-3">
            <button
              onClick={togglePlay}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200 shadow-md"
            >
              {isPlaying ? 'Pausar' : 'Reproducir'}
            </button>

            {fullscreenEnabled && (
              <button
                onClick={toggleFullscreen}
                className="bg-gray-600 hover:bg-gray-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200 shadow-md"
                title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
              >
                {isFullscreen ? '⛶' : '⛶'}
              </button>
            )}

            {isConnected && (
              <button
                onClick={disconnect}
                className="bg-red-600 hover:bg-red-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200 shadow-md"
              >
                Desconectar
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-sm">
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-gray-400'}`} />
              <span className="text-gray-700 dark:text-gray-300">
                {isConnected ? 'Conectado' : 'Desconectado'}
              </span>
            </div>
            <div className="mx-2 text-gray-400">•</div>
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${isPlaying ? 'bg-blue-500' : 'bg-gray-400'}`} />
              <span className="text-gray-700 dark:text-gray-300">
                {isPlaying ? 'Reproduciendo' : 'Pausado'}
              </span>
            </div>
            {isFullscreen && (
              <>
                <div className="mx-2 text-gray-400">•</div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-purple-500" />
                  <span className="text-gray-700 dark:text-gray-300">Pantalla completa</span>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
};

