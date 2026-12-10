import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const loader = new GLTFLoader();
const templates = new Map();

/** Load one GLB and normalise it: feet at y=0, centred on x/z, height 1. */
async function loadOne(url, name) {
  const gltf = await loader.loadAsync(url);
  const root = gltf.scene;
  root.updateMatrixWorld(true);

  // Skinned meshes report a bind-pose bounding box that ignores the skeleton
  // scale, so measure those from the bones instead.
  let skinned = false;
  root.traverse((o) => { if (o.isSkinnedMesh) skinned = true; });

  const box = new THREE.Box3();
  const p = new THREE.Vector3();

  if (skinned) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isSkinnedMesh || !o.geometry) return;
      const count = o.geometry.attributes.position.count;
      const step = Math.max(1, Math.floor(count / 400));
      for (let i = 0; i < count; i += step) {
        o.getVertexPosition(i, p);
        p.applyMatrix4(o.matrixWorld);
        box.expandByPoint(p);
      }
    });
    if (box.isEmpty()) box.setFromObject(root);
  } else {
    box.setFromObject(root);
  }

  const size = new THREE.Vector3();
  box.getSize(size);
  const center = new THREE.Vector3();
  box.getCenter(center);

  const holder = new THREE.Group();
  root.position.set(-center.x, -box.min.y, -center.z);
  holder.add(root);

  const height = size.y || 1;
  holder.userData.height = height;
  holder.userData.name = name;

  holder.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    if (o.material) {
      o.material.side = THREE.FrontSide;
      o.material.envMapIntensity = 0.4;
    }
  });

  templates.set(name, holder);
  return holder;
}

/** Load every model; a failure resolves to null so the scene keeps its procedural fallback. */
export async function loadAssets(base = "./assets/models/") {
  const wanted = [
    ["tree-pine-a", "tree"],
    ["tree-pine-b", "tree"],
    ["tree-pine-c", "tree"],
    ["sheep", "sheep"],
    ["cow", "cow"],
    ["pig", "pig"],
    ["deer", "deer"],
    ["horse", "horse"],
    ["barrel", "barrel"],
    ["crate", "crate"],
    ["log", "log"],
    ["tower-b", "tower"],
    ["watchtower-a", "watchtower"],
    ["carriage", "carriage"],
    ["wagon", "wagon"],
    ["helicopter", "helicopter"]
  ];

  const results = await Promise.all(
    wanted.map(([file]) =>
      loadOne(`${base}${file}.glb`, file).catch((err) => {
        console.warn(`[models] ${file} failed:`, err && err.message ? err.message : err);
        return null;
      })
    )
  );

  const byFile = {};
  wanted.forEach(([file], i) => { byFile[file] = results[i]; });

  return {
    trees: ["tree-pine-a", "tree-pine-b", "tree-pine-c"].map((f) => byFile[f]).filter(Boolean),
    sheep: byFile.sheep,
    cow: byFile.cow,
    pig: byFile.pig,
    deer: byFile.deer,
    horse: byFile.horse,
    barrel: byFile.barrel,
    crate: byFile.crate,
    log: byFile.log,
    tower: byFile["tower-b"],
    watchtower: byFile["watchtower-a"],
    carriage: byFile.carriage,
    wagon: byFile.wagon,
    helicopter: byFile.helicopter,
    loaded: results.filter(Boolean).length
  };
}

/** Clone a normalised template and scale it to a target height. */
export function instance(asset, targetHeight, y = 0) {
  if (!asset) return null;
  const g = asset.clone(true);
  const s = targetHeight / (asset.userData.height || 1);
  g.scale.setScalar(s);
  g.position.y = y;
  return g;
}
