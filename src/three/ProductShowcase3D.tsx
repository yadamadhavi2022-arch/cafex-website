import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { AmbienceMode } from '../types/cafe';
import { loadCafeModel } from './loadCafeModel';
import {
  createCarraraMarbleTexture,
  createCoffeeBagTexture,
  createStudioRenderer,
  createThreePointLighting,
  disposeSceneResources,
  type CoffeeBagLabelInfo,
  type StudioRigLights,
} from './threeUtils';

export type ShowcaseAngle = 'front' | 'back' | 'top';

export interface ShowcaseProductSpec {
  id: string;
  kind: 'bag' | 'pastry';
  labelInfo: CoffeeBagLabelInfo;
}

interface ProductShowcase3DProps {
  product: ShowcaseProductSpec;
  ambienceMode: AmbienceMode;
  activeAngle: ShowcaseAngle;
  autoSpin: boolean;
}

const ANGLE_POSITIONS: Record<ShowcaseAngle, THREE.Vector3> = {
  front: new THREE.Vector3(0, 0.95, 2.35),
  back: new THREE.Vector3(0, 0.95, -2.35),
  top: new THREE.Vector3(0.05, 2.45, 0.45),
};

export const ProductShowcase3D: React.FC<ProductShowcase3DProps> = ({
  product,
  ambienceMode,
  activeAngle,
  autoSpin,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rigRef = useRef<StudioRigLights | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const autoSpinRef = useRef<boolean>(autoSpin);
  autoSpinRef.current = autoSpin;

  const targetCamPosRef = useRef<THREE.Vector3 | null>(null);
  const bagFrontMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const bagBackMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const bagGroupRef = useRef<THREE.Group | null>(null);
  const pastryGroupRef = useRef<THREE.Group | null>(null);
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
    camera.position.copy(ANGLE_POSITIONS.front);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.target.set(0, 0.55, 0);
    controls.minPolarAngle = 0.15;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controlsRef.current = controls;

    const rig = createThreePointLighting(scene, ambienceMode, renderer);
    rigRef.current = rig;

    // Marble-and-brass cake stand pedestal (top surface at y = 0)
    const marbleMat = new THREE.MeshStandardMaterial({
      map: createCarraraMarbleTexture(ambienceMode === 'evening_candle'),
      roughness: 0.22,
      metalness: 0.05,
    });
    const standTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 0.92, 0.08, 48),
      marbleMat,
    );
    standTop.position.y = -0.04;
    standTop.receiveShadow = true;
    scene.add(standTop);

    const brassStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.22, 0.36, 32),
      new THREE.MeshStandardMaterial({
        color: '#c59b48',
        roughness: 0.26,
        metalness: 0.88,
      }),
    );
    brassStem.position.y = -0.26;
    scene.add(brassStem);

    // 1) Coffee Bag Group (with crisp Front & Back Label planes)
    const bagGroup = new THREE.Group();
    bagGroupRef.current = bagGroup;
    scene.add(bagGroup);

    const pouchMat = new THREE.MeshStandardMaterial({
      color: '#eee4d6',
      roughness: 0.65,
      metalness: 0.02,
    });
    const pouchBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 1.02, 0.34),
      pouchMat,
    );
    pouchBody.position.y = 0.51;
    pouchBody.castShadow = true;
    pouchBody.receiveShadow = true;
    bagGroup.add(pouchBody);

    const brassClip = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.055, 0.08),
      new THREE.MeshStandardMaterial({
        color: '#c59b48',
        roughness: 0.24,
        metalness: 0.9,
      }),
    );
    brassClip.position.set(0, 1.03, 0);
    brassClip.castShadow = true;
    bagGroup.add(brassClip);

    const frontMat = new THREE.MeshStandardMaterial({
      map: createCoffeeBagTexture('front', product.labelInfo),
      roughness: 0.48,
      metalness: 0.04,
    });
    bagFrontMatRef.current = frontMat;
    const frontLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.92),
      frontMat,
    );
    frontLabel.position.set(0, 0.51, 0.172);
    bagGroup.add(frontLabel);

    const backMat = new THREE.MeshStandardMaterial({
      map: createCoffeeBagTexture('back', product.labelInfo),
      roughness: 0.48,
      metalness: 0.04,
    });
    bagBackMatRef.current = backMat;
    const backLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.92),
      backMat,
    );
    backLabel.position.set(0, 0.51, -0.172);
    backLabel.rotation.y = Math.PI;
    bagGroup.add(backLabel);

    // 2) Patisserie Showcase Group
    const pastryGroup = new THREE.Group();
    pastryGroupRef.current = pastryGroup;
    scene.add(pastryGroup);

    void loadCafeModel('/models/croissant.glb', 0.92, 'pastry').then((m) => {
      if (cancelled) return;
      pastryGroup.add(m.group);
    });

    bagGroup.visible = product.kind === 'bag';
    pastryGroup.visible = product.kind === 'pastry';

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

    const animate = (): void => {
      if (cancelled) return;

      if (targetCamPosRef.current) {
        camera.position.lerp(targetCamPosRef.current, 0.09);
        if (camera.position.distanceTo(targetCamPosRef.current) < 0.03) {
          targetCamPosRef.current = null;
        }
      }

      controls.autoRotate = autoSpinRef.current && !capability.prefersReducedMotion;
      controls.autoRotateSpeed = 1.6;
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

  useEffect(() => {
    if (bagGroupRef.current) bagGroupRef.current.visible = product.kind === 'bag';
    if (pastryGroupRef.current)
      pastryGroupRef.current.visible = product.kind === 'pastry';

    if (bagFrontMatRef.current) {
      const prev = bagFrontMatRef.current.map;
      bagFrontMatRef.current.map = createCoffeeBagTexture(
        'front',
        product.labelInfo,
      );
      bagFrontMatRef.current.needsUpdate = true;
      prev?.dispose();
    }
    if (bagBackMatRef.current) {
      const prev = bagBackMatRef.current.map;
      bagBackMatRef.current.map = createCoffeeBagTexture(
        'back',
        product.labelInfo,
      );
      bagBackMatRef.current.needsUpdate = true;
      prev?.dispose();
    }
  }, [product]);

  useEffect(() => {
    targetCamPosRef.current = ANGLE_POSITIONS[activeAngle].clone();
  }, [activeAngle]);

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
        aria-label="360 Degree Roastery and Patisserie Product Viewer"
        className="block h-full w-full cursor-grab active:cursor-grabbing"
      />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-alabaster/95 p-6 text-center dark:bg-slate-espresso/95">
          <p className="text-sm text-stone-muted dark:text-stone-light">
            WebGL context paused; reload to restore the 360° Showcase.
          </p>
        </div>
      )}
    </div>
  );
};
