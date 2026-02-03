# @webrtc-player/region-primitives

Librería "headless" para renderizar regiones de interés (ROIs) sobre video, con soporte para transformación de coordenadas inteligente y efectos pixel-level.

## Características

- 🎯 **Headless**: Lógica de gestión de regiones separada del renderizado
- 📐 **Coordinate Transform**: Mapeo automático entre coordenadas del frame de video y el contenedor visual
- 🖼️ **Multi-Adapter**: SVG, Canvas, WebGL según necesidad
- ⚡ **WebGL Effects**: Blur, pixelate, grayscale a 60fps con GPU
- 🎨 **CSS Backdrop-Filter**: Fallback elegante sin WebGL
- ⚛️ **React Hooks**: Integración con `useRegionEngine`

## Instalación

```bash
npm install @webrtc-player/region-primitives
```

## Adapters Disponibles

| Adapter | Uso | Performance | Efectos |
|---------|-----|-------------|---------|
| **SVGAdapter** | Overlays, color-splash, backdrop-filter | 60fps | stroke, fill, glow, backdrop blur/grayscale |
| **WebGLAdapter** | Blur, pixelate, grayscale | 60fps @ 1080p | blur, pixelate, grayscale (composable) |
| **CanvasAdapter** | Fallback CPU | 30fps | blur, pixelate |
| **CanvasWorkerAdapter** | Fallback off-thread | 15-20fps | blur, pixelate |

## Uso Básico

```tsx
import { 
    RegionEngine, 
    SVGAdapter, 
    WebGLAdapter,
    CoordinateTransform 
} from '@webrtc-player/region-primitives';

// 1. Crear engine
const engine = new RegionEngine();

// 2. Elegir adapter según efecto
const adapter = supportsWebGL() 
    ? new WebGLAdapter()   // GPU blur/grayscale
    : new SVGAdapter();    // CSS backdrop-filter fallback

adapter.mount(containerElement);

// 3. Configurar transformación
const transform = new CoordinateTransform({
    frame: { width: 1920, height: 1080 },
    display: { width: window.innerWidth, height: window.innerHeight },
    objectFit: 'cover'
});
adapter.setTransform(transform);

// 4. Escuchar eventos de render
engine.on('render', (_, data) => {
    adapter.render(data.regions, data.effects);
});

// 5. Agregar regiones
engine.add({
    id: 'roi-1',
    type: 'rect',
    bounds: { x: 500, y: 300, width: 200, height: 150 }
});

// 6. Configurar efectos
engine.setEffects([{
    type: 'blur',
    blurRadius: 8,
    inverse: true,      // Blur OUTSIDE regions
    grayscale: true,    // Also apply grayscale
    grayscaleInverse: true
}]);
```

## Efectos Soportados

### WebGLAdapter (GPU)

```typescript
// Blur inside regions
engine.setEffects([{ type: 'blur', blurRadius: 5 }]);

// Blur outside regions (privacy mode)
engine.setEffects([{ type: 'blur', blurRadius: 8, inverse: true }]);

// Focus mode: blur + grayscale outside, color + sharp inside
engine.setEffects([{
    type: 'blur',
    blurRadius: 5,
    inverse: true,
    grayscale: true,
    grayscaleInverse: true
}]);

// Pixelate
engine.setEffects([{ type: 'pixelate', pixelBlockSize: 10 }]);
```

### SVGAdapter (CSS)

```typescript
// Color splash (requires dual-video setup)
engine.setEffects([{
    type: 'color-splash',
    color: 'rgba(255, 0, 255, 0.7)',
    fillOpacity: 0.7
}]);

// Backdrop blur/grayscale (CSS fallback)
engine.setEffects([{
    type: 'blur',
    blurRadius: 10,
    inverse: true,
    grayscale: true,
    grayscaleInverse: true
}]);

// Highlight with glow
engine.setEffects([{
    type: 'highlight',
    color: 'rgba(255, 255, 0, 0.9)',
    strokeWidth: 3
}]);
```

## Tipos de Regiones

```typescript
// Rectangle
engine.add({
    id: 'rect-1',
    type: 'rect',
    bounds: { x: 100, y: 100, width: 200, height: 150 },
    label: 'Person'
});

// Circle
engine.add({
    id: 'circle-1',
    type: 'circle',
    center: { x: 500, y: 300 },
    radius: 100
});

// Polygon
engine.add({
    id: 'poly-1',
    type: 'polygon',
    points: [
        { x: 100, y: 100 },
        { x: 200, y: 50 },
        { x: 300, y: 100 },
        { x: 250, y: 200 },
        { x: 150, y: 200 }
    ]
});
```

## React Hook

```tsx
import { useRegionEngine } from '@webrtc-player/region-primitives';

function VideoOverlay() {
    const { engine, add, remove, clear, count } = useRegionEngine();
    
    // engine es estable entre renders
    // add/remove/clear son memoizados
    
    return <div>Regions: {count}</div>;
}
```

## Arquitectura

```
┌─────────────────────────────────────────────────────────┐
│                    RegionEngine                          │
│  - regions: Map<id, Region>                              │
│  - effects: RegionEffect[]                               │
│  - emit('render', { regions, effects })                  │
└─────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│                   RenderAdapter                          │
│  - mount(container)                                      │
│  - setTransform(transform)                               │
│  - render(regions, effects)                              │
│  - unmount()                                             │
├─────────────────────────────────────────────────────────┤
│  SVGAdapter    │  WebGLAdapter   │  CanvasWorkerAdapter  │
│  - Overlays    │  - GPU effects  │  - CPU fallback       │
│  - backdrop-   │  - blur/gray    │  - Web Worker         │
│    filter      │    composable   │                       │
└─────────────────────────────────────────────────────────┘
```

## Performance

| Escenario | Adapter | FPS | CPU |
|-----------|---------|-----|-----|
| 100 regiones, sin efectos | SVG | 60 | <5% |
| 50 regiones, blur @ 1080p | WebGL | 60 | <5% |
| 10 regiones, blur @ 1080p | Canvas Worker | 15-20 | 30% |
| Backdrop blur (CSS) | SVG | 30-60 | 10-20% |

## ADRs Relacionados

- [ADR-0008: Headless Region Primitives](../../docs/adr/0008-headless-region-primitives.md)
- [ADR-0011: Pixel-Level Effects Architecture](../../docs/adr/0011-pixel-level-effects-architecture.md)
- [ADR-0012: WebGL Composable Effects](../../docs/adr/0012-webgl-composable-effects.md)
- [ADR-0013: SVG Backdrop-Filter Fallback](../../docs/adr/0013-svg-backdrop-filter-fallback.md)
