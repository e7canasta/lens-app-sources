/// <reference types="vite/client" />

// Global constants injected by Vite (see vite.config.ts)
declare const __MQTT_URL__: string;
declare const __MQTT_TOPIC_PREFIX__: string;

interface ImportMetaEnv {
    readonly VITE_MQTT_URL?: string;
    readonly VITE_MQTT_TOPIC_PREFIX?: string;
    readonly VITE_WEBRTC_API?: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}
