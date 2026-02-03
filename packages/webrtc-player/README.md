# @webrtc-player/core

Componente React para reproducir streams WebRTC desde go2rtc.

## Características

- Hook `useWebRTC` para control programático
- Componente `WebRTCPlayer` con UI completa
- TypeScript con tipos completos
- Callbacks para eventos (onError, onConnected, etc.)
- Sin dependencias externas (usa WebRTC API nativa)
- Ligero y performante

## Instalación

```bash
npm install @webrtc-player/core
# o
pnpm add @webrtc-player/core
```

## Uso básico

### Componente WebRTCPlayer

```tsx
import { WebRTCPlayer } from '@webrtc-player/core'

function App() {
  return (
    <WebRTCPlayer
      url="/api/webrtc?src=live.4"
      autoPlay={false}
      onConnected={() => console.log('Conectado!')}
      onError={(error) => console.error('Error:', error)}
    />
  )
}
```

### Hook useWebRTC (uso avanzado)

```tsx
import { useWebRTC } from '@webrtc-player/core'

function CustomPlayer() {
  const { videoRef, isConnected, isPlaying, play, pause, disconnect } = useWebRTC({
    url: '/api/webrtc?src=live.4',
    autoPlay: false,
    onConnected: () => console.log('Conectado'),
    onError: (error) => console.error(error)
  })

  return (
    <div>
      <video ref={videoRef} />
      <button onClick={play}>Play</button>
      <button onClick={pause}>Pause</button>
      <p>Estado: {isConnected ? 'Conectado' : 'Desconectado'}</p>
    </div>
  )
}
```

## API

### WebRTCPlayerProps

```ts
interface WebRTCPlayerProps {
  // URL del endpoint WebRTC de go2rtc
  url: string

  // Reproducir automáticamente al conectar (default: false)
  autoPlay?: boolean

  // Clases CSS adicionales
  className?: string

  // CSS object-fit para el video (default: 'contain')
  // Opciones: 'cover' | 'contain' | 'fill' | 'none'
  objectFit?: ObjectFitMode

  // Mostrar/ocultar controles del player (default: true)
  showControls?: boolean

  // Habilitar botón de fullscreen (default: true)
  fullscreenEnabled?: boolean

  // Callbacks opcionales
  onError?: (error: string) => void
  onConnected?: () => void
  onDisconnected?: () => void
  onPlay?: () => void
  onPause?: () => void
  onFullscreenChange?: (isFullscreen: boolean) => void
}
```

### useWebRTC

```ts
const {
  videoRef,          // Ref para el elemento <video>
  containerRef,      // Ref para el container (usado para fullscreen)
  isConnected,       // Estado de conexión
  isPlaying,         // Estado de reproducción
  isFullscreen,      // Estado de pantalla completa
  error,             // Mensaje de error (null si no hay error)
  play,              // Función para reproducir
  pause,             // Función para pausar
  togglePlay,        // Toggle play/pause
  disconnect,        // Desconectar y limpiar recursos
  requestFullscreen, // Entrar en pantalla completa
  exitFullscreen,    // Salir de pantalla completa
  toggleFullscreen   // Toggle fullscreen
} = useWebRTC(props)
```

## Casos de uso

### Página fullscreen

```tsx
<div className="min-h-screen flex items-center justify-center">
  <WebRTCPlayer url="/api/webrtc?src=live.4" className="w-full max-w-4xl" />
</div>
```

### Modo inmersivo (video fondo completo, sin controles)

```tsx
<WebRTCPlayer
  url="/api/webrtc?src=live.4"
  autoPlay={true}
  objectFit="cover"
  showControls={false}
  className="fixed inset-0 w-full h-full"
/>
```

### Anclaje visual contextual (esquina)

```tsx
<div className="fixed bottom-4 right-4 w-64 shadow-2xl">
  <WebRTCPlayer url="/api/webrtc?src=live.4" />
</div>
```

### Grid de múltiples streams

```tsx
<div className="grid grid-cols-2 gap-4">
  <WebRTCPlayer url="/api/webrtc?src=live.1" />
  <WebRTCPlayer url="/api/webrtc?src=live.2" />
  <WebRTCPlayer url="/api/webrtc?src=live.3" />
  <WebRTCPlayer url="/api/webrtc?src=live.4" />
</div>
```

### Con manejo de errores personalizado

```tsx
function App() {
  const [errors, setErrors] = useState<string[]>([])

  return (
    <>
      <WebRTCPlayer
        url="/api/webrtc?src=live.4"
        onError={(error) => setErrors(prev => [...prev, error])}
        onConnected={() => setErrors([])}
      />
      {errors.length > 0 && (
        <div className="error-log">
          {errors.map((err, i) => <div key={i}>{err}</div>)}
        </div>
      )}
    </>
  )
}
```

## Estilos

El componente usa Tailwind CSS. Asegúrate de tener Tailwind configurado en tu proyecto o sobrescribe los estilos con la prop `className`.

## CORS

Este paquete espera que la URL proporcionada sea accesible sin problemas de CORS. Para desarrollo con go2rtc:

**Opción 1: Proxy en Vite**
```ts
// vite.config.ts
export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:1984',
        changeOrigin: true,
      }
    }
  }
})
```

**Opción 2: Configurar CORS en go2rtc**
```yaml
# go2rtc.yaml
api:
  listen: ":1984"
  origin: "*"
```

## Requisitos

- React 18+
- go2rtc servidor
- Navegador con soporte WebRTC

## Licencia

MIT
