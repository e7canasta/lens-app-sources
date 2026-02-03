import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '')
    
    return {
        plugins: [react()],
        
        // Environment variables exposed to client
        define: {
            '__MQTT_URL__': JSON.stringify(env.VITE_MQTT_URL || 'ws://localhost:9001'),
            '__MQTT_TOPIC_PREFIX__': JSON.stringify(env.VITE_MQTT_TOPIC_PREFIX || 'lens'),
        },
        
        server: {
            proxy: {
                '/api': {
                    target: 'http://127.0.0.1:1984',
                    changeOrigin: true,
                },
                // WebSocket proxy for MQTT (optional, direct connection works too)
                '/mqtt': {
                    target: 'ws://127.0.0.1:9001',
                    ws: true,
                    changeOrigin: true,
                    rewrite: (path) => path.replace(/^\/mqtt/, ''),
                },
            }
        }
    }
})
