# Arquitectura Lens: Digital Twin → Estado/Eventos → Atención → Renderizado

## Principio Fundamental

**El Lens es un OBSERVADOR del Gemelo Digital (Digital Twin).**

El Twin es el dueño de la escena: sabe qué hay (estado) y qué pasa (eventos).
El Lens solo observa, decide qué mostrar, y lo renderiza.

## Dos Naturalezas Temporales

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  STATE-BASED (Frame t PISA Frame t-1)                                       │
│  ════════════════════════════════════                                       │
│                                                                             │
│  "¿Qué hay en la escena AHORA?"                                             │
│                                                                             │
│  • ROIs       → Regiones estáticas (zona cama, baño, riesgo)               │
│  • Marks      → Landmarks fijos (puerta, sensor, ancla)                    │
│  • Points     → Keypoints dinámicos (pose, centroid)                       │
│  • Inferences → Detecciones CV/AI (persona, silla)                         │
│                                                                             │
│  Comportamiento:                                                            │
│  ┌──────────┐    ┌──────────┐    ┌──────────┐                              │
│  │ Frame t-1│ ─► │ Frame t  │ ─► │ Frame t+1│   (reemplazo total)         │
│  └──────────┘    └──────────┘    └──────────┘                              │
│                                                                             │
│  Si no llega frame nuevo → seguir mostrando state(t-1)                     │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│  EVENT-BASED (ACUMULATIVO, ciclo de vida propio)                            │
│  ═══════════════════════════════════════════════                            │
│                                                                             │
│  "¿Qué PASÓ que requiere atención?"                                         │
│                                                                             │
│  • Events → Caída, entrada zona, alarma, track perdido                     │
│                                                                             │
│  Comportamiento:                                                            │
│  ┌──────────┐                                                               │
│  │ Event A  │──► active ──► acknowledged ──► resolved                      │
│  └──────────┘              (user interaction)                              │
│  ┌──────────┐                                                               │
│  │ Event B  │──► active ──────────────────► expired (timeout)              │
│  └──────────┘                                                               │
│  ┌──────────┐                                                               │
│  │ Event C  │──► active (persiste hasta resolución)                        │
│  └──────────┘                                                               │
│                                                                             │
│  Los eventos NO se pisan. Se acumulan. Cada uno tiene su ciclo.            │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

## La Solución: Arquitectura de Capas

```
╔══════════════════════════════════════════════════════════════════════════════╗
║                                                                              ║
║   GEMELO DIGITAL / DIGITAL TWIN                                              ║
║   ═════════════════════════════                                              ║
║                                                                              ║
║   Es el DUEÑO de la escena. Sabe qué hay y qué pasa.                         ║
║   El Lens es solo un observador/visualizador.                                ║
║                                                                              ║
╚══════════════════════════════════════════════════════════════════════════════╝
                          │                           │
                          │ State Channel             │ Event Channel
                          │ (frame by frame)          │ (discrete)
                          ▼                           ▼
┌─────────────────────────────────────┐ ┌─────────────────────────────────────┐
│  SCENE STATE (scene-state.ts)       │ │  SCENE EVENTS (scene-events.ts)     │
│  ═════════════════════════════      │ │  ═══════════════════════════════    │
│                                     │ │                                     │
│  Frame t → pisa Frame t-1           │ │  Acumulativo, ciclo de vida propio  │
│                                     │ │                                     │
│  • ROI       → zonas estáticas      │ │  • SceneEvent   → lo que pasó       │
│  • Mark      → landmarks fijos      │ │  • EventState   → lifecycle (Lens)  │
│  • Point     → keypoints dinámicos  │ │                                     │
│  • Inference → detecciones CV/AI    │ │  Lifecycle:                         │
│                                     │ │  active → acknowledged → resolved   │
│  SceneStateFrame { rois, marks,     │ │          → expired / dismissed      │
│    points, inferences }             │ │                                     │
│                                     │ │  Puede requerir interacción usuario │
└─────────────────────────────────────┘ └─────────────────────────────────────┘
                          │                           │
                          └─────────────┬─────────────┘
                                        │
                                        ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                                                                              │
│   ATTENTION LAYER (attention.ts)                                             │
│   ══════════════════════════════                                            │
│                                                                              │
│   El Lens decide QUÉ MERECE FOCO basado en:                                  │
│   • Estado actual de la escena (SceneStateFrame)                            │
│   • Eventos activos (EventState[])                                          │
│   • Reglas de negocio (AttentionRule[])                                     │
│                                                                              │
│   Reglas ejemplo SafelyYou:                                                  │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │ IF hay evento 'fall-detected' activo                                 │   │
│   │ THEN mode = 'alert', focusOn = persona relacionada                  │   │
│   ├─────────────────────────────────────────────────────────────────────┤   │
│   │ IF inference(persona) intersecta ROI(riesgo)                         │   │
│   │ THEN mode = 'surveillance', focusOn = persona + zona                │   │
│   ├─────────────────────────────────────────────────────────────────────┤   │
│   │ ELSE mode = 'normal'                                                 │   │
│   └─────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
│   Output: AttentionState {                                                   │
│     mode: 'alert',                                                           │
│     focusRegions: [{ geometry: persona, attentionLevel: 1.0 }],             │
│     contextRegions: [],                                                      │
│     annotations: [{ type: 'badge', text: 'CAÍDA' }],                        │
│     alertLevel: 1.0                                                         │
│   }                                                                          │
│                                                                              │
│   Responsable: Equipo de Producto (reglas de negocio)                       │
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
                                        │
                                        │  ImmersiveRenderer.render(state)
                                        ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                                                                              │
│   RENDERING LAYER (rendering.ts)                                             │
│   ══════════════════════════════                                            │
│                                                                              │
│   Aplica EFECTOS VISUALES basado en AttentionState.                         │
│                                                                              │
│   Presets por modo:                                                          │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │ NORMAL:      focus = color           context = color                │   │
│   │ SURVEILLANCE: focus = color+highlight context = grayscale+blur(3)   │   │
│   │ ALERT:       focus = color+glow+pulse context = grayscale+blur(8)   │   │
│   │ PRIVACY:     focus = blur(20)        context = color                │   │
│   └─────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
│   Efectos disponibles:                                                       │
│   • ColorEffect:     grayscale, saturation, brightness                       │
│   • BlurEffect:      gaussian, box, motion blur                              │
│   • HighlightEffect: stroke, glow, animation (pulse)                         │
│   • FillEffect:      color overlay                                           │
│   • Annotations:     labels, badges, indicators                              │
│                                                                              │
│   Responsable: Equipo de UX (estilos visuales)                              │
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
                                        │
                                        │  WebGL / SVG / CSS
                                        ▼
╔══════════════════════════════════════════════════════════════════════════════╗
║                                                                              ║
║   RESULTADO VISUAL                                                           ║
║   ════════════════                                                           ║
║                                                                              ║
║   ┌────────────────────────────────────────────────────────────────────┐    ║
║   │                    GRAYSCALE + BLUR                                │    ║
║   │                                                                    │    ║
║   │                 ┌─────────────────────┐                           │    ║
║   │                 │                     │                           │    ║
║   │                 │   COLOR + SHARP     │ ← Focus region            │    ║
║   │                 │   (persona)         │   (glow pulsante)         │    ║
║   │                 │                     │                           │    ║
║   │                 └─────────────────────┘                           │    ║
║   │                                                                    │    ║
║   │                         ← Context (todo lo demás)                 │    ║
║   └────────────────────────────────────────────────────────────────────┘    ║
║                                                                              ║
╚══════════════════════════════════════════════════════════════════════════════╝
```

## Beneficios

### 1. Separación de Responsabilidades

| Componente | Quién lo define | Qué decide |
|------------|-----------------|------------|
| **Digital Twin** | Equipo Backend/AI | "Qué hay y qué pasa en la escena" |
| **Scene State** | Twin → Lens | "Estado actual: persona en (500,300)" |
| **Scene Events** | Twin → Lens | "Evento: caída detectada" |
| **Event Manager** | Equipo Producto | "Lifecycle del evento, cuándo resolver" |
| **Attention** | Equipo Producto | "Esta persona merece foco por el evento activo" |
| **Rendering** | Equipo UX | "Foco = color vivo + borde rojo pulsante" |

### 2. Separación State vs Events

**State: Reemplazo total**
```typescript
// Frame t-1: persona en (100, 200)
// Frame t:   persona en (105, 203)
// Resultado: solo vemos (105, 203), el anterior desaparece
```

**Events: Acumulativo + Lifecycle**
```typescript
// t=0: Evento "fall-detected" → active
// t=5s: Usuario hace click "Revisar" → acknowledged  
// t=30s: Twin envía "fall-recovered" → resolved
// El evento persiste mientras está active/acknowledged
```

### 3. Testabilidad

Cada capa testeable independientemente:
```typescript
// Test State: validar parsing de SceneStateFrame
test('parse scene state frame', ...);

// Test Events: lifecycle management
test('event transitions to acknowledged on user action', ...);
test('event auto-expires after timeout', ...);

// Test Attention: reglas de negocio
test('active fall event triggers alert mode', ...);

// Test Rendering: efectos por modo
test('alert mode applies red pulsing glow', ...);
```

### 4. Reutilización

**Mismo Twin, diferentes Lens:**
```typescript
// Lens SafelyYou: foco en eventos de caída
const safelyYouRules = [fallAlertRule, riskZoneRule];

// Lens Retail: foco en tiempo de permanencia
const retailRules = [dwellTimeRule, crowdingRule];

// Ambos se suscriben al mismo Twin
```

## Flujo de Datos Completo

```
DIGITAL TWIN (Gemelo Digital)
    │
    ├──────────────────────────────────┬───────────────────────────────────┐
    │                                  │                                   │
    │ State Channel (frame by frame)   │ Event Channel (discrete)          │
    │                                  │                                   │
    ▼                                  ▼                                   │
┌─────────────────────┐    ┌─────────────────────┐                        │
│ SceneStateFrame     │    │ SceneEvent          │                        │
│ { rois, marks,      │    │ { type, severity,   │                        │
│   points,           │    │   relatedIds }      │                        │
│   inferences }      │    │                     │                        │
└─────────────────────┘    └─────────────────────┘                        │
    │ (t pisa t-1)              │ (acumulativo)                           │
    │                           │                                          │
    │                           ▼                                          │
    │                    ┌─────────────────────┐                           │
    │                    │ EventManager        │                           │
    │                    │ (lifecycle: active  │                           │
    │                    │  → ack → resolved)  │                           │
    │                    └─────────────────────┘                           │
    │                           │                                          │
    └───────────────┬───────────┘                                          │
                    │                                                       │
                    ▼                                                       │
         ┌─────────────────────┐                                           │
         │ AttentionModel      │                                           │
         │ (rules engine)      │                                           │
         │ state + events →    │                                           │
         │ AttentionState      │                                           │
         └─────────────────────┘                                           │
                    │                                                       │
                    ▼                                                       │
         ┌─────────────────────┐                                           │
         │ ImmersiveRenderer   │                                           │
         │ (effect presets)    │                                           │
         └─────────────────────┘                                           │
                    │                                                       │
                    ▼                                                       │
         ┌─────────────────────┐                                           │
         │ WebGL/SVG Adapter   │                                           │
         │ (GPU effects)       │                                           │
         └─────────────────────┘                                           │
                    │                                                       │
                    ▼                                                       │
            ┌───────────┐                                                  │
            │  Screen   │ (60fps)                                          │
            └───────────┘                                                  │
```

## Ejemplo Práctico: SafelyYou

### Escenario: Paciente cae en habitación

**1. Twin envía STATE (cada frame):**
```json
{
  "frameId": "f-12345",
  "timestamp": 1706140800000,
  "rois": [{
    "id": "bed-zone",
    "name": "Zona de cama",
    "category": "zone",
    "geometry": { "type": "rect", "bounds": { "x": 100, "y": 100, "width": 400, "height": 300 } }
  }],
  "inferences": [{
    "id": "person-1",
    "class": "person",
    "confidence": 0.95,
    "geometry": { "type": "polygon", "points": [...] },
    "properties": { "action": "fallen", "trackId": "t-42" }
  }]
}
```

**2. Twin envía EVENT (una vez, cuando ocurre):**
```json
{
  "type": "scene-event",
  "event": {
    "id": "evt-001",
    "type": "fall-detected",
    "category": "safety",
    "severity": "critical",
    "timestamp": 1706140800000,
    "relatedIds": ["person-1"],
    "location": { "x": 250, "y": 350 },
    "data": {
      "description": "Posible caída detectada",
      "confidence": 0.92
    },
    "autoResolve": {
      "timeoutMs": 300000
    }
  }
}
```

**3. EventManager (Lens) gestiona el lifecycle:**
```typescript
// Evento llega → se almacena como EventState
{
  event: { /* SceneEvent original */ },
  lifecycleState: 'active',       // Empieza active
  receivedAt: Date.now(),
  visualization: {
    visible: true,
    animationState: 'attention'   // Pulsando para llamar atención
  }
}

// Usuario hace click en "Revisar"
eventManager.acknowledge('evt-001', 'operator-1');
// → lifecycleState: 'acknowledged'
// → animationState: 'acknowledged' (deja de pulsar)

// Más tarde, Twin envía 'fall-recovered' o pasa timeout
// → lifecycleState: 'resolved' o 'expired'
```

**4. AttentionModel evalúa (state + active events):**
```typescript
// Input:
// - state: SceneStateFrame con persona en el piso
// - events: EventState[] con 'fall-detected' active

// Rule: fallAlert (priority 100) matches!
// - condition: activeEvents.some(e => e.event.type === 'fall-detected')
// - action: mode='alert', focusOn=relatedIds, attentionLevel=1.0

// Output: AttentionState
{
  mode: 'alert',
  focusRegions: [{
    id: 'focus-person-1',
    geometry: { /* polygon de persona del state */ },
    attentionLevel: 1.0,
    source: 'inference',
    sourceId: 'person-1'
  }],
  contextRegions: [],
  annotations: [
    { type: 'badge', text: 'CAÍDA', position: { x: 250, y: 320 }, color: '#ff0044' }
  ],
  alertLevel: 1.0,
  timestamp: 1706140800000
}
```

**5. ImmersiveRenderer aplica preset 'alert':**
```typescript
{
  focus: {
    color: { saturation: 1.2, brightness: 0.1 },
    highlight: { color: '#ff0044', width: 4, glow: {...}, animation: 'pulse' }
  },
  context: {
    color: { grayscale: 1 },
    blur: { radius: 8 },
    opacity: 0.7
  }
}
```

**6. Resultado visual:**
- Persona en COLOR VIVO con borde ROJO PULSANTE
- Resto de la imagen en GRIS BORROSO
- Badge "CAÍDA" sobre la persona
- El efecto persiste mientras el evento esté active/acknowledged
- Cuando el evento se resuelve → vuelve a modo normal gradualmente

## Máquinas de Estados: Scene y Lens

Basado en patrones de la industria (NVR/VMS, visionOS, SafelyYou, NVIDIA Omniverse, sistemas de seguridad):

### Scene State: Multidimensional

La escena no tiene UN estado, tiene MÚLTIPLES dimensiones:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  SCENE STATE (Gemelo Digital)                                               │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  MODE (operational context)                                          │   │
│  │  ────────────────────────                                           │   │
│  │  offline → standby → live → playback → simulation → maintenance     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  ACTIVITY LEVEL (what's happening)                                   │   │
│  │  ─────────────────────────────────                                  │   │
│  │  idle → low → normal → elevated → high                              │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  ALERT LEVEL (severity/urgency)                                      │   │
│  │  ──────────────────────────────                                     │   │
│  │  nominal → advisory → caution → warning → alert → critical          │   │
│  │    🟢        🔵         🟡        🟠        🔴       🔴⚡            │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  INTERACTION (bidirectional communication)                           │   │
│  │  ─────────────────────────────────────────                          │   │
│  │  none → listening → talking → controlling → session                 │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Lens State: También Multidimensional

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  LENS STATE                                                                 │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  VIEW MODE (display context)                                         │   │
│  │  ───────────────────────────                                        │   │
│  │  disconnected → minimal → standard → enhanced → immersive → review  │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  ATTENTION MODE (rendering treatment)                                │   │
│  │  ────────────────────────────────────                               │   │
│  │  passive → ambient → observing → attentive → alert → urgent         │   │
│  │    ░░░      ▒▒▒       ▓▓▓        ███        !!!      ⚡⚡⚡           │   │
│  │                                                                      │   │
│  │  + privacy mode (blur sensitive content)                            │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  INTERACTION (user engagement)                                       │   │
│  │  ─────────────────────────────                                      │   │
│  │  idle → hover → active → manipulating → configuring → responding    │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Attention Mode → Efectos de Renderizado

```
┌──────────────┬────────────────────────────────────────────────────────────┐
│ Attention    │ Efecto Visual                                              │
├──────────────┼────────────────────────────────────────────────────────────┤
│ passive      │ Sin efectos, video normal                                  │
│ ambient      │ Highlights sutiles, blanco semitransparente                │
│ observing    │ Highlights verdes, contexto ligeramente desaturado         │
│ attentive    │ Highlights naranjas pulsantes, contexto gris + blur(2)     │
│ alert        │ Highlights rojos pulsantes, contexto gris + blur(4)        │
│ urgent       │ Highlights rojos intensos, contexto gris oscuro + blur(8)  │
│ privacy      │ Blur fuerte (20px) en regiones de foco                     │
└──────────────┴────────────────────────────────────────────────────────────┘
```

### Mapeo Scene → Lens (Reglas de Negocio)

```typescript
// Ejemplos de mapeo por dominio

// Healthcare (SafelyYou)
{ when: { alertLevel: 'critical', hasEvent: 'fall' }, 
  then: { attentionMode: 'urgent', viewMode: 'immersive' } }

// Industrial (NVIDIA Omniverse)
{ when: { mode: 'simulation' }, 
  then: { viewMode: 'enhanced', attentionMode: 'observing' } }

// Security
{ when: { alertLevel: 'alert', hasEvent: 'intrusion' }, 
  then: { attentionMode: 'urgent', viewMode: 'immersive' } }

// Retail
{ when: { activity: 'high' }, 
  then: { attentionMode: 'observing', viewMode: 'enhanced' } }
```

El Lens **reacciona** a la Scene pero **mantiene su propia lógica**:
- Scene en `alert` pero usuario minimizó la UI
- Scene en `idle` pero usuario está en `configuring`
- Scene en `live` pero Lens está en `review` (mirando histórico)

## Analogías con Sistemas Conocidos

| Concepto | SCADA/HMI | Unity/Unreal | Azure Digital Twins |
|----------|-----------|--------------|---------------------|
| **State** | Tags, Process Values | Transform, Physics | Properties, Telemetry |
| **Events** | Alarms (ack, clear) | OnCollision, OnTrigger | Events, Commands |
| **Lifecycle** | Alarm shelving | Event queue | Event handlers |
| **Twin SM** | Process state (running/stopped) | Game state (play/pause) | Operational state |
| **Lens SM** | HMI view state (normal/alarm) | UI state (menu/gameplay) | Dashboard state |

## Próximos Pasos

1. **Implementar LensStateMachine** en `data-providers`
   - Transiciones válidas
   - Reacción a cambios del Twin
   - Manejo de timeouts

2. **Implementar EventManager** en `data-providers`
   - Lifecycle management (active → acknowledged → resolved)
   - Auto-resolve logic
   - User interaction hooks

3. **Actualizar AttentionModel** para recibir `state + events + twinState`
   - Reglas que evalúan los tres
   - Priorización basada en estados

4. **Implementar ImmersiveRenderer** con los adapters existentes
   - Transiciones suaves entre modos
   - Animaciones de eventos (pulse, flash)
   - Efectos por estado

5. **Crear hooks React**
   - `useLensStateMachine()`
   - `useEventManager()`
   - `useAttention(state, events, rules)`
   - `useTwinState()`

6. **Migrar lens-app** a la nueva arquitectura
   - Provider para SceneStateFrame
   - Provider para SceneEvents
   - Suscripción a TwinState
   - LensStateMachine como contexto
