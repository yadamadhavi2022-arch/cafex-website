import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

export type FallbackModelKind =
  | 'espresso_cup'
  | 'croissant'
  | 'coffee_bag'
  | 'pastry';

export interface LoadedCafeModel {
  group: THREE.Group;
  namedMeshes: Record<string, THREE.Mesh>;
  isFallback: boolean;
  sourceUrl: string;
}

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('/draco/');

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

/**
 * Normalizes any loaded 3D object so its largest bounding dimension matches
 * `targetSize` and its bottom-center pivot rests flush at y = 0.
 */
function normalizeToBottomCenter(
  root: THREE.Object3D,
  targetSize: number,
): { group: THREE.Group; namedMeshes: Record<string, THREE.Mesh> } {
  const initialBox = new THREE.Box3().setFromObject(root);
  const initialSize = new THREE.Vector3();
  initialBox.getSize(initialSize);
  const maxDim = Math.max(initialSize.x, initialSize.y, initialSize.z) || 1;
  const scale = targetSize / maxDim;
  root.scale.multiplyScalar(scale);

  root.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(root);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);

  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= scaledBox.min.y;

  const namedMeshes: Record<string, THREE.Mesh> = {};
  root.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;

      // Clone material per instance so dynamic recoloring in DrinkCustomizer3D
      // never bleeds across separate 3D canvases.
      if (Array.isArray(child.material)) {
        child.material = child.material.map((m) => m.clone());
      } else if (child.material) {
        child.material = child.material.clone();
      }

      const mats = Array.isArray(child.material)
        ? child.material
        : [child.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial && m.map) {
          m.map.colorSpace = THREE.SRGBColorSpace;
          m.needsUpdate = true;
        }
      }

      if (child.name) {
        namedMeshes[child.name] = child;
      }
      // Alias user's downloaded coffee_mug/scene.gltf mesh names
      if (child.name === 'Mug1_Mug_0') {
        namedMeshes.Cup = child;
      }
      if (child.name === 'Mug1_Coffee_0') {
        namedMeshes.Liquid = child;
      }
    }
  });

  const group = new THREE.Group();
  group.add(root);
  return { group, namedMeshes };
}

/**
 * Procedural fallback geometry used when an optional .glb file is not yet present.
 */
export function createProceduralFallback(
  kind: FallbackModelKind,
  targetSize = 1.0,
): LoadedCafeModel {
  const root = new THREE.Group();

  if (kind === 'espresso_cup') {
    const porcelainMat = new THREE.MeshStandardMaterial({
      color: '#f7f3ec',
      roughness: 0.16,
      metalness: 0.04,
    });
    const cupGeo = new THREE.CylinderGeometry(0.42, 0.3, 0.68, 36);
    const cup = new THREE.Mesh(cupGeo, porcelainMat);
    cup.name = 'Cup';
    cup.position.y = 0.34;
    root.add(cup);

    const handleGeo = new THREE.TorusGeometry(0.18, 0.045, 16, 32, Math.PI);
    const handle = new THREE.Mesh(handleGeo, porcelainMat);
    handle.name = 'Handle';
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(0.38, 0.36, 0);
    root.add(handle);

    const liquidMat = new THREE.MeshStandardMaterial({
      color: '#5a341e',
      roughness: 0.22,
      metalness: 0.02,
    });
    const liquidGeo = new THREE.CylinderGeometry(0.38, 0.36, 0.04, 32);
    const liquid = new THREE.Mesh(liquidGeo, liquidMat);
    liquid.name = 'Liquid';
    liquid.position.y = 0.61;
    root.add(liquid);
  } else if (kind === 'croissant') {
    const pastryMat = new THREE.MeshStandardMaterial({
      color: '#c9863c',
      roughness: 0.56,
      metalness: 0.03,
    });
    const segments = 5;
    for (let i = -2; i <= 2; i += 1) {
      const t = i / 2;
      const radius = 0.19 - Math.abs(t) * 0.075;
      const segGeo = new THREE.SphereGeometry(radius, 20, 16);
      segGeo.scale(1.15, 0.85, 1.0);
      const seg = new THREE.Mesh(segGeo, pastryMat);
      seg.name = i === 0 ? 'PastryBody' : `PastryLobe_${i + 2}`;
      seg.position.set(t * 0.34, radius * 0.78, Math.pow(t, 2) * 0.16);
      seg.rotation.y = -t * 0.45;
      root.add(seg);
    }
    void segments;
  } else if (kind === 'coffee_bag') {
    const pouchMat = new THREE.MeshStandardMaterial({
      color: '#f2eae0',
      roughness: 0.62,
      metalness: 0.02,
    });
    const bodyGeo = new THREE.BoxGeometry(0.62, 0.96, 0.3);
    const body = new THREE.Mesh(bodyGeo, pouchMat);
    body.name = 'BagBody';
    body.position.y = 0.48;
    root.add(body);

    const clipMat = new THREE.MeshStandardMaterial({
      color: '#c59b48',
      roughness: 0.28,
      metalness: 0.85,
    });
    const clipGeo = new THREE.BoxGeometry(0.64, 0.06, 0.08);
    const clip = new THREE.Mesh(clipGeo, clipMat);
    clip.name = 'GoldClip';
    clip.position.set(0, 0.94, 0);
    root.add(clip);
  } else {
    // Mille-feuille / Tartelettes patisserie fallback
    const crustMat = new THREE.MeshStandardMaterial({
      color: '#b87638',
      roughness: 0.58,
    });
    const creamMat = new THREE.MeshStandardMaterial({
      color: '#f5ebd8',
      roughness: 0.38,
    });
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.34, 0.18, 28),
      crustMat,
    );
    base.name = 'TartShell';
    base.position.y = 0.09;
    root.add(base);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.31, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      creamMat,
    );
    dome.name = 'GanacheDome';
    dome.position.y = 0.17;
    root.add(dome);
  }

  const normalized = normalizeToBottomCenter(root, targetSize);
  return {
    ...normalized,
    isFallback: true,
    sourceUrl: `procedural:${kind}`,
  };
}

/**
 * Loads a .glb or .gltf model via GLTFLoader + DRACOLoader, auto-scales to
 * `targetSize`, grounds at y = 0, and falls back gracefully if unavailable.
 */
export async function loadCafeModel(
  url: string,
  targetSize = 1.15,
  fallbackKind: FallbackModelKind = 'espresso_cup',
): Promise<LoadedCafeModel> {
  try {
    const gltf = await gltfLoader.loadAsync(url);
    const normalized = normalizeToBottomCenter(gltf.scene, targetSize);
    return {
      ...normalized,
      isFallback: false,
      sourceUrl: url,
    };
  } catch (err) {
    console.warn(
      `[loadCafeModel] Falling back to procedural "${fallbackKind}" for ${url}:`,
      err,
    );
    return createProceduralFallback(fallbackKind, targetSize);
  }
}
