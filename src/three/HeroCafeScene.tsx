import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { AmbienceMode } from '../types/cafe';
import { loadCafeModel } from './loadCafeModel';
import {
  createCarraraMarbleTexture,
  createStudioRenderer,
  createThreePointLighting,
  disposeSceneResources,
  type StudioRigLights,
} from './threeUtils';

interface HeroCafeSceneProps {
  ambienceMode: AmbienceMode;
}

export const HeroCafeScene: React.FC<HeroCafeSceneProps> = ({
  ambienceMode,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rigRef = useRef<StudioRigLights | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const plinthMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let cancelled = false;
    let rafId = 0;

    const studio = createStudioRenderer(canvas, {
      onContextLost: () => setContextLost(true),
      onContextRestored: () => setContextLost(false),
    });
    const { renderer, envTarget, capability } = studio;
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.environment = envTarget.texture;

    const camera = new THREE.PerspectiveCamera(
      36,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      50,
    );
    camera.position.set(0.15, 1.85, 4.15);
    camera.lookAt(0, 0.55, 0);

    const rig = createThreePointLighting(scene, ambienceMode, renderer);
    rigRef.current = rig;

    const stage = new THREE.Group();
    scene.add(stage);

    // Honed Carrara Marble Plinth (top surface at y = 0)
    const marbleTex = createCarraraMarbleTexture(
      ambienceMode === 'evening_candle',
    );
    const plinthMat = new THREE.MeshStandardMaterial({
      map: marbleTex,
      roughness: 0.24,
      metalness: 0.04,
    });
    plinthMatRef.current = plinthMat;

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.62, 0.26, 56),
      plinthMat,
    );
    plinth.position.y = -0.13;
    plinth.receiveShadow = true;
    stage.add(plinth);

    const goldTrim = new THREE.Mesh(
      new THREE.TorusGeometry(1.56, 0.022, 16, 72),
      new THREE.MeshStandardMaterial({
        color: '#c59b48',
        roughness: 0.24,
        metalness: 0.88,
      }),
    );
    goldTrim.rotation.x = Math.PI / 2;
    goldTrim.position.y = -0.005;
    stage.add(goldTrim);

    // Sculpted Terracotta Parisian Arch Backdrop
    const archGroup = new THREE.Group();
    archGroup.position.set(0, 0, -1.15);
    const terracottaMat = new THREE.MeshStandardMaterial({
      color: '#b85435',
      roughness: 0.72,
      metalness: 0.05,
    });
    const pillarGeo = new THREE.BoxGeometry(0.38, 1.45, 0.26);
    const leftPillar = new THREE.Mesh(pillarGeo, terracottaMat);
    leftPillar.position.set(-0.95, 0.725, 0);
    leftPillar.castShadow = true;
    leftPillar.receiveShadow = true;
    const rightPillar = new THREE.Mesh(pillarGeo, terracottaMat);
    rightPillar.position.set(0.95, 0.725, 0);
    rightPillar.castShadow = true;
    rightPillar.receiveShadow = true;

    const archTop = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.19, 20, 48, Math.PI),
      terracottaMat,
    );
    archTop.position.set(0, 1.42, 0);
    archTop.castShadow = true;

    const innerGoldArch = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.02, 12, 48, Math.PI),
      new THREE.MeshStandardMaterial({
        color: '#c59b48',
        roughness: 0.28,
        metalness: 0.86,
      }),
    );
    innerGoldArch.position.set(0, 1.42, 0.12);

    archGroup.add(leftPillar, rightPillar, archTop, innerGoldArch);
    stage.add(archGroup);

    // Small marble pastry plate for the croissant
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.4, 0.04, 36),
      plinthMat,
    );
    plate.position.set(0.68, 0.02, 0.28);
    plate.receiveShadow = true;
    plate.castShadow = true;
    stage.add(plate);

    // Rising Steam Wisps above the Mug
    const steamGroup = new THREE.Group();
    steamGroup.position.set(-0.34, 0.92, 0.14);
    const steamMat = new THREE.MeshStandardMaterial({
      color: '#faf8f5',
      transparent: true,
      opacity: 0.24,
      roughness: 0.95,
      depthWrite: false,
    });
    const steamWisps: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i += 1) {
      const wisp = new THREE.Mesh(
        new THREE.SphereGeometry(0.065 + (i % 3) * 0.02, 12, 10),
        steamMat,
      );
      wisp.userData = {
        phase: (i / 6) * Math.PI * 2,
        speed: 0.55 + (i % 2) * 0.2,
        offsetX: (i % 3 - 1) * 0.05,
      };
      steamGroup.add(wisp);
      steamWisps.push(wisp);
    }
    stage.add(steamGroup);

    // Instanced Floating Roasted Coffee Beans
    const beanCount = 24;
    const beanGeo = new THREE.SphereGeometry(0.048, 12, 10);
    beanGeo.scale(1.35, 0.72, 0.95);
    const beanMat = new THREE.MeshStandardMaterial({
      color: '#3a2214',
      roughness: 0.42,
      metalness: 0.08,
    });
    const beanInstanced = new THREE.InstancedMesh(beanGeo, beanMat, beanCount);
    beanInstanced.castShadow = true;
    const beanSeeds = Array.from({ length: beanCount }, (_, idx) => ({
      angle: (idx / beanCount) * Math.PI * 2,
      radius: 1.15 + (idx % 4) * 0.16,
      baseY: 0.45 + (idx % 5) * 0.24,
      speed: 0.22 + (idx % 3) * 0.08,
      spin: (idx % 2 === 0 ? 1 : -1) * 0.7,
    }));
    stage.add(beanInstanced);

    // Load User's Coffee Mug (coffee_mug/scene.gltf) + Croissant
    void Promise.all([
      loadCafeModel('/models/coffee_mug/scene.gltf', 0.98, 'espresso_cup'),
      loadCafeModel('/models/croissant.glb', 0.62, 'croissant'),
    ]).then(([mugModel, croissantModel]) => {
      if (cancelled) return;
      mugModel.group.position.set(-0.34, 0, 0.14);
      mugModel.group.rotation.y = -0.35;
      stage.add(mugModel.group);

      croissantModel.group.position.set(0.68, 0.04, 0.28);
      croissantModel.group.rotation.y = 0.42;
      stage.add(croissantModel.group);
      setIsLoaded(true);
    });

    // Cursor tracking for gentle parallax
    const pointer = { x: 0, y: 0 };
    const handlePointerMove = (e: PointerEvent): void => {
      const rect = container.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      pointer.y = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
    };
    container.addEventListener('pointermove', handlePointerMove);

    const handleResize = (): void => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    handleResize();

    const dummy = new THREE.Object3D();
    const clock = new THREE.Clock();

    const animate = (): void => {
      if (cancelled) return;
      const elapsed = clock.getElapsedTime();
      const motionScale = capability.prefersReducedMotion ? 0 : 1;

      // Cursor-reactive stage tilt
      const targetRotY = pointer.x * 0.24 * motionScale;
      const targetRotX = pointer.y * 0.07 * motionScale;
      stage.rotation.y = THREE.MathUtils.damp(
        stage.rotation.y,
        targetRotY,
        4.5,
        0.016,
      );
      stage.rotation.x = THREE.MathUtils.damp(
        stage.rotation.x,
        targetRotX,
        4.5,
        0.016,
      );

      // Steam wisps
      for (const wisp of steamWisps) {
        const { phase, speed, offsetX } = wisp.userData as {
          phase: number;
          speed: number;
          offsetX: number;
        };
        const cycle = ((elapsed * speed * motionScale + phase) % 1 + 1) % 1;
        wisp.position.set(
          offsetX + Math.sin(elapsed * 1.4 + phase) * 0.04 * motionScale,
          cycle * 0.52,
          Math.cos(elapsed * 1.1 + phase) * 0.03 * motionScale,
        );
        const s = 0.65 + cycle * 0.85;
        wisp.scale.setScalar(s);
      }

      // Instanced coffee beans
      for (let i = 0; i < beanCount; i += 1) {
        const seed = beanSeeds[i];
        const a = seed.angle + elapsed * seed.speed * motionScale;
        dummy.position.set(
          Math.cos(a) * seed.radius,
          seed.baseY + Math.sin(elapsed * 1.4 + i) * 0.06 * motionScale,
          Math.sin(a) * seed.radius * 0.62 - 0.3,
        );
        dummy.rotation.set(
          elapsed * seed.spin * motionScale,
          a,
          i * 0.5,
        );
        dummy.updateMatrix();
        beanInstanced.setMatrixAt(i, dummy.matrix);
      }
      beanInstanced.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', handlePointerMove);
      disposeSceneResources(scene);
      studio.dispose();
    };
    // Intentionally initialize WebGL once; ambience updates run through rigRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (rigRef.current && rendererRef.current) {
      rigRef.current.updateAmbience(ambienceMode, rendererRef.current);
    }
    if (plinthMatRef.current) {
      const prevMap = plinthMatRef.current.map;
      plinthMatRef.current.map = createCarraraMarbleTexture(
        ambienceMode === 'evening_candle',
      );
      plinthMatRef.current.needsUpdate = true;
      prevMap?.dispose();
    }
  }, [ambienceMode]);

  return (
    <div
      ref={containerRef}
      className="hairline-border relative aspect-[4/3] w-full overflow-hidden rounded-3xl border bg-gradient-to-b from-white/70 to-alabaster shadow-sm dark:from-surface-dark dark:to-slate-espresso"
    >
      <canvas
        ref={canvasRef}
        aria-label="Interactive 3D Maison L'Arceau Espresso Mug and Croissant Scene"
        className="h-full w-full block cursor-grab active:cursor-grabbing"
      />
      {!isLoaded && !contextLost && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="tabular-mono rounded-full bg-alabaster/90 px-4 py-1.5 text-xs text-stone-muted shadow-sm dark:bg-surface-dark/90 dark:text-stone-light">
            Loading 3D Salon…
          </span>
        </div>
      )}
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-alabaster/95 p-6 text-center dark:bg-slate-espresso/95">
          <p className="text-sm text-stone-muted dark:text-stone-light">
            WebGL context paused by the browser. Scroll or refresh to restore
            the 3D Salon.
          </p>
        </div>
      )}
      <div className="pointer-events-none absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] text-stone-muted dark:text-stone-light">
        <span className="tabular-mono uppercase tracking-wider">
          Move cursor to inspect · 3D Mug Asset
        </span>
        <span className="tabular-mono">
          {ambienceMode === 'morning_sun' ? 'Morning Sun' : 'Evening Candle'}
        </span>
      </div>
    </div>
  );
};
