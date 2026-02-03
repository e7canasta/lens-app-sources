# @webrtc-player/lens-control

Multi-channel control system for Lens App. Provides unified command handling for local UI interactions and remote control via MQTT/WebSocket.

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    MQTT Broker                          │
│              (Mosquitto WebSocket :9001)                │
├─────────────────────────────────────────────────────────┤
│  {prefix}/control   ←→  Control commands               │
│  {prefix}/agent     ←   Agent text messages            │
│  {prefix}/data      ←   Region/detection data          │
│  {prefix}/events    ←   System events                  │
│  {prefix}/state     ←   State machine updates          │
└─────────────────────────────────────────────────────────┘
                         ↕
┌─────────────────────────────────────────────────────────┐
│              ControlChannel                             │
│  ├── MqttTransport (MQTT over WebSocket)               │
│  └── WebSocket (raw)                                   │
└─────────────────────────────────────────────────────────┘
                         ↕
┌─────────────────────────────────────────────────────────┐
│              useLensControl (React Hook)               │
└─────────────────────────────────────────────────────────┘
```

## Installation

```bash
npm install @webrtc-player/lens-control
```

## Usage

### React Hook

```typescript
import { useLensControl } from '@webrtc-player/lens-control';

function MyComponent() {
    const { 
        state,           // 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error'
        isConnected,
        publish,
        registerHandler,
        registerAgentHandler,
    } = useLensControl({
        url: 'ws://localhost:9001',  // MQTT WebSocket URL (optional)
        autoConnect: true,
        offlineMode: true,           // Execute locally when disconnected
    });

    // Publish a command
    const handleFullscreen = () => {
        publish('fullscreen', { enter: true });
    };

    // Register command handler
    useEffect(() => {
        const unsub = registerHandler('set_stream', ({ url }) => {
            console.log('Stream changed to:', url);
        });
        return unsub;
    }, []);

    // Register agent message handler
    useEffect(() => {
        const unsub = registerAgentHandler('text', ({ content }) => {
            console.log('Agent says:', content);
        });
        return unsub;
    }, []);

    return <button onClick={handleFullscreen}>Fullscreen</button>;
}
```

### Direct Channel Usage

```typescript
import { ControlChannel } from '@webrtc-player/lens-control';

const channel = new ControlChannel({
    url: 'ws://localhost:9001',
    transport: 'mqtt',  // or 'websocket'
    mqtt: {
        topicPrefix: 'lens',
        qos: 1,
    },
});

await channel.connect();

channel.registerCommandHandler('fullscreen', ({ enter }) => {
    if (enter) document.documentElement.requestFullscreen();
});

channel.registerAgentHandler('text', ({ content }) => {
    console.log('Agent:', content);
});

channel.publish('set_stream', { url: '/api/webrtc?src=camera1' });
```

## Command Types

| Type | Payload | Description |
|------|---------|-------------|
| `set_stream` | `{ url: string }` | Change video source |
| `set_effect` | `{ enabled: boolean }` | Toggle visual effects |
| `set_config` | `{ config: Partial<LensConfig> }` | Update configuration |
| `fullscreen` | `{ enter: boolean }` | Enter/exit fullscreen |
| `navigate` | `{ route: string }` | Change route |
| `reload` | `{}` | Reload application |
| `ping` / `pong` | `{ echo?: string }` | Heartbeat |
| `ack` | `{ commandId: string, success: boolean }` | Acknowledgment |

## Agent Message Types

| Type | Payload | Description |
|------|---------|-------------|
| `text` | `{ content: string, dismissAfterMs?: number }` | Full text message |
| `text_delta` | `{ delta: string, messageId: string }` | Streaming chunk |
| `text_done` | `{ messageId: string, content: string }` | End of streaming |
| `thinking` | `{ active: boolean }` | Agent thinking state |
| `error` | `{ message: string }` | Error message |
| `clear` | `{}` | Clear prompter |

## Wire Protocol

```json
// Channel message envelope
{
    "channel": "control" | "agent" | "data" | "events" | "state",
    "payload": { /* type-specific */ },
    "timestamp": 1706123456789
}

// Control command example
{
    "channel": "control",
    "payload": {
        "id": "cmd_abc123",
        "type": "fullscreen",
        "payload": { "enter": true },
        "source": "remote",
        "timestamp": 1706123456789
    }
}

// Agent message example
{
    "channel": "agent",
    "payload": {
        "type": "text",
        "payload": {
            "content": "Detected 3 persons in the area.",
            "dismissAfterMs": 5000
        },
        "timestamp": 1706123456789
    }
}
```

## Testing with Mosquitto

```bash
# Subscribe to all messages
mosquitto_sub -h localhost -t 'lens/#' -v

# Send agent text message
mosquitto_pub -h localhost -p 1883 -t "lens/agent" -m '{"channel":"agent","payload":{"type":"text","payload":{"content":"Hello from AI!","dismissAfterMs":5000},"timestamp":1706123456789},"timestamp":1706123456789}'

# Send fullscreen command
mosquitto_pub -h localhost -p 1883 -t "lens/control" -m '{"channel":"control","payload":{"id":"cmd_1","type":"fullscreen","payload":{"enter":true},"source":"remote","timestamp":1706123456789},"timestamp":1706123456789}'
```

## Local-First Mode

By default, the control system works completely offline:

- `offlineMode: true` (default) executes commands locally when disconnected
- No server connection required for basic functionality
- Enable remote control via Settings → Control Channel → Enable Remote Control

## Related ADRs

- [ADR-0017: Agent Prompter Overlay](../../docs/adr/0017-agent-prompter-overlay.md)
- [ADR-0018: Multi-Channel Control System](../../docs/adr/0018-multi-channel-control-system.md)
- [ADR-0019: Local-First with Optional Remote Control](../../docs/adr/0019-local-first-remote-optional.md)
