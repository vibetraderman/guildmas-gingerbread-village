import * as THREE from "three";
import {
  M, box, sphere, gumdrop, candyCane, icingScallops, bake, partMesh, at, canvasTexture
} from "./assets.js";
import { HOUSES } from "./story.js";

const story = (key) => {
  const s = HOUSES[key];
  return { title: s.title, body: s.keeper && s.keeper !== "himself" && s.keeper !== "the charter" && s.keeper !== "nobody, officially" && s.keeper !== "the kettle"
    ? `${s.body}`
    : s.body, keeper: s.keeper };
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

function buildNPCs(scene) {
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
    updates.push((t) => { c2.userData.tail.rotation.z = 1.2 + Math.sin(t * 2.1 + 1) * 0.25; });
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

    updates.push((t) => {
      perch.position.y = 3.6 + Math.sin(t * 3) * 0.015;
      perch2.position.y = 3.0 + Math.sin(t * 2.4 + 1) * 0.012;
      perch2.rotation.y = 2.2 + Math.sin(t * 0.6) * 0.35;
    });

    const flyers = [];
    for (let i = 0; i < 2; i++) {
      const b = bird(false);
      b.scale.setScalar(1.3);
      scene.add(b);
      castShadow(b);
      flyers.push(b);
    }
    updates.push((t) => {
      flyers.forEach((b, i) => {
        const a = t * 0.45 + i * Math.PI;
        const r = 7.5 + i * 1.6;
        b.position.set(Math.cos(a) * r, 5.4 + Math.sin(t * 0.9 + i) * 0.9, Math.sin(a) * r - 1.5);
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
    const d = deer();
    d.position.set(-11.4, 0.05, 4.6);
    d.rotation.y = 0.9;
    d.scale.setScalar(1.15);
    scene.add(d);
    castShadow(d);
    updates.push((t) => {
      d.rotation.y = 0.9 + Math.sin(t * 0.35) * 0.25;
      d.position.y = 0.05 + Math.abs(Math.sin(t * 1.2)) * 0.01;
    });

    const r = rabbit();
    r.position.set(1.9, 0.05, 7.4);
    scene.add(r);
    castShadow(r);
    updates.push((t) => {
      const hop = Math.max(0, Math.sin(t * 2.6));
      r.position.y = 0.05 + hop * 0.22;
      r.position.x = 1.9 + Math.sin(t * 0.8) * 0.7;
      r.rotation.y = Math.cos(t * 0.8) > 0 ? 0 : Math.PI;
    });
  }

  return updates;
}

/* ---------------- village assembly ---------------- */

export function makeVillage(scene) {
  const pickables = [];

  const houses = [
    { key: "bakery", x: -6.4, z: -3.2, rotY: 0.28 },
    { key: "workshop", x: 6.3, z: -3.4, rotY: -0.3, w: 3.6, h: 2.1, roofH: 1.6 },
    { key: "cottage", x: -8.1, z: 3.4, rotY: 0.55, w: 2.8, d: 2.3, h: 1.7 },
    { key: "post", x: 8.2, z: 3.6, rotY: -0.55, w: 2.9, d: 2.4, h: 1.8, glowWindows: 1 },
    { key: "hall", x: -2.9, z: -7.6, rotY: 0.12, w: 3.8, d: 2.8, h: 2.2, roofH: 1.7 },
    { key: "inn", x: 3.0, z: -7.3, rotY: -0.14, w: 3.4, h: 2.0, roofH: 1.55 }
  ];
  for (const h of houses) pickables.push(makeHouse(scene, h));

  // trees
  const treeRoot = new THREE.Group();
  scene.add(treeRoot);
  const centerTree = treeGroup(0, 0.2, 1.12);
  treeRoot.add(centerTree);
  for (const [x, z, s] of [
    [-11.4, -4.6, 0.9], [-9.8, 9.4, 1.0], [11.2, 8.2, 0.95], [12.2, -6.4, 1.05],
    [-4.6, -11.0, 0.8], [5.6, -10.6, 0.95], [11.8, -0.4, 1.0], [-12.0, 1.2, 1.05],
    [2.6, 10.6, 0.78], [-2.8, 11.4, 0.72], [-6.0, -9.4, 0.7]
  ]) treeRoot.add(treeGroup(x, z, s));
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
    for (const [x, z, s] of [
      [-6.4, -1.9, 1.5], [6.3, -2.1, 1.5], [-8.1, 4.6, 1.2],
      [8.2, 4.8, 1.2], [-2.9, -6.2, 1.7], [3.0, -5.9, 1.6]
    ]) {
      const bank = sphere(s, M.snow, x, 0.05, z, 12);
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
    for (const [x, z, w, d] of [
      [-6.4, -3.2, 4.2, 3.6], [6.3, -3.4, 4.4, 3.6], [-8.1, 3.4, 3.6, 3.0],
      [8.2, 3.6, 3.6, 3.1], [-2.9, -7.6, 4.6, 3.6], [3.0, -7.3, 4.2, 3.4],
      [3.1, 2.4, 2.4, 2.4], [0, 8.6, 5.2, 2.0]
    ]) {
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

  const npcUpdates = buildNPCs(scene);

  return {
    pickables,
    update(t, dt) {
      star.rotation.y += dt * 0.6;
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
    }
  };
}
