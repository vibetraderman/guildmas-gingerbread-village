import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const canvas = document.getElementById("scene");
const card = document.getElementById("card");
const cardTitle = document.getElementById("card-title");
const cardBody = document.getElementById("card-body");
const btnReset = document.getElementById("btn-reset");
const btnSnow = document.getElementById("btn-snow");
const hint = document.getElementById("hint");

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- renderer ---------- */

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0b1024, 0.017);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 300);

function framing() {
  const aspect = window.innerWidth / window.innerHeight;
  if (aspect < 0.8) {
    return {
      position: new THREE.Vector3(0, 9.6, 24.5),
      target: new THREE.Vector3(0, 2.7, -0.5)
    };
  }
  if (aspect < 1.25) {
    return {
      position: new THREE.Vector3(0, 8.2, 20.5),
      target: new THREE.Vector3(0, 2.1, -0.5)
    };
  }
  return {
    position: new THREE.Vector3(0, 7.4, 17.5),
    target: new THREE.Vector3(0, 1.6, -0.5)
  };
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

/* ---------- sky ---------- */

{
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 256;
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#050916");
  grad.addColorStop(0.45, "#0d1630");
  grad.addColorStop(0.72, "#1d2b4f");
  grad.addColorStop(1, "#3a4a6d");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 8, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  scene.background = tex;
}

function makeStars() {
  const count = 700;
  const pos = new Float32Array(count * 3);
  const size = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const r = 90 + Math.random() * 60;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * 0.42 * Math.PI;
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos[i * 3 + 1] = r * Math.cos(phi) * 0.9 + 8;
    pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    size[i] = 0.35 + Math.random() * 0.8;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("size", new THREE.BufferAttribute(size, 1));
  const mat = new THREE.PointsMaterial({
    color: 0xdfe9ff,
    size: 0.75,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false
  });
  scene.add(new THREE.Points(geo, mat));
}
makeStars();

/* moon */
{
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xf3f6ff })
  );
  moon.position.set(-34, 26, -52);
  scene.add(moon);

  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xaec6ff, transparent: true, opacity: 0.16, depthWrite: false })
  );
  halo.position.copy(moon.position);
  scene.add(halo);
}

/* ---------- lights ---------- */

scene.add(new THREE.HemisphereLight(0xa9c4ff, 0x241a16, 0.75));

const moonLight = new THREE.DirectionalLight(0xcdd9ff, 1.15);
moonLight.position.set(-16, 22, 14);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(2048, 2048);
moonLight.shadow.camera.left = -24;
moonLight.shadow.camera.right = 24;
moonLight.shadow.camera.top = 24;
moonLight.shadow.camera.bottom = -24;
moonLight.shadow.camera.far = 70;
moonLight.shadow.bias = -0.0008;
scene.add(moonLight);

const warmFill = new THREE.DirectionalLight(0xffb46b, 0.35);
warmFill.position.set(8, 6, -10);
scene.add(warmFill);

/* ---------- materials ---------- */

const M = {
  dough: new THREE.MeshStandardMaterial({ color: 0xa9683c, roughness: 0.92 }),
  doughDark: new THREE.MeshStandardMaterial({ color: 0x7d4a2a, roughness: 0.95 }),
  icing: new THREE.MeshStandardMaterial({ color: 0xfdf6ec, roughness: 0.7 }),
  icingPink: new THREE.MeshStandardMaterial({ color: 0xf7d9d6, roughness: 0.75 }),
  candyRed: new THREE.MeshStandardMaterial({ color: 0xc73b3b, roughness: 0.5 }),
  candyGreen: new THREE.MeshStandardMaterial({ color: 0x2f7d55, roughness: 0.55 }),
  snow: new THREE.MeshStandardMaterial({ color: 0xeaf2ff, roughness: 0.95 }),
  glow: new THREE.MeshStandardMaterial({
    color: 0xffb24d,
    emissive: 0xff9d2e,
    emissiveIntensity: 1.9,
    roughness: 0.4
  }),
  tree: new THREE.MeshStandardMaterial({ color: 0x1f5c40, roughness: 0.9 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xe8b04b, roughness: 0.35, metalness: 0.55 })
};

const gumdropColors = [0xe25555, 0x3f9e63, 0xf0c24a, 0x6d5bd0, 0xef8fb4];

/* ---------- helpers ---------- */

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function sphere(r, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function gumdrop(x, y, z, s = 0.18) {
  const mat = new THREE.MeshStandardMaterial({
    color: gumdropColors[Math.floor(Math.random() * gumdropColors.length)],
    roughness: 0.35
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 10), mat);
  m.position.set(x, y, z);
  m.scale.y = 1.15;
  m.castShadow = true;
  return m;
}

function candyCane(height = 2.2, radius = 0.09) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 12), M.candyRed);
  shaft.position.y = height / 2;
  shaft.castShadow = true;
  g.add(shaft);

  const hook = new THREE.Mesh(
    new THREE.TorusGeometry(height * 0.16, radius, 10, 20, Math.PI),
    M.candyRed
  );
  hook.position.y = height;
  hook.rotation.z = 0;
  hook.castShadow = true;
  g.add(hook);

  for (let i = 0; i < 3; i++) {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.04, radius * 1.04, height * 0.06, 12),
      M.icing
    );
    band.position.y = height * (0.25 + i * 0.22);
    g.add(band);
  }
  return g;
}

function icingScallops(group, width, y, z, count = 9, r = 0.12) {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const s = sphere(r, M.icing, -width / 2 + t * width, y, z);
    s.scale.y = 1.3;
    group.add(s);
  }
}

/* ---------- ground ---------- */

{
  const geo = new THREE.PlaneGeometry(140, 140, 90, 90);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const n =
      Math.sin(x * 0.22) * Math.cos(y * 0.19) * 0.34 +
      Math.sin(x * 0.07 + 1.3) * 0.5 +
      Math.cos(y * 0.09 - 0.6) * 0.4;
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
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xdfe8f7, roughness: 1 });
  for (let i = 0; i < 9; i++) {
    const z = 10.5 - i * 1.15;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.95 - i * 0.03, 20), pathMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(Math.sin(i * 0.9) * 0.35, 0.02, z);
    disc.receiveShadow = true;
    scene.add(disc);
  }
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(4.6, 48), pathMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, 0.015, 0.4);
  plaza.receiveShadow = true;
  scene.add(plaza);
}

/* ---------- houses ---------- */

const houses = [];

function makeHouse({
  x, z, rotY = 0, w = 3.2, d = 2.6, h = 1.9, roofH = 1.5,
  label, body, glowWindows = 2
}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  // walls
  const walls = box(w, h, d, M.dough, 0, h / 2, 0);
  g.add(walls);

  // icing base trim
  const trim = box(w + 0.16, 0.22, d + 0.16, M.icing, 0, 0.11, 0);
  g.add(trim);

  // gable roof: two slabs
  const slabLen = Math.sqrt((w / 2) ** 2 + roofH ** 2) + 0.28;
  const angle = Math.atan2(roofH, w / 2);
  for (const side of [-1, 1]) {
    const slab = box(slabLen, 0.18, d + 0.5, M.icing, side * w / 4, h + roofH / 2, 0);
    slab.rotation.z = side * -angle;
    g.add(slab);
  }

  // gable triangles
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(0, roofH);
  shape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false });
  for (const side of [-1, 1]) {
    const gable = new THREE.Mesh(gableGeo, M.doughDark);
    gable.position.set(0, h, side * (d / 2));
    gable.castShadow = true;
    g.add(gable);
  }

  // icing scallops on both eaves
  icingScallops(g, w + 0.2, h - 0.05, d / 2 + 0.22, 8, 0.11);
  icingScallops(g, w + 0.2, h - 0.05, -(d / 2 + 0.22), 8, 0.11);

  // ridge gumdrops
  for (let i = -2; i <= 2; i++) {
    g.add(gumdrop(i * (w / 5), h + roofH - 0.04, 0, 0.14));
  }

  // door
  const door = box(0.62, 1.05, 0.1, M.doughDark, 0, 0.55, d / 2 + 0.02);
  g.add(door);
  g.add(sphere(0.06, M.gold, 0.18, 0.58, d / 2 + 0.09));

  // windows
  const winPositions = glowWindows >= 2
    ? [[-w / 3.1, h * 0.62], [w / 3.1, h * 0.62]]
    : [[0, h * 0.62]];
  for (const [wx, wy] of winPositions) {
    const frame = box(0.72, 0.62, 0.08, M.icingPink, wx, wy, d / 2 + 0.01);
    g.add(frame);
    const pane = box(0.54, 0.44, 0.05, M.glow, wx, wy, d / 2 + 0.06);
    g.add(pane);
  }

  // side windows
  for (const side of [-1, 1]) {
    const pane = box(0.05, 0.4, 0.5, M.glow, side * (w / 2 + 0.02), h * 0.6, 0);
    g.add(pane);
  }

  // candy cane pillars
  for (const side of [-1, 1]) {
    const cane = candyCane(1.35, 0.07);
    cane.position.set(side * 0.62, 0, d / 2 + 0.16);
    g.add(cane);
  }

  // chimney
  const chimney = box(0.42, 0.9, 0.42, M.doughDark, w * 0.28, h + roofH * 0.62, -d * 0.18);
  g.add(chimney);
  g.add(box(0.5, 0.12, 0.5, M.snow, w * 0.28, h + roofH * 0.62 + 0.5, -d * 0.18));

  g.userData.story = { title: label, body };
  g.traverse((o) => {
    if (o.isMesh) o.userData.house = g;
  });

  scene.add(g);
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

/* ---------- central tree ---------- */

function makeTree(scale = 1) {
  const g = new THREE.Group();
  const tiers = [
    { r: 2.5, h: 3.2, y: 1.6 },
    { r: 1.95, h: 2.6, y: 3.1 },
    { r: 1.35, h: 2.1, y: 4.4 }
  ];
  for (const t of tiers) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 20), M.tree);
    cone.position.y = t.y;
    cone.castShadow = true;
    cone.receiveShadow = true;
    g.add(cone);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(t.r * 0.86, t.h * 0.34, 20), M.snow);
    cap.position.y = t.y + t.h * 0.32;
    cap.castShadow = true;
    g.add(cap);
  }

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.1, 12), M.doughDark);
  trunk.position.y = 0.55;
  trunk.castShadow = true;
  g.add(trunk);

  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), M.gold);
  star.position.y = 5.8;
  star.castShadow = true;
  g.add(star);
  g.userData.star = star;

  // lights
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    const y = 0.7 + t * 4.9;
    const radius = 2.35 * (1 - t) + 0.2;
    const a = t * Math.PI * 12;
    const light = sphere(0.085, new THREE.MeshBasicMaterial({
      color: i % 3 === 0 ? 0xffd27a : i % 3 === 1 ? 0xff7b7b : 0x8fd6ff
    }), Math.cos(a) * radius, y, Math.sin(a) * radius);
    g.add(light);
  }

  g.scale.setScalar(scale);
  return g;
}

const centerTree = makeTree(1.12);
centerTree.position.set(0, 0, 0.2);
scene.add(centerTree);

/* ---------- trees around ---------- */

const treeSpots = [
  [-13, -6, 0.9], [-11.5, 8.5, 1.05], [12.5, 7.5, 0.95], [13.5, -7, 1.1],
  [-4, -12, 0.85], [5, -12.5, 1.0], [16, 0.5, 1.2], [-16, 1.5, 1.15],
  [2.5, 9.5, 0.8], [-3.2, 10.5, 0.72]
];
for (const [x, z, s] of treeSpots) {
  const t = makeTree(s);
  t.position.set(x, 0, z);
  scene.add(t);
}

/* ---------- snowman ---------- */

function makeSnowman() {
  const g = new THREE.Group();
  const body = sphere(0.75, M.snow, 0, 0.7, 0);
  body.scale.set(1, 0.95, 1);
  g.add(body);
  g.add(sphere(0.55, M.snow, 0, 1.65, 0));
  g.add(sphere(0.4, M.snow, 0, 2.35, 0));

  // face
  g.add(sphere(0.06, M.doughDark, -0.13, 2.42, 0.36));
  g.add(sphere(0.06, M.doughDark, 0.13, 2.42, 0.36));
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 8), M.candyRed);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 2.33, 0.5);
  g.add(nose);

  // buttons
  for (const y of [1.45, 1.75, 2.05]) g.add(sphere(0.055, M.doughDark, 0, y, 0.5));

  // scarf
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.09, 8, 20), M.candyRed);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 2.05;
  g.add(scarf);

  // hat
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.07, 16), M.doughDark);
  brim.position.y = 2.66;
  g.add(brim);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.45, 16), M.doughDark);
  top.position.y = 2.92;
  g.add(top);

  // arms
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.9, 6), M.doughDark);
    arm.position.set(side * 0.62, 1.75, 0);
    arm.rotation.z = side * 0.85;
    g.add(arm);
  }

  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

const snowman = makeSnowman();
snowman.position.set(3.1, 0, 2.4);
snowman.rotation.y = -0.4;
snowman.userData.story = {
  title: "Snowman on plaza duty",
  body: "He has been standing here since the first snow. Nobody has told him about the backlog, and nobody is going to."
};
snowman.traverse((o) => { if (o.isMesh) o.userData.house = snowman; });
scene.add(snowman);
houses.push(snowman);

/* ---------- candy cane arch ---------- */

{
  const arch = new THREE.Group();
  for (const side of [-1, 1]) {
    const cane = candyCane(3.4, 0.13);
    cane.position.set(side * 2.1, 0, 0);
    arch.add(cane);
  }
  const banner = box(4.2, 0.5, 0.06, M.icing, 0, 3.35, 0);
  arch.add(banner);
  for (let i = 0; i < 7; i++) {
    arch.add(gumdrop(-1.8 + i * 0.6, 3.35, 0.1, 0.11));
  }
  arch.position.set(0, 0, 8.6);
  arch.userData.story = {
    title: "The village gate",
    body: "Two candy canes and a gumdrop banner. Everything past this point is sugar, snow, and a suspicious amount of good cheer."
  };
  arch.traverse((o) => { if (o.isMesh) o.userData.house = arch; });
  scene.add(arch);
  houses.push(arch);
}

/* ---------- lamps ---------- */

for (const [x, z] of [[-3.4, 4.6], [3.4, 4.6], [-3.4, -3.6], [3.4, -3.6]]) {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.4, 8), M.doughDark);
  post.position.y = 1.2;
  post.castShadow = true;
  g.add(post);
  const lamp = sphere(0.2, new THREE.MeshStandardMaterial({
    color: 0xffe0a8, emissive: 0xffb84d, emissiveIntensity: 2.4
  }), 0, 2.45, 0);
  g.add(lamp);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.22, 8), M.icing);
  cap.position.y = 2.72;
  g.add(cap);
  g.position.set(x, 0, z);
  scene.add(g);

  const pl = new THREE.PointLight(0xffb968, 6, 9, 2);
  pl.position.set(x, 2.4, z);
  scene.add(pl);
}

/* ---------- snow ---------- */

const snowGeo = new THREE.BufferGeometry();
const SNOW_COUNT = 2200;
const snowPos = new Float32Array(SNOW_COUNT * 3);
const snowSpeed = new Float32Array(SNOW_COUNT);
const snowSway = new Float32Array(SNOW_COUNT);

for (let i = 0; i < SNOW_COUNT; i++) {
  snowPos[i * 3] = (Math.random() - 0.5) * 70;
  snowPos[i * 3 + 1] = Math.random() * 32;
  snowPos[i * 3 + 2] = (Math.random() - 0.5) * 70;
  snowSpeed[i] = 0.6 + Math.random() * 1.4;
  snowSway[i] = Math.random() * Math.PI * 2;
}
snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));

function flakeTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.4, "rgba(255,255,255,0.75)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const snowMat = new THREE.PointsMaterial({
  size: 0.34,
  map: flakeTexture(),
  transparent: true,
  opacity: 0.9,
  depthWrite: false,
  sizeAttenuation: true,
  blending: THREE.AdditiveBlending
});
const snow = new THREE.Points(snowGeo, snowMat);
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

  if (!userMoved) {
    view = framing();
    camera.position.copy(view.position);
    controls.target.copy(view.target);
    controls.update();
  }
}
window.addEventListener("resize", resize);

/* ---------- loop ---------- */

const clock = new THREE.Clock();

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (snowing) {
    const pos = snowGeo.attributes.position;
    for (let i = 0; i < SNOW_COUNT; i++) {
      let y = pos.getY(i) - snowSpeed[i] * dt * 1.6;
      let x = pos.getX(i) + Math.sin(t * 0.6 + snowSway[i]) * dt * 0.35;
      if (y < 0) {
        y = 30 + Math.random() * 4;
        x = (Math.random() - 0.5) * 70;
        pos.setZ(i, (Math.random() - 0.5) * 70);
      }
      pos.setY(i, y);
      pos.setX(i, x);
    }
    pos.needsUpdate = true;
  }

  const star = centerTree.userData.star;
  if (star) star.rotation.y += dt * 0.6;

  controls.update();
  renderer.render(scene, camera);
  if (!document.documentElement.dataset.villageReady) {
    document.documentElement.dataset.villageReady = "true";
    document.documentElement.dataset.houses = String(houses.length);
  }
  requestAnimationFrame(animate);
}

animate();
