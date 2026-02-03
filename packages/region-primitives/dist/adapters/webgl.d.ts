import { RenderAdapter } from './base';
import { Region, RegionEffect, Dimensions } from '../types';
import { CoordinateTransform } from '../transform';
export declare class WebGLAdapter implements RenderAdapter {
    private container;
    private canvas;
    private gl;
    private transform;
    private videoElement;
    private program;
    private videoTexture;
    private positionBuffer;
    private uniforms;
    mount(container: HTMLElement): void;
    unmount(): void;
    setTransform(transform: CoordinateTransform): void;
    setDimensions(dimensions: Dimensions): void;
    render(regions: Region[], effects: RegionEffect[]): void;
    clear(): void;
    private initWebGL;
    private compileShader;
    private createQuad;
    private createVideoTexture;
    private updateVideoTexture;
    private updateUniforms;
}
//# sourceMappingURL=webgl.d.ts.map