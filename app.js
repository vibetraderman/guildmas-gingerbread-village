import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { makeWorld } from "./world.js";
import { makeVillage } from "./village.js";
import { VillageAudio } from "./audio.js";
import { VILLAGE } from "./story.js";
import { loadAssets, instance as spawnModel } from "./models.js?v=3";
import { createLabels } from "./labels.js";
import { initStamps } from "./stamps.js";
import { initMissions, MELODY } from "./missions.js";

const canvas = document.getElementById("scene");
const card = document.getElementById("card");
const cardTitle = document.getElementById("card-title");
const cardBody = document.getElementById("card-body");
const cardKeeper = document.getElementById("card-keeper");
const btnReset = document.getElementById("btn-reset");
const btnSnow = document.getElementById("btn-snow");
const btnSound = document.getElementById("btn-sound");
const btnAbout = document.getElementById("btn-about");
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
renderer.toneMappingExposure = 0.95;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0a1122, 0.0056);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 400);

function framing() {
  const aspect = window.innerWidth / window.innerHeight;
  if (aspect < 0.8) {
    return { position: new THREE.Vector3(4, 24, 86), target: new THREE.Vector3(4, 3, -4) };
  }
  if (aspect < 1.25) {
    return { position: new THREE.Vector3(3, 19, 68), target: new THREE.Vector3(3, 2.5, -4) };
  }
  return { position: new THREE.Vector3(2, 15, 54), target: new THREE.Vector3(2, 2.5, -4) };
}

let view = framing();
camera.position.copy(view.position);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(view.target);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 9;
controls.maxDistance = 160;
controls.minPolarAngle = 0.35;
controls.maxPolarAngle = 1.52;
controls.enablePan = false;
controls.autoRotate = !reduceMotion;
controls.autoRotateSpeed = 0.18;

let userMoved = false;

/* ---------- lights ---------- */

scene.add(new THREE.HemisphereLight(0xa9c4ff, 0x241a16, 0.8));

const moonLight = new THREE.DirectionalLight(0xcdd9ff, 1.15);
moonLight.position.set(-20, 26, 18);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(1024, 1024);
moonLight.shadow.camera.left = -20;
moonLight.shadow.camera.right = 20;
moonLight.shadow.camera.top = 20;
moonLight.shadow.camera.bottom = -20;
moonLight.shadow.camera.far = 70;
moonLight.shadow.bias = -0.0012;
moonLight.shadow.normalBias = 0.02;
scene.add(moonLight);

const warmFill = new THREE.DirectionalLight(0xffb46b, 0.3);
warmFill.position.set(8, 6, 14);
scene.add(warmFill);

/* ---------- world + village ---------- */

const world = makeWorld(scene, renderer);
const assets = await loadAssets();
const village = makeVillage(scene, assets, spawnModel);

/* ---------- upgrade: labels + Candy Catch / visit quest ---------- */

// makeVillage pushes the six houses first, then snowman/gate/sign pickables.
const houses = village.pickables.slice(0, 6);
const labels = createLabels(
  houses.map((h, i) => ({
    id: String(i),
    title: h.userData.story?.title || `House ${i + 1}`,
    position: [h.position.x, 0, h.position.z],
    y: 5.4
  }))
);

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
function updateLabels() {
  camera.getWorldDirection(_fwd);
  _right.crossVectors(_fwd, _worldUp).normalize();
  _up.crossVectors(_right, _fwd).normalize();
  labels.update(
    {
      position: camera.position.toArray(),
      forward: _fwd.toArray(),
      right: _right.toArray(),
      up: _up.toArray(),
      tanHalfFovY: Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)),
      aspect: camera.aspect
    },
    window.innerWidth,
    window.innerHeight
  );
}

/* ---------- snow ---------- */

const SNOW_COUNT = 2000;
const snowGeo = new THREE.BufferGeometry();
{
  const pos = new Float32Array(SNOW_COUNT * 3);
  const speed = new Float32Array(SNOW_COUNT);
  const phase = new Float32Array(SNOW_COUNT);
  for (let i = 0; i < SNOW_COUNT; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 240;
    pos[i * 3 + 1] = Math.random() * 64;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 240;
    speed[i] = 0.8 + Math.random() * 1.6;
    phase[i] = Math.random() * Math.PI * 2;
  }
  snowGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  snowGeo.setAttribute("aSpeed", new THREE.BufferAttribute(speed, 1));
  snowGeo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
}

const snowUniforms = { uTime: { value: 0 }, uPixel: { value: renderer.getPixelRatio() } };

const snow = new THREE.Points(snowGeo, new THREE.ShaderMaterial({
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
      p.y = mod(p.y - uTime * aSpeed, 64.0);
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
}));
snow.frustumCulled = false;
scene.add(snow);

let snowing = true;

/* ---------- audio ---------- */

const audio = new VillageAudio();

const stamps = initStamps({
  audio,
  melody: MELODY,
  onProgress: (state) => {
    document.documentElement.dataset.stamps = `${state.earnedCount}/${state.total}`;
    if (state.earnedCount === state.total) {
      hint.textContent = "Stamp book complete — every stamp earned! 🎄";
    }
  }
});

const missions = initMissions({
  scene,
  THREE,
  camera,
  domElement: canvas,
  audio,
  hud: false,
  onProgress: (state) => {
    document.documentElement.dataset.missions =
      `${state.stars.foundCount}/${state.stars.total},${state.lamps.noteIndex}/${state.lamps.total}`;
    stamps.setStars(state.stars.foundCount, state.stars.total);
    stamps.setCarol(state.lamps.noteIndex, state.lamps.total, state.lamps.next);
    if (state.stars.complete) hint.textContent = "All hidden stars found! ⭐";
    else if (state.lamps.complete) hint.textContent = "Carol complete — beautiful! 🔔";
  }
});

async function toggleSound() {
  const on = await audio.toggle();
  btnSound.setAttribute("aria-pressed", String(on));
  audio.sfx("ui");
}

/* ---------- interaction ---------- */

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downAt = null;

function pick(ev) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(village.pickables, true);
  if (!hits.length) return null;
  let o = hits[0].object;
  while (o && !o.userData.house) o = o.parent;
  return o ? o.userData.house : null;
}

function showStory({ title, body, keeper }) {
  cardTitle.textContent = title;
  cardBody.textContent = body;
  if (keeper && keeper !== "himself" && keeper !== "the charter" && keeper !== "nobody, officially" && keeper !== "the kettle") {
    cardKeeper.textContent = `Keeper: ${keeper}`;
    cardKeeper.hidden = false;
  } else {
    cardKeeper.hidden = true;
  }
  card.hidden = false;
  audio.sfx("select");
}

function hideCard() {
  card.hidden = true;
}

canvas.addEventListener("pointerdown", (e) => {
  audio.unlock();
  spawnClickRipple(e.clientX, e.clientY);
  downAt = { x: e.clientX, y: e.clientY, missionHit: missions.tryCollect(e) };
  controls.autoRotate = false;
  userMoved = true;
});

/* Short ring at the pointer, so every click answers where it landed. */
function spawnClickRipple(x, y) {
  const el = document.createElement("span");
  el.className = "click-ripple";
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 520);
}

canvas.addEventListener("pointerup", (e) => {
  if (!downAt) return;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
  const wasMissionHit = downAt.missionHit;
  downAt = null;
  if (moved > 8) return;
  if (wasMissionHit) return;
  const house = pick(e);
  if (house) {
    const idx = houses.indexOf(house);
    if (idx >= 0) stamps.visitHouse(String(idx));
    showStory(house.userData.story);
  } else hideCard();
});

canvas.addEventListener("pointermove", (e) => {
  if (e.buttons !== 0) return;
  canvas.style.cursor = (missions.hoverTest(e) || pick(e)) ? "pointer" : "grab";
});

document.getElementById("card-close").addEventListener("click", () => {
  hideCard();
  audio.sfx("ui");
});

window.addEventListener("keydown", (e) => { if (e.key === "Escape") hideCard(); });

btnReset.addEventListener("click", () => {
  view = framing();
  camera.position.copy(view.position);
  controls.target.copy(view.target);
  controls.update();
  userMoved = false;
  controls.autoRotate = !reduceMotion;
  audio.sfx("ui");
});

btnSnow.addEventListener("click", () => {
  snowing = !snowing;
  snow.visible = snowing;
  btnSnow.setAttribute("aria-pressed", String(snowing));
  audio.sfx("snow");
});

btnAbout.addEventListener("click", () => {
  showStory({
    title: VILLAGE.title,
    body: `${VILLAGE.subtitle}. ${VILLAGE.charter}`,
    keeper: null
  });
  hint.textContent = "Click a house for its story";
});

btnSound.addEventListener("click", toggleSound);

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
  world.update(t);
  village.update(t, dt);

  adaptQuality(dt);
  controls.update();
  updateLabels();
  renderer.render(scene, camera);

  if (!document.documentElement.dataset.villageReady) {
    document.documentElement.dataset.villageReady = "true";
    document.documentElement.dataset.houses = String(village.pickables.length);
    document.documentElement.dataset.models = String(assets.loaded || 0);
    document.documentElement.dataset.calls = String(renderer.info.render.calls);
    document.documentElement.dataset.triangles = String(renderer.info.render.triangles);
    renderer.shadowMap.needsUpdate = true;
  }

  requestAnimationFrame(animate);
}

renderer.shadowMap.needsUpdate = true;
window.__village = { renderer, scene, camera, village, world, audio, stamps, labels, missions, THREE, controls };
animate();
