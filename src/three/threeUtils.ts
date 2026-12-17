import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { AmbienceMode } from '../types/cafe';

export interface StudioGlCapability {
  isSoftwareGl: boolean;
  prefersReducedMotion: boolean;
  maxPixelRatio: number;
}

export function detectSoftwareGl(): StudioGlCapability {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

  let isSoftwareGl = false;
  try {
    const testCanvas = document.createElement('canvas');
    const gl =
      testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const rendererName = String(
          gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '',
        ).toLowerCase();
        isSoftwareGl =
          rendererName.includes('swiftshader') ||
          rendererName.includes('llvmpipe') ||
          rendererName.includes('software') ||
          rendererName.includes('microsoft basic render');
      }
    }
  } catch {
    isSoftwareGl = false;
  }

  return {
    isSoftwareGl,
    prefersReducedMotion,
    maxPixelRatio: isSoftwareGl ? 1.15 : Math.min(window.devicePixelRatio || 1, 2),
  };
}

export interface StudioRendererHandle {
  renderer: THREE.WebGLRenderer;
  envTarget: THREE.WebGLRenderTarget;
  capability: StudioGlCapability;
  dispose: () => void;
}

export function createStudioRenderer(
  canvas: HTMLCanvasElement,
  options?: {
    onContextLost?: () => void;
    onContextRestored?: () => void;
    alpha?: boolean;
  },
): StudioRendererHandle {
  const capability = detectSoftwareGl();
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !capability.isSoftwareGl,
    alpha: options?.alpha ?? true,
    powerPreference: 'high-performance',
  });

  renderer.setPixelRatio(capability.maxPixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  roomEnv.dispose();
  pmrem.dispose();

  const handleContextLost = (e: Event): void => {
    e.preventDefault();
    options?.onContextLost?.();
  };

  const handleContextRestored = (): void => {
    options?.onContextRestored?.();
  };

  canvas.addEventListener('webglcontextlost', handleContextLost, false);
  canvas.addEventListener(
    'webglcontextrestored',
    handleContextRestored,
    false,
  );

  return {
    renderer,
    envTarget,
    capability,
    dispose: () => {
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener(
        'webglcontextrestored',
        handleContextRestored,
      );
      envTarget.dispose();
      renderer.dispose();
    },
  };
}

export interface StudioRigLights {
  keyLight: THREE.DirectionalLight;
  fillLight: THREE.HemisphereLight;
  rimLight: THREE.PointLight;
  ambientLight: THREE.AmbientLight;
  updateAmbience: (mode: AmbienceMode, renderer?: THREE.WebGLRenderer) => void;
}

export function createThreePointLighting(
  scene: THREE.Scene,
  initialMode: AmbienceMode,
  renderer?: THREE.WebGLRenderer,
): StudioRigLights {
  const ambientLight = new THREE.AmbientLight('#fff8ee', 0.45);
  scene.add(ambientLight);

  const fillLight = new THREE.HemisphereLight('#f6efe5', '#5a4638', 0.65);
  scene.add(fillLight);

  const keyLight = new THREE.DirectionalLight('#fff4e2', 2.1);
  keyLight.position.set(3.4, 5.2, 3.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 16;
  keyLight.shadow.camera.left = -3.2;
  keyLight.shadow.camera.right = 3.2;
  keyLight.shadow.camera.top = 3.2;
  keyLight.shadow.camera.bottom = -3.2;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const rimLight = new THREE.PointLight('#c59b48', 3.4, 10, 1.5);
  rimLight.position.set(-2.6, 2.2, -2.5);
  scene.add(rimLight);

  const updateAmbience = (
    mode: AmbienceMode,
    activeRenderer?: THREE.WebGLRenderer,
  ): void => {
    const isEvening = mode === 'evening_candle';
    if (isEvening) {
      ambientLight.color.set('#3d281a');
      ambientLight.intensity = 0.55;
      fillLight.color.set('#5a4332');
      fillLight.groundColor.set('#140f0c');
      fillLight.intensity = 0.5;
      keyLight.color.set('#ffb46b');
      keyLight.intensity = 1.95;
      rimLight.color.set('#d8a64c');
      rimLight.intensity = 4.6;
      scene.environmentIntensity = 0.65;
      if (activeRenderer) {
        activeRenderer.toneMappingExposure = 1.02;
      }
    } else {
      ambientLight.color.set('#fff9f0');
      ambientLight.intensity = 0.55;
      fillLight.color.set('#f7f2ea');
      fillLight.groundColor.set('#7a6554');
      fillLight.intensity = 0.78;
      keyLight.color.set('#fff7eb');
      keyLight.intensity = 2.25;
      rimLight.color.set('#c59b48');
      rimLight.intensity = 2.8;
      scene.environmentIntensity = 0.92;
      if (activeRenderer) {
        activeRenderer.toneMappingExposure = 1.08;
      }
    }
  };

  updateAmbience(initialMode, renderer);

  return {
    keyLight,
    fillLight,
    rimLight,
    ambientLight,
    updateAmbience,
  };
}

export function createCarraraMarbleTexture(
  isDark = false,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? '#26201c' : '#f5f1ea';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle organic veining
    for (let i = 0; i < 24; i += 1) {
      ctx.beginPath();
      const startY = (i * 29) % 512;
      ctx.moveTo(0, startY);
      for (let x = 0; x <= 512; x += 32) {
        const wave =
          Math.sin(x * 0.015 + i * 1.1) * 18 +
          Math.cos(x * 0.031 - i * 0.7) * 9;
        ctx.lineTo(x, startY + wave);
      }
      ctx.strokeStyle = isDark
        ? i % 5 === 0
          ? 'rgba(197, 155, 72, 0.14)'
          : 'rgba(250, 248, 245, 0.06)'
        : i % 5 === 0
          ? 'rgba(197, 155, 72, 0.16)'
          : 'rgba(108, 98, 89, 0.11)';
      ctx.lineWidth = i % 4 === 0 ? 2.1 : 0.9;
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export function createLatteArtTexture(
  liquidHex = '#5b3822',
  cremaHex = '#e6cfb0',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 40, 256, 256, 256);
    grad.addColorStop(0, liquidHex);
    grad.addColorStop(0.84, liquidHex);
    grad.addColorStop(1, '#2f1c11');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Tulip / Rosetta latte art
    ctx.save();
    ctx.translate(256, 256);
    ctx.fillStyle = cremaHex;
    for (let i = 0; i < 6; i += 1) {
      const y = -75 + i * 28;
      const w = 85 - Math.abs(i - 2) * 14;
      ctx.beginPath();
      ctx.ellipse(0, y, w, 18, 0, 0, Math.PI * 2);
      ctx.globalAlpha = 0.85;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(0, -110);
    ctx.lineTo(0, 115);
    ctx.strokeStyle = liquidHex;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export interface CoffeeBagLabelInfo {
  title: string;
  origin: string;
  roast: string;
  notes: string;
  ratio: string;
  accentHex: string;
}

export function createCoffeeBagTexture(
  side: 'front' | 'back',
  info: CoffeeBagLabelInfo,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Matte parchment pouch base
    ctx.fillStyle = '#f3ece2';
    ctx.fillRect(0, 0, 512, 768);

    // Terracotta or Espresso border band
    ctx.fillStyle = info.accentHex;
    ctx.fillRect(28, 28, 456, 712);

    ctx.fillStyle = '#faf8f5';
    ctx.fillRect(42, 42, 428, 684);

    // Brushed gold hairline
    ctx.strokeStyle = '#c59b48';
    ctx.lineWidth = 3;
    ctx.strokeRect(56, 56, 400, 656);

    ctx.textAlign = 'center';
    if (side === 'front') {
      ctx.fillStyle = '#b85435';
      ctx.font = '600 18px "JetBrains Mono", monospace';
      ctx.fillText("MAISON L'ARCEAU · LE MARAIS", 256, 120);

      // Arch crest
      ctx.beginPath();
      ctx.arc(256, 200, 44, Math.PI, 0);
      ctx.lineTo(300, 260);
      ctx.lineTo(212, 260);
      ctx.closePath();
      ctx.strokeStyle = '#c59b48';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#1c1714';
      ctx.font = '600 44px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(info.title, 256, 355);

      ctx.fillStyle = '#6c6259';
      ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(info.origin, 256, 415);

      ctx.fillStyle = info.accentHex;
      ctx.fillRect(146, 458, 220, 40);
      ctx.fillStyle = '#faf8f5';
      ctx.font = '600 17px "JetBrains Mono", monospace';
      ctx.fillText(info.roast.toUpperCase(), 256, 484);

      ctx.fillStyle = '#1c1714';
      ctx.font = '400 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(info.notes, 256, 565);

      ctx.fillStyle = '#6c6259';
      ctx.font = '500 16px "JetBrains Mono", monospace';
      ctx.fillText('250G · WHOLE BEAN / CUSTOM GRIND', 256, 650);
    } else {
      ctx.fillStyle = '#b85435';
      ctx.font = '600 20px "JetBrains Mono", monospace';
      ctx.fillText('ATELIER BREW GUIDE', 256, 120);

      ctx.fillStyle = '#1c1714';
      ctx.font = '600 34px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(info.title, 256, 185);

      ctx.strokeStyle = 'rgba(28,23,20,0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(96, 220);
      ctx.lineTo(416, 220);
      ctx.stroke();

      ctx.fillStyle = '#6c6259';
      ctx.font = '600 16px "JetBrains Mono", monospace';
      ctx.fillText('RECOMMENDED RATIO', 256, 280);

      ctx.fillStyle = '#1c1714';
      ctx.font = '600 26px "JetBrains Mono", monospace';
      ctx.fillText(info.ratio, 256, 326);

      ctx.fillStyle = '#6c6259';
      ctx.font = '600 16px "JetBrains Mono", monospace';
      ctx.fillText('TASTING PROFILE', 256, 410);

      ctx.fillStyle = '#1c1714';
      ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(info.notes, 256, 452);

      ctx.fillStyle = '#6c6259';
      ctx.font = '400 17px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Roasted weekly in small batches', 256, 560);
      ctx.fillText('14 Rue de Bretagne, 75003 Paris', 256, 592);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function disposeSceneResources(scene: THREE.Scene): void {
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const materials = Array.isArray(obj.material)
        ? obj.material
        : [obj.material];
      for (const mat of materials) {
        if (!mat) continue;
        for (const value of Object.values(mat)) {
          if (value instanceof THREE.Texture) {
            value.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}
