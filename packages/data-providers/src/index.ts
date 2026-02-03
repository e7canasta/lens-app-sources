/**
 * @webrtc-player/data-providers
 * Provider-based data orchestration for WebRTC region primitives
 */

// Core
export { Provider } from './core/Provider';
export { DataOrchestrator } from './core/Orchestrator';
export { RegionDataAdapter } from './core/RegionDataAdapter';
export { TimeSyncManager } from './core/TimeSyncManager';

export type {
    ProviderDataPoint,
    ProviderState,
    ProviderEvent,
    ProviderEventPayload,
    ProviderConfig,
    RetryConfig,
    TimeSyncProtocol,
    MergeStrategy
} from './core/types';

export type {
    ProviderRegionData
} from './core/RegionDataAdapter';

export type {
    OrchestratorConfig
} from './core/Orchestrator';

export type {
    TimeSyncConfig
} from './core/TimeSyncManager';

// Providers
export { MockProvider } from './providers/MockProvider';
export { WebSocketProvider } from './providers/WebSocketProvider';
export { MqttProvider } from './providers/MqttProvider';

export type {
    MockProviderConfig
} from './providers/MockProvider';

export type {
    WebSocketProviderConfig
} from './providers/WebSocketProvider';

export type {
    MqttProviderConfig
} from './providers/MqttProvider';

// Adapters
export { RoboflowAdapter } from './adapters/RoboflowAdapter';

export type {
    RoboflowPrediction,
    RoboflowPredictionPayload,
    RoboflowInferenceMetadata,
    RoboflowImageInfo,
    RoboflowPoint,
    SemanticRegionMetadata
} from './adapters/RoboflowAdapter';

// React
export { useDataOrchestrator } from './react/useDataOrchestrator';

export type {
    UseDataOrchestratorConfig,
    UseDataOrchestratorReturn
} from './react/useDataOrchestrator';
