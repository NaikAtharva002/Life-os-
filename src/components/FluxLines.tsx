import React, { useEffect, useRef, useState } from 'react';
import './FluxLines.css';

export interface FluxLinesProps {
  /** Primary, secondary, and highlight hex colors */
  colors?: [string, string, string];
  /** Animation speed multiplier (lower = slower, more cinematic) */
  speed?: number;
  /** Soft glow intensity (0.0 - 1.5) */
  glow?: number;
  /** Curl/turbulence intensity (0.0 - 1.5) */
  turbulence?: number;
  /** Subtle shimmer intensity (0.0 - 1.0) */
  shimmer?: number;
  /** Enable subtle cursor magnet interaction */
  mouseInteraction?: boolean;
  /** Enable restrained click swirl impulse */
  clickSwirl?: boolean;
  /** Fade/flow in smoothly on mount */
  introReveal?: boolean;
  /** Transparent background so Midnight Aurora backdrop shows through */
  transparent?: boolean;
  /** Dominant flow direction */
  flowDirection?: 'diagonal' | 'horizontal' | 'radial';
  /** Optional vignette overlay for contrast */
  vignette?: boolean;
  className?: string;
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [0.26, 0.86, 0.75];
  return [((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255];
}

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 v_uv;

  uniform float u_time;
  uniform vec2 u_resolution;
  uniform vec2 u_mouse;
  uniform float u_mouseActive;
  uniform vec2 u_swirlPos;
  uniform float u_swirlStrength;
  uniform float u_intro;
  uniform float u_speed;
  uniform float u_glow;
  uniform float u_turbulence;
  uniform float u_shimmer;
  uniform float u_flowDir;
  uniform float u_transparent;
  uniform vec3 u_colorA; // Warm white (#F1F3EF)
  uniform vec3 u_colorB; // Neon mint (#42DCC0)
  uniform vec3 u_colorC; // Sunset peach (#FFAD82)

  // Compact 2D hash & value noise
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p = rot * p * 2.02;
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 aspect = vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0);
    vec2 p = (v_uv - 0.5) * aspect;

    // Subtle cursor magnet curl
    vec2 mouseP = (u_mouse - 0.5) * aspect;
    vec2 toMouse = p - mouseP;
    float mouseDist = length(toMouse);
    float magnet = exp(-mouseDist * 3.1) * u_mouseActive * 0.22;
    p += vec2(-toMouse.y, toMouse.x) * magnet - toMouse * (magnet * 0.35);

    // Restrained click swirl
    if (u_swirlStrength > 0.001) {
      vec2 swirlP = (u_swirlPos - 0.5) * aspect;
      vec2 toSwirl = p - swirlP;
      float sd = length(toSwirl);
      float swirlMask = exp(-sd * 2.6) * u_swirlStrength * 0.45;
      float cs = cos(swirlMask);
      float sn = sin(swirlMask);
      p = swirlP + mat2(cs, -sn, sn, cs) * toSwirl;
    }

    float t = u_time * u_speed;

    // Directional flow field
    vec2 flowBase = p;
    if (u_flowDir < 0.5) {
      // Diagonal sweep matching L -> O -> S flow
      flowBase = vec2(p.x * 0.85 + p.y * 0.52, -p.x * 0.45 + p.y * 0.9);
    } else if (u_flowDir > 1.5) {
      // Radial
      float r = length(p);
      float ang = atan(p.y, p.x);
      flowBase = vec2(r * 1.4, ang * 0.35);
    }

    float n1 = fbm(flowBase * 1.65 + vec2(t * 0.24, -t * 0.16));
    float n2 = fbm(flowBase * 2.4 - vec2(t * 0.18, t * 0.21) + n1 * u_turbulence);
    float field = flowBase.y * 2.1 + (n1 - 0.5) * (1.25 * u_turbulence) + (n2 - 0.5) * (0.9 * u_turbulence);

    // Multi-harmonic glowing flux lines
    float lineWaveA = abs(sin((field + t * 0.14) * 9.5));
    float lineWaveB = abs(sin((field * 1.38 - t * 0.11 + 1.1) * 7.0));
    float lineWaveC = abs(sin((field * 0.72 + t * 0.08 + 2.4) * 5.2));

    float lineA = smoothstep(0.16, 0.012, lineWaveA);
    float lineB = smoothstep(0.18, 0.016, lineWaveB) * 0.72;
    float lineC = smoothstep(0.22, 0.02, lineWaveC) * 0.42;

    // Soft luminous halos around lines
    float haloA = exp(-lineWaveA * 6.5) * 0.22 * u_glow;
    float haloB = exp(-lineWaveB * 5.8) * 0.16 * u_glow;

    // Subtle shimmer along the streams
    float shimmerWave = 0.78 + 0.22 * u_shimmer * sin(flowBase.x * 8.0 + t * 1.8 + n2 * 6.28);

    // Color mixing: mostly mint & warm white, subtle peach accents in secondary curves
    vec3 col = vec3(0.0);
    float mintMix = smoothstep(-0.35, 0.45, n1 - 0.1);
    vec3 primaryTint = mix(u_colorB, u_colorA, mintMix * 0.55);
    vec3 peachTint = mix(u_colorB, u_colorC, smoothstep(0.45, 0.85, n2));

    col += primaryTint * (lineA * 0.62 + haloA) * shimmerWave;
    col += peachTint * (lineB * 0.44 + haloB) * shimmerWave;
    col += u_colorA * (lineC * 0.24) * shimmerWave;

    // Subtle cursor energy brightening
    col += u_colorB * (exp(-mouseDist * 4.2) * u_mouseActive * 0.09 * u_glow);

    // Edge & center readability attenuation so foreground text stays crisp
    float radialFade = 1.0 - smoothstep(0.35, 1.15, length(p * vec2(0.75, 1.0)));
    float centerCalm = 0.78 + 0.22 * smoothstep(0.0, 0.42, length(p));
    float intensity = clamp((lineA + lineB + lineC + haloA + haloB) * radialFade * centerCalm * u_intro, 0.0, 1.0);

    // Subtle midnight aurora ambient mist
    vec3 bgBase = vec3(0.043, 0.078, 0.125); // #0B1420
    float alpha = u_transparent > 0.5 ? clamp(intensity * 0.82, 0.0, 0.88) : 1.0;
    vec3 finalColor = u_transparent > 0.5 ? col : mix(bgBase, bgBase + col, 0.92);

    gl_FragColor = vec4(finalColor, alpha);
  }
`;

export default function FluxLines({
  colors = ['#F1F3EF', '#42DCC0', '#FFAD82'],
  speed = 0.3,
  glow = 0.65,
  turbulence = 0.48,
  shimmer = 0.4,
  mouseInteraction = true,
  clickSwirl = true,
  introReveal = true,
  transparent = true,
  flowDirection = 'diagonal',
  vignette = true,
  className = '',
}: FluxLinesProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let disposed = false;

    const colorA = hexToRgbTuple(colors[0]);
    const colorB = hexToRgbTuple(colors[1]);
    const colorC = hexToRgbTuple(colors[2]);

    const flowDirVal =
      flowDirection === 'diagonal' ? 0.0 : flowDirection === 'horizontal' ? 1.0 : 2.0;

    // Interactive state refs (no React rerenders)
    const mouseTarget = { x: 0.5, y: 0.5, active: 0 };
    const mouseCurrent = { x: 0.5, y: 0.5, active: 0 };
    const swirl = { x: 0.5, y: 0.5, strength: 0 };

    const handlePointerMove = (e: PointerEvent) => {
      if (!mouseInteraction) return;
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      mouseTarget.x = (e.clientX - rect.left) / rect.width;
      mouseTarget.y = 1.0 - (e.clientY - rect.top) / rect.height;
      mouseTarget.active = 1;
    };

    const handlePointerLeave = () => {
      mouseTarget.active = 0;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (!clickSwirl || prefersReducedMotion) return;
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      swirl.x = (e.clientX - rect.left) / rect.width;
      swirl.y = 1.0 - (e.clientY - rect.top) / rect.height;
      swirl.strength = 1.0;
    };

    if (mouseInteraction) {
      window.addEventListener('pointermove', handlePointerMove, { passive: true });
      window.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    }
    if (clickSwirl) {
      window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    }

    // Attempt WebGL context first (guard against mocked/restricted canvas in headless envs)
    let gl: WebGLRenderingContext | null = null;
    try {
      const candidate =
        (canvas.getContext('webgl', {
          alpha: transparent,
          antialias: true,
          powerPreference: 'low-power',
        }) as WebGLRenderingContext | null) ||
        (canvas.getContext('experimental-webgl', {
          alpha: transparent,
          antialias: true,
          powerPreference: 'low-power',
        }) as WebGLRenderingContext | null);
      if (
        candidate &&
        typeof candidate.createShader === 'function' &&
        typeof candidate.viewport === 'function'
      ) {
        gl = candidate;
      }
    } catch {
      gl = null;
    }

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      const isMobile = rect.width < 768;
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75);
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      if (gl) {
        gl.viewport(0, 0, w, h);
      }
    };

    resizeCanvas();
    let ro: ResizeObserver | null = null;
    try {
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(() => resizeCanvas());
        ro.observe(container);
      }
    } catch {
      ro = null;
    }

    if (gl) {
      const compileShader = (type: number, source: string) => {
        const shader = gl.createShader(type);
        if (!shader) return null;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          gl.deleteShader(shader);
          return null;
        }
        return shader;
      };

      const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
      const fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      const program = vs && fs ? gl.createProgram() : null;

      if (program && vs && fs) {
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);

        if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
          gl.useProgram(program);

          const buffer = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
            gl.STATIC_DRAW
          );

          const posLoc = gl.getAttribLocation(program, 'a_position');
          gl.enableVertexAttribArray(posLoc);
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

          const uniforms = {
            time: gl.getUniformLocation(program, 'u_time'),
            res: gl.getUniformLocation(program, 'u_resolution'),
            mouse: gl.getUniformLocation(program, 'u_mouse'),
            mouseActive: gl.getUniformLocation(program, 'u_mouseActive'),
            swirlPos: gl.getUniformLocation(program, 'u_swirlPos'),
            swirlStrength: gl.getUniformLocation(program, 'u_swirlStrength'),
            intro: gl.getUniformLocation(program, 'u_intro'),
            speed: gl.getUniformLocation(program, 'u_speed'),
            glow: gl.getUniformLocation(program, 'u_glow'),
            turbulence: gl.getUniformLocation(program, 'u_turbulence'),
            shimmer: gl.getUniformLocation(program, 'u_shimmer'),
            flowDir: gl.getUniformLocation(program, 'u_flowDir'),
            transparent: gl.getUniformLocation(program, 'u_transparent'),
            colorA: gl.getUniformLocation(program, 'u_colorA'),
            colorB: gl.getUniformLocation(program, 'u_colorB'),
            colorC: gl.getUniformLocation(program, 'u_colorC'),
          };

          if (transparent) {
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          }

          const startTime = performance.now();
          setIsReady(true);

          const renderWebGL = (now: number) => {
            if (disposed) return;
            const elapsed = (now - startTime) * 0.001;

            // Smooth mouse interpolation
            mouseCurrent.x += (mouseTarget.x - mouseCurrent.x) * 0.06;
            mouseCurrent.y += (mouseTarget.y - mouseCurrent.y) * 0.06;
            mouseCurrent.active += (mouseTarget.active - mouseCurrent.active) * 0.05;
            swirl.strength *= 0.94;

            const introVal = introReveal ? Math.min(1, elapsed / 1.4) : 1.0;

            gl.clearColor(0, 0, 0, transparent ? 0 : 1);
            gl.clear(gl.COLOR_BUFFER_BIT);

            gl.uniform1f(uniforms.time, prefersReducedMotion ? 1.5 : elapsed);
            gl.uniform2f(uniforms.res, canvas.width, canvas.height);
            gl.uniform2f(uniforms.mouse, mouseCurrent.x, mouseCurrent.y);
            gl.uniform1f(uniforms.mouseActive, mouseCurrent.active);
            gl.uniform2f(uniforms.swirlPos, swirl.x, swirl.y);
            gl.uniform1f(uniforms.swirlStrength, swirl.strength);
            gl.uniform1f(uniforms.intro, introVal);
            gl.uniform1f(uniforms.speed, speed);
            gl.uniform1f(uniforms.glow, glow);
            gl.uniform1f(uniforms.turbulence, turbulence);
            gl.uniform1f(uniforms.shimmer, shimmer);
            gl.uniform1f(uniforms.flowDir, flowDirVal);
            gl.uniform1f(uniforms.transparent, transparent ? 1.0 : 0.0);
            gl.uniform3fv(uniforms.colorA, colorA);
            gl.uniform3fv(uniforms.colorB, colorB);
            gl.uniform3fv(uniforms.colorC, colorC);

            gl.drawArrays(gl.TRIANGLES, 0, 6);

            if (!prefersReducedMotion) {
              rafId = requestAnimationFrame(renderWebGL);
            }
          };

          rafId = requestAnimationFrame(renderWebGL);

          return () => {
            disposed = true;
            cancelAnimationFrame(rafId);
            ro?.disconnect();
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerleave', handlePointerLeave);
            window.removeEventListener('pointerdown', handlePointerDown);
            gl.deleteBuffer(buffer);
            gl.deleteProgram(program);
            gl.deleteShader(vs);
            gl.deleteShader(fs);
            gl.getExtension('WEBGL_lose_context')?.loseContext();
          };
        }
      }
    }

    // Graceful Canvas 2D fallback (also covers jsdom / environments without WebGL)
    const ctx = canvas.getContext('2d');
    setIsReady(true);
    if (ctx) {
      const startTime = performance.now();
      const render2D = (now: number) => {
        if (disposed) return;
        const elapsed = prefersReducedMotion ? 1.5 : (now - startTime) * 0.001 * speed;
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        const lineCount = 12;
        for (let i = 0; i < lineCount; i++) {
          const ratio = i / (lineCount - 1);
          ctx.beginPath();
          ctx.lineWidth = i % 3 === 0 ? 1.6 : 1.0;
          ctx.strokeStyle =
            i % 4 === 0
              ? `rgba(255, 173, 130, ${0.08 + ratio * 0.08})`
              : i % 2 === 0
              ? `rgba(66, 220, 192, ${0.14 + ratio * 0.14})`
              : `rgba(241, 243, 239, ${0.08 + ratio * 0.08})`;

          const yBase = h * (0.18 + ratio * 0.64);
          for (let x = 0; x <= w; x += Math.max(12, Math.floor(w / 48))) {
            const nx = x / Math.max(w, 1);
            const wave =
              Math.sin(nx * 4.5 + elapsed + i * 0.65) * 26 * turbulence +
              Math.cos(nx * 2.2 - elapsed * 0.7 + i) * 18 * turbulence;
            const y = yBase + wave - (nx - 0.5) * h * 0.18;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }

        if (!prefersReducedMotion) {
          rafId = requestAnimationFrame(render2D);
        }
      };

      rafId = requestAnimationFrame(render2D);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [colors, speed, glow, turbulence, shimmer, mouseInteraction, clickSwirl, introReveal, transparent, flowDirection]);

  return (
    <div
      ref={containerRef}
      className={`flux-lines-container ${className}`}
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        className={`flux-lines-canvas ${isReady ? 'is-ready' : ''}`}
      />
      {vignette && <div className="flux-lines-vignette" />}
    </div>
  );
}
