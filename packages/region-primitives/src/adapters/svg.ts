/**
 * SVG Render Adapter
 * 
 * Renders regions as SVG elements overlaid on the video.
 * Supports:
 * - SVG masks for grayscale-outside effects
 * - CSS backdrop-filter for blur/grayscale effects (GPU accelerated)
 * - SVG filters (feGaussianBlur, feColorMatrix) for additional effects
 */

import type { RenderAdapter } from './base';
import type { Region, RegionEffect, Dimensions, RectRegion, CircleRegion, PolygonRegion } from '../types';
import type { CoordinateTransform } from '../transform';
import {
    getThermalColor,
    getThermalOpacity,
    getThermalRadiusMultiplier,
    createThermalGradient,
    createThermalBlurFilter,
    getRegionAge,
    DEFAULT_THERMAL_CONFIG,
    type ThermalConfig
} from '../thermal';

const SVG_NS = 'http://www.w3.org/2000/svg';

export class SVGAdapter implements RenderAdapter {
    private container: HTMLElement | null = null;
    private svg: SVGSVGElement | null = null;
    private transform: CoordinateTransform | null = null;
    private dimensions: Dimensions = { width: 0, height: 0 };

    mount(container: HTMLElement): void {
        this.container = container;

        // Create SVG element
        this.svg = document.createElementNS(SVG_NS, 'svg');
        this.svg.setAttribute('class', 'region-overlay');
        this.svg.style.position = 'absolute';
        this.svg.style.top = '0';
        this.svg.style.left = '0';
        this.svg.style.width = '100%';
        this.svg.style.height = '100%';
        this.svg.style.pointerEvents = 'none';
        this.svg.style.overflow = 'visible';

        container.appendChild(this.svg);
    }

    unmount(): void {
        if (this.svg && this.container) {
            this.container.removeChild(this.svg);
        }
        this.svg = null;
        this.container = null;
    }

    setTransform(transform: CoordinateTransform): void {
        this.transform = transform;
    }

    setDimensions(dimensions: Dimensions): void {
        this.dimensions = dimensions;
        if (this.svg) {
            this.svg.setAttribute('viewBox', `0 0 ${dimensions.width} ${dimensions.height}`);
        }
    }

    render(regions: Region[], effects: RegionEffect[]): void {
        if (!this.svg || !this.transform) return;

        // Clear previous content
        this.clear();

        // Check for backdrop-filter effects (blur/grayscale with inverse)
        const backdropEffect = effects.find(e => 
            (e.type === 'blur' || e.grayscale) && e.inverse
        );

        // Check for legacy grayscale-outside effect
        const hasGrayscaleOutside = effects.some(e => e.type === 'grayscale-outside');

        // Create defs for masks/filters
        const defs = document.createElementNS(SVG_NS, 'defs');

        // Always add SVG filter definitions for visual effects
        this.createFilterDefs(defs, effects);

        if (backdropEffect && regions.length > 0) {
            // Create inverse mask for backdrop-filter effect
            this.createBackdropMask(defs, regions);
        }

        if (hasGrayscaleOutside) {
            this.createLegacyMask(defs, regions);
        }

        this.svg.appendChild(defs);

        // Render backdrop-filter overlay if needed
        if (backdropEffect && regions.length > 0) {
            this.renderBackdropOverlay(backdropEffect);
        }

        // Render each region with visual effects (stroke, fill, etc.)
        const g = document.createElementNS(SVG_NS, 'g');
        g.setAttribute('class', 'regions');

        for (const region of regions) {
            const element = this.renderRegion(region, effects);
            if (element) {
                g.appendChild(element);
            }
        }

        this.svg.appendChild(g);
    }

    clear(): void {
        if (this.svg) {
            this.svg.innerHTML = '';
        }
    }

    private renderRegion(region: Region, effects: RegionEffect[]): SVGElement | null {
        if (!this.transform) return null;

        let element: SVGElement | null = null;

        switch (region.type) {
            case 'rect':
                element = this.renderRect(region);
                break;
            case 'circle':
                element = this.renderCircle(region);
                break;
            case 'polygon':
                element = this.renderPolygon(region);
                break;
        }

        if (element) {
            element.setAttribute('data-region-id', region.id);
            this.applyEffects(element, region, effects);
        }

        return element;
    }

    private renderRect(region: RectRegion): SVGRectElement {
        const rect = document.createElementNS(SVG_NS, 'rect');
        const bounds = this.transform!.boundsFrameToDisplay(region.bounds);

        rect.setAttribute('x', String(bounds.x));
        rect.setAttribute('y', String(bounds.y));
        rect.setAttribute('width', String(bounds.width));
        rect.setAttribute('height', String(bounds.height));

        return rect;
    }

    private renderCircle(region: CircleRegion): SVGCircleElement {
        const circle = document.createElementNS(SVG_NS, 'circle');
        const center = this.transform!.frameToDisplay(region.center);
        const radius = this.transform!.radiusFrameToDisplay(region.radius);

        circle.setAttribute('cx', String(center.x));
        circle.setAttribute('cy', String(center.y));
        circle.setAttribute('r', String(radius));

        return circle;
    }

    private renderPolygon(region: PolygonRegion): SVGPolygonElement {
        const polygon = document.createElementNS(SVG_NS, 'polygon');
        const points = region.points
            .map(p => this.transform!.frameToDisplay(p))
            .map(p => `${p.x},${p.y}`)
            .join(' ');

        polygon.setAttribute('points', points);

        return polygon;
    }

    private applyEffects(element: SVGElement, region: Region, effects: RegionEffect[]): void {
        // Default: transparent fill with stroke
        element.setAttribute('fill', 'none');
        element.setAttribute('stroke', 'rgba(59, 130, 246, 0.8)');
        element.setAttribute('stroke-width', '2');

        for (const effect of effects) {
            switch (effect.type) {
                case 'thermal-glow':
                    this.applyThermalGlow(element, region, effect);
                    break;
                case 'stroke':
                    element.setAttribute('stroke', effect.color || 'rgba(59, 130, 246, 0.8)');
                    element.setAttribute('stroke-width', String(effect.strokeWidth || 2));
                    break;
                case 'fill':
                    element.setAttribute('fill', effect.color || 'rgba(59, 130, 246, 0.3)');
                    element.setAttribute('fill-opacity', String(effect.fillOpacity || 0.3));
                    break;
                case 'highlight':
                    element.setAttribute('stroke', effect.color || 'rgba(255, 255, 0, 0.9)');
                    element.setAttribute('stroke-width', String(effect.strokeWidth || 3));
                    // Use SVG glow filter for better performance
                    element.setAttribute('filter', 'url(#glow-filter)');
                    break;
                case 'color-splash':
                    // Vibrant fill with stroke for pop effect on grayscale video
                    element.setAttribute('fill', effect.color || 'rgba(255, 0, 255, 0.7)');
                    element.setAttribute('fill-opacity', String(effect.fillOpacity || 0.7));
                    element.setAttribute('stroke', effect.color || 'rgba(255, 0, 255, 1)');
                    element.setAttribute('stroke-width', String(effect.strokeWidth || 2));
                    element.setAttribute('filter', 'url(#glow-filter)');
                    break;
                case 'blur':
                    // For blur with inverse=true, backdrop-filter handles it
                    // For blur without inverse, apply visual effect to overlay
                    if (!effect.inverse) {
                        element.setAttribute('stroke', effect.color || 'rgba(255, 255, 255, 0.3)');
                        element.setAttribute('stroke-width', String(effect.strokeWidth || 2));
                        element.setAttribute('fill', 'rgba(255, 255, 255, 0.1)');
                        // Apply enhanced blur filter with saturation for glass effect
                        if (effect.grayscale) {
                            element.setAttribute('filter', 'url(#blur-grayscale-saturate-filter)');
                        } else {
                            element.setAttribute('filter', 'url(#blur-saturate-filter)');
                        }
                    }
                    break;
            }
        }
    }

    /**
     * Apply thermal glow effect to region
     * Smooth, thermal-vision-style visualization with color temperature mapping
     */
    private applyThermalGlow(element: SVGElement, region: Region, effect: RegionEffect): void {
        if (!this.svg) return;

        const age = getRegionAge(region.timestamp);
        const confidence = region.confidence || 1.0;

        // Build thermal config from effect parameters
        const thermalConfig: Partial<ThermalConfig> = {
            blurRadius: effect.thermalBlurRadius || DEFAULT_THERMAL_CONFIG.blurRadius,
            falloffDistance: effect.thermalFalloff || DEFAULT_THERMAL_CONFIG.falloffDistance,
            colorScheme: effect.thermalColorScheme || DEFAULT_THERMAL_CONFIG.colorScheme,
            baseHue: effect.thermalBaseHue || DEFAULT_THERMAL_CONFIG.baseHue,
            pulse: effect.thermalPulse || DEFAULT_THERMAL_CONFIG.pulse,
        };

        // Get thermal color and opacity based on age
        const color = getThermalColor(age, thermalConfig);
        const opacity = getThermalOpacity(age, confidence, thermalConfig);
        const radiusMultiplier = getThermalRadiusMultiplier(confidence);

        // Create unique gradient ID for this region
        const gradientId = `thermal-gradient-${region.id}`;

        // Find or create defs
        let defs = this.svg.querySelector('defs');
        if (!defs) {
            defs = document.createElementNS(SVG_NS, 'defs');
            this.svg.insertBefore(defs, this.svg.firstChild);
        }

        // Create radial gradient
        const gradient = createThermalGradient(
            gradientId,
            color,
            thermalConfig.falloffDistance || DEFAULT_THERMAL_CONFIG.falloffDistance
        );
        defs.appendChild(gradient);

        // Apply gradient fill
        element.setAttribute('fill', `url(#${gradientId})`);
        element.setAttribute('fill-opacity', String(opacity));

        // No stroke or very subtle stroke
        element.setAttribute('stroke', 'none');

        // Apply blur filter
        element.setAttribute('filter', 'url(#thermal-blur-filter)');

        // Optional: Scale slightly based on confidence
        if (radiusMultiplier !== 1.0) {
            const transform = element.getAttribute('transform') || '';
            element.setAttribute('transform', `${transform} scale(${radiusMultiplier})`);
        }

        // Optional: Pulse animation
        if (thermalConfig.pulse) {
            // CSS animation class added to element
            element.classList.add('thermal-pulse');
        }
    }

    /**
     * Create SVG filter definitions for visual effects on region overlays
     */
    private createFilterDefs(defs: SVGDefsElement, effects: RegionEffect[]): void {
        // Blur glow filter - for highlighting regions with a soft glow
        const glowFilter = document.createElementNS(SVG_NS, 'filter');
        glowFilter.setAttribute('id', 'glow-filter');
        glowFilter.setAttribute('x', '-50%');
        glowFilter.setAttribute('y', '-50%');
        glowFilter.setAttribute('width', '200%');
        glowFilter.setAttribute('height', '200%');

        const glowBlur = document.createElementNS(SVG_NS, 'feGaussianBlur');
        glowBlur.setAttribute('in', 'SourceGraphic');
        glowBlur.setAttribute('stdDeviation', '4');
        glowBlur.setAttribute('result', 'blur');
        glowFilter.appendChild(glowBlur);

        const glowMerge = document.createElementNS(SVG_NS, 'feMerge');
        const glowMergeNode1 = document.createElementNS(SVG_NS, 'feMergeNode');
        glowMergeNode1.setAttribute('in', 'blur');
        const glowMergeNode2 = document.createElementNS(SVG_NS, 'feMergeNode');
        glowMergeNode2.setAttribute('in', 'SourceGraphic');
        glowMerge.appendChild(glowMergeNode1);
        glowMerge.appendChild(glowMergeNode2);
        glowFilter.appendChild(glowMerge);

        defs.appendChild(glowFilter);

        // Dynamic blur filter based on effect settings
        const blurEffect = effects.find(e => e.type === 'blur' && !e.inverse);
        if (blurEffect) {
            const blurFilter = document.createElementNS(SVG_NS, 'filter');
            blurFilter.setAttribute('id', 'blur-filter');
            blurFilter.setAttribute('x', '-50%');
            blurFilter.setAttribute('y', '-50%');
            blurFilter.setAttribute('width', '200%');
            blurFilter.setAttribute('height', '200%');

            const feBlur = document.createElementNS(SVG_NS, 'feGaussianBlur');
            feBlur.setAttribute('in', 'SourceGraphic');
            feBlur.setAttribute('stdDeviation', String(blurEffect.blurRadius || 5));
            blurFilter.appendChild(feBlur);

            defs.appendChild(blurFilter);
        }

        // Grayscale filter using feColorMatrix
        const grayscaleFilter = document.createElementNS(SVG_NS, 'filter');
        grayscaleFilter.setAttribute('id', 'grayscale-filter');

        const feColorMatrix = document.createElementNS(SVG_NS, 'feColorMatrix');
        feColorMatrix.setAttribute('type', 'matrix');
        // ITU-R BT.601 luma coefficients for grayscale
        feColorMatrix.setAttribute('values', 
            '0.299 0.587 0.114 0 0 ' +
            '0.299 0.587 0.114 0 0 ' +
            '0.299 0.587 0.114 0 0 ' +
            '0 0 0 1 0'
        );
        grayscaleFilter.appendChild(feColorMatrix);

        defs.appendChild(grayscaleFilter);

        // Combined blur + grayscale filter
        // Combined blur + grayscale filter
        const combinedFilter = document.createElementNS(SVG_NS, 'filter');
        combinedFilter.setAttribute('id', 'blur-grayscale-filter');
        combinedFilter.setAttribute('x', '-50%');
        combinedFilter.setAttribute('y', '-50%');
        combinedFilter.setAttribute('width', '200%');
        combinedFilter.setAttribute('height', '200%');

        const combinedBlur = document.createElementNS(SVG_NS, 'feGaussianBlur');
        combinedBlur.setAttribute('in', 'SourceGraphic');
        combinedBlur.setAttribute('stdDeviation', '5');
        combinedBlur.setAttribute('result', 'blur');
        combinedFilter.appendChild(combinedBlur);

        const combinedGray = document.createElementNS(SVG_NS, 'feColorMatrix');
        combinedGray.setAttribute('in', 'blur');
        combinedGray.setAttribute('type', 'matrix');
        combinedGray.setAttribute('values',
            '0.299 0.587 0.114 0 0 ' +
            '0.299 0.587 0.114 0 0 ' +
            '0.299 0.587 0.114 0 0 ' +
            '0 0 0 1 0'
        );
        combinedFilter.appendChild(combinedGray);

        defs.appendChild(combinedFilter);

        // Enhanced blur + grayscale + saturate filter for glass effect
        const enhancedFilter = document.createElementNS(SVG_NS, 'filter');
        enhancedFilter.setAttribute('id', 'blur-grayscale-saturate-filter');
        enhancedFilter.setAttribute('x', '-50%');
        enhancedFilter.setAttribute('y', '-50%');
        enhancedFilter.setAttribute('width', '200%');
        enhancedFilter.setAttribute('height', '200%');

        const enhancedBlur = document.createElementNS(SVG_NS, 'feGaussianBlur');
        enhancedBlur.setAttribute('in', 'SourceGraphic');
        enhancedBlur.setAttribute('stdDeviation', '8');
        enhancedBlur.setAttribute('result', 'blurred');
        enhancedFilter.appendChild(enhancedBlur);

        const enhancedGray = document.createElementNS(SVG_NS, 'feColorMatrix');
        enhancedGray.setAttribute('in', 'blurred');
        enhancedGray.setAttribute('type', 'matrix');
        enhancedGray.setAttribute('values',
            '0.299 0.587 0.114 0 0 ' +
            '0.299 0.587 0.114 0 0 ' +
            '0.299 0.587 0.114 0 0 ' +
            '0 0 0 1 0'
        );
        enhancedGray.setAttribute('result', 'grayscaled');
        enhancedFilter.appendChild(enhancedGray);

        const enhancedSaturate = document.createElementNS(SVG_NS, 'feComponentTransfer');
        const saturateFunc = document.createElementNS(SVG_NS, 'feFuncR');
        saturateFunc.setAttribute('type', 'linear');
        saturateFunc.setAttribute('slope', '1.2');
        saturateFunc.setAttribute('intercept', '-0.1');
        enhancedSaturate.appendChild(saturateFunc);
        const saturateFuncG = document.createElementNS(SVG_NS, 'feFuncG');
        saturateFuncG.setAttribute('type', 'linear');
        saturateFuncG.setAttribute('slope', '1.2');
        saturateFuncG.setAttribute('intercept', '-0.1');
        enhancedSaturate.appendChild(saturateFuncG);
        const saturateFuncB = document.createElementNS(SVG_NS, 'feFuncB');
        saturateFuncB.setAttribute('type', 'linear');
        saturateFuncB.setAttribute('slope', '1.2');
        saturateFuncB.setAttribute('intercept', '-0.1');
        enhancedSaturate.appendChild(saturateFuncB);
        enhancedFilter.appendChild(enhancedSaturate);

        defs.appendChild(enhancedFilter);

        // Blur with saturate filter for glass effect
        const blurSaturateFilter = document.createElementNS(SVG_NS, 'filter');
        blurSaturateFilter.setAttribute('id', 'blur-saturate-filter');
        blurSaturateFilter.setAttribute('x', '-50%');
        blurSaturateFilter.setAttribute('y', '-50%');
        blurSaturateFilter.setAttribute('width', '200%');
        blurSaturateFilter.setAttribute('height', '200%');

        const blurSaturate = document.createElementNS(SVG_NS, 'feGaussianBlur');
        blurSaturate.setAttribute('in', 'SourceGraphic');
        blurSaturate.setAttribute('stdDeviation', '8');
        blurSaturate.setAttribute('result', 'blurred');
        blurSaturateFilter.appendChild(blurSaturate);

        const saturate = document.createElementNS(SVG_NS, 'feComponentTransfer');
        const saturateFuncR = document.createElementNS(SVG_NS, 'feFuncR');
        saturateFuncR.setAttribute('type', 'linear');
        saturateFuncR.setAttribute('slope', '1.3');
        saturateFuncR.setAttribute('intercept', '-0.15');
        saturate.appendChild(saturateFuncR);
        const saturateFuncG2 = document.createElementNS(SVG_NS, 'feFuncG');
        saturateFuncG2.setAttribute('type', 'linear');
        saturateFuncG2.setAttribute('slope', '1.3');
        saturateFuncG2.setAttribute('intercept', '-0.15');
        saturate.appendChild(saturateFuncG2);
        const saturateFuncB2 = document.createElementNS(SVG_NS, 'feFuncB');
        saturateFuncB2.setAttribute('type', 'linear');
        saturateFuncB2.setAttribute('slope', '1.3');
        saturateFuncB2.setAttribute('intercept', '-0.15');
        saturate.appendChild(saturateFuncB2);
        blurSaturateFilter.appendChild(saturate);

        defs.appendChild(blurSaturateFilter);

        // Thermal glow blur filter
        const thermalEffect = effects.find(e => e.type === 'thermal-glow');
        if (thermalEffect) {
            const thermalBlurRadius = thermalEffect.thermalBlurRadius || DEFAULT_THERMAL_CONFIG.blurRadius;
            const thermalBlurFilter = createThermalBlurFilter('thermal-blur-filter', thermalBlurRadius);
            defs.appendChild(thermalBlurFilter);
        }
    }

    /**
     * Create inverse mask for backdrop-filter effects
     * White = show effect, Black (regions) = transparent (no effect)
     */
    private createBackdropMask(defs: SVGDefsElement, regions: Region[]): void {
        const mask = document.createElementNS(SVG_NS, 'mask');
        mask.setAttribute('id', 'backdrop-mask');

        // White background = backdrop-filter applies here
        const bg = document.createElementNS(SVG_NS, 'rect');
        bg.setAttribute('x', '0');
        bg.setAttribute('y', '0');
        bg.setAttribute('width', '100%');
        bg.setAttribute('height', '100%');
        bg.setAttribute('fill', 'white');
        mask.appendChild(bg);

        // Black regions = "holes" where video shows through clearly
        for (const region of regions) {
            const element = this.renderRegionShape(region);
            if (element) {
                element.setAttribute('fill', 'black');
                element.setAttribute('stroke', 'none');
                mask.appendChild(element);
            }
        }

        defs.appendChild(mask);
    }

    /**
     * Render the backdrop-filter overlay rect
     * Uses CSS backdrop-filter for GPU-accelerated blur/grayscale
     */
    private renderBackdropOverlay(effect: RegionEffect): void {
        if (!this.svg) return;

        const { width, height } = this.dimensions;

        // Create foreignObject to use CSS backdrop-filter
        const foreignObject = document.createElementNS(SVG_NS, 'foreignObject');
        foreignObject.setAttribute('x', '0');
        foreignObject.setAttribute('y', '0');
        foreignObject.setAttribute('width', String(width));
        foreignObject.setAttribute('height', String(height));
        foreignObject.setAttribute('class', 'backdrop-container');

        // Create div inside foreignObject for backdrop-filter
        const div = document.createElement('div');
        div.style.width = '100%';
        div.style.height = '100%';
        div.style.pointerEvents = 'none';

        // Build backdrop-filter value
        const filters: string[] = [];

        if (effect.type === 'blur') {
            const radius = effect.blurRadius || 8;
            filters.push(`blur(${radius}px)`);
        }

        if (effect.grayscale) {
            filters.push('grayscale(1)');
        }

        if (filters.length > 0) {
            const filterValue = filters.join(' ');
            div.style.backdropFilter = filterValue;
            // Safari support (vendor prefix)
            (div.style as unknown as Record<string, string>).webkitBackdropFilter = filterValue;
        }

        // Apply mask via CSS (clip to inverse of regions)
        const maskValue = 'url(#backdrop-mask)';
        div.style.mask = maskValue;
        // Safari support (vendor prefix)
        (div.style as unknown as Record<string, string>).webkitMask = maskValue;

        foreignObject.appendChild(div);
        this.svg.appendChild(foreignObject);
    }

    /**
     * Create legacy mask for grayscale-outside effect
     */
    private createLegacyMask(defs: SVGDefsElement, regions: Region[]): void {
        const mask = document.createElementNS(SVG_NS, 'mask');
        mask.setAttribute('id', 'roi-mask');

        // White background (visible = grayscale)
        const bg = document.createElementNS(SVG_NS, 'rect');
        bg.setAttribute('x', '0');
        bg.setAttribute('y', '0');
        bg.setAttribute('width', '100%');
        bg.setAttribute('height', '100%');
        bg.setAttribute('fill', 'white');
        mask.appendChild(bg);

        // Black regions (transparent = shows color video)
        for (const region of regions) {
            const element = this.renderRegionShape(region);
            if (element) {
                element.setAttribute('fill', 'black');
                element.setAttribute('stroke', 'none');
                mask.appendChild(element);
            }
        }

        defs.appendChild(mask);
    }

    /**
     * Render just the shape without effects (for masks)
     */
    private renderRegionShape(region: Region): SVGElement | null {
        if (!this.transform) return null;

        switch (region.type) {
            case 'rect':
                return this.renderRect(region);
            case 'circle':
                return this.renderCircle(region);
            case 'polygon':
                return this.renderPolygon(region);
            default:
                return null;
        }
    }

    /**
     * Get the SVG mask ID for use with CSS
     */
    getMaskId(): string {
        return 'roi-mask';
    }

    /**
     * Get the backdrop mask ID
     */
    getBackdropMaskId(): string {
        return 'backdrop-mask';
    }
}
