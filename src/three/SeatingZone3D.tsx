import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { AmbienceMode, ReservationZone } from '../types/cafe';
import {
  createCarraraMarbleTexture,
  createStudioRenderer,
  createThreePointLighting,
  disposeSceneResources,
  type StudioRigLights,
} from './threeUtils';

interface SeatingZone3DProps {
  selectedZone: ReservationZone;
  onSelectZone: (zone: ReservationZone) => void;
  ambienceMode: AmbienceMode;
}

const ZONE_CAMERA_TARGETS: Record<
  ReservationZone,
  { pos: THREE.Vector3; look: THREE.Vector3 }
> = {
  marble_window: {
    pos: new THREE.Vector3(-2.6, 2.35, 3.2),
    look: new THREE.Vector3(-1.35, 0.35, 0.2),
  },
  velvet_banquette: {
    pos: new THREE.Vector3(0.1, 2.55, 3.45),
    look: new THREE.Vector3(0, 0.45, -0.35),
  },
  terracotta_patio: {
    pos: new THREE.Vector3(2.8, 2.4, 3.15),
    look: new THREE.Vector3(1.5, 0.35, 0.25),
  },
};

export const SeatingZone3D: React.FC<SeatingZone3DProps> = ({
  selectedZone,
  onSelectZone,
  ambienceMode,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rigRef = useRef<StudioRigLights | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const selectedZoneRef = useRef<ReservationZone>(selectedZone);
  selectedZoneRef.current = selectedZone;
  const onSelectZoneRef = useRef(onSelectZone);
  onSelectZoneRef.current = onSelectZone;

  const zoneRingsRef = useRef<Record<ReservationZone, THREE.Mesh> | null>(null);
  const [hoveredZone, setHoveredZone] = useState<ReservationZone | null>(null);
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
    const { renderer, envTarget } = studio;
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.environment = envTarget.texture;

    const camera = new THREE.PerspectiveCamera(
      38,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      50,
    );
    camera.position.copy(ZONE_CAMERA_TARGETS[selectedZoneRef.current].pos);

    const rig = createThreePointLighting(scene, ambienceMode, renderer);
    rigRef.current = rig;

    // Architectural Salon Base Floor
    const marbleMat = new THREE.MeshStandardMaterial({
      map: createCarraraMarbleTexture(ambienceMode === 'evening_candle'),
      roughness: 0.35,
      metalness: 0.04,
    });
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.16, 2.8),
      marbleMat,
    );
    floor.position.y = -0.08;
    floor.receiveShadow = true;
    scene.add(floor);

    // Back Parisian Arch Wall
    const wallMat = new THREE.MeshStandardMaterial({
      color: '#e8dfd4',
      roughness: 0.78,
    });
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 1.5, 0.12),
      wallMat,
    );
    backWall.position.set(0, 0.75, -1.34);
    backWall.receiveShadow = true;
    scene.add(backWall);

    const terracottaMat = new THREE.MeshStandardMaterial({
      color: '#b85435',
      roughness: 0.65,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#c59b48',
      roughness: 0.25,
      metalness: 0.88,
    });
    const walnutMat = new THREE.MeshStandardMaterial({
      color: '#4a3122',
      roughness: 0.55,
    });

    const clickableMeshes: THREE.Object3D[] = [];
    const tagZone = (obj: THREE.Object3D, zone: ReservationZone): void => {
      obj.traverse((child) => {
        child.userData.zone = zone;
        if (child instanceof THREE.Mesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          clickableMeshes.push(child);
        }
      });
    };

    const makeHighlightRing = (x: number, z: number): THREE.Mesh => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.68, 0.76, 40),
        new THREE.MeshBasicMaterial({
          color: '#c59b48',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.2,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.01, z);
      scene.add(ring);
      return ring;
    };

    // Zone 1: Marble Window Bar (Left)
    const windowGroup = new THREE.Group();
    windowGroup.position.set(-1.75, 0, 0.1);
    const barCounter = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.62, 0.42),
      marbleMat,
    );
    barCounter.position.set(0, 0.31, -0.2);
    windowGroup.add(barCounter);
    for (let s = -1; s <= 1; s += 1) {
      const stoolSeat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.05, 20),
        walnutMat,
      );
      stoolSeat.position.set(s * 0.4, 0.42, 0.28);
      const stoolLeg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.04, 0.42, 12),
        brassMat,
      );
      stoolLeg.position.set(s * 0.4, 0.21, 0.28);
      windowGroup.add(stoolSeat, stoolLeg);
    }
    const windowHit = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.8, 1.3),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    windowHit.position.y = 0.4;
    windowGroup.add(windowHit);
    tagZone(windowGroup, 'marble_window');
    scene.add(windowGroup);

    // Zone 2: Terracotta Banquette Salon (Center)
    const salonGroup = new THREE.Group();
    salonGroup.position.set(0, 0, -0.15);
    const banquette = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.56, 0.44),
      terracottaMat,
    );
    banquette.position.set(0, 0.28, -0.58);
    salonGroup.add(banquette);

    for (const tx of [-0.44, 0.44]) {
      const tableTop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.04, 24),
        marbleMat,
      );
      tableTop.position.set(tx, 0.46, 0.05);
      const tablePed = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.08, 0.46, 12),
        brassMat,
      );
      tablePed.position.set(tx, 0.23, 0.05);
      salonGroup.add(tableTop, tablePed);
    }
    const salonHit = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.8, 1.45),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    salonHit.position.y = 0.4;
    salonGroup.add(salonHit);
    tagZone(salonGroup, 'velvet_banquette');
    scene.add(salonGroup);

    // Zone 3: Olive Courtyard Patio (Right)
    const patioGroup = new THREE.Group();
    patioGroup.position.set(1.75, 0, 0.12);
    const patioBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.04, 1.4),
      new THREE.MeshStandardMaterial({ color: '#d8cfc2', roughness: 0.85 }),
    );
    patioBase.position.y = 0.02;
    patioGroup.add(patioBase);

    const bistroTable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.04, 24),
      marbleMat,
    );
    bistroTable.position.set(-0.15, 0.46, 0.15);
    const bistroLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.09, 0.46, 12),
      walnutMat,
    );
    bistroLeg.position.set(-0.15, 0.23, 0.15);
    patioGroup.add(bistroTable, bistroLeg);

    // Potted Olive Tree
    const planter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.13, 0.28, 16),
      terracottaMat,
    );
    planter.position.set(0.42, 0.14, -0.35);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.035, 0.46, 10),
      walnutMat,
    );
    trunk.position.set(0.42, 0.45, -0.35);
    const canopy = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.28, 1),
      new THREE.MeshStandardMaterial({ color: '#6b7e53', roughness: 0.75 }),
    );
    canopy.position.set(0.42, 0.78, -0.35);
    patioGroup.add(planter, trunk, canopy);

    const patioHit = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.9, 1.45),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    patioHit.position.y = 0.45;
    patioGroup.add(patioHit);
    tagZone(patioGroup, 'terracotta_patio');
    scene.add(patioGroup);

    zoneRingsRef.current = {
      marble_window: makeHighlightRing(-1.75, 0.1),
      velvet_banquette: makeHighlightRing(0, -0.15),
      terracotta_patio: makeHighlightRing(1.75, 0.12),
    };

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const hitTestZone = (e: PointerEvent): ReservationZone | null => {
      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      pointerNdc.y =
        -((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const z = hits[0].object.userData.zone as ReservationZone | undefined;
        return z ?? null;
      }
      return null;
    };

    const handlePointerMove = (e: PointerEvent): void => {
      const z = hitTestZone(e);
      setHoveredZone(z);
      canvas.style.cursor = z ? 'pointer' : 'default';
    };

    const handleClick = (e: PointerEvent): void => {
      const z = hitTestZone(e);
      if (z) {
        onSelectZoneRef.current(z);
      }
    };

    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('click', handleClick);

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

    const currentLook = ZONE_CAMERA_TARGETS[selectedZoneRef.current].look.clone();

    const animate = (): void => {
      if (cancelled) return;
      const active = selectedZoneRef.current;
      const target = ZONE_CAMERA_TARGETS[active];

      camera.position.lerp(target.pos, 0.065);
      currentLook.lerp(target.look, 0.065);
      camera.lookAt(currentLook);

      if (zoneRingsRef.current) {
        (Object.keys(zoneRingsRef.current) as ReservationZone[]).forEach(
          (key) => {
            const ring = zoneRingsRef.current?.[key];
            if (!ring) return;
            const mat = ring.material as THREE.MeshBasicMaterial;
            mat.opacity = key === active ? 0.92 : 0.2;
          },
        );
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('click', handleClick);
      disposeSceneResources(scene);
      studio.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (rigRef.current && rendererRef.current) {
      rigRef.current.updateAmbience(ambienceMode, rendererRef.current);
    }
  }, [ambienceMode]);

  const zoneLabelMap: Record<ReservationZone, string> = {
    marble_window: 'Marble Window Bar',
    velvet_banquette: 'Terracotta Banquette Salon',
    terracotta_patio: 'Olive Courtyard Patio',
  };

  return (
    <div
      ref={containerRef}
      className="hairline-border relative aspect-[16/10] w-full overflow-hidden rounded-3xl border bg-gradient-to-b from-white/75 to-alabaster shadow-sm dark:from-surface-dark dark:to-slate-espresso"
    >
      <canvas
        ref={canvasRef}
        aria-label="Interactive 3D Maison L'Arceau Salon Seating Layout"
        className="block h-full w-full"
      />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-alabaster/95 p-6 text-center dark:bg-slate-espresso/95">
          <p className="text-sm text-stone-muted dark:text-stone-light">
            WebGL context paused; reload to restore the 3D Seating Layout.
          </p>
        </div>
      )}
      <div className="pointer-events-none absolute bottom-3 left-4 right-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-muted dark:text-stone-light">
        <span className="tabular-mono uppercase tracking-wider">
          Click a 3D zone to select · Active: {zoneLabelMap[selectedZone]}
        </span>
        {hoveredZone && (
          <span className="tabular-mono rounded-full bg-alabaster/90 px-2.5 py-0.5 text-terracotta shadow-sm dark:bg-surface-dark/90">
            Select {zoneLabelMap[hoveredZone]}
          </span>
        )}
      </div>
    </div>
  );
};
