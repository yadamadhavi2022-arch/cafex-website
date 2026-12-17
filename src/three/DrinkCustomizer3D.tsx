import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { AmbienceMode } from '../types/cafe';
import { loadCafeModel } from './loadCafeModel';
import {
  createCarraraMarbleTexture,
  createLatteArtTexture,
  createStudioRenderer,
  createThreePointLighting,
  disposeSceneResources,
  type StudioRigLights,
} from './threeUtils';

export type DrinkVessel = 'hot' | 'iced';
export type DrinkSize = 'S' | 'M' | 'L';

export interface DrinkVisualConfig {
  vessel: DrinkVessel;
  size: DrinkSize;
  baseHex: string;
  milkHex: string;
  milkRatio: number; // 0 (pure espresso/tea) .. 1 (heavy milk)
  microfoam: boolean;
  caramelDrizzle: boolean;
  pistachio: boolean;
  goldLeaf: boolean;
}

interface DrinkCustomizer3DProps {
  config: DrinkVisualConfig;
  ambienceMode: AmbienceMode;
}

const SIZE_SCALES: Record<DrinkSize, number> = {
  S: 0.86,
  M: 1.0,
  L: 1.16,
};

export const DrinkCustomizer3D: React.FC<DrinkCustomizer3DProps> = ({
  config,
  ambienceMode,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const configRef = useRef<DrinkVisualConfig>(config);
  configRef.current = config;

  const rigRef = useRef<StudioRigLights | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const hotGroupRef = useRef<THREE.Group | null>(null);
  const icedGroupRef = useRef<THREE.Group | null>(null);
  const hotLiquidMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const icedLiquidMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const toppingsRef = useRef<{
    foam: THREE.Mesh;
    caramel: THREE.Mesh;
    pistachio: THREE.Group;
    goldLeaf: THREE.Group;
    toppingsPivot: THREE.Group;
  } | null>(null);

  const [contextLost, setContextLost] = useState(false);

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
      34,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      40,
    );
    camera.position.set(0.1, 1.65, 2.95);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.target.set(0, 0.5, 0);
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;

    const rig = createThreePointLighting(scene, ambienceMode, renderer);
    rigRef.current = rig;

    // Honed Carrara Marble Coaster Plinth (top at y = 0)
    const plinthMat = new THREE.MeshStandardMaterial({
      map: createCarraraMarbleTexture(ambienceMode === 'evening_candle'),
      roughness: 0.24,
      metalness: 0.04,
    });
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.0, 0.14, 48),
      plinthMat,
    );
    plinth.position.y = -0.07;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const brassRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.96, 0.015, 12, 64),
      new THREE.MeshStandardMaterial({
        color: '#c59b48',
        roughness: 0.24,
        metalness: 0.88,
      }),
    );
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.y = -0.002;
    scene.add(brassRing);

    // Master drink scaling root (S/M/L damped)
    const vesselRoot = new THREE.Group();
    scene.add(vesselRoot);

    // 1) Hot Porcelain Mug Group (loaded from user's coffee_mug/scene.gltf)
    const hotGroup = new THREE.Group();
    hotGroupRef.current = hotGroup;
    vesselRoot.add(hotGroup);

    // Steam for hot mode
    const steamGroup = new THREE.Group();
    steamGroup.position.set(0, 1.05, 0);
    const steamMat = new THREE.MeshStandardMaterial({
      color: '#faf8f5',
      transparent: true,
      opacity: 0.22,
      roughness: 0.95,
      depthWrite: false,
    });
    const steamWisps: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i += 1) {
      const w = new THREE.Mesh(
        new THREE.SphereGeometry(0.055 + (i % 2) * 0.018, 10, 10),
        steamMat,
      );
      w.userData = { phase: i * 0.2 };
      steamGroup.add(w);
      steamWisps.push(w);
    }
    hotGroup.add(steamGroup);

    void loadCafeModel(
      '/models/coffee_mug/scene.gltf',
      1.05,
      'espresso_cup',
    ).then((mug) => {
      if (cancelled) return;
      mug.group.rotation.y = -0.45;
      hotGroup.add(mug.group);

      const liquidMesh = mug.namedMeshes.Liquid ?? mug.namedMeshes.Mug1_Coffee_0;
      if (liquidMesh && liquidMesh.material instanceof THREE.MeshStandardMaterial) {
        hotLiquidMatRef.current = liquidMesh.material;
      }
      applyDrinkState();
    });

    // 2) Iced Ribbed Glass Tumbler Group
    const icedGroup = new THREE.Group();
    icedGroupRef.current = icedGroup;
    vesselRoot.add(icedGroup);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      roughness: 0.08,
      metalness: 0.0,
      transmission: 0.82,
      transparent: true,
      opacity: 0.52,
      ior: 1.48,
      thickness: 0.12,
    });
    const tumbler = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.27, 1.05, 24, 1, true),
      glassMat,
    );
    tumbler.position.y = 0.525;
    tumbler.castShadow = true;
    icedGroup.add(tumbler);

    // Ribbed vertical flutes around tumbler
    for (let r = 0; r < 16; r += 1) {
      const theta = (r / 16) * Math.PI * 2;
      const rib = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.009, 0.96, 8),
        glassMat,
      );
      rib.position.set(
        Math.cos(theta) * 0.315,
        0.52,
        Math.sin(theta) * 0.315,
      );
      icedGroup.add(rib);
    }

    const glassBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.26, 0.06, 28),
      glassMat,
    );
    glassBase.position.y = 0.03;
    icedGroup.add(glassBase);

    const icedLiquidMat = new THREE.MeshStandardMaterial({
      color: '#6b4228',
      roughness: 0.18,
      metalness: 0.04,
      transparent: true,
      opacity: 0.92,
    });
    icedLiquidMatRef.current = icedLiquidMat;

    const icedLiquid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.335, 0.255, 0.82, 32),
      icedLiquidMat,
    );
    icedLiquid.position.y = 0.45;
    icedLiquid.receiveShadow = true;
    icedGroup.add(icedLiquid);

    // Floating Ice Cubes
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: '#eef8ff',
      roughness: 0.12,
      transmission: 0.65,
      transparent: true,
      opacity: 0.78,
    });
    const iceCubes: THREE.Mesh[] = [];
    const iceOffsets = [
      [-0.1, 0.81, 0.08],
      [0.11, 0.79, -0.05],
      [-0.02, 0.83, -0.11],
      [0.08, 0.82, 0.12],
    ];
    for (let i = 0; i < iceOffsets.length; i += 1) {
      const [ix, iy, iz] = iceOffsets[i];
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.14, 0.14),
        iceMat,
      );
      cube.position.set(ix, iy, iz);
      cube.rotation.set(i * 0.4, i * 0.8, i * 0.3);
      cube.userData = { baseY: iy, phase: i * 1.3 };
      icedGroup.add(cube);
      iceCubes.push(cube);
    }

    // Brushed Brass Straw
    const straw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 1.34, 14),
      new THREE.MeshStandardMaterial({
        color: '#c59b48',
        roughness: 0.22,
        metalness: 0.9,
      }),
    );
    straw.position.set(0.14, 0.74, 0);
    straw.rotation.z = -0.22;
    straw.castShadow = true;
    icedGroup.add(straw);

    // 3) Shared 3D Toppings Pivot (positioned dynamically to match vessel rim)
    const toppingsPivot = new THREE.Group();
    vesselRoot.add(toppingsPivot);

    const foam = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({
        color: '#f7efe3',
        roughness: 0.65,
        metalness: 0.02,
      }),
    );
    foam.scale.set(1, 0.42, 1);
    toppingsPivot.add(foam);

    // Caramel Drizzle Spiral (TubeGeometry)
    const drizzlePoints: THREE.Vector3[] = [];
    for (let i = 0; i <= 42; i += 1) {
      const t = i / 42;
      const angle = t * Math.PI * 5;
      const r = 0.03 + t * 0.22;
      const y = 0.13 * (1 - t * 0.55);
      drizzlePoints.push(
        new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r),
      );
    }
    const drizzleCurve = new THREE.CatmullRomCurve3(drizzlePoints);
    const caramel = new THREE.Mesh(
      new THREE.TubeGeometry(drizzleCurve, 48, 0.013, 8, false),
      new THREE.MeshStandardMaterial({
        color: '#a85118',
        roughness: 0.18,
        metalness: 0.06,
      }),
    );
    toppingsPivot.add(caramel);

    // Crushed Pistachio Flecks
    const pistachio = new THREE.Group();
    const pistMat = new THREE.MeshStandardMaterial({
      color: '#6e9444',
      roughness: 0.6,
    });
    for (let i = 0; i < 16; i += 1) {
      const angle = (i / 16) * Math.PI * 2 + 0.3;
      const rad = 0.06 + (i % 4) * 0.055;
      const fleck = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.019, 0),
        pistMat,
      );
      fleck.position.set(
        Math.cos(angle) * rad,
        0.13 - rad * 0.22,
        Math.sin(angle) * rad,
      );
      fleck.rotation.set(i, i * 0.6, 0);
      pistachio.add(fleck);
    }
    toppingsPivot.add(pistachio);

    // 24k Gold Leaf Flakes
    const goldLeaf = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#e5b94c',
      roughness: 0.16,
      metalness: 0.96,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 6; i += 1) {
      const flake = new THREE.Mesh(
        new THREE.PlaneGeometry(0.055, 0.036),
        goldMat,
      );
      const a = (i / 6) * Math.PI * 2;
      flake.position.set(Math.cos(a) * 0.08, 0.14, Math.sin(a) * 0.08);
      flake.rotation.set(-Math.PI / 2 + 0.18 * (i % 2), a, 0.3);
      goldLeaf.add(flake);
    }
    toppingsPivot.add(goldLeaf);

    toppingsRef.current = {
      foam,
      caramel,
      pistachio,
      goldLeaf,
      toppingsPivot,
    };

    const applyDrinkState = (): void => {
      const current = configRef.current;
      const isHot = current.vessel === 'hot';

      hotGroup.visible = isHot;
      icedGroup.visible = !isHot;

      const blended = new THREE.Color(current.baseHex).lerp(
        new THREE.Color(current.milkHex),
        current.milkRatio,
      );

      if (hotLiquidMatRef.current) {
        hotLiquidMatRef.current.color.copy(blended);
        if (current.milkRatio > 0.25) {
          const prev = hotLiquidMatRef.current.map;
          hotLiquidMatRef.current.map = createLatteArtTexture(
            `#${blended.getHexString()}`,
            '#f2e3cf',
          );
          prev?.dispose();
        }
        hotLiquidMatRef.current.needsUpdate = true;
      }

      if (icedLiquidMatRef.current) {
        icedLiquidMatRef.current.color.copy(blended);
        icedLiquidMatRef.current.needsUpdate = true;
      }

      if (toppingsRef.current) {
        toppingsRef.current.toppingsPivot.position.y = isHot ? 0.72 : 0.85;
        toppingsRef.current.toppingsPivot.scale.setScalar(isHot ? 0.94 : 1.0);
        toppingsRef.current.foam.visible = current.microfoam;
        toppingsRef.current.caramel.visible = current.caramelDrizzle;
        toppingsRef.current.pistachio.visible = current.pistachio;
        toppingsRef.current.goldLeaf.visible = current.goldLeaf;
      }
    };

    applyDrinkState();

    const handleResize = (): void => {
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    handleResize();

    const clock = new THREE.Clock();
    let currentScale = SIZE_SCALES[configRef.current.size];

    const animate = (): void => {
      if (cancelled) return;
      const elapsed = clock.getElapsedTime();
      const motionScale = capability.prefersReducedMotion ? 0 : 1;

      // Damped S/M/L vessel scale
      const targetScale = SIZE_SCALES[configRef.current.size];
      currentScale = THREE.MathUtils.damp(currentScale, targetScale, 7, 0.016);
      vesselRoot.scale.setScalar(currentScale);

      // Gentle ambient rotation
      vesselRoot.rotation.y += 0.0025 * motionScale;

      // Steam wisps in Hot mode
      for (const w of steamWisps) {
        const phase = Number(w.userData.phase || 0);
        const cycle = ((elapsed * 0.48 * motionScale + phase) % 1 + 1) % 1;
        w.position.set(
          Math.sin(elapsed + phase * 6) * 0.03 * motionScale,
          cycle * 0.42,
          Math.cos(elapsed + phase * 4) * 0.025 * motionScale,
        );
        w.scale.setScalar(0.65 + cycle * 0.75);
      }

      // Ice cube bobbing in Iced mode
      for (const cube of iceCubes) {
        const { baseY, phase } = cube.userData as {
          baseY: number;
          phase: number;
        };
        cube.position.y =
          baseY + Math.sin(elapsed * 1.8 + phase) * 0.015 * motionScale;
      }

      controls.update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      disposeSceneResources(scene);
      studio.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live sync DrinkVisualConfig changes without recreating WebGL context
  useEffect(() => {
    const isHot = config.vessel === 'hot';
    if (hotGroupRef.current) hotGroupRef.current.visible = isHot;
    if (icedGroupRef.current) icedGroupRef.current.visible = !isHot;

    const blended = new THREE.Color(config.baseHex).lerp(
      new THREE.Color(config.milkHex),
      config.milkRatio,
    );

    if (hotLiquidMatRef.current) {
      hotLiquidMatRef.current.color.copy(blended);
      const prev = hotLiquidMatRef.current.map;
      hotLiquidMatRef.current.map = createLatteArtTexture(
        `#${blended.getHexString()}`,
        config.milkRatio > 0.2 ? '#f4e7d6' : '#8d5d3c',
      );
      prev?.dispose();
      hotLiquidMatRef.current.needsUpdate = true;
    }

    if (icedLiquidMatRef.current) {
      icedLiquidMatRef.current.color.copy(blended);
      icedLiquidMatRef.current.needsUpdate = true;
    }

    if (toppingsRef.current) {
      toppingsRef.current.toppingsPivot.position.y = isHot ? 0.72 : 0.85;
      toppingsRef.current.toppingsPivot.scale.setScalar(isHot ? 0.94 : 1.0);
      toppingsRef.current.foam.visible = config.microfoam;
      toppingsRef.current.caramel.visible = config.caramelDrizzle;
      toppingsRef.current.pistachio.visible = config.pistachio;
      toppingsRef.current.goldLeaf.visible = config.goldLeaf;
    }
  }, [config]);

  useEffect(() => {
    if (rigRef.current && rendererRef.current) {
      rigRef.current.updateAmbience(ambienceMode, rendererRef.current);
    }
  }, [ambienceMode]);

  return (
    <div
      ref={containerRef}
      style={{ touchAction: 'pan-y' }}
      className="hairline-border relative aspect-[4/3] w-full overflow-hidden rounded-3xl border bg-gradient-to-b from-white/75 to-alabaster shadow-sm dark:from-surface-dark dark:to-slate-espresso"
    >
      <canvas
        ref={canvasRef}
        aria-label="Interactive 3D Drink Atelier Customizer"
        className="block h-full w-full cursor-grab active:cursor-grabbing"
      />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-alabaster/95 p-6 text-center dark:bg-slate-espresso/95">
          <p className="text-sm text-stone-muted dark:text-stone-light">
            WebGL context paused; reload to restore the 3D Atelier.
          </p>
        </div>
      )}
      <div className="pointer-events-none absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] text-stone-muted dark:text-stone-light">
        <span className="tabular-mono uppercase tracking-wider">
          Drag to orbit 360° · {config.vessel === 'hot' ? 'Porcelain Mug' : 'Ribbed Glass'} ({config.size})
        </span>
      </div>
    </div>
  );
};
