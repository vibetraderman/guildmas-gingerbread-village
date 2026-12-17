import * as THREE from "three";
import {
  M, gumdropMats, box, sphere, gumdrop, candyCane, icingScallops, bake, partMesh, at, canvasTexture
} from "./assets.js";
import { HOUSES } from "./story.js";
import { heightAt, ribbonGeometry } from "./world.js";

const story = (key) => {
  const s = HOUSES[key];
  return { title: s.title, body: s.body, keeper: s.keeper };
};

/* ---------------- houses ---------------- */

function makeHouse(scene, {
  x, z, rotY = 0, w = 3.2, d = 2.6, h = 1.9, roofH = 1.5,
  key, glowWindows = 2, wreath = true, snowCap = true
}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  g.add(box(w, h, d, M.dough, 0, h / 2, 0));
  g.add(box(w + 0.18, 0.24, d + 0.18, M.icing, 0, 0.12, 0));

  const slabLen = Math.sqrt((w / 2) ** 2 + roofH ** 2) + 0.3;
  const angle = Math.atan2(roofH, w / 2);
  for (const side of [-1, 1]) {
    const slab = box(slabLen, 0.2, d + 0.56, M.icing, (side * w) / 4, h + roofH / 2, 0);
    slab.rotation.z = side * -angle;
    g.add(slab);

    if (snowCap) {
      const cap = box(slabLen * 0.94, 0.12, d + 0.5, M.snow, (side * w) / 4, h + roofH / 2 + 0.14, 0);
      cap.rotation.z = side * -angle;
      g.add(cap);
    }
  }

  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(0, roofH);
  shape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false });
  for (const side of [-1, 1]) {
    const gable = new THREE.Mesh(gableGeo, M.doughDark);
    gable.position.set(0, h, side * (d / 2));
    g.add(gable);
  }

  icingScallops(g, w + 0.22, h - 0.06, d / 2 + 0.24, 8, 0.11);
  icingScallops(g, w + 0.22, h - 0.06, -(d / 2 + 0.24), 8, 0.11);

  for (let i = 0; i < 6; i++) {
    const drip = sphere(0.07 + Math.random() * 0.04, M.icing,
      -w / 2 + 0.25 + i * ((w - 0.5) / 5), h - 0.28 - Math.random() * 0.12, d / 2 + 0.26, 10);
    drip.scale.y = 2.1;
    g.add(drip);
  }

  for (let i = -2; i <= 2; i++) g.add(gumdrop(i * (w / 5), h + roofH - 0.02, 0, 0.13));

  g.add(box(0.64, 1.08, 0.1, M.chocolate, 0, 0.56, d / 2 + 0.02));
  g.add(box(0.74, 0.12, 0.14, M.icing, 0, 1.12, d / 2 + 0.03));
  g.add(sphere(0.055, M.gold, 0.2, 0.58, d / 2 + 0.09, 8));
  if (wreath) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.055, 8, 16), M.tree);
    ring.position.set(0, 0.82, d / 2 + 0.1);
    g.add(ring);
    g.add(sphere(0.055, M.candy, 0, 1.0, d / 2 + 0.11, 8));
  }

  const winPositions = glowWindows >= 2
    ? [[-w / 3.1, h * 0.62], [w / 3.1, h * 0.62]]
    : [[0, h * 0.62]];
  for (const [wx, wy] of winPositions) {
    g.add(box(0.76, 0.66, 0.08, M.icingPink, wx, wy, d / 2 + 0.01));
    g.add(box(0.56, 0.46, 0.05, M.glow, wx, wy, d / 2 + 0.06));
    g.add(box(0.56, 0.05, 0.02, M.icing, wx, wy, d / 2 + 0.09));
    g.add(box(0.05, 0.46, 0.02, M.icing, wx, wy, d / 2 + 0.09));
    g.add(box(0.86, 0.1, 0.14, M.icing, wx, wy - 0.38, d / 2 + 0.04));
  }

  for (const side of [-1, 1]) {
    g.add(box(0.05, 0.42, 0.52, M.glow, side * (w / 2 + 0.02), h * 0.6, 0));
    g.add(box(0.06, 0.5, 0.06, M.icing, side * (w / 2 + 0.04), h * 0.6, 0));
  }

  for (const side of [-1, 1]) {
    const cane = candyCane(1.35, 0.075);
    cane.position.set(side * 0.64, 0, d / 2 + 0.18);
    g.add(cane);
  }

  for (const side of [-1, 1]) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 16), M.peppermint);
    disc.position.set(side * 1.05, 0.09, d / 2 + 0.3);
    disc.rotation.x = Math.PI / 2;
    g.add(disc);
  }

  g.add(box(0.44, 0.95, 0.44, M.doughDark, w * 0.28, h + roofH * 0.62, -d * 0.18));
  g.add(box(0.52, 0.13, 0.52, M.snow, w * 0.28, h + roofH * 0.62 + 0.52, -d * 0.18));

  for (let i = 0; i < 5; i++) {
    const ic = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24 + Math.random() * 0.22, 6), M.icing);
    ic.position.set(-w / 2 + 0.4 + i * ((w - 0.8) / 4), h - 0.3, d / 2 + 0.3);
    ic.rotation.x = Math.PI;
    g.add(ic);
  }

  g.userData.story = story(key);
  scene.add(g);
  bake(g);
  return g;
}

/* ---------------- trees ---------------- */

function treeGroup(x, z, scale) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);

  for (const t of [
    { r: 2.5, h: 3.2, y: 1.6 },
    { r: 1.95, h: 2.6, y: 3.1 },
    { r: 1.35, h: 2.1, y: 4.4 }
  ]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 18), M.tree);
    cone.position.y = t.y;
    g.add(cone);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(t.r * 0.88, t.h * 0.34, 18), M.snow);
    cap.position.y = t.y + t.h * 0.33;
    g.add(cap);
  }

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.1, 10), M.chocolate);
  trunk.position.y = 0.55;
  g.add(trunk);
  return g;
}

/* ---------------- landscape plants (Issue #17) ---------------- */

function plantMat(color, roughness = 0.85) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

// Shared across all plant builders/zones so baked groups stay few draw calls.
const PLANT_MATS = {
  blossomPink: plantMat(0xef8fb4),
  blossomWhite: plantMat(0xfff3e4),
  blossomRed: plantMat(0xd94f6a),
  mapleOrange: plantMat(0xe07b2a),
  mapleRed: plantMat(0xc23b2a),
  mapleGold: plantMat(0xf0b93a),
  willow: plantMat(0x3f8f7a),
  willowLight: plantMat(0x6fbfa0, 0.9),
  soil: plantMat(0x3a2a20, 1)
};

function plantTrunk(h = 1.4, r = 0.16, mat = M.chocolate) {
  const t = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r, h, 8), mat);
  t.position.y = h / 2;
  return t;
}

function snowCap(r, y) {
  const c = sphere(r, M.snow, 0, y, 0, 8);
  c.scale.y = 0.32;
  return c;
}

function blossomTree(scale = 1) {
  const g = new THREE.Group();
  g.add(plantTrunk(1.5, 0.18));
  g.add(sphere(1.15, PLANT_MATS.blossomPink, 0, 2.25, 0, 10));
  g.add(sphere(0.85, PLANT_MATS.blossomWhite, 0.75, 1.9, 0.25, 8));
  g.add(sphere(0.8, PLANT_MATS.blossomRed, -0.7, 2.0, -0.2, 8));
  g.add(snowCap(0.95, 2.95));
  g.scale.setScalar(scale);
  return g;
}

function mapleTree(scale = 1, mat = PLANT_MATS.mapleOrange) {
  const g = new THREE.Group();
  g.add(plantTrunk(1.7, 0.17));
  g.add(sphere(1.1, mat, 0, 2.5, 0, 10));
  g.add(sphere(0.8, mat, 0.7, 2.1, 0.2, 8));
  g.add(sphere(0.75, PLANT_MATS.mapleGold, -0.65, 2.2, -0.15, 8));
  g.add(snowCap(0.7, 3.1));
  g.scale.setScalar(scale);
  return g;
}

function willowTree(scale = 1) {
  const g = new THREE.Group();
  const trunk = plantTrunk(1.3, 0.2);
  trunk.rotation.z = 0.08;
  g.add(trunk);
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.1, 10), PLANT_MATS.willowLight);
  skirt.position.y = 1.5;
  skirt.rotation.x = Math.PI;
  g.add(skirt);
  const main = sphere(1.35, PLANT_MATS.willow, 0, 2.0, 0, 10);
  main.scale.y = 0.6;
  g.add(main);
  const side = sphere(1.0, PLANT_MATS.willowLight, 0.55, 1.8, 0.3, 8);
  side.scale.y = 0.55;
  g.add(side);
  g.add(snowCap(0.9, 2.6));
  g.scale.setScalar(scale);
  return g;
}

function lollipopTree(scale = 1, matIdx = 0) {
  const g = new THREE.Group();
  g.add(plantTrunk(1.9, 0.11, M.candy));
  g.add(sphere(0.85, gumdropMats[matIdx % gumdropMats.length], 0, 2.55, 0, 12));
  g.add(sphere(0.16, PLANT_MATS.blossomWhite, 0.45, 2.8, 0.62, 6));
  g.add(sphere(0.16, PLANT_MATS.blossomWhite, -0.5, 2.45, 0.6, 6));
  g.add(sphere(0.16, PLANT_MATS.blossomRed, 0.1, 2.3, 0.78, 6));
  g.add(snowCap(0.6, 3.15));
  g.scale.setScalar(scale);
  return g;
}

function shrubBall(mat, r = 0.5, blossom = false) {
  const g = new THREE.Group();
  const main = sphere(r, mat, 0, r * 0.8, 0, 10);
  main.scale.y = 0.85;
  g.add(main);
  g.add(snowCap(r * 0.92, r * 1.48));
  if (blossom) {
    g.add(sphere(r * 0.42, PLANT_MATS.blossomWhite, r * 0.75, r * 0.95, r * 0.3, 6));
    g.add(sphere(r * 0.38, PLANT_MATS.blossomRed, -r * 0.8, r * 0.8, -r * 0.2, 6));
    g.add(sphere(r * 0.34, PLANT_MATS.blossomPink, 0, r * 1.15, r * 0.75, 6));
  } else {
    g.add(sphere(r * 0.32, PLANT_MATS.blossomWhite, r * 0.7, r * 1.05, r * 0.45, 6));
    g.add(sphere(r * 0.28, PLANT_MATS.blossomWhite, -r * 0.55, r * 0.7, r * 0.65, 6));
  }
  return g;
}

function flowerbed(idx = 0, scale = 1) {
  const g = new THREE.Group();
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.18, 12), PLANT_MATS.soil);
  soil.position.y = 0.09;
  g.add(soil);
  const dots = [[0, 0], [0.45, 0.2], [-0.4, 0.3], [0.15, -0.45], [-0.3, -0.35]];
  dots.forEach(([x, z], i) => {
    g.add(sphere(0.15, gumdropMats[(idx + i) % gumdropMats.length], x, 0.24, z, 6));
  });
  for (const [x, z] of [[0.58, -0.18], [-0.58, 0.12]]) {
    const tuft = sphere(0.22, M.tree, x, 0.16, z, 6);
    tuft.scale.y = 0.6;
    g.add(tuft);
  }
  g.scale.setScalar(scale);
  return g;
}

function flowerStrip(idx = 0) {
  const g = new THREE.Group();
  g.add(box(2.3, 0.16, 0.7, PLANT_MATS.soil, 0, 0.08, 0));
  for (let i = 0; i < 6; i++) {
    g.add(sphere(0.14, gumdropMats[(idx + i) % gumdropMats.length],
      -0.95 + i * 0.38, 0.22, (i % 2 ? 0.16 : -0.16), 6));
  }
  for (let i = 0; i < 3; i++) {
    const tuft = sphere(0.19, M.tree, -0.7 + i * 0.7, 0.14, i % 2 ? -0.2 : 0.2, 6);
    tuft.scale.y = 0.6;
    g.add(tuft);
  }
  return g;
}

function meadowDot(idx = 0) {
  const g = new THREE.Group();
  g.add(sphere(0.15, idx % 3 ? gumdropMats[idx % gumdropMats.length] : PLANT_MATS.blossomPink, 0, 0.17, 0, 6));
  const tuft = sphere(0.19, M.tree, 0, 0.07, 0, 6);
  tuft.scale.y = 0.55;
  g.add(tuft);
  return g;
}

function candyLamp() {
  const g = new THREE.Group();
  g.add(box(0.3, 0.12, 0.3, M.chocolate, 0, 0.06, 0));
  g.add(box(0.08, 1.8, 0.08, M.chocolate, 0, 0.95, 0));
  g.add(sphere(0.17, M.glow, 0, 1.95, 0, 8));
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.22, 8), M.icing);
  cap.position.y = 2.18;
  g.add(cap);
  g.add(sphere(0.09, M.snow, 0, 2.32, 0, 6));
  return g;
}

function giftPlanter(giftMat, gumIdx = 0) {
  const g = new THREE.Group();
  g.add(box(0.6, 0.5, 0.6, giftMat, 0, 0.25, 0));
  g.add(box(0.64, 0.52, 0.14, M.icing, 0, 0.25, 0));
  g.add(box(0.14, 0.52, 0.64, M.icing, 0, 0.25, 0));
  const shrub = shrubBall(gumdropMats[gumIdx % gumdropMats.length], 0.34);
  shrub.position.y = 0.45;
  g.add(shrub);
  return g;
}

/* Exclusion guards carried over from the scatter pass (design doc):
   helipad centre (-17,24) r17, bridge corridor 9, farm and festival rects.
   Trees get extra helipad margin for their canopy; camps/tower keep-outs
   protect the north-east spots. */
function distToBridgeXZ(x, z) {
  const ax = 34, az = -8, bx = 96, bz = -62;
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
}

function plantOK(x, z, tree = false) {
  if (Math.hypot(x + 17, z - 24) < 17 + (tree ? 1.5 : 0.3)) return false;
  if (distToBridgeXZ(x, z) < 9) return false;
  if (x > 20.5 && z > -13.5 && z < 15.5) return false; // farm rect + margin
  if (x < -23 && z > -14 && z < 15) return false; // festival/rink rect + margin
  if (Math.hypot(x - 27, z + 27) < 6 || Math.hypot(x + 13, z + 34) < 6) return false; // camps
  if (Math.hypot(x - 30, z + 18) < 6) return false; // watchtower
  return true;
}

/* ---------------- NPCs ---------------- */

const SKIN = 0xe8c7a6;
const HAIR = 0x5a3a26;

function human({ coat, hat, scarf, scale = 1 }) {
  const body = partMesh([
    { geo: new THREE.BoxGeometry(0.2, 0.34, 0.24), color: 0x2c2c33, matrix: at(-0.13, 0.17, 0) },
    { geo: new THREE.BoxGeometry(0.2, 0.34, 0.24), color: 0x2c2c33, matrix: at(0.13, 0.17, 0) },
    { geo: new THREE.CylinderGeometry(0.26, 0.32, 0.62, 10), color: coat, matrix: at(0, 0.62, 0) },
    { geo: new THREE.BoxGeometry(0.58, 0.16, 0.34), color: coat, matrix: at(0, 0.94, 0) },
    { geo: new THREE.TorusGeometry(0.2, 0.06, 6, 12), color: scarf, matrix: at(0, 0.97, 0, Math.PI / 2, 0, 0) }
  ]);

  const head = partMesh([
    { geo: new THREE.SphereGeometry(0.19, 12, 10), color: SKIN, matrix: at(0, 1.22, 0) },
    { geo: new THREE.SphereGeometry(0.2, 12, 10), color: HAIR, matrix: at(0, 1.29, -0.02) },
    { geo: new THREE.ConeGeometry(0.2, 0.3, 10), color: hat, matrix: at(0, 1.46, 0) },
    { geo: new THREE.SphereGeometry(0.07, 8, 6), color: 0xf7f4ee, matrix: at(0, 1.62, 0) }
  ]);
  head.position.y = 0;

  const armGeo = new THREE.CylinderGeometry(0.075, 0.065, 0.5, 8);
  armGeo.translate(0, -0.25, 0);
  const armL = partMesh([
    { geo: armGeo, color: coat },
    { geo: new THREE.SphereGeometry(0.07, 8, 6), color: 0x33333a, matrix: at(0, -0.52, 0) }
  ]);
  const armR = armL.clone();
  armL.position.set(-0.3, 0.92, 0);
  armR.position.set(0.3, 0.92, 0);

  const g = new THREE.Group();
  g.add(body, head, armL, armR);
  g.scale.setScalar(scale);
  g.userData = { armL, armR, head };
  return g;
}

function dog() {
  const g = new THREE.Group();
  const body = partMesh([
    { geo: new THREE.CapsuleGeometry(0.15, 0.36, 4, 8), color: 0x8a6440, matrix: at(0, 0.32, 0, 0, 0, Math.PI / 2) },
    { geo: new THREE.SphereGeometry(0.16, 10, 8), color: 0x8a6440, matrix: at(0.34, 0.4, 0) },
    { geo: new THREE.BoxGeometry(0.09, 0.12, 0.07), color: 0x6d4c2f, matrix: at(0.44, 0.34, 0) },
    { geo: new THREE.BoxGeometry(0.06, 0.2, 0.06), color: 0x6d4c2f, matrix: at(0.3, 0.52, 0.09) },
    { geo: new THREE.BoxGeometry(0.06, 0.2, 0.06), color: 0x6d4c2f, matrix: at(0.3, 0.52, -0.09) },
    { geo: new THREE.BoxGeometry(0.07, 0.22, 0.07), color: 0x6d4c2f, matrix: at(-0.12, 0.12, 0.1) },
    { geo: new THREE.BoxGeometry(0.07, 0.22, 0.07), color: 0x6d4c2f, matrix: at(-0.12, 0.12, -0.1) },
    { geo: new THREE.BoxGeometry(0.07, 0.22, 0.07), color: 0x6d4c2f, matrix: at(0.18, 0.12, 0.1) },
    { geo: new THREE.BoxGeometry(0.07, 0.22, 0.07), color: 0x6d4c2f, matrix: at(0.18, 0.12, -0.1) }
  ]);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.02, 0.32, 6), new THREE.MeshStandardMaterial({ color: 0x8a6440, roughness: 0.9 }));
  tail.position.set(-0.28, 0.42, 0);
  tail.rotation.z = 0.7;
  g.add(body, tail);
  g.userData = { tail };
  return g;
}

function cat(color = 0x3a3a42) {
  const g = new THREE.Group();
  const body = partMesh([
    { geo: new THREE.CapsuleGeometry(0.12, 0.26, 4, 8), color, matrix: at(0, 0.3, 0, 0, 0, Math.PI / 2) },
    { geo: new THREE.SphereGeometry(0.13, 10, 8), color, matrix: at(0.24, 0.4, 0) },
    { geo: new THREE.ConeGeometry(0.05, 0.12, 4), color, matrix: at(0.2, 0.53, 0.07) },
    { geo: new THREE.ConeGeometry(0.05, 0.12, 4), color, matrix: at(0.2, 0.53, -0.07) }
  ]);
  const tail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.02, 0.4, 6),
    new THREE.MeshStandardMaterial({ color, roughness: 0.9 })
  );
  tail.position.set(-0.24, 0.34, 0);
  tail.rotation.z = 1.1;
  g.add(body, tail);
  g.userData = { tail };
  return g;
}

function bird(perched = true) {
  const g = new THREE.Group();
  const body = partMesh([
    { geo: new THREE.SphereGeometry(0.11, 10, 8), color: 0x4a6d8c, matrix: at(0, 0.12, 0) },
    { geo: new THREE.SphereGeometry(0.08, 10, 8), color: 0x5b83a8, matrix: at(0.1, 0.22, 0) },
    { geo: new THREE.ConeGeometry(0.03, 0.1, 6), color: 0xe0a34a, matrix: at(0.19, 0.21, 0, 0, 0, -Math.PI / 2) },
    { geo: new THREE.BoxGeometry(0.12, 0.02, 0.06), color: 0x3f5c78, matrix: at(-0.1, 0.1, 0) }
  ]);
  g.add(body);

  let wingL = null;
  let wingR = null;
  if (!perched) {
    const wingGeo = new THREE.BoxGeometry(0.24, 0.02, 0.12);
    wingGeo.translate(0.12, 0, 0);
    wingL = partMesh([{ geo: wingGeo, color: 0x4a6d8c }]);
    wingR = wingL.clone();
    wingL.position.set(0, 0.14, 0.1);
    wingR.position.set(0, 0.14, -0.1);
    wingR.scale.z = -1;
    g.add(wingL, wingR);
  }
  g.userData = { wingL, wingR };
  return g;
}

function deer() {
  const g = new THREE.Group();
  const parts = [
    { geo: new THREE.CapsuleGeometry(0.24, 0.6, 4, 10), color: 0x9a7248, matrix: at(0, 0.72, 0, 0, 0, Math.PI / 2) },
    { geo: new THREE.CylinderGeometry(0.12, 0.14, 0.42, 8), color: 0x9a7248, matrix: at(0.4, 1.0, 0, 0, 0, -0.5) },
    { geo: new THREE.SphereGeometry(0.16, 10, 8), color: 0xa87f52, matrix: at(0.56, 1.18, 0) },
    { geo: new THREE.ConeGeometry(0.04, 0.2, 6), color: 0xc9a97c, matrix: at(0.56, 1.38, 0.08, 0.3, 0, 0.1) },
    { geo: new THREE.ConeGeometry(0.04, 0.2, 6), color: 0xc9a97c, matrix: at(0.56, 1.38, -0.08, -0.3, 0, 0.1) },
    { geo: new THREE.ConeGeometry(0.04, 0.12, 6), color: 0xc9a97c, matrix: at(0.56, 1.38, 0.18, 0.4, 0, 0.4) },
    { geo: new THREE.ConeGeometry(0.04, 0.12, 6), color: 0xc9a97c, matrix: at(0.56, 1.38, -0.18, -0.4, 0, 0.4) }
  ];
  for (const [x, z] of [[-0.3, 0.16], [-0.3, -0.16], [0.3, 0.16], [0.3, -0.16]]) {
    parts.push({ geo: new THREE.BoxGeometry(0.08, 0.5, 0.08), color: 0x7d5a37, matrix: at(x, 0.25, z) });
  }
  g.add(partMesh(parts));
  return g;
}

function rabbit() {
  const g = new THREE.Group();
  g.add(partMesh([
    { geo: new THREE.SphereGeometry(0.13, 10, 8), color: 0xd9d4cb, matrix: at(0, 0.16, 0, 0, 0, 0, 1, 0.85, 1.25) },
    { geo: new THREE.SphereGeometry(0.09, 10, 8), color: 0xe2ddd4, matrix: at(0.14, 0.24, 0) },
    { geo: new THREE.CapsuleGeometry(0.025, 0.16, 4, 6), color: 0xd9d4cb, matrix: at(0.11, 0.36, 0.05, 0.2, 0, -0.2) },
    { geo: new THREE.CapsuleGeometry(0.025, 0.16, 4, 6), color: 0xd9d4cb, matrix: at(0.11, 0.36, -0.05, -0.2, 0, -0.2) }
  ]));
  return g;
}

function simpleHuman({ coat, hat, scarf, scale = 1 }) {
  const g = new THREE.Group();
  g.add(partMesh([
    { geo: new THREE.BoxGeometry(0.2, 0.34, 0.24), color: 0x2c2c33, matrix: at(-0.13, 0.17, 0) },
    { geo: new THREE.BoxGeometry(0.2, 0.34, 0.24), color: 0x2c2c33, matrix: at(0.13, 0.17, 0) },
    { geo: new THREE.CylinderGeometry(0.26, 0.32, 0.62, 10), color: coat, matrix: at(0, 0.62, 0) },
    { geo: new THREE.BoxGeometry(0.58, 0.16, 0.34), color: coat, matrix: at(0, 0.94, 0) },
    { geo: new THREE.TorusGeometry(0.2, 0.06, 6, 12), color: scarf, matrix: at(0, 0.97, 0, Math.PI / 2, 0, 0) },
    { geo: new THREE.CylinderGeometry(0.075, 0.065, 0.5, 8), color: coat, matrix: at(-0.3, 0.72, 0, 0, 0, 0.18) },
    { geo: new THREE.CylinderGeometry(0.075, 0.065, 0.5, 8), color: coat, matrix: at(0.3, 0.72, 0, 0, 0, -0.18) },
    { geo: new THREE.SphereGeometry(0.19, 12, 10), color: SKIN, matrix: at(0, 1.22, 0) },
    { geo: new THREE.SphereGeometry(0.2, 12, 10), color: HAIR, matrix: at(0, 1.29, -0.02) },
    { geo: new THREE.ConeGeometry(0.2, 0.3, 10), color: hat, matrix: at(0, 1.46, 0) },
    { geo: new THREE.SphereGeometry(0.07, 8, 6), color: 0xf7f4ee, matrix: at(0, 1.62, 0) }
  ]));
  g.scale.setScalar(scale);
  return g;
}

function sheep() {
  const g = new THREE.Group();
  g.add(partMesh([
    { geo: new THREE.SphereGeometry(0.26, 12, 10), color: 0xf2f0ea, matrix: at(0, 0.42, 0, 0, 0, 0, 1.25, 0.9, 1) },
    { geo: new THREE.SphereGeometry(0.14, 10, 8), color: 0x3d3733, matrix: at(0.3, 0.5, 0) },
    { geo: new THREE.ConeGeometry(0.05, 0.1, 6), color: 0x3d3733, matrix: at(0.36, 0.62, 0.08, 0, 0, -0.4) },
    { geo: new THREE.ConeGeometry(0.05, 0.1, 6), color: 0x3d3733, matrix: at(0.36, 0.62, -0.08, 0, 0, -0.4) },
    { geo: new THREE.BoxGeometry(0.07, 0.28, 0.07), color: 0x3d3733, matrix: at(-0.16, 0.14, 0.13) },
    { geo: new THREE.BoxGeometry(0.07, 0.28, 0.07), color: 0x3d3733, matrix: at(-0.16, 0.14, -0.13) },
    { geo: new THREE.BoxGeometry(0.07, 0.28, 0.07), color: 0x3d3733, matrix: at(0.18, 0.14, 0.13) },
    { geo: new THREE.BoxGeometry(0.07, 0.28, 0.07), color: 0x3d3733, matrix: at(0.18, 0.14, -0.13) }
  ]));
  return g;
}

function cow() {
  const g = new THREE.Group();
  g.add(partMesh([
    { geo: new THREE.CapsuleGeometry(0.3, 0.7, 4, 10), color: 0x5a4030, matrix: at(0, 0.72, 0, 0, 0, Math.PI / 2) },
    { geo: new THREE.SphereGeometry(0.24, 12, 10), color: 0x6b4c37, matrix: at(0.62, 0.86, 0) },
    { geo: new THREE.SphereGeometry(0.1, 8, 6), color: 0xd9c3ad, matrix: at(0.82, 0.8, 0) },
    { geo: new THREE.ConeGeometry(0.05, 0.16, 6), color: 0xd9c3ad, matrix: at(0.6, 1.06, 0.14, 0, 0, 0.3) },
    { geo: new THREE.ConeGeometry(0.05, 0.16, 6), color: 0xd9c3ad, matrix: at(0.6, 1.06, -0.14, 0, 0, 0.3) },
    { geo: new THREE.BoxGeometry(0.1, 0.62, 0.1), color: 0x4a3427, matrix: at(-0.34, 0.31, 0.2) },
    { geo: new THREE.BoxGeometry(0.1, 0.62, 0.1), color: 0x4a3427, matrix: at(-0.34, 0.31, -0.2) },
    { geo: new THREE.BoxGeometry(0.1, 0.62, 0.1), color: 0x4a3427, matrix: at(0.34, 0.31, 0.2) },
    { geo: new THREE.BoxGeometry(0.1, 0.62, 0.1), color: 0x4a3427, matrix: at(0.34, 0.31, -0.2) },
    { geo: new THREE.BoxGeometry(0.24, 0.06, 0.24), color: 0xe8c7a6, matrix: at(0, 0.9, 0.3) }
  ]));
  return g;
}

function pig() {
  const g = new THREE.Group();
  g.add(partMesh([
    { geo: new THREE.SphereGeometry(0.24, 12, 10), color: 0xd48f8f, matrix: at(0, 0.34, 0, 0, 0, 0, 1.3, 0.9, 1) },
    { geo: new THREE.SphereGeometry(0.15, 10, 8), color: 0xe0a2a2, matrix: at(0.28, 0.4, 0) },
    { geo: new THREE.CylinderGeometry(0.07, 0.07, 0.06, 8), color: 0xc47e7e, matrix: at(0.42, 0.38, 0, 0, 0, Math.PI / 2) },
    { geo: new THREE.BoxGeometry(0.06, 0.2, 0.06), color: 0xc47e7e, matrix: at(-0.12, 0.1, 0.1) },
    { geo: new THREE.BoxGeometry(0.06, 0.2, 0.06), color: 0xc47e7e, matrix: at(-0.12, 0.1, -0.1) },
    { geo: new THREE.BoxGeometry(0.06, 0.2, 0.06), color: 0xc47e7e, matrix: at(0.14, 0.1, 0.1) },
    { geo: new THREE.BoxGeometry(0.06, 0.2, 0.06), color: 0xc47e7e, matrix: at(0.14, 0.1, -0.1) }
  ]));
  return g;
}

function chicken() {
  const g = new THREE.Group();
  g.add(partMesh([
    { geo: new THREE.SphereGeometry(0.1, 10, 8), color: 0xf5f2ea, matrix: at(0, 0.16, 0) },
    { geo: new THREE.SphereGeometry(0.07, 10, 8), color: 0xf5f2ea, matrix: at(0.07, 0.27, 0) },
    { geo: new THREE.ConeGeometry(0.02, 0.07, 6), color: 0xe0a34a, matrix: at(0.15, 0.26, 0, 0, 0, -Math.PI / 2) },
    { geo: new THREE.SphereGeometry(0.03, 6, 4), color: 0xc73b3b, matrix: at(0.07, 0.33, 0) },
    { geo: new THREE.BoxGeometry(0.02, 0.1, 0.02), color: 0xe0a34a, matrix: at(0.02, 0.05, 0.03) },
    { geo: new THREE.BoxGeometry(0.02, 0.1, 0.02), color: 0xe0a34a, matrix: at(0.02, 0.05, -0.03) }
  ]));
  return g;
}

function reindeer() {
  const g = new THREE.Group();
  const parts = [
    { geo: new THREE.CapsuleGeometry(0.22, 0.6, 4, 10), color: 0x7d5a3c, matrix: at(0, 0.8, 0, 0, 0, Math.PI / 2) },
    { geo: new THREE.CylinderGeometry(0.11, 0.13, 0.5, 8), color: 0x7d5a3c, matrix: at(0.4, 1.05, 0, 0, 0, -0.5) },
    { geo: new THREE.SphereGeometry(0.15, 10, 8), color: 0x8a6440, matrix: at(0.58, 1.24, 0) },
    { geo: new THREE.SphereGeometry(0.06, 8, 6), color: 0xb8342f, matrix: at(0.72, 1.2, 0) },
    { geo: new THREE.ConeGeometry(0.035, 0.18, 6), color: 0xc9a97c, matrix: at(0.56, 1.44, 0.08, 0.3, 0, 0.1) },
    { geo: new THREE.ConeGeometry(0.035, 0.18, 6), color: 0xc9a97c, matrix: at(0.56, 1.44, -0.08, -0.3, 0, 0.1) },
    { geo: new THREE.ConeGeometry(0.03, 0.12, 6), color: 0xc9a97c, matrix: at(0.56, 1.44, 0.2, 0.4, 0, 0.4) },
    { geo: new THREE.ConeGeometry(0.03, 0.12, 6), color: 0xc9a97c, matrix: at(0.56, 1.44, -0.2, -0.4, 0, 0.4) },
    { geo: new THREE.TorusGeometry(0.26, 0.03, 6, 14), color: 0xb8342f, matrix: at(0.1, 1.05, 0, 0, 0, Math.PI / 2) }
  ];
  for (const [x, z] of [[-0.28, 0.14], [-0.28, -0.14], [0.28, 0.14], [0.28, -0.14]]) {
    parts.push({ geo: new THREE.BoxGeometry(0.07, 0.55, 0.07), color: 0x6d4c2f, matrix: at(x, 0.28, z) });
  }
  g.add(partMesh(parts));
  return g;
}



const SKI_PATH = [
  [-27.0, -1.0], [-25.0, -7.0], [-20.0, -9.0], [-16.5, -5.5],
  [-16.5, -0.5], [-20.5, 2.0], [-25.0, 2.0]
];

function horse() {
  const g = new THREE.Group();
  const parts = [
    { geo: new THREE.CapsuleGeometry(0.26, 0.8, 4, 10), color: 0x6d4a30, matrix: at(0, 0.95, 0, 0, 0, Math.PI / 2) },
    { geo: new THREE.CylinderGeometry(0.13, 0.16, 0.62, 8), color: 0x6d4a30, matrix: at(0.48, 1.24, 0, 0, 0, -0.5) },
    { geo: new THREE.SphereGeometry(0.17, 10, 8), color: 0x7a5537, matrix: at(0.7, 1.46, 0, 0, 0, 0, 1, 1, 0.8) },
    { geo: new THREE.BoxGeometry(0.1, 0.5, 0.1), color: 0x3d2a1c, matrix: at(0.6, 1.16, 0.1, 0.2, 0, 0) },
    { geo: new THREE.BoxGeometry(0.1, 0.5, 0.1), color: 0x3d2a1c, matrix: at(0.6, 1.16, -0.1, -0.2, 0, 0) },
    { geo: new THREE.BoxGeometry(0.08, 0.3, 0.08), color: 0x3d2a1c, matrix: at(0.5, 1.62, 0.12, 0.2, 0, 0.2) },
    { geo: new THREE.BoxGeometry(0.08, 0.3, 0.08), color: 0x3d2a1c, matrix: at(0.5, 1.62, -0.12, -0.2, 0, 0.2) },
    { geo: new THREE.TorusGeometry(0.3, 0.035, 6, 14), color: 0xb8342f, matrix: at(0.12, 1.22, 0, 0, 0, Math.PI / 2) },
    { geo: new THREE.BoxGeometry(0.1, 0.7, 0.1), color: 0x54371f, matrix: at(-0.36, 0.35, 0.22) },
    { geo: new THREE.BoxGeometry(0.1, 0.7, 0.1), color: 0x54371f, matrix: at(-0.36, 0.35, -0.22) },
    { geo: new THREE.BoxGeometry(0.1, 0.7, 0.1), color: 0x54371f, matrix: at(0.38, 0.35, 0.22) },
    { geo: new THREE.BoxGeometry(0.1, 0.7, 0.1), color: 0x54371f, matrix: at(0.38, 0.35, -0.22) }
  ];
  g.add(partMesh(parts));
  return g;
}

function buildNPCs(scene, assets = {}, model = () => null) {
  const updates = [];
  const castShadow = (g) => g.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  // 1. baker walking with a tray
  {
    const g = human({ coat: 0xd8b25a, hat: 0xfdf6ec, scarf: 0xb8342f });
    const tray = partMesh([
      { geo: new THREE.BoxGeometry(0.52, 0.04, 0.34), color: 0x8a5733, matrix: at(0, 0, 0) },
      { geo: new THREE.SphereGeometry(0.08, 8, 6), color: 0xe0b070, matrix: at(-0.12, 0.08, 0) },
      { geo: new THREE.SphereGeometry(0.08, 8, 6), color: 0xe0b070, matrix: at(0.1, 0.08, 0.05) }
    ]);
    tray.position.set(0, 1.02, 0.28);
    g.add(tray);
    g.userData.armL.rotation.x = -1.2;
    g.userData.armR.rotation.x = -1.2;
    scene.add(g);
    castShadow(g);
    updates.push((t) => {
      const p = (t * 0.045) % 1;
      const a = p * Math.PI * 2;
      g.position.set(Math.cos(a) * 4.4 - 1.2, 0, Math.sin(a) * 3.2 + 2.2);
      g.rotation.y = -a + Math.PI / 2;
      g.position.y = Math.abs(Math.sin(t * 6)) * 0.04;
    });
  }

  // 2. icing piper at the workshop
  {
    const g = human({ coat: 0x6f8fb8, hat: 0x2c6b4c, scarf: 0xf0c24a });
    g.position.set(6.4, 0, -0.9);
    g.rotation.y = -0.35;
    scene.add(g);
    castShadow(g);
    updates.push((t) => {
      g.userData.armR.rotation.x = -1.1 + Math.sin(t * 2.2) * 0.35;
      g.userData.armL.rotation.x = -0.35 + Math.sin(t * 2.2 + 1) * 0.12;
      g.userData.head.rotation.z = Math.sin(t * 1.1) * 0.06;
    });
  }

  // 3. postmaster sorting letters
  {
    const g = human({ coat: 0x8a5a3c, hat: 0xb8342f, scarf: 0x3f9e63 });
    g.position.set(8.6, 0, 5.1);
    g.rotation.y = -2.6;
    scene.add(g);
    castShadow(g);
    updates.push((t) => {
      g.userData.armR.rotation.x = -1.5 + Math.sin(t * 3.1) * 0.4;
      g.userData.armL.rotation.x = -0.2;
      g.userData.head.rotation.y = Math.sin(t * 0.7) * 0.3;
    });
  }

  // 4. skater on the frozen pond
  {
    const g = human({ coat: 0x4b6ea8, hat: 0xfdf6ec, scarf: 0xef8fb4, scale: 0.95 });
    g.position.set(-6.2, 0.04, 7.2);
    scene.add(g);
    castShadow(g);
    updates.push((t) => {
      const a = t * 0.55;
      g.position.set(-6.2 + Math.cos(a) * 1.35, 0.04, 7.2 + Math.sin(a) * 1.35);
      g.rotation.y = -a;
      g.rotation.z = Math.sin(t * 1.6) * 0.08;
      g.userData.armL.rotation.z = 0.9;
      g.userData.armR.rotation.z = -0.9;
    });
  }

  // 5. woodcutter chopping
  {
    const g = human({ coat: 0x7a4b2a, hat: 0x3f9e63, scarf: 0x2c2c33 });
    g.position.set(-4.2, 0, 6.2);
    g.rotation.y = 1.1;
    scene.add(g);
    castShadow(g);
    const axe = partMesh([
      { geo: new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6), color: 0x8a5733, matrix: at(0, -0.1, 0) },
      { geo: new THREE.BoxGeometry(0.22, 0.14, 0.05), color: 0x9aa3ad, matrix: at(0.12, 0.22, 0) }
    ]);
    axe.position.set(0.3, 0.9, 0);
    g.userData.armR.add(axe);
    g.userData.armR.rotation.x = -1.4;
    updates.push((t) => {
      const swing = Math.sin(t * 1.9);
      g.userData.armR.rotation.x = -1.4 + swing * 0.9;
      g.userData.armL.rotation.x = -1.3 + swing * 0.8;
      g.position.y = Math.abs(Math.sin(t * 1.9)) * 0.02;
    });
  }

  // 6. child with a sled, dog following
  {
    const child = human({ coat: 0xb8342f, hat: 0x35507f, scarf: 0xf0c24a, scale: 0.72 });
    const sled = partMesh([
      { geo: new THREE.BoxGeometry(0.72, 0.07, 0.34), color: 0xb8342f, matrix: at(0, 0.14, 0) },
      { geo: new THREE.BoxGeometry(0.76, 0.04, 0.05), color: 0x9aa3ad, matrix: at(0, 0.06, 0.13) },
      { geo: new THREE.BoxGeometry(0.76, 0.04, 0.05), color: 0x9aa3ad, matrix: at(0, 0.06, -0.13) }
    ]);
    sled.position.set(-0.1, 0, -0.45);
    child.add(sled);
    scene.add(child);
    castShadow(child);

    const pet = dog();
    pet.position.set(0, 0, 0.9);
    scene.add(pet);
    castShadow(pet);

    updates.push((t) => {
      const p = (t * 0.07) % 1;
      const a = p * Math.PI * 2;
      const x = Math.cos(a) * 2.6 + 2.2;
      const z = Math.sin(a) * 1.9 + 6.6;
      child.position.set(x, 0, z);
      child.rotation.y = -a + Math.PI / 2;
      child.position.y = Math.abs(Math.sin(t * 7)) * 0.03;
      pet.position.set(x - Math.cos(a) * 0.9, Math.abs(Math.sin(t * 9)) * 0.05, z - Math.sin(a) * 0.9);
      pet.rotation.y = -a + Math.PI / 2;
      pet.userData.tail.rotation.y = Math.sin(t * 12) * 0.5;
    });
  }

  // 7. lamplighter walking the lamps
  {
    const g = human({ coat: 0x3a4a63, hat: 0x8a5733, scarf: 0xd8b25a });
    const lantern = partMesh([
      { geo: new THREE.BoxGeometry(0.14, 0.18, 0.14), color: 0xffc46b, matrix: at(0, -0.55, 0) },
      { geo: new THREE.CylinderGeometry(0.01, 0.01, 0.2, 4), color: 0x2c2c33, matrix: at(0, -0.42, 0) }
    ]);
    g.userData.armR.add(lantern);
    scene.add(g);
    castShadow(g);
    updates.push((t) => {
      const p = (t * 0.035) % 1;
      const a = p * Math.PI * 2;
      g.position.set(Math.cos(a) * 5.6, Math.abs(Math.sin(t * 5.5)) * 0.03, Math.sin(a) * 4.4 + 1.4);
      g.rotation.y = -a + Math.PI / 2;
      g.userData.armR.rotation.x = -0.4;
    });
  }

  // 8. innkeeper sweeping
  {
    const g = human({ coat: 0x8f5f8a, hat: 0xfdf6ec, scarf: 0x6f8fb8 });
    g.position.set(2.1, 0, -5.4);
    g.rotation.y = 0.2;
    scene.add(g);
    castShadow(g);
    const broom = partMesh([
      { geo: new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6), color: 0x8a5733, matrix: at(0, -0.45, 0) },
      { geo: new THREE.BoxGeometry(0.26, 0.1, 0.1), color: 0xd8b25a, matrix: at(0, -0.9, 0) }
    ]);
    broom.position.set(0.3, 0.9, 0.1);
    broom.rotation.x = 0.5;
    g.userData.armR.add(broom);
    updates.push((t) => {
      const s = Math.sin(t * 2.4);
      g.userData.armR.rotation.x = -0.9 + s * 0.35;
      g.userData.armL.rotation.x = -0.5 + s * 0.2;
      g.rotation.y = 0.2 + s * 0.15;
    });
  }

  // pets: cats
  {
    const c1 = cat(0x3a3a42);
    c1.position.set(-3.2, 0.85, 6.9);
    c1.rotation.y = 0.2;
    scene.add(c1);
    castShadow(c1);
    updates.push((t) => { c1.userData.tail.rotation.z = 1.1 + Math.sin(t * 1.7) * 0.3; c1.userData.tail.rotation.y = Math.sin(t * 0.9) * 0.4; });

    const c2 = cat(0x8a6a4a);
    c2.position.set(-5.3, 0.06, -1.3);
    c2.rotation.y = -1.2;
    c2.scale.setScalar(0.9);
    scene.add(c2);
    castShadow(c2);

    const c3 = cat(0x6a6a72);
    c3.position.set(33.4, 0.06, 4.4);
    c3.rotation.y = 2.6;
    c3.scale.setScalar(0.95);
    scene.add(c3);
    castShadow(c3);

    const c4 = cat(0x3a3a42);
    c4.position.set(-31.4, 0.06, 7.8);
    c4.rotation.y = 0.9;
    c4.scale.setScalar(0.9);
    scene.add(c4);
    castShadow(c4);

    updates.push((t) => {
      c1.userData.tail.rotation.z = 1.1 + Math.sin(t * 1.7) * 0.3;
      c1.userData.tail.rotation.y = Math.sin(t * 0.9) * 0.4;
      c2.userData.tail.rotation.z = 1.2 + Math.sin(t * 2.1 + 1) * 0.25;
      c3.userData.tail.rotation.z = 1.15 + Math.sin(t * 1.9 + 2) * 0.28;
      c4.userData.tail.rotation.z = 1.25 + Math.sin(t * 1.5 + 3) * 0.3;
    });
  }

  // birds: perched + flying
  {
    const perch = bird(true);
    perch.position.set(-1.1, 3.6, 8.6);
    perch.rotation.y = -0.4;
    scene.add(perch);
    castShadow(perch);

    const perch2 = bird(true);
    perch2.position.set(-6.4, 3.0, -1.9);
    perch2.rotation.y = 2.2;
    scene.add(perch2);
    castShadow(perch2);

    const perch3 = bird(true);
    perch3.position.set(34.2, 4.2, 4.2);
    perch3.rotation.y = -1.1;
    scene.add(perch3);
    castShadow(perch3);

    const perch4 = bird(true);
    perch4.position.set(-3.2, 0.95, 6.9);
    perch4.rotation.y = 1.4;
    scene.add(perch4);
    castShadow(perch4);

    updates.push((t) => {
      perch.position.y = 3.6 + Math.sin(t * 3) * 0.015;
      perch2.position.y = 3.0 + Math.sin(t * 2.4 + 1) * 0.012;
      perch2.rotation.y = 2.2 + Math.sin(t * 0.6) * 0.35;
      perch3.position.y = 4.2 + Math.sin(t * 2.7 + 2) * 0.014;
      perch4.position.y = 0.95 + Math.sin(t * 3.3 + 3) * 0.01;
      perch4.rotation.y = 1.4 + Math.sin(t * 0.8) * 0.4;
    });

    const flyers = [];
    for (let i = 0; i < 4; i++) {
      const b = bird(false);
      b.scale.setScalar(1.3);
      scene.add(b);
      castShadow(b);
      flyers.push(b);
    }
    updates.push((t) => {
      flyers.forEach((b, i) => {
        const a = t * 0.45 + i * (Math.PI / 2);
        const r = 10.5 + i * 2.2;
        b.position.set(Math.cos(a) * r, 6.2 + Math.sin(t * 0.9 + i) * 1.1, Math.sin(a) * r - 1.5);
        b.rotation.y = -a;
        const flap = Math.sin(t * 9 + i) * 0.7;
        if (b.userData.wingL) {
          b.userData.wingL.rotation.z = flap;
          b.userData.wingR.rotation.z = -flap;
        }
      });
    });
  }

  // others: deer and rabbit
  {
    const d = model("deer", 2.0) || deer();
    d.position.set(-11.4, 0.05, 4.6);
    d.rotation.y = 0.9;
    d.scale.multiplyScalar(1.15);
    scene.add(d);
    castShadow(d);
    const d2 = model("deer", 1.85) || deer();
    d2.position.set(-30.0, 0.05, 14.4);
    d2.rotation.y = -2.2;
    d2.scale.multiplyScalar(1.05);
    scene.add(d2);
    castShadow(d2);
    updates.push((t) => {
      d.rotation.y = 0.9 + Math.sin(t * 0.35) * 0.25;
      d.position.y = 0.05 + Math.abs(Math.sin(t * 1.2)) * 0.01;
      d2.rotation.y = -2.2 + Math.sin(t * 0.3 + 1) * 0.3;
      d2.position.y = 0.05 + Math.abs(Math.sin(t * 1.1 + 1)) * 0.01;
    });

    const r = rabbit();
    r.position.set(1.9, 0.05, 7.4);
    scene.add(r);
    castShadow(r);
    const r2 = rabbit();
    r2.position.set(-12.0, 0.05, 18.0);
    r2.scale.setScalar(1.1);
    scene.add(r2);
    castShadow(r2);
    updates.push((t) => {
      const hop = Math.max(0, Math.sin(t * 2.6));
      r.position.y = 0.05 + hop * 0.22;
      r.position.x = 1.9 + Math.sin(t * 0.8) * 0.7;
      r.rotation.y = Math.cos(t * 0.8) > 0 ? 0 : Math.PI;

      const hop2 = Math.max(0, Math.sin(t * 2.1 + 1.4));
      r2.position.y = 0.05 + hop2 * 0.22;
      r2.position.z = 18.0 + Math.sin(t * 0.6 + 1) * 0.9;
      r2.rotation.y = Math.cos(t * 0.6 + 1) > 0 ? 0 : Math.PI;
    });
  }

  // ---- farm crew ----
  {
    const farmer = simpleHuman({ coat: 0x6b7a4a, hat: 0xd8b25a, scarf: 0x8a5733 });
    scene.add(farmer);
    updates.push((t) => {
      const p = (Math.sin(t * 0.28) + 1) / 2;
      farmer.position.set(29.8 + p * 7.4, Math.abs(Math.sin(t * 5.2)) * 0.03, -3.2);
      farmer.rotation.y = Math.cos(t * 0.28) > 0 ? Math.PI / 2 : -Math.PI / 2;
    });

    const shepherd = simpleHuman({ coat: 0x7a5a8a, hat: 0x2c6b4c, scarf: 0xf0c24a });
    scene.add(shepherd);
    updates.push((t) => {
      const a = t * 0.22;
      shepherd.position.set(35.2 + Math.cos(a) * 2.1, Math.abs(Math.sin(t * 4.6)) * 0.03, 7.8 + Math.sin(a) * 1.8);
      shepherd.rotation.y = -a;
    });

    const herd = [];
    for (let i = 0; i < 8; i++) {
      const s = model("sheep", 1.0) || sheep();
      s.scale.multiplyScalar(0.95);
      scene.add(s);
      herd.push({ mesh: s, phase: i * 1.7, r: 1.4 + (i % 3) * 0.8 });
    }
    updates.push((t) => {
      herd.forEach((h, i) => {
        const a = t * 0.16 + h.phase;
        h.mesh.position.set(35.4 + Math.cos(a) * h.r, 0.02, 7.8 + Math.sin(a) * (h.r * 0.8));
        h.mesh.rotation.y = -a + Math.PI / 2;
        h.mesh.position.y = 0.02 + Math.abs(Math.sin(t * 3 + i)) * 0.01;
      });
    });

    const moo = model("cow", 1.65) || cow();
    moo.position.set(28.9, 0.02, 5.6);
    moo.rotation.y = 2.4;
    scene.add(moo);
    const moo2 = model("cow", 1.5) || cow();
    moo2.scale.multiplyScalar(0.92);
    moo2.position.set(32.4, 0.02, 10.4);
    moo2.rotation.y = -0.8;
    scene.add(moo2);
    updates.push((t) => {
      moo.rotation.y = 2.4 + Math.sin(t * 0.3) * 0.15;
      moo.position.y = 0.02 + Math.abs(Math.sin(t * 0.9)) * 0.01;
      moo2.rotation.y = -0.8 + Math.sin(t * 0.26 + 1) * 0.18;
      moo2.position.y = 0.02 + Math.abs(Math.sin(t * 0.8 + 1)) * 0.01;
    });

    for (let i = 0; i < 4; i++) {
      const p = model("pig", 0.85) || pig();
      p.scale.multiplyScalar(0.9);
      p.position.set(27.6 + i * 0.9, 0.02, 3.4 + (i % 2) * 0.8);
      p.rotation.y = i * 1.9;
      scene.add(p);
      updates.push((t) => {
        p.position.x = 27.6 + i * 0.9 + Math.sin(t * 0.5 + i) * 0.5;
        p.rotation.y = i * 1.9 + Math.sin(t * 0.5 + i) * 0.3;
      });
    }

    for (let i = 0; i < 10; i++) {
      const c = chicken();
      c.position.set(29.8 + (i % 4) * 0.75, 0.02, 6.4 + Math.floor(i / 4) * 0.75);
      scene.add(c);
      updates.push((t) => {
        c.rotation.y = i * 1.1 + Math.sin(t * 0.7 + i) * 0.6;
        c.position.y = 0.02 + Math.max(0, Math.sin(t * 6 + i)) * 0.02;
      });
    }

    const farmDog = dog();
    farmDog.scale.setScalar(1.15);
    scene.add(farmDog);
    castShadow(farmDog);
    updates.push((t) => {
      const a = t * 0.5;
      farmDog.position.set(31.0 + Math.cos(a) * 2.2, Math.abs(Math.sin(t * 8)) * 0.04, 3.0 + Math.sin(a) * 1.6);
      farmDog.rotation.y = -a + Math.PI / 2;
      farmDog.userData.tail.rotation.y = Math.sin(t * 11) * 0.5;
    });
  }

  // ---- sports ----
  {
    const skier = simpleHuman({ coat: 0xb8342f, hat: 0xfdf6ec, scarf: 0x35507f });
    const skiCurve = new THREE.CatmullRomCurve3(
      SKI_PATH.map(([x, z]) => new THREE.Vector3(x, 0.06, z)),
      true
    );
    scene.add(skier);
    updates.push((t) => {
      const u = (t * 0.035) % 1;
      const p = skiCurve.getPointAt(u);
      const tan = skiCurve.getTangentAt(u);
      skier.position.copy(p);
      skier.position.y = 0.06 + Math.abs(Math.sin(t * 6)) * 0.01;
      skier.rotation.y = Math.atan2(tan.x, tan.z);
      skier.rotation.z = Math.sin(t * 3.4) * 0.12;
    });

    const skaterA = simpleHuman({ coat: 0x4b6ea8, hat: 0xfdf6ec, scarf: 0xef8fb4, scale: 0.95 });
    const skaterB = simpleHuman({ coat: 0x8f5f8a, hat: 0xf0c24a, scarf: 0x3f9e63, scale: 0.9 });
    scene.add(skaterA, skaterB);
    updates.push((t) => {
      const a = t * 0.5;
      skaterA.position.set(-34.0 + Math.cos(a) * 2.9, 0.05, 5.4 + Math.sin(a) * 1.7);
      skaterA.rotation.y = -a;
      skaterA.rotation.z = Math.sin(t * 1.7) * 0.1;

      const b = -t * 0.62 + 2;
      skaterB.position.set(-34.0 + Math.cos(b) * 1.8, 0.05, 5.4 + Math.sin(b) * 1.1);
      skaterB.rotation.y = -b;
      skaterB.rotation.z = Math.sin(t * 2.1) * 0.12;
    });

    // snowball fight: two kids, flying snowballs
    const kidA = simpleHuman({ coat: 0xb8342f, hat: 0x35507f, scarf: 0xf0c24a, scale: 0.72 });
    const kidB = simpleHuman({ coat: 0x3f9e63, hat: 0xb8342f, scarf: 0xfdf6ec, scale: 0.72 });
    scene.add(kidA, kidB);

    const ballCount = 8;
    const balls = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.08, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.9 }),
      ballCount
    );
    scene.add(balls);
    const bm = new THREE.Matrix4();
    const posA = new THREE.Vector3(4.4, 0, 22.4);
    const posB = new THREE.Vector3(7.0, 0, 22.4);

    updates.push((t) => {
      kidA.position.set(posA.x, 0, posA.z);
      kidA.rotation.y = Math.PI / 2;
      kidB.position.set(posB.x, 0, posB.z);
      kidB.rotation.y = -Math.PI / 2;
      const throwPhase = Math.sin(t * 2.2);
      kidA.rotation.x = throwPhase > 0.6 ? -0.25 : 0;
      kidB.rotation.x = throwPhase < -0.6 ? -0.25 : 0;

      for (let i = 0; i < ballCount; i++) {
        const u = (t * 0.55 + i / ballCount) % 1;
        const from = i % 2 === 0 ? posA : posB;
        const to = i % 2 === 0 ? posB : posA;
        const x = from.x + (to.x - from.x) * u;
        const z = from.z + (to.z - from.z) * u;
        const y = 0.9 + Math.sin(u * Math.PI) * 1.1;
        bm.makeTranslation(x, y, z);
        balls.setMatrixAt(i, bm);
      }
      balls.instanceMatrix.needsUpdate = true;
    });

    // snowman builders
    const builderA = simpleHuman({ coat: 0x6f8fb8, hat: 0xef8fb4, scarf: 0xfdf6ec, scale: 0.7 });
    const builderB = simpleHuman({ coat: 0xd8b25a, hat: 0x3f9e63, scarf: 0xb8342f, scale: 0.7 });
    builderA.position.set(-9.9, 0, 11.0);
    builderA.rotation.y = 1.9;
    builderB.position.set(-8.7, 0, 11.6);
    builderB.rotation.y = -1.5;
    scene.add(builderA, builderB);
    updates.push((t) => {
      const s = Math.sin(t * 2.6);
      builderA.rotation.x = s * 0.18;
      builderB.rotation.x = -s * 0.18;
      builderA.position.y = Math.max(0, s) * 0.03;
      builderB.position.y = Math.max(0, -s) * 0.03;
    });

    // kids running
    const runnerA = simpleHuman({ coat: 0x35507f, hat: 0xf0c24a, scarf: 0xb8342f, scale: 0.7 });
    const runnerB = simpleHuman({ coat: 0xef8fb4, hat: 0x6f8fb8, scarf: 0xfdf6ec, scale: 0.68 });
    scene.add(runnerA, runnerB);
    updates.push((t) => {
      const a = t * 0.9;
      runnerA.position.set(12.0 + Math.cos(a) * 2.8, Math.abs(Math.sin(t * 9)) * 0.05, 13.0 + Math.sin(a) * 2.0);
      runnerA.rotation.y = -a + Math.PI / 2;
      const b = a + 2.4;
      runnerB.position.set(12.0 + Math.cos(b) * 2.8, Math.abs(Math.sin(t * 9 + 1)) * 0.05, 13.0 + Math.sin(b) * 2.0);
      runnerB.rotation.y = -b + Math.PI / 2;
    });

    // carolers by the gate
    const carolers = [];
    for (let i = 0; i < 3; i++) {
      const c = simpleHuman({
        coat: [0x8a5a3c, 0x2c6b4c, 0x4b6ea8][i],
        hat: [0xfdf6ec, 0xf0c24a, 0xef8fb4][i],
        scarf: [0xb8342f, 0xfdf6ec, 0x3f9e63][i],
        scale: 0.92
      });
      c.position.set(2.2 + (i - 1) * 0.7, 0, 5.2);
      c.rotation.y = Math.PI + (i - 1) * 0.12;
      scene.add(c);
      carolers.push(c);
    }
    updates.push((t) => {
      carolers.forEach((c, i) => {
        c.rotation.z = Math.sin(t * 1.1 + i * 0.7) * 0.06;
        c.position.y = Math.abs(Math.sin(t * 1.1 + i * 0.7)) * 0.02;
      });
    });

    // reindeer by the sleigh
    const deer2 = reindeer();
    deer2.position.set(8.4, 0.02, 9.6);
    deer2.rotation.y = -1.9;
    scene.add(deer2);
    updates.push((t) => {
      deer2.rotation.y = -1.9 + Math.sin(t * 0.4) * 0.12;
      deer2.position.y = 0.02 + Math.abs(Math.sin(t * 1.3)) * 0.01;
    });
  }

  // ---- festival, hockey, farmhands, sledding, sleigh ride ----
  {
    // musician + dancers
    const musician = simpleHuman({ coat: 0x6b3f5e, hat: 0xf0c24a, scarf: 0xfdf6ec, scale: 0.95 });
    musician.position.set(-1.2, 0, 6.6);
    musician.rotation.y = Math.PI + 0.2;
    const accordion = partMesh([
      { geo: new THREE.BoxGeometry(0.4, 0.28, 0.24), color: 0xb8342f, matrix: at(0, 0.78, 0.24) },
      { geo: new THREE.BoxGeometry(0.42, 0.06, 0.26), color: 0xfdf6ec, matrix: at(0, 0.78, 0.24) }
    ]);
    musician.add(accordion);
    scene.add(musician);

    const dancers = [];
    for (let i = 0; i < 2; i++) {
      const d = simpleHuman({
        coat: [0x3f9e63, 0xef8fb4][i],
        hat: [0xfdf6ec, 0x35507f][i],
        scarf: [0xf0c24a, 0xfdf6ec][i],
        scale: 0.9
      });
      d.position.set(0.6 + i * 1.4, 0, 7.4);
      scene.add(d);
      dancers.push(d);
    }

    updates.push((t) => {
      musician.rotation.z = Math.sin(t * 1.6) * 0.05;
      musician.position.y = Math.abs(Math.sin(t * 1.6)) * 0.02;
      dancers.forEach((d, i) => {
        const a = t * 1.1 + i * Math.PI;
        d.position.x = 1.2 + Math.cos(a) * 1.2;
        d.position.z = 7.4 + Math.sin(a) * 0.7;
        d.rotation.y = -a;
        d.rotation.z = Math.sin(t * 2.2 + i) * 0.08;
      });
    });

    // stall vendor
    const vendor = simpleHuman({ coat: 0xd8b25a, hat: 0xb8342f, scarf: 0x3f9e63, scale: 0.95 });
    vendor.position.set(6.0, 0, 2.0);
    vendor.rotation.y = -1.4;
    scene.add(vendor);
    updates.push((t) => {
      vendor.rotation.y = -1.4 + Math.sin(t * 0.5) * 0.25;
      vendor.position.y = Math.abs(Math.sin(t * 1.2)) * 0.015;
    });

    // farmhands planting a second patch
    for (let i = 0; i < 2; i++) {
      const fh = simpleHuman({ coat: 0x5a6b8a, hat: 0xd8b25a, scarf: 0x8a5733, scale: 0.95 });
      scene.add(fh);
      updates.push((t) => {
        const a = t * 0.35 + i * 2.2;
        fh.position.set(24.0 + Math.cos(a) * 2.2, Math.max(0, Math.sin(t * 3 + i)) * 0.02, 14.0 + Math.sin(a) * 1.4);
        fh.rotation.y = -a + Math.PI / 2;
        fh.rotation.x = Math.max(0, Math.sin(t * 3 + i)) * 0.25;
      });
    }

    // shoveler on the path
    const shoveler = simpleHuman({ coat: 0x4a5a6b, hat: 0xfdf6ec, scarf: 0xb8342f, scale: 0.95 });
    shoveler.position.set(2.6, 0, 4.4);
    shoveler.rotation.y = -0.6;
    scene.add(shoveler);
    updates.push((t) => {
      const s = Math.sin(t * 2.0);
      shoveler.rotation.x = 0.1 + s * 0.18;
      shoveler.rotation.y = -0.6 + s * 0.2;
    });

    // hockey: net + two players on the rink
    const net = new THREE.Group();
    net.add(box(1.6, 0.1, 0.1, M.giftRed, -35.8, 0.55, 5.4));
    net.add(box(0.1, 0.55, 0.1, M.giftRed, -35.0, 0.28, 5.4));
    net.add(box(0.1, 0.55, 0.1, M.giftRed, -36.6, 0.28, 5.4));
    net.add(box(0.1, 0.55, 1.2, M.giftRed, -36.6, 0.28, 5.4));
    scene.add(net);
    bake(net);

    const stick = () => partMesh([
      { geo: new THREE.CylinderGeometry(0.02, 0.02, 1.0, 5), color: 0x8a5733, matrix: at(0, -0.5, 0, 0.5, 0, 0) },
      { geo: new THREE.BoxGeometry(0.05, 0.28, 0.02), color: 0x8a5733, matrix: at(0, -0.95, 0.22) }
    ]);

    const hockeyA = simpleHuman({ coat: 0x35507f, hat: 0xb8342f, scarf: 0xfdf6ec, scale: 0.95 });
    const hockeyB = simpleHuman({ coat: 0xb8342f, hat: 0x35507f, scarf: 0xf0c24a, scale: 0.95 });
    hockeyA.add(stick());
    hockeyB.add(stick());
    scene.add(hockeyA, hockeyB);
    updates.push((t) => {
      const a = t * 0.55;
      hockeyA.position.set(-35.4 + Math.cos(a) * 2.2, 0.05, 5.4 + Math.sin(a) * 1.4);
      hockeyA.rotation.y = -a + Math.PI / 2;
      const b = a + Math.PI;
      hockeyB.position.set(-35.4 + Math.cos(b) * 2.2, 0.05, 5.4 + Math.sin(b) * 1.4);
      hockeyB.rotation.y = -b + Math.PI / 2;
    });

    // sledding on a packed snow ramp
    const ramp = new THREE.Group();
    ramp.add(box(3.2, 0.22, 2.4, M.snow, 16.0, 0.62, 18.0));
    ramp.add(box(3.2, 0.22, 2.4, M.snow, 16.0, 0.3, 20.2));
    ramp.add(box(3.2, 0.22, 2.4, M.snow, 16.0, 0.12, 22.2));
    scene.add(ramp);
    bake(ramp);

    const sledder = simpleHuman({ coat: 0xef8fb4, hat: 0x3f9e63, scarf: 0xfdf6ec, scale: 0.68 });
    const sledMesh = partMesh([
      { geo: new THREE.BoxGeometry(0.66, 0.06, 0.3), color: 0xb8342f, matrix: at(0, 0.08, 0) }
    ]);
    sledder.add(sledMesh);
    scene.add(sledder);
    updates.push((t) => {
      const u = (t * 0.35) % 1;
      sledder.position.set(16.0, 0.75 - u * 0.62, 18.0 + u * 4.4);
      sledder.rotation.y = 0;
      sledder.rotation.x = -0.18 + Math.sin(t * 3) * 0.03;
    });

    // sleigh ride: horse + sleigh circling the plaza
    const rideHorse = model("horse", 2.2) || horse();
    const rideSleigh = new THREE.Group();
    rideSleigh.add(box(1.3, 0.1, 0.62, M.giftRed, 0, 0.4, 0));
    rideSleigh.add(box(1.3, 0.36, 0.08, M.giftRed, 0, 0.58, 0.3));
    rideSleigh.add(box(1.3, 0.36, 0.08, M.giftRed, 0, 0.58, -0.3));
    for (const side of [-1, 1]) {
      rideSleigh.add(box(1.5, 0.05, 0.05, M.gold, 0, 0.14, side * 0.3));
    }
    const driver = simpleHuman({ coat: 0x8a5733, hat: 0xb8342f, scarf: 0xf0c24a, scale: 0.92 });
    driver.position.set(-0.1, 0.35, 0);
    rideSleigh.add(driver);
    scene.add(rideHorse, rideSleigh);
    updates.push((t) => {
      const a = t * 0.22;
      const r = 11.5;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r * 0.8;
      rideHorse.position.set(x + Math.cos(a) * 1.4, 0.02 + Math.abs(Math.sin(t * 6)) * 0.02, z + Math.sin(a) * 1.1);
      rideHorse.rotation.y = -a + Math.PI / 2;
      rideSleigh.position.set(x, 0.02, z);
      rideSleigh.rotation.y = -a + Math.PI / 2;
    });
  }

  // ---- campers, pilot, bridge keeper ----
  {
    const campers = [];
    const campSpots = [
      [26.2, -25.6, 0.5], [28.0, -28.4, 2.4],
      [-14.2, -32.8, -0.7], [-11.8, -35.2, 1.9]
    ];
    campSpots.forEach(([x, z, rot], i) => {
      const c = simpleHuman({
        coat: [0xb8342f, 0x35507f, 0x3f9e63, 0x8a5a3c][i],
        hat: [0xfdf6ec, 0xf0c24a, 0xb8342f, 0x6f8fb8][i],
        scarf: [0xf0c24a, 0xef8fb4, 0xfdf6ec, 0x3f9e63][i],
        scale: 0.95
      });
      c.position.set(x, 0, z);
      c.rotation.y = rot;
      scene.add(c);
      campers.push(c);
    });
    updates.push((t) => {
      campers.forEach((c, i) => {
        c.rotation.z = Math.sin(t * 0.9 + i * 1.3) * 0.05;
        c.position.y = Math.abs(Math.sin(t * 0.9 + i * 1.3)) * 0.015;
      });
    });

    const pilot = simpleHuman({ coat: 0x35507f, hat: 0xfdf6ec, scarf: 0xb8342f, scale: 0.95 });
    pilot.position.set(-13.4, 0, 22.4);
    pilot.rotation.y = 1.2;
    scene.add(pilot);
    updates.push((t) => {
      pilot.rotation.z = Math.sin(t * 1.4) * 0.06;
      pilot.rotation.y = 1.2 + Math.sin(t * 0.6) * 0.3;
    });

    const keeper = simpleHuman({ coat: 0x4a5a6b, hat: 0x8a5733, scarf: 0xf0c24a, scale: 0.95 });
    keeper.position.set(32.6, 0, -5.6);
    keeper.rotation.y = -1.4;
    scene.add(keeper);
    updates.push((t) => {
      keeper.rotation.y = -1.4 + Math.sin(t * 0.45) * 0.35;
      keeper.position.y = Math.abs(Math.sin(t * 1.1)) * 0.012;
    });
  }

  return updates;
}

/* ---------------- village assembly ---------------- */

export function makeVillage(scene, assets = {}, spawn = () => null) {
  const pickables = [];
  const campFires = [];
  const trafficUpdates = [];
  const model = (key, height, y = 0) => (assets[key] ? spawn(assets[key], height, y) : null);

  const houseDefs = [
    { key: "bakery", x: -15.0, z: -9.0 },
    { key: "workshop", x: 15.0, z: -10.0, w: 3.6, h: 2.1, roofH: 1.6 },
    { key: "cottage", x: -20.0, z: 6.0, w: 2.8, d: 2.3, h: 1.7 },
    { key: "post", x: 19.0, z: 7.0, w: 2.9, d: 2.4, h: 1.8, glowWindows: 1 },
    { key: "hall", x: -6.0, z: -20.0, w: 3.8, d: 2.8, h: 2.2, roofH: 1.7 },
    { key: "inn", x: 7.0, z: -20.0, w: 3.4, h: 2.0, roofH: 1.55 }
  ];
  for (const h of houseDefs) {
    h.rotY = Math.atan2(-h.x, -h.z);
    pickables.push(makeHouse(scene, h));
  }

  // trees
  const treeRoot = new THREE.Group();
  scene.add(treeRoot);
  const centerTree = treeGroup(0, 0.2, 1.12);
  treeRoot.add(centerTree);
  bake(treeRoot);

  // star (kept separate so it spins)
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.36), M.gold);
  star.position.set(0, 5.8 * 1.12, 0.2);
  star.castShadow = true;
  scene.add(star);

  // tree lights
  {
    const count = 46;
    const inst = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.085, 8, 6),
      new THREE.MeshBasicMaterial(),
      count
    );
    const c = new THREE.Color();
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const y = (0.7 + t * 4.9) * 1.12;
      const radius = (2.35 * (1 - t) + 0.2) * 1.12;
      const a = t * Math.PI * 12;
      m.makeTranslation(Math.cos(a) * radius, y, 0.2 + Math.sin(a) * radius);
      inst.setMatrixAt(i, m);
      c.setHex(i % 3 === 0 ? 0xffd27a : i % 3 === 1 ? 0xff7b7b : 0x8fd6ff);
      inst.setColorAt(i, c);
    }
    inst.instanceMatrix.needsUpdate = true;
    scene.add(inst);
  }

  // snowman
  {
    const g = new THREE.Group();
    const body = sphere(0.75, M.snow, 0, 0.7, 0);
    body.scale.set(1, 0.95, 1);
    g.add(body);
    g.add(sphere(0.55, M.snow, 0, 1.65, 0));
    g.add(sphere(0.4, M.snow, 0, 2.35, 0));
    g.add(sphere(0.06, M.chocolate, -0.13, 2.42, 0.36, 8));
    g.add(sphere(0.06, M.chocolate, 0.13, 2.42, 0.36, 8));
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 8), M.giftRed);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 2.33, 0.5);
    g.add(nose);
    for (const y of [1.45, 1.75, 2.05]) g.add(sphere(0.055, M.chocolate, 0, y, 0.5, 8));
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.09, 8, 18), M.giftRed);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 2.05;
    g.add(scarf);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.07, 14), M.chocolate);
    brim.position.y = 2.66;
    g.add(brim);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.45, 14), M.chocolate);
    top.position.y = 2.92;
    g.add(top);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.9, 6), M.chocolate);
      arm.position.set(side * 0.62, 1.75, 0);
      arm.rotation.z = side * 0.85;
      g.add(arm);
    }
    g.position.set(3.1, 0, 2.4);
    g.rotation.y = -0.4;
    g.userData.story = story("snowman");
    scene.add(g);
    bake(g);
    pickables.push(g);
  }

  // gate
  {
    const g = new THREE.Group();
    for (const side of [-1, 1]) {
      const cane = candyCane(3.4, 0.14);
      cane.position.set(side * 2.1, 0, 0);
      g.add(cane);
    }
    g.add(box(4.2, 0.5, 0.07, M.icing, 0, 3.35, 0));
    for (let i = 0; i < 7; i++) g.add(gumdrop(-1.8 + i * 0.6, 3.35, 0.1, 0.1));
    g.position.set(0, 0, 8.6);
    g.userData.story = story("gate");
    scene.add(g);
    bake(g);
    pickables.push(g);
  }

  // sign
  {
    const g = new THREE.Group();
    for (const side of [-1, 1]) g.add(box(0.14, 2.1, 0.14, M.chocolate, side * 1.15, 1.05, 0));
    g.add(box(2.7, 0.72, 0.12, M.doughDark, 0, 1.75, 0));
    g.add(box(2.5, 0.52, 0.04, M.icing, 0, 1.75, 0.08));
    g.add(box(2.7, 0.12, 0.18, M.snow, 0, 2.14, 0));
    g.position.set(-3.6, 0, 9.6);
    g.rotation.y = 0.28;
    g.userData.story = story("sign");
    scene.add(g);
    bake(g);
    pickables.push(g);
  }

  // props
  {
    const props = new THREE.Group();
    const gifts = [
      [-5.2, 0.3, 0.2, M.giftRed], [-4.7, 0.22, 0.55, M.giftGreen],
      [5.4, 0.26, 0.6, M.giftBlue], [5.9, 0.18, 0.2, M.giftRed],
      [1.2, 0.22, 4.6, M.giftGreen], [-1.6, 0.2, 5.2, M.giftBlue]
    ];
    for (const [x, s, z, mat] of gifts) {
      props.add(box(s * 2, s * 2, s * 2, mat, x, s, z));
      props.add(box(s * 2.06, s * 0.34, s * 2.06, M.icing, x, s, z));
      props.add(box(s * 0.3, s * 2.04, s * 2.06, M.icing, x, s, z));
    }

    const sled = new THREE.Group();
    sled.add(box(0.9, 0.08, 0.42, M.giftRed, 0, 0.22, 0));
    sled.add(box(0.9, 0.06, 0.36, M.chocolate, 0, 0.12, 0));
    for (const side of [-1, 1]) sled.add(box(0.94, 0.05, 0.05, M.gold, 0, 0.06, side * 0.16));
    sled.position.set(1.9, 0, 3.4);
    sled.rotation.y = -0.5;
    props.add(sled);

    for (const [x, z, s] of [[-9.4, -0.4, 0.6], [9.6, -0.6, 0.55], [-1.4, 6.8, 0.5], [2.2, 7.1, 0.45]]) {
      const bush = sphere(s, M.tree, x, s * 0.7, z);
      bush.scale.y = 0.8;
      props.add(bush);
      const cap = sphere(s * 0.92, M.snow, x, s * 1.02, z);
      cap.scale.y = 0.35;
      props.add(cap);
    }

    // firewood pile
    for (let i = 0; i < 5; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.6, 8), M.chocolate);
      log.rotation.z = Math.PI / 2;
      log.position.set(-4.6 + (i % 3) * 0.2, 0.1 + Math.floor(i / 3) * 0.18, 5.7);
      props.add(log);
    }

    scene.add(props);
    bake(props);
  }

  // fences
  {
    const fences = new THREE.Group();
    for (const run of [
      { x: -3.2, z: 6.9, len: 3.4, rot: 0 },
      { x: 3.2, z: 6.9, len: 3.4, rot: 0 },
      { x: -9.6, z: 1.4, len: 2.6, rot: Math.PI / 2 }
    ]) {
      const g = new THREE.Group();
      const posts = 5;
      for (let i = 0; i < posts; i++) {
        const px = -run.len / 2 + (i * run.len) / (posts - 1);
        g.add(box(0.1, 0.85, 0.1, M.chocolate, px, 0.42, 0));
        g.add(sphere(0.09, M.snow, px, 0.88, 0, 8));
      }
      for (const y of [0.34, 0.62]) g.add(box(run.len, 0.07, 0.06, M.chocolate, 0, y, 0));
      g.position.set(run.x, 0, run.z);
      g.rotation.y = run.rot;
      fences.add(g);
    }
    scene.add(fences);
    bake(fences);
  }

  // snow banks along walls
  {
    const banks = new THREE.Group();
    for (const h of houseDefs) {
      const s = 1.2 + (h.w || 3.2) * 0.12;
      const d = Math.hypot(h.x, h.z) || 1;
      const bx = h.x * (1 - 2.6 / d);
      const bz = h.z * (1 - 2.6 / d);
      const bank = sphere(s, M.snow, bx, 0.05, bz, 12);
      bank.scale.set(1, 0.28, 0.55);
      banks.add(bank);
    }
    scene.add(banks);
    bake(banks);
  }

  // contact shadows
  {
    const tex = canvasTexture(128, (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, "rgba(12,18,34,0.5)");
      g.addColorStop(0.55, "rgba(12,18,34,0.2)");
      g.addColorStop(1, "rgba(12,18,34,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    });
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9 });
    const shadows = new THREE.Group();
    for (const h of houseDefs) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry((h.w || 3.2) + 1.2, (h.d || 2.6) + 1.2), mat);
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(h.x, 0.045, h.z);
      shadows.add(plane);
    }
    for (const [x, z, w, d] of [[3.1, 2.4, 2.4, 2.4], [0, 8.6, 5.2, 2.0]]) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(x, 0.045, z);
      shadows.add(plane);
    }
    scene.add(shadows);
    bake(shadows);
    shadows.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  }

  // lamps + smoke + glow
  const lampGlow = [];
  {
    const lampTex = canvasTexture(64, (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, "rgba(255,214,150,0.95)");
      g.addColorStop(0.35, "rgba(255,178,90,0.45)");
      g.addColorStop(1, "rgba(255,150,60,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    });

    const g = new THREE.Group();
    [[-3.4, 4.6], [3.4, 4.6], [-3.4, -3.6], [3.4, -3.6]].forEach(([x, z], i) => {
      g.add(box(0.06, 2.4, 0.06, M.chocolate, x, 1.2, z));
      g.add(sphere(0.19, M.glow, x, 2.45, z, 10));
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.22, 8), M.icing);
      cap.position.set(x, 2.72, z);
      g.add(cap);

      if (i < 2) {
        const pl = new THREE.PointLight(0xffb968, 7, 10, 2);
        pl.position.set(x, 2.4, z);
        scene.add(pl);
      }

      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: lampTex, color: 0xffc07a, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.75
      }));
      sprite.scale.set(2.6, 2.6, 1);
      sprite.position.set(x, 2.45, z);
      scene.add(sprite);
      lampGlow.push(sprite);
    });
    scene.add(g);
    bake(g);
  }

  const smoke = [];
  {
    const tex = canvasTexture(64, (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, "rgba(220,228,240,0.5)");
      g.addColorStop(1, "rgba(200,210,230,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    });

    for (const c of [
      { x: -6.4 + 3.2 * 0.28, y: 1.9 + 1.5 * 0.62 + 0.75, z: -3.2 - 2.6 * 0.18 },
      { x: 6.3 + 3.6 * 0.28, y: 2.1 + 1.6 * 0.62 + 0.75, z: -3.4 - 2.6 * 0.18 }
    ]) {
      for (let i = 0; i < 4; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({
          map: tex, transparent: true, depthWrite: false, opacity: 0.25
        }));
        s.position.set(c.x, c.y, c.z);
        s.scale.setScalar(0.6 + i * 0.22);
        s.userData = { base: c, offset: i / 4 };
        scene.add(s);
        smoke.push(s);
      }
    }
  }

  /* ---------- farm ---------- */
  {
    const farm = new THREE.Group();

    // barn
    const barn = new THREE.Group();
    const bw = 4.8, bd = 3.6, bh = 2.6, br = 2.0;
    barn.add(box(bw, bh, bd, M.dough, 0, bh / 2, 0));
    barn.add(box(bw + 0.2, 0.24, bd + 0.2, M.icing, 0, 0.12, 0));
    const slabLen = Math.sqrt((bw / 2) ** 2 + br ** 2) + 0.3;
    const angle = Math.atan2(br, bw / 2);
    for (const side of [-1, 1]) {
      const slab = box(slabLen, 0.22, bd + 0.6, M.icing, (side * bw) / 4, bh + br / 2, 0);
      slab.rotation.z = side * -angle;
      barn.add(slab);
      const cap = box(slabLen * 0.95, 0.12, bd + 0.54, M.snow, (side * bw) / 4, bh + br / 2 + 0.15, 0);
      cap.rotation.z = side * -angle;
      barn.add(cap);
    }
    const gable = new THREE.Shape();
    gable.moveTo(-bw / 2, 0);
    gable.lineTo(bw / 2, 0);
    gable.lineTo(0, br);
    gable.closePath();
    const gGeo = new THREE.ExtrudeGeometry(gable, { depth: 0.1, bevelEnabled: false });
    for (const side of [-1, 1]) {
      const m = new THREE.Mesh(gGeo, M.doughDark);
      m.position.set(0, bh, side * (bd / 2));
      barn.add(m);
    }
    barn.add(box(2.2, 1.7, 0.14, M.chocolate, 0, 0.85, bd / 2 + 0.03));
    barn.add(box(1.0, 0.9, 0.14, M.chocolate, 0, bh + 0.35, bd / 2 + 0.03));
    barn.add(box(1.6, 0.1, 0.2, M.icing, 0, 1.75, bd / 2 + 0.06));
    barn.add(box(0.1, 0.9, 0.2, M.icing, 0, 1.35, bd / 2 + 0.06));
    for (const side of [-1, 1]) {
      barn.add(box(0.72, 0.62, 0.08, M.icingPink, side * 1.55, bh * 0.62, bd / 2 + 0.02));
      barn.add(box(0.52, 0.44, 0.05, M.glow, side * 1.55, bh * 0.62, bd / 2 + 0.06));
    }
    const vane = candyCane(0.9, 0.05);
    vane.position.set(0, bh + br - 0.1, 0);
    barn.add(vane);
    barn.position.set(34.2, 0, 2.2);
    barn.rotation.y = -0.38;
    farm.add(barn);

    // silo
    const silo = new THREE.Group();
    silo.add(new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.1, 4.2, 18), M.icing).translateY(2.1));
    silo.add(new THREE.Mesh(new THREE.SphereGeometry(1.0, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.icing).translateY(4.2));
    silo.add(new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.06, 0.16, 18), M.candy).translateY(3.2));
    silo.add(new THREE.Mesh(new THREE.SphereGeometry(1.05, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), M.snow).translateY(4.35));
    silo.position.set(38.2, 0, 0.6);
    farm.add(silo);

    // field: soil rows + crops
    const soil = new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 1 });
    for (let r = 0; r < 5; r++) {
      farm.add(box(7.6, 0.1, 0.5, soil, 33.4, 0.05, -4.6 + r * 1.05));
      for (let i = 0; i < 9; i++) {
        const x = 29.8 + i * 0.85;
        const z = -4.6 + r * 1.05;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.5, 5), M.tree);
        stem.position.set(x, 0.3, z);
        farm.add(stem);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), gumdropMats[(i + r) % gumdropMats.length]);
        head.position.set(x, 0.6, z);
        farm.add(head);
      }
    }

    // field fence
    for (const [x, z, len, rot] of [
      [33.4, -5.4, 7.8, 0], [33.4, 0.0, 7.8, 0], [29.4, -2.7, 5.4, Math.PI / 2], [37.4, -2.7, 5.4, Math.PI / 2]
    ]) {
      const f = new THREE.Group();
      const posts = Math.max(2, Math.round(len / 0.9));
      for (let i = 0; i < posts; i++) {
        const px = -len / 2 + (i * len) / (posts - 1);
        f.add(box(0.09, 0.7, 0.09, M.chocolate, px, 0.35, 0));
      }
      for (const y of [0.3, 0.55]) f.add(box(len, 0.06, 0.05, M.chocolate, 0, y, 0));
      f.position.set(x, 0, z);
      f.rotation.y = rot;
      farm.add(f);
    }

    // hay bales + trough + barrel
    for (let i = 0; i < 3; i++) {
      const hay = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.8, 12), M.gold);
      hay.rotation.z = Math.PI / 2;
      hay.position.set(31.2 + i * 1.1, 0.34, 0.9);
      farm.add(hay);
    }
    farm.add(box(1.6, 0.4, 0.6, M.doughDark, 33.6, 0.2, 6.2));
    farm.add(box(1.3, 0.12, 0.4, M.snow, 33.6, 0.36, 6.2));
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.7, 12), M.chocolate);
    barrel.position.set(29.4, 0.35, 1.6);
    farm.add(barrel);
    const coop = new THREE.Group();
    coop.add(box(1.5, 1.0, 1.1, M.dough, 0, 0.5, 0));
    coop.add(box(1.7, 0.18, 1.3, M.icing, 0, 1.06, 0));
    coop.add(box(0.5, 0.5, 0.06, M.chocolate, 0, 0.3, 0.56));
    coop.position.set(29.2, 0, 8.2);
    coop.rotation.y = 0.3;
    farm.add(coop);

    scene.add(farm);
    bake(farm);
  }

  /* ---------- sports grounds ---------- */
  {
    const sports = new THREE.Group();

    // ice rink
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0xa9cfe6, roughness: 0.12, metalness: 0.12, transparent: true, opacity: 0.9
    });
    const rink = new THREE.Mesh(new THREE.CircleGeometry(1, 44), iceMat);
    rink.rotation.x = -Math.PI / 2;
    rink.scale.set(3.6, 2.2, 1);
    rink.position.set(-34.0, 0.035, 5.4);
    sports.add(rink);

    // rink border logs
    const border = new THREE.Group();
    const segs = 26;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const x = -34.0 + Math.cos(a) * 3.6;
      const z = 5.4 + Math.sin(a) * 2.2;
      const post = box(0.1, 0.34, 0.1, M.chocolate, x, 0.17, z);
      post.rotation.y = -a;
      border.add(post);
    }
    sports.add(border);

    // ski track (ice ribbon loop)
    const loopPts = SKI_PATH.map(([x, z]) => new THREE.Vector3(x, 0.045, z));
    loopPts.push(loopPts[0].clone());
    const trackMat = new THREE.MeshStandardMaterial({
      color: 0x9dc4de, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.8
    });
    const track = new THREE.Mesh(ribbonGeometry(loopPts, 2.2), trackMat);
    sports.add(track);

    // gates along the ski track
    const gates = new THREE.Group();
    SKI_PATH.forEach(([x, z], i) => {
      const g = candyCane(1.1, 0.06);
      g.position.set(x, 0, z + 0.7);
      gates.add(g);
      const g2 = candyCane(1.1, 0.06);
      g2.position.set(x, 0, z - 0.7);
      gates.add(g2);
      gates.add(box(1.5, 0.18, 0.03, i % 2 ? M.giftRed : M.giftBlue, x, 1.0, z));
    });
    sports.add(gates);

    // snowman workshop: two snowmen in progress
    for (const [x, z, scale, complete] of [[-29.0, 12.4, 0.85, true], [-27.4, 13.4, 0.6, false]]) {
      const sm = new THREE.Group();
      sm.add(sphere(0.62 * scale, M.snow, 0, 0.6 * scale, 0, 14));
      sm.add(sphere(0.45 * scale, M.snow, 0, 1.42 * scale, 0, 12));
      if (complete) {
        sm.add(sphere(0.3 * scale, M.snow, 0, 2.0 * scale, 0, 12));
        sm.add(sphere(0.05, M.chocolate, -0.1, 2.05, 0.26, 8));
        sm.add(sphere(0.05, M.chocolate, 0.1, 2.05, 0.26, 8));
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 6), M.giftRed);
        nose.rotation.x = Math.PI / 2;
        nose.position.set(0, 2.0, 0.34);
        sm.add(nose);
      } else {
        sm.add(box(0.3, 0.12, 0.3, M.giftRed, 0.5, 0.06, 0.3));
      }
      sm.position.set(x, 0, z);
      sm.rotation.y = 0.6;
      sports.add(sm);
    }
    const snowPile = sphere(0.9, M.snow, -28.2, 0.18, 14.0, 12);
    snowPile.scale.set(1, 0.3, 1);
    sports.add(snowPile);

    // snow fort near the snowball fight
    for (let i = 0; i < 4; i++) {
      sports.add(box(0.5, 0.34, 0.4, M.snow, 4.0 + i * 0.52, 0.17, 23.4));
      sports.add(box(0.5, 0.3, 0.4, M.snow, 4.0 + i * 0.52, 0.48, 23.4));
    }
    for (let i = 0; i < 3; i++) {
      sports.add(box(0.5, 0.34, 0.4, M.snow, 6.9 + i * 0.52, 0.17, 21.8));
      sports.add(box(0.5, 0.3, 0.4, M.snow, 6.9 + i * 0.52, 0.48, 21.8));
    }

    scene.add(sports);
    bake(sports);
    sports.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  }

  /* ---------- christmas dressing ---------- */
  {
    const decor = new THREE.Group();

    // extra decorated trees
    const extraTrees = new THREE.Group();
    const treeSpots = [];
    const distToBridge = (x, z) => {
      const ax = 34, az = -8, bx = 96, bz = -62;
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    };
    {
      let guard = 0;
      while (treeSpots.length < 7 && guard++ < 800) {
        const a = Math.random() * Math.PI * 2;
        const r = 24 + Math.random() * 7;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (x > 23 && z > -11 && z < 13) continue;
        if (x < -25 && z > -12 && z < 13) continue;
        if (z > 18) continue;
        // keep the helipad and its approach path clear
        if (Math.hypot(x + 17, z - 24) < 17) continue;
        // keep the bridge corridor clear
        if (distToBridge(x, z) < 9) continue;
        if (treeSpots.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 8.5)) continue;
        treeSpots.push([x, z, 0.8 + Math.random() * 0.4]);
      }
    }
    for (const [x, z, s] of treeSpots) {
      if (assets.trees && assets.trees.length) {
        const t = spawn(assets.trees[Math.floor(Math.random() * assets.trees.length)], 6.2 * s);
        t.position.set(x, 0, z);
        t.rotation.y = Math.random() * Math.PI * 2;
        scene.add(t);
      } else {
        extraTrees.add(treeGroup(x, z, s));
      }
    }
    if (!assets.trees || !assets.trees.length) {
      scene.add(extraTrees);
      bake(extraTrees);
    }

    const lightPositions = [];
    for (const [x, z, s] of treeSpots) {
      for (let i = 0; i < 18; i++) {
        const t = i / 18;
        const radius = (2.3 * (1 - t) + 0.3) * s;
        const a = t * Math.PI * 9 + x;
        lightPositions.push([
          x + Math.cos(a) * radius,
          (0.8 + t * 4.4) * s,
          z + Math.sin(a) * radius
        ]);
      }
    }
    const lights = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.075, 6, 5),
      new THREE.MeshBasicMaterial(),
      lightPositions.length
    );
    const lc = new THREE.Color();
    const lm = new THREE.Matrix4();
    lightPositions.forEach(([x, y, z], i) => {
      lm.makeTranslation(x, y, z);
      lights.setMatrixAt(i, lm);
      lc.setHex(i % 3 === 0 ? 0xffd27a : i % 3 === 1 ? 0xff7b7b : 0x8fd6ff);
      lights.setColorAt(i, lc);
    });
    lights.instanceMatrix.needsUpdate = true;
    scene.add(lights);

    // garlands between the lamps and the plaza
    const garland = new THREE.Group();
    const strands = [
      [[-3.4, 2.6, 4.6], [0, 3.4, 4.0], [3.4, 2.6, 4.6]],
      [[-3.4, 2.6, -3.6], [0, 3.2, -4.2], [3.4, 2.6, -3.6]],
      [[-3.4, 2.6, 4.6], [-4.4, 2.9, 0.4], [-3.4, 2.6, -3.6]],
      [[3.4, 2.6, 4.6], [4.4, 2.9, 0.4], [3.4, 2.6, -3.6]]
    ];
    const bulbPositions = [];
    for (const pts of strands) {
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 16, 0.035, 5, false),
        M.tree
      );
      garland.add(tube);
      for (let i = 1; i < 10; i++) {
        const p = curve.getPointAt(i / 10);
        bulbPositions.push([p.x, p.y - 0.08, p.z]);
      }
    }
    scene.add(garland);
    bake(garland);

    const bulbs = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.06, 6, 5),
      new THREE.MeshBasicMaterial(),
      bulbPositions.length
    );
    bulbPositions.forEach(([x, y, z], i) => {
      lm.makeTranslation(x, y, z);
      bulbs.setMatrixAt(i, lm);
      lc.setHex(i % 2 ? 0xffd27a : 0xffb0b0);
      bulbs.setColorAt(i, lc);
    });
    bulbs.instanceMatrix.needsUpdate = true;
    scene.add(bulbs);

    // wreaths on the lamps
    for (const [x, z] of [[-3.4, 4.6], [3.4, 4.6], [-3.4, -3.6], [3.4, -3.6]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 8, 16), M.tree);
      ring.position.set(x, 1.9, z + 0.12);
      decor.add(ring);
      decor.add(sphere(0.06, M.candy, x, 2.1, z + 0.14, 8));
    }

    // gift pile by the plaza
    const giftSpots = [
      [-1.2, 0.34, 2.6, M.giftRed], [-0.7, 0.26, 3.0, M.giftGreen],
      [-1.0, 0.24, 2.2, M.giftBlue], [1.0, 0.3, 3.0, M.giftRed],
      [0.4, 0.22, 2.6, M.giftGreen]
    ];
    for (const [x, s, z, mat] of giftSpots) {
      decor.add(box(s * 2, s * 2, s * 2, mat, x, s, z));
      decor.add(box(s * 2.06, s * 0.32, s * 2.06, M.icing, x, s, z));
      decor.add(box(s * 0.28, s * 2.04, s * 2.06, M.icing, x, s, z));
    }

    // sleigh
    const sleigh = new THREE.Group();
    sleigh.add(box(1.5, 0.1, 0.7, M.giftRed, 0, 0.42, 0));
    sleigh.add(box(1.5, 0.4, 0.1, M.giftRed, 0, 0.6, 0.35));
    sleigh.add(box(1.5, 0.4, 0.1, M.giftRed, 0, 0.6, -0.35));
    for (const side of [-1, 1]) {
      sleigh.add(box(1.7, 0.06, 0.06, M.gold, 0, 0.16, side * 0.34));
      sleigh.add(box(0.06, 0.24, 0.06, M.gold, 0.8, 0.28, side * 0.34));
      sleigh.add(box(0.06, 0.24, 0.06, M.gold, -0.8, 0.28, side * 0.34));
    }
    sleigh.position.set(7.4, 0, 10.2);
    sleigh.rotation.y = -1.1;
    decor.add(sleigh);

    // candy cane path lining
    for (let i = 0; i < 7; i++) {
      const z = 8.0 - i * 1.15;
      for (const side of [-1, 1]) {
        const cane = candyCane(0.85, 0.055);
        cane.position.set(side * 1.5, 0, z);
        decor.add(cane);
      }
    }

    scene.add(decor);
    bake(decor);
  }

  /* ---------- festival + second patch ---------- */
  {
    const festival = new THREE.Group();

    const stall = (x, z, rot) => {
      const g = new THREE.Group();
      for (const side of [-1, 1]) {
        g.add(box(0.12, 2.1, 0.12, M.chocolate, side * 1.3, 1.05, 0));
        g.add(box(0.12, 1.5, 0.12, M.chocolate, side * 1.3, 0.75, -1.0));
      }
      g.add(box(2.9, 0.12, 1.3, M.doughDark, 0, 0.85, -0.2));
      g.add(box(2.9, 0.08, 1.4, M.candy, 0, 2.15, -0.2));
      g.add(box(2.6, 0.5, 0.12, M.icing, 0, 1.55, -1.02));
      for (let i = 0; i < 5; i++) {
        g.add(gumdrop(-1.0 + i * 0.5, 0.98, -0.2 + (i % 2) * 0.35, 0.1));
      }
      g.position.set(x, 0, z);
      g.rotation.y = rot;
      return g;
    };

    festival.add(stall(-6.4, 2.6, 0.9));
    festival.add(stall(6.4, 2.6, -0.9));
    festival.add(stall(0, -5.4, Math.PI));

    // bunting between the stalls
    const bunting = new THREE.Group();
    const line = (a, b, sag) => {
      const mid = new THREE.Vector3((a.x + b.x) / 2, (a.y + b.y) / 2 - sag, (a.z + b.z) / 2);
      const curve = new THREE.CatmullRomCurve3([a, mid, b]);
      const pts = curve.getPoints(14);
      for (let i = 1; i < pts.length - 1; i++) {
        const p = pts[i];
        const flag = box(0.24, 0.2, 0.02, i % 2 ? M.giftRed : M.giftGreen, p.x, p.y - 0.1, p.z);
        bunting.add(flag);
      }
      bunting.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.02, 4, false), M.icing));
    };
    line(new THREE.Vector3(-6.4, 2.3, 2.4), new THREE.Vector3(0, 2.6, 5.6), 0.7);
    line(new THREE.Vector3(0, 2.6, 5.6), new THREE.Vector3(6.4, 2.3, 2.4), 0.7);
    festival.add(bunting);

    // brazier with a small fire glow
    festival.add(box(1.0, 0.25, 1.0, M.rock, 0, 0.12, 6.2));
    for (const side of [-1, 1]) {
      festival.add(box(0.12, 0.7, 0.12, M.chocolate, side * 0.4, 0.45, 6.2));
    }
    const ember = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), M.glow);
    ember.position.set(0, 0.8, 6.2);
    ember.scale.y = 0.7;
    festival.add(ember);

    // small stage
    festival.add(box(3.4, 0.24, 2.0, M.doughDark, 5.4, 0.12, 8.4));
    festival.add(box(3.5, 0.06, 2.1, M.icing, 5.4, 0.26, 8.4));

    scene.add(festival);
    bake(festival);

    const fireLight = new THREE.PointLight(0xffa04d, 5, 9, 2);
    fireLight.position.set(0, 1.2, 6.2);
    scene.add(fireLight);

    // second vegetable patch + scarecrow
    const patch = new THREE.Group();
    const soil = new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 1 });
    for (let r = 0; r < 4; r++) {
      patch.add(box(6.0, 0.1, 0.45, soil, 27.0, 0.05, 11.0 + r * 0.8));
      for (let i = 0; i < 7; i++) {
        const x = 24.3 + i * 0.82;
        const z = 11.0 + r * 0.8;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.45, 5), M.tree);
        stem.position.set(x, 0.28, z);
        patch.add(stem);
        patch.add(sphere(0.11, gumdropMats[(i + r) % gumdropMats.length], x, 0.56, z, 8));
      }
    }
    const scarecrow = new THREE.Group();
    scarecrow.add(box(0.1, 1.8, 0.1, M.chocolate, 0, 0.9, 0));
    scarecrow.add(box(1.4, 0.1, 0.1, M.chocolate, 0, 1.35, 0));
    scarecrow.add(sphere(0.24, M.dough, 0, 1.85, 0, 10));
    scarecrow.add(box(0.5, 0.5, 0.24, M.giftBlue, 0, 1.35, 0));
    scarecrow.add(new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.4, 10), M.giftRed).translateY(2.2));
    scarecrow.position.set(31.0, 0, 13.4);
    scarecrow.rotation.y = -0.7;
    patch.add(scarecrow);
    scene.add(patch);
    bake(patch);
  }

  /* ---------- bridge to the far peak ---------- */
  const BRIDGE = {
    a: new THREE.Vector3(34.0, 0.2, -8.0),
    b: new THREE.Vector3(96.0, -6.2, -62.0)
  };
  {
    const dir = new THREE.Vector3().subVectors(BRIDGE.b, BRIDGE.a);
    const len = dir.length();
    const yaw = Math.atan2(-dir.z, dir.x);
    const slope = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));

    const bridge = new THREE.Group();
    bridge.add(box(len, 0.24, 3.6, M.dough, len / 2, 0, 0));
    bridge.add(box(len, 0.1, 3.8, M.icing, len / 2, 0.17, 0));

    const bays = Math.round(len / 3.2);
    for (let i = 0; i <= bays; i++) {
      const x = (len * i) / bays;
      for (const side of [-1, 1]) {
        bridge.add(box(0.12, 0.95, 0.12, M.chocolate, x, 0.62, side * 1.7));
        bridge.add(box(0.12, 0.5, 0.12, M.chocolate, x, 1.18, side * 1.7));
      }
      if (i < bays) {
        for (const side of [-1, 1]) {
          bridge.add(box(len / bays, 0.07, 0.07, M.chocolate, x + len / bays / 2, 1.12, side * 1.7));
        }
      }
    }

    // piers follow the deck so they never poke through it
    const deckY = (x) => Math.sin(slope) * x;
    for (let i = 1; i < 7; i++) {
      const x = (len * i) / 7;
      const top = deckY(x) - 0.15;
      const pierH = 40;
      for (const side of [-1, 1]) {
        bridge.add(box(0.35, pierH, 0.35, M.rock, x, top - pierH / 2, side * 1.5));
      }
      bridge.add(box(0.5, 0.3, 3.4, M.rock, x, top, 0));
      bridge.add(box(3.4, 0.2, 0.3, M.rock, x, top, 0));
    }

    // abutments at both ends so the deck does not hang in the air
    bridge.add(box(4.0, 2.2, 4.4, M.rock, 0.4, -1.0, 0));
    bridge.add(box(4.0, 2.2, 4.4, M.rock, len - 0.4, deckY(len) - 1.0, 0));

    bridge.position.copy(BRIDGE.a);
    bridge.rotation.y = yaw;
    bridge.rotation.z = slope;
    scene.add(bridge);
    bake(bridge);

    // flat mesa the bridge lands on
    const dirN = new THREE.Vector3(dir.x, 0, dir.z).normalize();
    const mesaCenter = new THREE.Vector3(
      BRIDGE.b.x + dirN.x * 11,
      BRIDGE.b.y,
      BRIDGE.b.z + dirN.z * 11
    );

    const far = new THREE.Group();
    const mesa = new THREE.Mesh(new THREE.CylinderGeometry(13, 20, 26, 20), M.rock);
    mesa.position.y = -13;
    far.add(mesa);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(13.1, 13.1, 0.5, 20), M.snow);
    cap.position.y = 0.15;
    far.add(cap);
    for (const [x, z, s] of [[7, 6, 3.4], [-8, 4, 2.8], [2, -9, 2.4], [-9, -7, 2.0]]) {
      const bump = sphere(s, M.rock, x, -1.2, z, 10);
      bump.scale.y = 0.5;
      far.add(bump);
    }
    // hut and lantern, kept away from the landing
    far.add(box(2.6, 1.8, 2.2, M.dough, -4.2, 0.9, -3.2));
    far.add(box(3.0, 0.22, 2.6, M.icing, -4.2, 1.9, -3.2));
    far.add(box(3.1, 0.12, 2.7, M.snow, -4.2, 2.05, -3.2));
    far.add(box(0.14, 2.4, 0.14, M.chocolate, 4.6, 1.2, 4.2));
    far.add(sphere(0.24, M.glow, 4.6, 2.5, 4.2, 8));
    for (const [x, z, s] of [[-6, 6, 0.85], [6, -4, 0.75], [-8, -1, 0.7], [1, 7, 0.6]]) {
      far.add(treeGroup(x, z, s));
    }
    // Summit Garden (zone 6): flower ring + blossom shrubs at the mesa
    // edges (local r ~9-10.5 of the r13 cap), landing centre kept clear.
    // Guarded by bridge-corridor distance in world XZ and by distance
    // from the landing point (local -dirN*11).
    {
      const landX = -dirN.x * 11, landZ = -dirN.z * 11;
      const summitOK = (x, z) =>
        Math.hypot(x - landX, z - landZ) >= 6 &&
        distToBridgeXZ(mesaCenter.x + x, mesaCenter.z + z) >= 9.5 &&
        Math.hypot(x + 4.2, z + 3.2) >= 3.5; // hut
      const ringPts = [[10.5, 0], [8.1, 6.7], [1.8, 10.4], [-9.1, -4.2], [-5.2, -9.2], [1.8, -10.4], [8.1, -6.7]];
      ringPts.forEach(([x, z], i) => {
        if (!summitOK(x, z)) return;
        const bed = flowerbed(i, 0.95);
        bed.position.set(x, 0.35, z);
        far.add(bed);
      });
      const shrubPts = [[8.5, 3.1], [4.8, 8.2], [-6.9, -5.8], [4.5, -7.8]];
      for (const [x, z] of shrubPts) {
        if (!summitOK(x, z)) continue;
        const shrub = shrubBall(PLANT_MATS.blossomPink, 0.55, true);
        shrub.position.set(x, 0.35, z);
        far.add(shrub);
      }
      if (summitOK(9.1, -4.2)) {
        const lolli = lollipopTree(0.9, 2);
        lolli.position.set(9.1, 0.35, -4.2);
        far.add(lolli);
      }
    }
    far.position.copy(mesaCenter);
    scene.add(far);
    bake(far);

    const farLight = new THREE.PointLight(0xffb968, 5, 16, 2);
    farLight.position.set(mesaCenter.x + 4.6, mesaCenter.y + 2.5, mesaCenter.z + 4.2);
    scene.add(farLight);
  }

  /* ---------- watchtower + helipad ---------- */
  {
    const towerModel = model("tower", 12.5);
    if (towerModel) {
      towerModel.position.set(30.0, 0, -18.0);
      towerModel.rotation.y = -0.5;
      scene.add(towerModel);
    } else {
      const tower = new THREE.Group();
      tower.add(new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.4, 5.4, 8), M.dough).translateY(2.7));
      tower.add(new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 0.24, 8), M.doughDark).translateY(5.5));
      tower.add(new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.6, 8), M.icing).translateY(8.0));
      tower.position.set(30.0, 0, -18.0);
      scene.add(tower);
      bake(tower);
    }

    const watch = model("watchtower", 5.0);
    if (watch) {
      watch.position.set(-31.0, 0, 10.0);
      watch.rotation.y = 0.9;
      scene.add(watch);
    }

    const pad = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.18, 28), M.rock);
    disc.position.y = 0.09;
    pad.add(disc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.08, 6, 30), M.icing);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.2;
    pad.add(ring);
    pad.add(box(0.4, 0.04, 1.8, M.icing, -0.7, 0.2, 0));
    pad.add(box(0.4, 0.04, 1.8, M.icing, 0.7, 0.2, 0));
    pad.add(box(1.4, 0.04, 0.4, M.icing, 0, 0.2, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      pad.add(sphere(0.12, M.glow, Math.cos(a) * 3.3, 0.22, Math.sin(a) * 3.3, 8));
    }
    pad.add(box(0.1, 3.0, 0.1, M.chocolate, 4.4, 1.5, 0));
    pad.add(box(0.9, 0.35, 0.03, M.giftRed, 4.85, 2.9, 0));
    pad.position.set(-17.0, 0, 24.0);
    scene.add(pad);
    bake(pad);

    const heli = model("helicopter", 2.8);
    if (heli) {
      heli.position.set(-17.0, 0.2, 24.0);
      heli.rotation.y = 0.9;
      scene.add(heli);
    } else {
      const fallback = new THREE.Group();
      fallback.add(sphere(1.1, M.giftRed, 0, 1.5, 0, 14));
      fallback.add(box(0.9, 0.9, 1.2, M.giftBlue, 0.9, 1.5, 0));
      fallback.add(box(1.6, 0.06, 0.06, M.chocolate, -1.8, 2.6, 0));
      fallback.position.set(-17.0, 0.2, 24.0);
      scene.add(fallback);
      bake(fallback);
    }
  }

  /* ---------- bridge traffic ---------- */
  {
    const carriage = model("carriage", 2.3);
    const coachHorse = model("horse", 2.2);
    const riderHorse = model("horse", 2.1);
    const dir = new THREE.Vector3().subVectors(BRIDGE.b, BRIDGE.a);
    const yaw = Math.atan2(-dir.z, dir.x);

    if (carriage && coachHorse) {
      scene.add(carriage, coachHorse);
      trafficUpdates.push((t) => {
        const cycle = (t * 0.02) % 2;
        const u = cycle <= 1 ? cycle : 2 - cycle;
        const forward = cycle <= 1;
        const px = BRIDGE.a.x + dir.x * u;
        const pz = BRIDGE.a.z + dir.z * u;
        const py = BRIDGE.a.y + dir.y * u;
        const turn = yaw + (forward ? 0 : Math.PI);

        carriage.position.set(px, py + 0.1, pz);
        carriage.rotation.y = turn;

        const hx = px + (forward ? 1 : -1) * Math.cos(yaw) * 2.9;
        const hz = pz - (forward ? 1 : -1) * Math.sin(yaw) * 2.9;
        coachHorse.position.set(hx, py + 0.1, hz);
        coachHorse.rotation.y = turn;
        coachHorse.position.y = py + 0.1 + Math.abs(Math.sin(t * 5)) * 0.02;
      });
    }

    if (riderHorse) {
      scene.add(riderHorse);
      const rider = simpleHuman({ coat: 0x8a5a3c, hat: 0x35507f, scarf: 0xb8342f, scale: 0.95 });
      rider.position.y = 1.5;
      riderHorse.add(rider);
      trafficUpdates.push((t) => {
        const cycle = (t * 0.026 + 1) % 2;
        const u = cycle <= 1 ? cycle : 2 - cycle;
        const forward = cycle <= 1;
        const side = 1.1;
        const nx = -dir.z / Math.hypot(dir.x, dir.z);
        const nz = dir.x / Math.hypot(dir.x, dir.z);
        riderHorse.position.set(
          BRIDGE.a.x + dir.x * u + nx * side,
          BRIDGE.a.y + dir.y * u + 0.1 + Math.abs(Math.sin(t * 6)) * 0.02,
          BRIDGE.a.z + dir.z * u + nz * side
        );
        riderHorse.rotation.y = yaw + (forward ? 0 : Math.PI);
      });
    }
  }

  /* ---------- camps ---------- */
  {
    const camp = (x, z, rot) => {
      const g = new THREE.Group();

      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.add(sphere(0.22, M.rock, Math.cos(a) * 0.85, 0.12, Math.sin(a) * 0.85, 8));
      }
      for (let i = 0; i < 4; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 6), M.chocolate);
        log.rotation.z = Math.PI / 2;
        log.rotation.y = (i / 4) * Math.PI;
        log.position.set(0, 0.12, 0);
        g.add(log);
      }
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.1, 8), M.glow);
      flame.position.y = 0.7;
      g.add(flame);

      for (const side of [-1, 1]) {
        g.add(box(0.22, 0.22, 1.1, M.chocolate, side * 1.9, 0.22, 0.4));
      }

      // tents
      for (const [tx, tz, trot] of [[2.4, 1.6, 0.4], [-2.6, 1.4, -0.5]]) {
        const tent = new THREE.Group();
        const shape = new THREE.Shape();
        shape.moveTo(-1.0, 0);
        shape.lineTo(1.0, 0);
        shape.lineTo(0, 1.3);
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.6, bevelEnabled: false });
        geo.translate(0, 0, -0.8);
        tent.add(new THREE.Mesh(geo, M.giftGreen));
        tent.add(box(2.0, 0.08, 1.7, M.snow, 0, 1.32, 0));
        tent.position.set(tx, 0, tz);
        tent.rotation.y = trot;
        g.add(tent);
      }

      // marshmallow sticks
      for (const side of [-1, 1]) {
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 4), M.chocolate);
        stick.position.set(side * 0.55, 0.55, 0.7);
        stick.rotation.x = 0.9;
        stick.rotation.z = side * 0.2;
        g.add(stick);
        g.add(sphere(0.07, M.icing, side * 0.62, 1.0, 1.1, 6));
      }

      g.position.set(x, 0, z);
      g.rotation.y = rot;
      scene.add(g);
      bake(g);
      return g;
    };

    camp(27.0, -27.0, 0.5);
    camp(-13.0, -34.0, -0.7);

    const fireTex = canvasTexture(64, (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, "rgba(255,214,150,0.9)");
      g.addColorStop(0.35, "rgba(255,150,70,0.4)");
      g.addColorStop(1, "rgba(255,120,40,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    });

    for (const [x, z] of [[27.0, -27.0], [-13.0, -34.0]]) {
      const light = new THREE.PointLight(0xff9a4a, 7, 11, 2);
      light.position.set(x, 1.3, z);
      scene.add(light);

      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: fireTex, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, opacity: 0.8
      }));
      sprite.scale.set(2.4, 2.4, 1);
      sprite.position.set(x, 1.1, z);
      scene.add(sprite);

      campFires.push({ light, sprite, seed: Math.random() * 10 });
    }
  }

  /* ---------- landscape planting (Issue #17, zones 1-5) ----------
     All zones share one baked group. Every spot passes plantOK()
     (helipad r17, bridge corridor 9, farm/festival rects, camps,
     watchtower); spots that fail are skipped. Heights come from
     heightAt so rim/slope plants sit on the terrain. */
  {
    const planting = new THREE.Group();
    scene.add(planting);

    const addPlant = (mesh, x, z, rotY = 0) => {
      if (!mesh) return;
      mesh.position.set(x, heightAt(x, z) - 0.06, z);
      if (rotY) mesh.rotation.y = rotY;
      planting.add(mesh);
    };
    const tryPlant = (make, x, z, tree = false, rotY = 0) => {
      if (!plantOK(x, z, tree)) return false;
      addPlant(make(), x, z, rotY);
      return true;
    };

    // Zone 1: Foreground Winter Garden (south slope, z 18-38).
    // Framing trees at the two front corners only; centre sightline
    // (x ~2, toward the plaza camera target) stays low/open.
    // SW corner is pushed west by the helipad exclusion (centre
    // (-17,24) r17 covers most of the SW foreground).
    tryPlant(() => blossomTree(0.95), -36, 21, true);
    tryPlant(() => mapleTree(0.9, PLANT_MATS.mapleRed), -36, 18, true);
    tryPlant(() => blossomTree(1.05), 24, 32, true);
    tryPlant(() => mapleTree(1.0, PLANT_MATS.mapleOrange), 27, 27, true);
    tryPlant(() => lollipopTree(0.95, 0), 20.5, 28.5, true);

    // Contour flowerbed arcs (low, so allowed near the sightline).
    const arcBeds = (cx, cz, r, a0, a1, step, seedIdx) => {
      let i = 0;
      for (let a = a0; a <= a1 + 1e-6; a += step, i++) {
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r;
        if (z < 17.5) continue;
        tryPlant(() => flowerbed(seedIdx + i, 1), x, z);
      }
    };
    arcBeds(0, 2, 23, 0.65, 2.49, 0.23, 0);
    arcBeds(1, 3, 30, 0.7, 2.44, 0.22, 5);

    // Candy-lamp posts along a diagonal path (SE of the gate).
    for (const [x, z] of [[7, 15], [10, 19], [13, 23], [16, 27], [19, 31]]) {
      tryPlant(() => candyLamp(), x, z);
    }

    // Gumdrop/blossom shrubs near the arc ends and SE corner.
    tryPlant(() => shrubBall(gumdropMats[0], 0.55), 21, 35);
    tryPlant(() => shrubBall(gumdropMats[1], 0.5), -4, 37);
    tryPlant(() => shrubBall(PLANT_MATS.blossomPink, 0.55, true), 18, 35);
    tryPlant(() => shrubBall(gumdropMats[3], 0.5), 30, 24);

    // Meadow clusters: seeded LCG (fixed seed, same every load).
    // Dots are low, so the centre sightline is unaffected.
    let plantSeed = 1234567;
    const plantRnd = () => {
      plantSeed = (plantSeed * 1103515245 + 12345) % 2147483648;
      return plantSeed / 2147483648;
    };
    let meadowIdx = 0;
    for (const [cx, cz] of [[12, 31], [-4, 35], [20, 21], [2, 26]]) {
      let placedDots = 0;
      for (let tries = 0; tries < 40 && placedDots < 7; tries++) {
        const x = cx + (plantRnd() * 2 - 1) * 3;
        const z = cz + (plantRnd() * 2 - 1) * 2.5;
        if (Math.hypot(x, z * 0.95) > 40) continue; // stay off the rim drop
        if (x > 13 && x < 19 && z > 16 && z < 24) continue; // sled ramp
        if (x > 3 && x < 9.5 && z > 20.5 && z < 24.5) continue; // snowball fort
        if (!tryPlant(() => meadowDot(meadowIdx), x, z)) continue;
        placedDots++;
        meadowIdx++;
      }
    }

    // Zone 2: Plaza Ring Garden (r ~8 around the centre tree).
    // Beds/shrubs sit between the four cardinal entries, which stay
    // open; gift planters flank each entry at +/-24 degrees.
    const ringAngles = [30, 60, 120, 150, 210, 240, 300, 330];
    ringAngles.forEach((deg, i) => {
      const a = (deg * Math.PI) / 180;
      tryPlant(() => flowerbed(i, 0.95), Math.cos(a) * 8, Math.sin(a) * 8);
    });
    [45, 135, 225, 315].forEach((deg, i) => {
      const a = (deg * Math.PI) / 180;
      tryPlant(() => shrubBall(gumdropMats[i % gumdropMats.length], 0.5), Math.cos(a) * 8.2, Math.sin(a) * 8.2);
    });
    const giftMats = [M.giftRed, M.giftGreen, M.giftBlue];
    let planterIdx = 0;
    for (const card of [0, 90, 180, 270]) {
      for (const off of [-24, 24]) {
        const a = ((card + off) * Math.PI) / 180;
        const idx = planterIdx++;
        tryPlant(() => giftPlanter(giftMats[idx % 3], idx), Math.cos(a) * 8.6, Math.sin(a) * 8.6);
      }
    }

    // Zone 3: House Front Gardens. Front direction is toward the
    // plaza (rotY = atan2(-x,-z) in houseDefs): two blossom shrubs
    // flank the door plus a flower strip in front of the facade.
    houseDefs.forEach((h, hi) => {
      const d = Math.hypot(h.x, h.z) || 1;
      const fx = -h.x / d, fz = -h.z / d; // toward plaza
      const sx = -fz, sz = fx; // sideways along the facade
      const face = (h.d || 2.6) / 2;
      for (const side of [-1, 1]) {
        const x = h.x + fx * (face + 1.15) + sx * side * 1.4;
        const z = h.z + fz * (face + 1.15) + sz * side * 1.4;
        tryPlant(() => shrubBall(PLANT_MATS.blossomPink, 0.5, true), x, z);
      }
      const stripX = h.x + fx * (face + 1.9);
      const stripZ = h.z + fz * (face + 1.9);
      tryPlant(() => flowerStrip(hi), stripX, stripZ, false, Math.atan2(fx, fz));
    });

    // Zone 4: Autumn Grove (east/north-east). Fixed maple spots,
    // each vetted against the bridge corridor, farm rect, camps
    // and watchtower by plantOK(); canopy centres stay >=17 from
    // the helipad and >=9 from the bridge segment (most >> that).
    const mapleMats = [PLANT_MATS.mapleOrange, PLANT_MATS.mapleRed, PLANT_MATS.mapleGold];
    const groveSpots = [
      [22, -20, 1.05], [16, -27, 1.15], [9, -31, 1.0], [20, -32, 1.2],
      [2, -34, 1.1], [-4, -30, 0.95], [25, -33, 1.05], [12, -26, 1.1]
    ];
    groveSpots.forEach(([x, z, s], i) => {
      tryPlant(() => mapleTree(s, mapleMats[i % 3]), x, z, true);
    });

    // Zone 5: Stream Bank Garden (west rim, plateau edge near the
    // waterfall pool at (-42.6, 4.8)). The festival/rink rect
    // (x<-25, -12<z<13) is kept clear, so clusters sit north and
    // south of it along the rim; heightAt grounds them on the edge.
    const willowSpots = [[-38, -16, 1.1], [-34, -22, 1.0], [-40, -14, 1.0], [-37, 18, 1.05]];
    for (const [x, z, s] of willowSpots) {
      tryPlant(() => willowTree(s), x, z, true);
    }
    tryPlant(() => lollipopTree(0.9, 4), -34, -18.5, true);
    const bankBeds = [[-36, -18], [-33, -16], [-39, 15.5], [-35, 20]];
    bankBeds.forEach(([x, z], i) => {
      tryPlant(() => flowerbed(i + 2, 0.95), x, z);
    });
    for (const [x, z, s] of [[-38, -14.5, 0.55], [-34, 15.8, 0.45]]) {
      if (!plantOK(x, z)) continue;
      const rock = sphere(s, M.rock, 0, s * 0.35, 0, 8);
      rock.scale.y = 0.6;
      addPlant(rock, x, z);
    }

    bake(planting);
  }

  const npcUpdates = buildNPCs(scene, assets, model);

  return {
    pickables,
    update(t, dt) {
      star.rotation.y += dt * 0.6;
      if (scene.userData.rotor) scene.userData.rotor.rotation.y += dt * 7;
      for (const f of campFires) {
        const flicker = 0.78 + Math.sin(t * 7.3 + f.seed) * 0.12 + Math.sin(t * 13.1 + f.seed * 2) * 0.08;
        f.light.intensity = 6 + flicker * 3;
        f.sprite.material.opacity = 0.55 + flicker * 0.35;
        f.sprite.scale.setScalar(2.0 + flicker * 0.7);
      }
      for (let i = 0; i < lampGlow.length; i++) {
        lampGlow[i].material.opacity = 0.62 + Math.sin(t * 2.1 + i * 1.7) * 0.13;
      }
      for (const s of smoke) {
        const { base, offset } = s.userData;
        const p = (t * 0.16 + offset) % 1;
        s.position.set(base.x + Math.sin(p * 5 + offset * 6) * 0.22, base.y + p * 2.4, base.z);
        s.material.opacity = 0.28 * (1 - p);
        s.scale.setScalar(0.5 + p * 1.5);
      }
      for (const fn of npcUpdates) fn(t, dt);
      for (const fn of trafficUpdates) fn(t, dt);
    }
  };
}
