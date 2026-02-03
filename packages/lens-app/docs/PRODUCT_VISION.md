# Visión del Producto: Lens App & Spatial WebRTC

## Concepto General
La **Lens App** aspira a ser una interfaz de computación espacial ("Spatial Computing") similar a conceptos vistos en **visionOS**, **Snapchat Lens** o **Google Lens**, pero aplicada a streams de video WebRTC de baja latencia (gemelos digitales, monitoreo remoto, teleoperación).

El objetivo es aumentar el stream de video con capas de información ("Applets" o "Widgets") que marcan la atención sobre objetos, personas o regiones de interés (ROI) en tiempo real, alimentadas por canales de inferencia externos (IA/CV) vía WebSocket.

## Principios de Diseño

### 1. Inmersión Primero (Immersive First)
- La experiencia principal es el video a pantalla completa.
- La UI debe ser transparente, efímera y no obstructiva.
- Evitar el "ruido visual". Los controles aparecen solo cuando se necesitan.

### 2. Arquitectura Headless y Desacoplada
- **Renderizado (Lens)**: Responsable solo de dibujar primitivas (SVG, Canvas) sobre el video.
- **Lógica (Provider)**: La inteligencia (qué dibujar) viene de fuera (WebSocket, Workers).
- **Primitivas Agnosticas**: La librería de renderizado no sabe de "personas" o "coches", solo de `rect`, `polygon`, `mask`.

### 3. Labs & Sandboxes
- Dado que la "Lens" es difícil de probar (requiere stream vivo + inferencia real), adoptamos un enfoque de **Labs**.
- **Labs**: Entornos aislados dentro de la app para prototipar nuevas visualizaciones o primitivas sin afectar la experiencia principal.

## Roadmap Técnico

### Fase 1: Fundamentos (Actual)
- [x] Player WebRTC robusto (`@webrtc-player/core`)
- [x] Soporte Fullscreen y ObjectFit nativo
- [x] Librería de primitivas gráficas (`@webrtc-player/region-primitives`)
- [x] App base con routing para Labs (`@webrtc-player/lens-app`)

### Fase 2: Conectividad (Futuro)
- [ ] Cliente WebSocket optimizado para streams de datos de alta frecuencia (60Hz).
- [ ] Sincronización temporal (Time-sync) entre video y metadatos.

### Fase 3: Applets & Composición
- [ ] Sistema de plugins/applets para "descargar" nuevas capacidades de visualización en el Lens.
- [ ] Filtros avanzados (WebGL/WASM) para visión computacional en el cliente (borde, segmentación).
