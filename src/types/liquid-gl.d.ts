declare module 'liquid-gl' {
  export interface LiquidGLLensOptions {
    target?: string | HTMLElement | NodeListOf<HTMLElement>;
    snapshot?: string;
    resolution?: number;
    engine?: 'auto' | 'webgpu' | 'webgl2' | 'webgl' | 'canvas';
    zIndex?: number;
    content?: string | boolean;
    refraction?: number;
    aberration?: number;
    bevelDepth?: number;
    bevelWidth?: number;
    frost?: number;
    shadow?: boolean;
    specular?: boolean;
    reveal?: 'none' | 'fade' | string;
    tilt?: boolean;
    tiltFactor?: number;
    tiltEase?: number;
    draggable?: boolean;
    interaction?: 'none' | 'fluid' | 'static' | string;
    interactionStrength?: number;
    interactionRadius?: number;
    interactionViscosity?: number;
    magnify?: number;
    tint?: string | null;
    helper?: boolean;
    on?: {
      init?: (instance: LiquidGLLensInstance) => void;
      dragstart?: (instance: LiquidGLLensInstance, info: { x: number; y: number }) => void;
      drag?: (instance: LiquidGLLensInstance, info: { x: number; y: number }) => void;
      dragend?: (instance: LiquidGLLensInstance, info: { x: number; y: number }) => void;
    };
  }

  export type LiquidGLOptions = LiquidGLLensOptions;

  export interface LiquidGLLensInstance {
    el?: HTMLElement;
    options?: LiquidGLLensOptions;
    destroy?: () => void;
    update?: () => void;
    resize?: () => void;
    registerDynamic?: (el: HTMLElement | NodeListOf<HTMLElement> | string) => void;
    setTint?: (value: string | null) => void;
    setDraggable?: (enabled: boolean) => void;
    setShadow?: (enabled: boolean) => void;
    setTilt?: (enabled: boolean) => void;
    updateMetrics?: () => void;
  }

  export type LiquidGLInstance = LiquidGLLensInstance;

  export interface LiquidGLFunction {
    (options: LiquidGLLensOptions): LiquidGLLensInstance | LiquidGLLensInstance[] | null | undefined;
    registerDynamic: (elements: string | HTMLElement | HTMLElement[] | NodeList) => void;
    syncWith: (config?: Record<string, unknown>) => unknown;
  }

  const liquidGL: LiquidGLFunction;
  export default liquidGL;
}
