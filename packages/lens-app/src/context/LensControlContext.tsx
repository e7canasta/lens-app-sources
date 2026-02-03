/**
 * LensControlContext
 * 
 * Provides control channel to the entire app.
 * Supports both WebSocket and MQTT transports.
 */

import { createContext, useContext, type ReactNode } from 'react';
import { useLensControl, type UseLensControlReturn, type MqttTransportConfig } from '@webrtc-player/lens-control';

const LensControlContext = createContext<UseLensControlReturn | null>(null);

export interface LensControlProviderProps {
    children: ReactNode;
    /** WebSocket/MQTT URL for control server (optional, undefined = local mode) */
    controlUrl?: string;
    /** MQTT-specific options */
    mqttOptions?: Partial<MqttTransportConfig>;
}

export function LensControlProvider({ children, controlUrl, mqttOptions }: LensControlProviderProps) {
    const control = useLensControl({
        url: controlUrl,
        autoConnect: !!controlUrl,
        offlineMode: true,
        // MQTT options are passed through the hook config
        ...(mqttOptions && { mqtt: mqttOptions }),
    });

    return (
        <LensControlContext.Provider value={control}>
            {children}
        </LensControlContext.Provider>
    );
}

/**
 * Hook to access the control channel
 */
export function useControl(): UseLensControlReturn {
    const context = useContext(LensControlContext);
    if (!context) {
        throw new Error('useControl must be used within LensControlProvider');
    }
    return context;
}
