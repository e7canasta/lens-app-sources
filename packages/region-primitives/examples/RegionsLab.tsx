/**
 * Regions Lab - Test region-primitives over video
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { Link } from '@tanstack/react-router';
import { useWebRTC } from '@webrtc-player/core';
import {
    RegionEngine,
    SVGAdapter,
    CoordinateTransform,
    type Region,
} from '@webrtc-player/region-primitives';

// Sample regions for demo
const sampleRegions: Region[] = [
    {
        id: 'rect-1',
        type: 'rect',
        label: 'Detection 1',
        bounds: { x: 100, y: 100, width: 200, height: 150 },
    },
    {
        id: 'circle-1',
        type: 'circle',
        label: 'Detection 2',
        center: { x: 500, y: 300 },
        radius: 80,
    },
    {
        id: 'polygon-1',
        type: 'polygon',
        label: 'ROI Zone',
        points: [
            { x: 700, y: 100 },
            { x: 900, y: 150 },
            { x: 850, y: 350 },
            { x: 650, y: 300 },
        ],
    },
];

export default function RegionsLab() {
    const containerRef = useRef<HTMLDivElement>(null);
    const engineRef = useRef<RegionEngine | null>(null);
    const adapterRef = useRef<SVGAdapter | null>(null);
    const [regionCount, setRegionCount] = useState(0);

    const { videoRef, isPlaying, play } = useWebRTC({
        url: '/api/webrtc?src=live.4',
        autoPlay: true,
    });

    // Initialize engine and adapter
    useEffect(() => {
        if (!containerRef.current) return;

        const engine = new RegionEngine();
        const adapter = new SVGAdapter();

        engineRef.current = engine;
        adapterRef.current = adapter;

        // Mount adapter
        adapter.mount(containerRef.current);

        // Setup transform (assuming 1920x1080 source)
        const transform = new CoordinateTransform({
            frame: { width: 1920, height: 1080 },
            display: {
                width: containerRef.current.clientWidth,
                height: containerRef.current.clientHeight
            },
            objectFit: 'cover',
        });
        adapter.setTransform(transform);
        adapter.setDimensions({
            width: containerRef.current.clientWidth,
            height: containerRef.current.clientHeight,
        });

        // Subscribe to render events
        engine.on('render', (_, data) => {
            const { regions, effects } = data as { regions: Region[]; effects: unknown[] };
            adapter.render(regions, effects as never[]);
            setRegionCount(regions.length);
        });

        // Handle resize
        const resizeObserver = new ResizeObserver((entries) => {
            for (const entry of entries) {
                const { width, height } = entry.contentRect;
                transform.update({ display: { width, height } });
                adapter.setDimensions({ width, height });
                engine.forceRender();
            }
        });
        resizeObserver.observe(containerRef.current);

        return () => {
            resizeObserver.disconnect();
            adapter.unmount();
            engine.dispose();
        };
    }, []);

    // Add sample regions
    const handleAddSamples = useCallback(() => {
        if (!engineRef.current) return;
        engineRef.current.clear();
        engineRef.current.addBatch(sampleRegions);
    }, []);

    // Add random region
    const handleAddRandom = useCallback(() => {
        if (!engineRef.current) return;
        const id = `random-${Date.now()}`;
        const region: Region = {
            id,
            type: 'rect',
            label: `Random ${regionCount + 1}`,
            bounds: {
                x: Math.random() * 1500,
                y: Math.random() * 800,
                width: 100 + Math.random() * 200,
                height: 80 + Math.random() * 150,
            },
        };
        engineRef.current.add(region);
    }, [regionCount]);

    // Clear regions
    const handleClear = useCallback(() => {
        engineRef.current?.clear();
    }, []);

    return (
        <div className="min-h-screen bg-black">
            {/* Header */}
            <div className="absolute top-0 left-0 right-0 z-10 p-4 bg-gradient-to-b from-black/80 to-transparent">
                <div className="flex justify-between items-center max-w-6xl mx-auto">
                    <div>
                        <Link to="/labs" className="text-blue-400 hover:text-blue-300 text-sm">
                            ← Labs
                        </Link>
                        <h1 className="text-xl font-bold text-white">Region Primitives</h1>
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={handleAddSamples}
                            className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-4 py-2 rounded-lg"
                        >
                            Add Samples
                        </button>
                        <button
                            onClick={handleAddRandom}
                            className="bg-green-600 hover:bg-green-700 text-white text-sm px-4 py-2 rounded-lg"
                        >
                            + Random
                        </button>
                        <button
                            onClick={handleClear}
                            className="bg-red-600 hover:bg-red-700 text-white text-sm px-4 py-2 rounded-lg"
                        >
                            Clear
                        </button>
                    </div>
                </div>
            </div>

            {/* Video + Regions Container */}
            <div ref={containerRef} className="relative w-full h-screen">
                <video
                    ref={videoRef}
                    className="w-full h-full object-cover"
                    playsInline
                    muted
                    autoPlay
                    onClick={() => !isPlaying && play()}
                />
            </div>

            {/* Status bar */}
            <div className="absolute bottom-0 left-0 right-0 z-10 p-4 bg-gradient-to-t from-black/80 to-transparent">
                <div className="max-w-6xl mx-auto flex justify-between items-center text-white text-sm">
                    <span>Regions: {regionCount}</span>
                    <span className="text-gray-400">Frame: 1920×1080 | Adapter: SVG</span>
                </div>
            </div>
        </div>
    );
}
