import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const canvas = document.getElementById("scene");
const card = document.getElementById("card");
const cardTitle = document.getElementById("card-title");
const cardBody = document.getElementById("card-body");
const btnReset = document.getElementById("btn-reset");
const btnSnow = document.getElementById("btn-snow");
const hint = document.getElementById("hint");

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- renderer ---------- */

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
const MAX_DPR = Math.min(window.devicePixelRatio || 1, 1.75);
renderer.setPixelRatio(MAX_DPR);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0b1024, 0.015);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 300);

function framing() {
  const aspect = window.innerWidth / window.innerHeight;
  if (aspect < 0.8) {
    return { position: new THREE.Vector3(0, 9.6, 24.5), target: new THREE.Vector3(0, 2.7, -0.5) };
  }
  if (aspect < 1.25) {
    return { position: new THREE.Vector3(0, 8.2, 20.5), target: new THREE.Vector3(0, 2.1, -0.5) };
  }
  return { position: new THREE.Vector3(0, 7.4, 17.5), target: new THREE.Vector3(0, 1.6, -0.5) };
}

let view = framing();
camera.position.copy(view.position);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(view.target);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 7;
controls.maxDistance = 44;
controls.minPolarAngle = 0.5;
controls.maxPolarAngle = 1.46;
controls.enablePan = false;
controls.autoRotate = !reduceMotion;
controls.autoRotateSpeed = 0.28;

let userMoved = false;

/* ---------- procedural textures ---------- */

function canvasTexture(size, draw, repeat = 1) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

const doughTex = canvasTexture(256, (ctx, s) => {
  ctx.fillStyle = "#a86a3f";
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 900; i++) {
    const r = Math.random() * 2.2 + 0.4;
    const a = 0.06 + Math.random() * 0.16;
    ctx.fillStyle = Math.random() > 0.45 ? `rgba(70,38,18,${a})` : `rgba(226,178,120,${a})`;
    ctx.beginPath();
    ctx.arc(Math.random() * s, Math.random() * s, r, 0, Math.PI * 2);
    ctx.fill();
  }
}, 3);

const icingTex = canvasTexture(256, (ctx, s) => {
  ctx.fillStyle = "#fdf6ec";
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 60; i++) {
    ctx.strokeStyle = `rgba(210,196,180,${0.05 + Math.random() * 0.08})`;
    ctx.lineWidth = 1 + Math.random() * 2;
    ctx.beginPath();
    const y = Math.random() * s;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(s * 0.3, y + 14, s * 0.7, y - 14, s, y + 4);
    ctx.stroke();
  }
}, 2);

const snowTex = canvasTexture(256, (ctx, s) => {
  ctx.fillStyle = "#eef4ff";
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.5})`;
    ctx.beginPath();
    ctx.arc(Math.random() * s, Math.random() * s, Math.random() * 1.4 + 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(170,196,235,${0.06 + Math.random() * 0.12})`;
    ctx.beginPath();
    ctx.arc(Math.random() * s, Math.random() * s, Math.random() * 9 + 3, 0, Math.PI * 2);
    ctx.fill();
  }
}, 9);

const stripeTex = canvasTexture(128, (ctx, s) => {
  ctx.fillStyle = "#fdf6ec";
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = "#c73b3b";
  ctx.lineWidth = s * 0.17;
  for (let i = -s; i < s * 2; i += s * 0.34) {
    ctx.beginPath();
    ctx.moveTo(i, -s);
    ctx.lineTo(i + s, s * 2);
    ctx.stroke();
  }
}, 2);

const swirlTex = canvasTexture(128, (ctx, s) => {
  ctx.fillStyle = "#fdf6ec";
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = "#c73b3b";
  ctx.lineWidth = s * 0.09;
  const cx = s / 2;
  const cy = s / 2;
  ctx.beginPath();
  for (let t = 0; t < Math.PI * 12; t += 0.1) {
    const r = t * 1.6;
    const x = cx + Math.cos(t) * r;
    const y = cy + Math.sin(t) * r;
    if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}, 1);

/* ---------- materials ---------- */

const M = {
  dough: new THREE.MeshStandardMaterial({ color: 0xffffff, map: doughTex, roughness: 0.9 }),
  doughDark: new THREE.MeshStandardMaterial({ color: 0x8a5733, map: doughTex, roughness: 0.92 }),
  icing: new THREE.MeshStandardMaterial({ color: 0xffffff, map: icingTex, roughness: 0.55 }),
  icingPink: new THREE.MeshStandardMaterial({ color: 0xffdfe0, map: icingTex, roughness: 0.6 }),
  candy: new THREE.MeshStandardMaterial({ color: 0xffffff, map: stripeTex, roughness: 0.42 }),
  peppermint: new THREE.MeshStandardMaterial({ color: 0xffffff, map: swirlTex, roughness: 0.4 }),
  snow: new THREE.MeshStandardMaterial({ color: 0xffffff, map: snowTex, roughness: 0.96 }),
  glow: new THREE.MeshStandardMaterial({
    color: 0xffc46b, emissive: 0xff9d2e, emissiveIntensity: 2.1, roughness: 0.35
  }),
  tree: new THREE.MeshStandardMaterial({ color: 0x1f5c40, roughness: 0.92 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xf0c35c, roughness: 0.3, metalness: 0.45, emissive: 0x3a2500, emissiveIntensity: 0.5 }),
  chocolate: new THREE.MeshStandardMaterial({ color: 0x4a2c1c, roughness: 0.75 }),
  giftRed: new THREE.MeshStandardMaterial({ color: 0xb8342f, roughness: 0.6 }),
  giftGreen: new THREE.MeshStandardMaterial({ color: 0x2c6b4c, roughness: 0.6 }),
  giftBlue: new THREE.MeshStandardMaterial({ color: 0x35507f, roughness: 0.6 })
};

const gumdropMats = [0xe25555, 0x3f9e63, 0xf0c24a, 0x6d5bd0, 0xef8fb4].map(
  (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 })
);

/* ---------- geometry helpers ---------- */

const tmpM = new THREE.Matrix4();

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

function sphere(r, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat);
  m.position.set(x, y, z);
  return m;
}

function gumdrop(x, y, z, s = 0.16) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(s, 10, 8),
    gumdropMats[Math.floor(Math.random() * gumdropMats.length)]
  );
  m.position.set(x, y, z);
  m.scale.y = 1.2;
  return m;
}

function candyCane(height = 2.2, radius = 0.1) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 12), M.candy);
  shaft.position.y = height / 2;
  g.add(shaft);

  const hook = new THREE.Mesh(new THREE.TorusGeometry(height * 0.17, radius, 8, 18, Math.PI), M.candy);
  hook.position.y = height;
  g.add(hook);

  return g;
}

function icingScallops(group, width, y, z, count = 8, r = 0.11) {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const s = sphere(r, M.icing, -width / 2 + t * width, y, z);
    s.scale.y = 1.35;
    group.add(s);
  }
}

/**
 * Merge every static mesh inside a group into one mesh per material.
 * Keeps the group itself, so picking still resolves to the group.
 */
function bake(group, keep = []) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map();
  const remove = [];

  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || keep.includes(o)) return;
    const rel = tmpM.multiplyMatrices(inv, o.matrixWorld).clone();
    let geo = o.geometry.clone().applyMatrix4(rel);
    if (geo.index) geo = geo.toNonIndexed();
    geo.deleteAttribute("uv1");
    geo.deleteAttribute("uv2");
    const key = o.material.uuid;
    if (!buckets.has(key)) buckets.set(key, { mat: o.material, geos: [] });
    buckets.get(key).geos.push(geo);
    remove.push(o);
  });

  for (const o of remove) o.parent.remove(o);

  for (const { mat, geos } of buckets.values()) {
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.house = group;
    group.add(mesh);
  }
}

/* ---------- sky ---------- */

{
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 256;
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#04070f");
  grad.addColorStop(0.4, "#0b1428");
  grad.addColorStop(0.68, "#1b2b4d");
  grad.addColorStop(1, "#41527a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 8, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  scene.background = tex;
}

function makeStars() {
  const count = 700;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = 90 + Math.random() * 60;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * 0.42 * Math.PI;
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos[i * 3 + 1] = r * Math.cos(phi) * 0.9 + 8;
    pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  scene.add(new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0xdfe9ff, size: 0.8, sizeAttenuation: true,
    transparent: true, opacity: 0.85, depthWrite: false
  })));
}
makeStars();

{
  const moon = new THREE.Mesh(new THREE.SphereGeometry(2.6, 20, 20), new THREE.MeshBasicMaterial({ color: 0xf3f6ff }));
  moon.position.set(-34, 26, -52);
  scene.add(moon);

  const halo = new THREE.Mesh(new THREE.SphereGeometry(4.4, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xaec6ff, transparent: true, opacity: 0.14, depthWrite: false }));
  halo.position.copy(moon.position);
  scene.add(halo);
}

/* ---------- lights ---------- */

scene.add(new THREE.HemisphereLight(0xa9c4ff, 0x241a16, 0.8));

const moonLight = new THREE.DirectionalLight(0xcdd9ff, 1.2);
moonLight.position.set(-16, 22, 14);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(1024, 1024);
moonLight.shadow.camera.left = -22;
moonLight.shadow.camera.right = 22;
moonLight.shadow.camera.top = 22;
moonLight.shadow.camera.bottom = -22;
moonLight.shadow.camera.far = 60;
moonLight.shadow.bias = -0.0012;
moonLight.shadow.normalBias = 0.02;
scene.add(moonLight);

const warmFill = new THREE.DirectionalLight(0xffb46b, 0.32);
warmFill.position.set(8, 6, -10);
scene.add(warmFill);

/* ---------- ground ---------- */

{
  const geo = new THREE.PlaneGeometry(140, 140, 80, 80);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const n =
      Math.sin(x * 0.22) * Math.cos(y * 0.19) * 0.32 +
      Math.sin(x * 0.07 + 1.3) * 0.45 +
      Math.cos(y * 0.09 - 0.6) * 0.38;
    pos.setZ(i, n);
  }
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, M.snow);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
}

/* path */
{
  const path = new THREE.Group();
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xd8e4f6, roughness: 1, map: snowTex });
  for (let i = 0; i < 10; i++) {
    const z = 10.8 - i * 1.05;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.02 - i * 0.03, 18), pathMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(Math.sin(i * 0.9) * 0.4, 0.02, z);
    path.add(disc);
  }
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(4.8, 40), pathMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, 0.015, 0.4);
  path.add(plaza);
  bake(path);
  path.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  scene.add(path);
}

/* ---------- houses ---------- */

const houses = [];

function makeHouse({
  x, z, rotY = 0, w = 3.2, d = 2.6, h = 1.9, roofH = 1.5,
  label, body, glowWindows = 2, wreath = true, snowCap = true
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

  // icing drips down the eaves
  for (let i = 0; i < 6; i++) {
    const drip = sphere(0.07 + Math.random() * 0.04, M.icing,
      -w / 2 + 0.25 + i * ((w - 0.5) / 5), h - 0.28 - Math.random() * 0.12, d / 2 + 0.26);
    drip.scale.y = 2.1;
    g.add(drip);
  }

  for (let i = -2; i <= 2; i++) {
    g.add(gumdrop(i * (w / 5), h + roofH - 0.02, 0, 0.13));
  }

  // door + wreath + knob
  g.add(box(0.64, 1.08, 0.1, M.chocolate, 0, 0.56, d / 2 + 0.02));
  g.add(box(0.74, 0.12, 0.14, M.icing, 0, 1.12, d / 2 + 0.03));
  g.add(sphere(0.055, M.gold, 0.2, 0.58, d / 2 + 0.09));
  if (wreath) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.055, 8, 16), M.tree);
    ring.position.set(0, 0.82, d / 2 + 0.1);
    g.add(ring);
    g.add(sphere(0.055, M.candy, 0, 1.0, d / 2 + 0.11));
  }

  // windows with muntins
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

  // peppermint discs by the door
  for (const side of [-1, 1]) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 16), M.peppermint);
    disc.position.set(side * 1.05, 0.09, d / 2 + 0.3);
    disc.rotation.x = Math.PI / 2;
    g.add(disc);
  }

  // chimney
  g.add(box(0.44, 0.95, 0.44, M.doughDark, w * 0.28, h + roofH * 0.62, -d * 0.18));
  g.add(box(0.52, 0.13, 0.52, M.snow, w * 0.28, h + roofH * 0.62 + 0.52, -d * 0.18));

  // icicles under the eaves
  for (let i = 0; i < 5; i++) {
    const ic = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24 + Math.random() * 0.22, 6), M.icing);
    ic.position.set(-w / 2 + 0.4 + i * ((w - 0.8) / 4), h - 0.3, d / 2 + 0.3);
    ic.rotation.x = Math.PI;
    g.add(ic);
  }

  g.userData.story = { title: label, body };
  scene.add(g);
  bake(g);
  houses.push(g);
  return g;
}

makeHouse({
  x: -6.4, z: -3.2, rotY: 0.28,
  label: "Mrs. Crumb's Bakery",
  body: "Warm cinnamon air, trays of star cookies, and a queue that never ends. The bakery keeps the whole village fed while the droids keep the ovens lit."
});
makeHouse({
  x: 6.3, z: -3.4, rotY: -0.3, w: 3.6, h: 2.1, roofH: 1.6,
  label: "The Icing Workshop",
  body: "Where roofs get their scallops. Three agents work in parallel — one pipes icing, one sets gumdrops, one argues about sprinkles."
});
makeHouse({
  x: -8.1, z: 3.4, rotY: 0.55, w: 2.8, d: 2.3, h: 1.7,
  label: "Peppermint Cottage",
  body: "A small cottage with a striped porch and a kettle that is always on. Best view of the snow in the whole village."
});
makeHouse({
  x: 8.2, z: 3.6, rotY: -0.55, w: 2.9, d: 2.4, h: 1.8, glowWindows: 1,
  label: "Candy Cane Post",
  body: "Letters to the North Pole leave from here. The postmaster stamps each one with a tiny gingerbread seal."
});
makeHouse({
  x: -2.9, z: -7.6, rotY: 0.12, w: 3.8, d: 2.8, h: 2.2, roofH: 1.7,
  label: "Gumdrop Hall",
  body: "The village hall, lit all night. Tonight's agenda: one item, and it is not a backlog item."
});
makeHouse({
  x: 3.0, z: -7.3, rotY: -0.14, w: 3.4, h: 2.0, roofH: 1.55,
  label: "The Sugarplum Inn",
  body: "Six rooms, all full. Every guest gets a cocoa and a small bag of gumdrops at check-in."
});

/* ---------- trees ---------- */

function treeGroup(x, z, scale) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);

  const tiers = [
    { r: 2.5, h: 3.2, y: 1.6 },
    { r: 1.95, h: 2.6, y: 3.1 },
    { r: 1.35, h: 2.1, y: 4.4 }
  ];
  for (const t of tiers) {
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

const treeRoot = new THREE.Group();
scene.add(treeRoot);

const centerTree = treeGroup(0, 0.2, 1.12);
treeRoot.add(centerTree);

const treeSpots = [
  [-13, -6, 0.9], [-11.5, 8.5, 1.05], [12.5, 7.5, 0.95], [13.5, -7, 1.1],
  [-4, -12, 0.85], [5, -12.5, 1.0], [16, 0.5, 1.2], [-16, 1.5, 1.15],
  [2.5, 9.5, 0.8], [-3.2, 10.5, 0.72]
];
for (const [x, z, s] of treeSpots) treeRoot.add(treeGroup(x, z, s));

// star stays separate so it can spin
const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.36), M.gold);
star.position.set(0, 5.8 * 1.12, 0.2);
star.castShadow = true;
scene.add(star);

bake(treeRoot);

// tree lights as one instanced mesh
{
  const count = 46;
  const inst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.085, 8, 6),
    new THREE.MeshBasicMaterial(),
    count
  );
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const y = 0.7 + t * 4.9;
    const radius = (2.35 * (1 - t) + 0.2) * 1.12;
    const a = t * Math.PI * 12;
    tmpM.makeTranslation(Math.cos(a) * radius, y * 1.12, 0.2 + Math.sin(a) * radius);
    inst.setMatrixAt(i, tmpM);
    color.setHex(i % 3 === 0 ? 0xffd27a : i % 3 === 1 ? 0xff7b7b : 0x8fd6ff);
    inst.setColorAt(i, color);
  }
  inst.instanceMatrix.needsUpdate = true;
  scene.add(inst);
}

/* ---------- snowman ---------- */

{
  const g = new THREE.Group();
  const body = sphere(0.75, M.snow, 0, 0.7, 0);
  body.scale.set(1, 0.95, 1);
  g.add(body);
  g.add(sphere(0.55, M.snow, 0, 1.65, 0));
  g.add(sphere(0.4, M.snow, 0, 2.35, 0));

  g.add(sphere(0.06, M.chocolate, -0.13, 2.42, 0.36));
  g.add(sphere(0.06, M.chocolate, 0.13, 2.42, 0.36));
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 8), M.giftRed);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 2.33, 0.5);
  g.add(nose);

  for (const y of [1.45, 1.75, 2.05]) g.add(sphere(0.055, M.chocolate, 0, y, 0.5));

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.09, 8, 18), M.giftRed);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 2.05;
  g.add(scarf);

  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.07, 14), M.chocolate).translateY(2.66));
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.45, 14), M.chocolate).translateY(2.92));

  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.9, 6), M.chocolate);
    arm.position.set(side * 0.62, 1.75, 0);
    arm.rotation.z = side * 0.85;
    g.add(arm);
  }

  g.position.set(3.1, 0, 2.4);
  g.rotation.y = -0.4;
  g.userData.story = {
    title: "Snowman on plaza duty",
    body: "He has been standing here since the first snow. Nobody has told him about the backlog, and nobody is going to."
  };
  scene.add(g);
  bake(g);
  houses.push(g);
}

/* ---------- gate arch ---------- */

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
  g.userData.story = {
    title: "The village gate",
    body: "Two candy canes and a gumdrop banner. Everything past this point is sugar, snow, and a suspicious amount of good cheer."
  };
  scene.add(g);
  bake(g);
  houses.push(g);
}

/* ---------- village sign ---------- */

{
  const g = new THREE.Group();
  for (const side of [-1, 1]) {
    g.add(box(0.14, 2.1, 0.14, M.chocolate, side * 1.15, 1.05, 0));
  }
  g.add(box(2.7, 0.72, 0.12, M.doughDark, 0, 1.75, 0));
  g.add(box(2.5, 0.52, 0.04, M.icing, 0, 1.75, 0.08));
  g.add(box(2.7, 0.12, 0.18, M.snow, 0, 2.14, 0));
  g.position.set(-3.6, 0, 9.6);
  g.rotation.y = 0.28;
  g.userData.story = {
    title: "Gingerbread Village",
    body: "Population: 6 houses, 5 droids, 1 snowman, and an unreasonable number of gumdrops."
  };
  scene.add(g);
  bake(g);
  houses.push(g);
}

/* ---------- gifts, sled, bushes ---------- */

{
  const props = new THREE.Group();
  const gifts = [
    [-5.2, 0.3, 0.2, M.giftRed], [-4.7, 0.22, 0.55, M.giftGreen],
    [5.4, 0.26, 0.6, M.giftBlue], [5.9, 0.18, 0.2, M.giftRed],
    [1.2, 0.22, 4.6, M.giftGreen], [-1.6, 0.2, 5.2, M.giftBlue]
  ];
  for (const [x, s, z, mat] of gifts) {
    const b = box(s * 2, s * 2, s * 2, mat, x, s, z);
    props.add(b);
    props.add(box(s * 2.06, s * 0.34, s * 2.06, M.icing, x, s, z));
    props.add(box(s * 0.3, s * 2.04, s * 2.06, M.icing, x, s, z));
  }

  // sled
  const sled = new THREE.Group();
  sled.add(box(0.9, 0.08, 0.42, M.giftRed, 0, 0.22, 0));
  sled.add(box(0.9, 0.06, 0.36, M.chocolate, 0, 0.12, 0));
  for (const side of [-1, 1]) sled.add(box(0.94, 0.05, 0.05, M.gold, 0, 0.06, side * 0.16));
  sled.position.set(1.9, 0, 3.4);
  sled.rotation.y = -0.5;
  props.add(sled);

  // snowy bushes
  for (const [x, z, s] of [[-9.4, -0.4, 0.6], [9.6, -0.6, 0.55], [-1.4, 6.8, 0.5], [2.2, 7.1, 0.45]]) {
    const bush = sphere(s, M.tree, x, s * 0.7, z);
    bush.scale.y = 0.8;
    props.add(bush);
    const cap = sphere(s * 0.92, M.snow, x, s * 1.02, z);
    cap.scale.y = 0.35;
    props.add(cap);
  }

  scene.add(props);
  bake(props);
}

/* ---------- scenery: hills, fences, snow banks, contact shadows ---------- */

{
  const hills = new THREE.Group();
  const hillSpots = [
    [-34, -6, 16, 7], [30, -14, 18, 6], [-18, -40, 22, 8],
    [22, -44, 24, 9], [40, 18, 14, 5], [-38, 22, 15, 5]
  ];
  for (const [x, z, r, h] of hillSpots) {
    const hill = sphere(r, M.snow, x, -r + h * 0.35, z);
    hill.scale.y = 0.35;
    hills.add(hill);
  }
  scene.add(hills);
  bake(hills);
}

{
  const fences = new THREE.Group();
  const runs = [
    { x: -3.2, z: 6.9, len: 3.4, rot: 0 },
    { x: 3.2, z: 6.9, len: 3.4, rot: 0 },
    { x: -5.9, z: 1.4, len: 2.6, rot: Math.PI / 2 }
  ];
  for (const run of runs) {
    const g = new THREE.Group();
    const posts = 5;
    for (let i = 0; i < posts; i++) {
      const px = -run.len / 2 + (i * run.len) / (posts - 1);
      g.add(box(0.1, 0.85, 0.1, M.chocolate, px, 0.42, 0));
      g.add(sphere(0.09, M.snow, px, 0.88, 0));
    }
    for (const y of [0.34, 0.62]) g.add(box(run.len, 0.07, 0.06, M.chocolate, 0, y, 0));
    g.position.set(run.x, 0, run.z);
    g.rotation.y = run.rot;
    fences.add(g);
  }
  scene.add(fences);
  bake(fences);
}

{
  const banks = new THREE.Group();
  const spots = [
    [-6.4, -1.9, 1.5], [6.3, -2.1, 1.5], [-8.1, 4.6, 1.2],
    [8.2, 4.8, 1.2], [-2.9, -6.2, 1.7], [3.0, -5.9, 1.6]
  ];
  for (const [x, z, s] of spots) {
    const bank = sphere(s, M.snow, x, 0.05, z);
    bank.scale.set(1, 0.28, 0.55);
    banks.add(bank);
  }
  scene.add(banks);
  bake(banks);
}

{
  const shadowTex = canvasTexture(128, (ctx, s) => {
    const grad = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, "rgba(12,18,34,0.55)");
    grad.addColorStop(0.55, "rgba(12,18,34,0.22)");
    grad.addColorStop(1, "rgba(12,18,34,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
  });

  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex, transparent: true, depthWrite: false, opacity: 0.9
  });
  const shadows = new THREE.Group();
  const spots = [
    [-6.4, -3.2, 4.2, 3.6], [6.3, -3.4, 4.4, 3.6], [-8.1, 3.4, 3.6, 3.0],
    [8.2, 3.6, 3.6, 3.1], [-2.9, -7.6, 4.6, 3.6], [3.0, -7.3, 4.2, 3.4],
    [3.1, 2.4, 2.4, 2.4], [0, 8.6, 5.2, 2.0]
  ];
  for (const [x, z, w, d] of spots) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(x, 0.045, z);
    shadows.add(plane);
  }
  scene.add(shadows);
  bake(shadows);
  shadows.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
}

/* ---------- lamps ---------- */
const lampGlowSprites = [];
{
  const lampTex = canvasTexture(64, (ctx, s) => {
    const grad = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, "rgba(255,214,150,0.95)");
    grad.addColorStop(0.35, "rgba(255,178,90,0.45)");
    grad.addColorStop(1, "rgba(255,150,60,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
  });

  const spots = [[-3.4, 4.6], [3.4, 4.6], [-3.4, -3.6], [3.4, -3.6]];
  const g = new THREE.Group();
  spots.forEach(([x, z], i) => {
    g.add(box(0.06, 2.4, 0.06, M.chocolate, x, 1.2, z));
    g.add(sphere(0.19, M.glow, x, 2.45, z));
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
    lampGlowSprites.push(sprite);
  });
  scene.add(g);
  bake(g);
}

/* ---------- chimney smoke ---------- */

const smokeSprites = [];
{
  const smokeTex = canvasTexture(64, (ctx, s) => {
    const grad = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, "rgba(220,228,240,0.5)");
    grad.addColorStop(1, "rgba(200,210,230,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
  });

  const chimneys = [
    { x: -6.4 + 3.2 * 0.28, y: 1.9 + 1.5 * 0.62 + 0.75, z: -3.2 - 2.6 * 0.18 },
    { x: 6.3 + 3.6 * 0.28, y: 2.1 + 1.6 * 0.62 + 0.75, z: -3.4 - 2.6 * 0.18 }
  ];

  for (const c of chimneys) {
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: smokeTex, transparent: true, depthWrite: false, opacity: 0.25
      }));
      s.position.set(c.x, c.y, c.z);
      s.scale.setScalar(0.6 + i * 0.22);
      s.userData = { base: c, offset: i / 4 };
      scene.add(s);
      smokeSprites.push(s);
    }
  }
}

/* ---------- snow (GPU) ---------- */

const SNOW_COUNT = 2600;
const snowGeo = new THREE.BufferGeometry();
{
  const pos = new Float32Array(SNOW_COUNT * 3);
  const speed = new Float32Array(SNOW_COUNT);
  const phase = new Float32Array(SNOW_COUNT);
  for (let i = 0; i < SNOW_COUNT; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 80;
    pos[i * 3 + 1] = Math.random() * 34;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 80;
    speed[i] = 0.8 + Math.random() * 1.6;
    phase[i] = Math.random() * Math.PI * 2;
  }
  snowGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  snowGeo.setAttribute("aSpeed", new THREE.BufferAttribute(speed, 1));
  snowGeo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
}

const snowUniforms = { uTime: { value: 0 }, uPixel: { value: renderer.getPixelRatio() } };

const snowMat = new THREE.ShaderMaterial({
  uniforms: snowUniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: `
    uniform float uTime;
    uniform float uPixel;
    attribute float aSpeed;
    attribute float aPhase;
    varying float vFade;
    void main() {
      vec3 p = position;
      p.y = mod(p.y - uTime * aSpeed, 34.0);
      p.x += sin(uTime * 0.55 + aPhase) * 0.7;
      p.z += cos(uTime * 0.4 + aPhase) * 0.35;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      float dist = -mv.z;
      gl_PointSize = (0.14 + 0.1 * fract(aPhase)) * 900.0 * uPixel / max(dist, 1.0);
      vFade = smoothstep(1.0, 6.0, dist) * (0.45 + 0.55 * fract(aPhase * 1.7));
    }
  `,
  fragmentShader: `
    varying float vFade;
    void main() {
      vec2 d = gl_PointCoord - vec2(0.5);
      float r = length(d);
      if (r > 0.5) discard;
      float a = smoothstep(0.5, 0.05, r) * vFade;
      gl_FragColor = vec4(0.93, 0.96, 1.0, a * 0.85);
    }
  `
});

const snow = new THREE.Points(snowGeo, snowMat);
snow.frustumCulled = false;
scene.add(snow);

let snowing = true;

/* ---------- interaction ---------- */

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downAt = null;

function pick(ev) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(houses, true);
  if (!hits.length) return null;
  let o = hits[0].object;
  while (o && !o.userData.house) o = o.parent;
  return o ? o.userData.house : null;
}

function showCard(story) {
  if (!story) return;
  cardTitle.textContent = story.title;
  cardBody.textContent = story.body;
  card.hidden = false;
  hint.textContent = "Click a house for its story";
}

function hideCard() {
  card.hidden = true;
}

canvas.addEventListener("pointerdown", (e) => {
  downAt = { x: e.clientX, y: e.clientY };
  controls.autoRotate = false;
  userMoved = true;
});

canvas.addEventListener("pointerup", (e) => {
  if (!downAt) return;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
  downAt = null;
  if (moved > 8) return;
  const story = pick(e);
  if (story) showCard(story);
  else hideCard();
});

canvas.addEventListener("pointermove", (e) => {
  if (e.buttons !== 0) return;
  canvas.style.cursor = pick(e) ? "pointer" : "grab";
});

document.getElementById("card-close").addEventListener("click", hideCard);
window.addEventListener("keydown", (e) => { if (e.key === "Escape") hideCard(); });

btnReset.addEventListener("click", () => {
  view = framing();
  camera.position.copy(view.position);
  controls.target.copy(view.target);
  controls.update();
  userMoved = false;
  controls.autoRotate = !reduceMotion;
});

btnSnow.addEventListener("click", () => {
  snowing = !snowing;
  snow.visible = snowing;
  btnSnow.textContent = `Snow: ${snowing ? "on" : "off"}`;
  btnSnow.setAttribute("aria-pressed", String(snowing));
});

/* ---------- resize ---------- */

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  snowUniforms.uPixel.value = renderer.getPixelRatio();

  if (!userMoved) {
    view = framing();
    camera.position.copy(view.position);
    controls.target.copy(view.target);
    controls.update();
  }
}
window.addEventListener("resize", resize);

/* ---------- adaptive quality ---------- */

let perfSamples = 0;
let perfTotal = 0;
let qualityDropped = false;

function adaptQuality(dt) {
  if (qualityDropped || perfSamples > 90) return;
  perfSamples++;
  perfTotal += dt;
  if (perfSamples === 90) {
    const avg = perfTotal / 90;
    if (avg > 0.026) {
      renderer.setPixelRatio(1);
      snowUniforms.uPixel.value = 1;
      qualityDropped = true;
    }
  }
}

/* ---------- loop ---------- */

const clock = new THREE.Clock();

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  snowUniforms.uTime.value = t;
  star.rotation.y += dt * 0.6;

  for (let i = 0; i < lampGlowSprites.length; i++) {
    lampGlowSprites[i].material.opacity = 0.62 + Math.sin(t * 2.1 + i * 1.7) * 0.13;
  }

  for (const s of smokeSprites) {
    const { base, offset } = s.userData;
    const p = (t * 0.16 + offset) % 1;
    s.position.set(base.x + Math.sin(p * 5 + offset * 6) * 0.22, base.y + p * 2.4, base.z);
    s.material.opacity = 0.28 * (1 - p);
    s.scale.setScalar(0.5 + p * 1.5);
  }

  adaptQuality(dt);
  controls.update();
  renderer.render(scene, camera);

  if (!document.documentElement.dataset.villageReady) {
    document.documentElement.dataset.villageReady = "true";
    document.documentElement.dataset.houses = String(houses.length);
    document.documentElement.dataset.calls = String(renderer.info.render.calls);
    document.documentElement.dataset.triangles = String(renderer.info.render.triangles);
    renderer.shadowMap.needsUpdate = true;
  }

  requestAnimationFrame(animate);
}

renderer.shadowMap.needsUpdate = true;
window.__village = { renderer, scene, camera, houses };
animate();
