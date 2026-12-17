/**
 * Candy Catch + visit quest for Gingerbread Village (docs/upgrade-design.md "Game").
 *
 * Pure core `createGameCore` has no DOM/THREE access and no imports, so Node
 * tests can import this module safely. `initGame` is browser glue with THREE
 * injected by the caller.
 *
 * Core API:
 *   createGameCore({ rng, durationMs = 60000, candyLifeMs = 3500,
 *                    spawnIntervalMs = 800, maxLiveCandies = 10, totalHouses = 6,
 *                    storage }) -> core
 *     storage: adapter { get(k), set(k, v) } (localStorage-like
 *              { getItem, setItem } also accepted); defaults to a guarded
 *              localStorage wrapper, or a no-op in Node.
 *   core.state            "idle" | "running" | "finished" (getter)
 *   core.score / core.best / core.total / core.complete (getters)
 *   core.start(now = 0)   idle|finished -> running; resets score + candies
 *                         (quest progress is kept). Returns snapshot.
 *   core.tick(now)        idle auto-starts at `now`; spawns at most one candy
 *                         per call once spawnIntervalMs has elapsed, expires
 *                         candies at expiresAt, finishes at start+durationMs
 *                         (persisting best). Returns
 *                         { state, score, best, spawned, expired, candies, remainingMs, endsAt }.
 *   core.spawnCandy(now?) -> { id, x, z, spawnedAt, expiresAt } or null when finished.
 *   core.collect(id, now?) -> score delta (1 for a live candy, else 0). Only
 *                         counts while running and spawnedAt <= now < expiresAt.
 *   core.expire(id)       -> bool; removes a candy without scoring.
 *   core.getCandies()     -> copies of live candies.
 *   core.markVisited(id)  -> { visited: [...ids], total: 6, complete: bool };
 *                         repeat/null visits are no-ops.
 *   core.getQuest()       -> same shape as markVisited's return.
 *   core.resetQuest()     -> clears visited ids.
 *
 * Glue API:
 *   initGame({ scene, THREE, camera, domElement, audio, onScore, onQuest,
 *              core?, rng?, durationMs?, storage? }) -> handle
 *     onScore(score, delta) on each successful collect.
 *     onQuest(quest) whenever handle.markVisited(id) is called.
 *     audio.bell(...) on collect if audio is provided (adapts to both
 *       audio.bell(freq, volume) and VillageAudio.bell(when, freq, velocity)).
 *   handle = { core, update(nowMs?), start(nowMs?), collect(id, nowMs?),
 *              spawnCandy(nowMs?), markVisited(id), destroy() }
 *     update(nowMs) expects milliseconds (e.g. performance.now()).
 */

export const TOTAL_HOUSES = 6;
export const BEST_SCORE_KEY = "gingerbread-village:candy-best";
export const DEFAULT_DURATION_MS = 60000;
export const DEFAULT_CANDY_LIFE_MS = 3500;
export const DEFAULT_SPAWN_INTERVAL_MS = 800;

const PLAZA_X = 12;
const PLAZA_Z = 8;
const PLAZA_Z_CENTER = 2;

function defaultStorage() {
  const noop = { get: () => null, set: () => {} };
  try {
    const ls = globalThis.localStorage;
    if (!ls) return noop;
    return {
      get: (k) => { try { return ls.getItem(k); } catch { return null; } },
      set: (k, v) => { try { ls.setItem(k, v); } catch { /* full/blocked: ignore */ } },
    };
  } catch {
    return noop;
  }
}

function adaptStorage(storage) {
  if (!storage) return __defaultStorage;
  const get = typeof storage.get === "function" ? storage.get.bind(storage)
    : typeof storage.getItem === "function" ? storage.getItem.bind(storage) : null;
  const set = typeof storage.set === "function" ? storage.set.bind(storage)
    : typeof storage.setItem === "function" ? storage.setItem.bind(storage) : null;
  return {
    get: (k) => { try { return get ? get(k) : null; } catch { return null; } },
    set: (k, v) => { try { if (set) set(k, v); } catch { /* ignore */ } },
  };
}
const __defaultStorage = defaultStorage();

export function createGameCore(options = {}) {
  const {
    rng = Math.random,
    durationMs = DEFAULT_DURATION_MS,
    candyLifeMs = DEFAULT_CANDY_LIFE_MS,
    spawnIntervalMs = DEFAULT_SPAWN_INTERVAL_MS,
    maxLiveCandies = 10,
    totalHouses = TOTAL_HOUSES,
    storage,
  } = options;
  const store = adaptStorage(storage);

  let state = "idle";
  let score = 0;
  let best = 0;
  try {
    const v = Number(store.get(BEST_SCORE_KEY));
    if (Number.isFinite(v) && v > 0) best = Math.floor(v);
  } catch { /* storage unavailable: best stays 0 */ }

  let candies = new Map(); // id -> candy (insertion ordered)
  let nextId = 1;
  let startTime = 0;
  let endsAt = 0;
  let lastNow = 0;
  let nextSpawnAt = 0;
  const visited = [];
  const visitedSet = new Set();

  function persistBest() {
    if (score > best) {
      best = score;
      store.set(BEST_SCORE_KEY, String(best));
    }
  }

  function snapshot(extra = {}) {
    return {
      state,
      score,
      best,
      remainingMs: state === "running" ? Math.max(0, endsAt - lastNow) : 0,
      endsAt,
      ...extra,
    };
  }

  function makeCandy(now) {
    const candy = {
      id: nextId++,
      x: (rng() * 2 - 1) * PLAZA_X,
      z: (rng() * 2 - 1) * PLAZA_Z + PLAZA_Z_CENTER,
      spawnedAt: now,
      expiresAt: now + candyLifeMs,
    };
    candies.set(candy.id, candy);
    return { ...candy };
  }

  function expireAt(now) {
    const expired = [];
    for (const c of candies.values()) {
      if (c.expiresAt <= now) expired.push(c.id);
    }
    for (const id of expired) candies.delete(id);
    return expired;
  }

  function start(now = 0) {
    const t = Number.isFinite(now) ? now : 0;
    state = "running";
    score = 0;
    candies.clear();
    startTime = t;
    lastNow = t;
    endsAt = t + durationMs;
    nextSpawnAt = t;
    return snapshot({ spawned: [], expired: [], candies: [] });
  }

  function finish() {
    const expired = [...candies.keys()];
    candies.clear();
    state = "finished";
    persistBest();
    return expired;
  }

  function tick(now) {
    if (!Number.isFinite(now)) now = lastNow;
    if (state === "idle") start(now);
    if (state === "finished") {
      return snapshot({ spawned: [], expired: [], candies: [] });
    }
    lastNow = Math.max(lastNow, now);
    if (now >= endsAt) {
      const expired = finish();
      return snapshot({ spawned: [], expired, candies: [] });
    }
    const expired = expireAt(now);
    const spawned = [];
    if (now >= nextSpawnAt && candies.size < maxLiveCandies) {
      spawned.push(makeCandy(now));
      nextSpawnAt = now + spawnIntervalMs;
    }
    return snapshot({ spawned, expired, candies: [...candies.values()].map((c) => ({ ...c })) });
  }

  function spawnCandy(now) {
    const t = Number.isFinite(now) ? now : lastNow;
    if (state === "finished") return null;
    if (state === "idle") start(t);
    if (t >= endsAt) { finish(); return null; }
    lastNow = Math.max(lastNow, t);
    expireAt(t);
    if (candies.size >= maxLiveCandies) return null;
    const candy = makeCandy(t);
    nextSpawnAt = t + spawnIntervalMs;
    return candy;
  }

  function collect(id, now) {
    const t = Number.isFinite(now) ? now : lastNow;
    if (state !== "running") return 0;
    lastNow = Math.max(lastNow, t);
    const candy = candies.get(id);
    if (!candy) return 0;
    candies.delete(id);
    if (t < candy.spawnedAt || t >= candy.expiresAt) return 0;
    if (t >= endsAt) { finish(); return 0; }
    score += 1;
    persistBest();
    return 1;
  }

  function expire(id) {
    return candies.delete(id);
  }

  function getCandies() {
    return [...candies.values()].map((c) => ({ ...c }));
  }

  function getQuest() {
    return { visited: [...visited], total: totalHouses, complete: visited.length >= totalHouses };
  }

  function markVisited(id) {
    if (id !== null && id !== undefined && !visitedSet.has(id)) {
      visitedSet.add(id);
      visited.push(id);
    }
    return getQuest();
  }

  function resetQuest() {
    visited.length = 0;
    visitedSet.clear();
    return getQuest();
  }

  return {
    get state() { return state; },
    get score() { return score; },
    get best() { return best; },
    get total() { return totalHouses; },
    get complete() { return visited.length >= totalHouses; },
    start, tick, spawnCandy, collect, expire, getCandies, markVisited, getQuest, resetQuest,
  };
}

/* ---------------- browser glue ---------------- */

const GUMDROP_COLORS = [0xe14b4b, 0xf2a65a, 0x7bc47f, 0x6bb8e8, 0xc77fb8, 0xf2d16b];
const START_Y = 13;
const LAND_Y = 0.6;

const HUD_CSS = `
.cc-hud{position:fixed;left:clamp(16px,3.6vw,36px);bottom:52px;z-index:4;
 display:flex;align-items:center;gap:12px;padding:10px 14px;border-radius:14px;
 color:#fdf3e3;background:rgba(24,14,10,.82);border:1px solid rgba(253,243,227,.18);
 backdrop-filter:blur(10px);font:500 14px/1.4 system-ui,sans-serif}
.cc-hud b{color:#f2c879}
.cc-hud button{cursor:pointer;border:1px solid rgba(253,243,227,.25);border-radius:999px;
 padding:6px 14px;color:#fdf3e3;background:rgba(242,200,121,.18);font:inherit;font-weight:600}
.cc-hud button:hover{background:rgba(242,200,121,.35)}
.cc-hud button:focus-visible{outline:2px solid #f2c879;outline-offset:2px}
@media(max-width:520px){.cc-hud{bottom:44px;font-size:12px;gap:8px;padding:8px 10px}}
`;

export function initGame(options = {}) {
  const { scene, THREE, camera, domElement, audio, onScore, onQuest } = options;
  const core = options.core || createGameCore({
    rng: options.rng,
    durationMs: options.durationMs,
    storage: options.storage,
  });

  if (!scene || !THREE || !camera || !domElement || typeof document === "undefined") {
    return {
      core,
      update: (now) => core.tick(now),
      start: (now) => core.start(now),
      collect: (id, now) => core.collect(id, now),
      spawnCandy: (now) => core.spawnCandy(now),
      markVisited: (id) => core.markVisited(id),
      destroy: () => {},
    };
  }

  /* HUD (module-owned DOM + injected style) */
  const style = document.createElement("style");
  style.id = "candy-catch-style";
  style.textContent = HUD_CSS;
  document.head.appendChild(style);

  const hud = document.createElement("div");
  hud.className = "cc-hud";
  hud.setAttribute("aria-label", "Candy Catch game");
  hud.innerHTML =
    `<span>🍬 <b class="cc-score">0</b></span>` +
    `<span class="cc-timer">0s</span>` +
    `<span class="cc-best">Best 0</span>` +
    `<span class="cc-quest">Visited 0/${core.total}</span>` +
    `<button type="button" class="cc-start">Start Candy Catch</button>`;
  (domElement.parentElement || document.body).appendChild(hud);
  const scoreEl = hud.querySelector(".cc-score");
  const timerEl = hud.querySelector(".cc-timer");
  const bestEl = hud.querySelector(".cc-best");
  const questEl = hud.querySelector(".cc-quest");
  const startBtn = hud.querySelector(".cc-start");

  /* Gumdrop meshes (shared geometry, per-candy material tint by index) */
  const group = new THREE.Group();
  group.name = "candy-catch";
  scene.add(group);
  const geometry = new THREE.CylinderGeometry(0.12, 0.55, 1.0, 10);
  const materials = GUMDROP_COLORS.map((c) => new THREE.MeshStandardMaterial({
    color: c, roughness: 0.35, metalness: 0, emissive: c, emissiveIntensity: 0.18,
  }));
  const meshes = new Map(); // candy id -> mesh

  function addMesh(candy) {
    if (meshes.has(candy.id)) return;
    const mesh = new THREE.Mesh(geometry, materials[(candy.id - 1) % materials.length]);
    mesh.position.set(candy.x, START_Y, candy.z);
    mesh.scale.setScalar(1.6);
    mesh.castShadow = true;
    mesh.userData.candyId = candy.id;
    group.add(mesh);
    meshes.set(candy.id, mesh);
  }

  function removeMesh(id) {
    const mesh = meshes.get(id);
    if (!mesh) return;
    group.remove(mesh);
    meshes.delete(id);
  }

  function removeStaleMeshes() {
    const live = new Set(core.getCandies().map((c) => c.id));
    for (const id of [...meshes.keys()]) if (!live.has(id)) removeMesh(id);
  }

  function ringBell() {
    if (!audio || typeof audio.bell !== "function") return;
    try {
      // VillageAudio.bell(when, freq, velocity); simple doubles take (freq, volume).
      if (audio.ctx) audio.bell(audio.ctx.currentTime, 1174.66, 0.8);
      else audio.bell(1174.66, 0.8);
    } catch { /* audio must never break collection */ }
  }

  let lastRemainingMs = 0;

  function refreshHud(remainingMs) {
    if (Number.isFinite(remainingMs)) lastRemainingMs = remainingMs;
    remainingMs = lastRemainingMs;
    scoreEl.textContent = String(core.score);
    bestEl.textContent = `Best ${core.best}`;
    const q = core.getQuest();
    questEl.textContent = `Visited ${q.visited.length}/${q.total}`;
    if (core.state === "running") {
      timerEl.textContent = `${Math.ceil((remainingMs ?? 0) / 1000)}s`;
      startBtn.textContent = "Candy Catch…";
      startBtn.disabled = true;
    } else if (core.state === "finished") {
      timerEl.textContent = "Done!";
      startBtn.textContent = "Play again";
      startBtn.disabled = false;
    } else {
      timerEl.textContent = `${Math.ceil((options.durationMs || DEFAULT_DURATION_MS) / 1000)}s`;
      startBtn.textContent = "Start Candy Catch";
      startBtn.disabled = false;
    }
  }

  let rafId = null;
  let destroyed = false;

  function update(nowMs) {
    const now = Number.isFinite(nowMs) ? nowMs : performance.now();
    if (core.state === "idle") { refreshHud(null); return null; }
    const res = core.tick(now);
    for (const candy of res.spawned) addMesh(candy);
    for (const id of res.expired) removeMesh(id);
    removeStaleMeshes();
    for (const candy of core.getCandies()) {
      const mesh = meshes.get(candy.id);
      if (!mesh) { addMesh(candy); continue; }
      const life = Math.max(1, candy.expiresAt - candy.spawnedAt);
      const p = Math.min(1, Math.max(0, (now - candy.spawnedAt) / life));
      mesh.position.y = START_Y + (LAND_Y - START_Y) * p;
      mesh.rotation.y += 0.03;
    }
    refreshHud(res.remainingMs);
    return res;
  }

  function loop() {
    if (destroyed) return;
    update(performance.now());
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);

  function start(nowMs) {
    const now = Number.isFinite(nowMs) ? nowMs : performance.now();
    for (const id of [...meshes.keys()]) removeMesh(id);
    const res = core.start(now);
    lastRemainingMs = res.remainingMs;
    refreshHud(null);
    update(now);
    return res;
  }
  startBtn.addEventListener("click", () => start());

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function onPointerDown(ev) {
    if (core.state !== "running") return;
    const now = performance.now();
    update(now);
    const rect = domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(group.children, false);
    if (!hits.length) return;
    let obj = hits[0].object;
    while (obj && obj.userData.candyId === undefined) obj = obj.parent;
    if (!obj) return;
    handleCollect(obj.userData.candyId, now);
  }
  domElement.addEventListener("pointerdown", onPointerDown);

  function handleCollect(id, nowMs) {
    const now = Number.isFinite(nowMs) ? nowMs : performance.now();
    const delta = core.collect(id, now);
    if (delta > 0) {
      removeMesh(id);
      ringBell();
      if (typeof onScore === "function") onScore(core.score, delta);
    } else {
      removeMesh(id); // expired/collected elsewhere: keep meshes in sync
    }
    refreshHud(null);
    return delta;
  }

  function handleSpawn(nowMs) {
    const now = Number.isFinite(nowMs) ? nowMs : performance.now();
    const candy = core.spawnCandy(now);
    if (candy) addMesh(candy);
    refreshHud(null);
    return candy;
  }

  function handleMarkVisited(id) {
    const quest = core.markVisited(id);
    refreshHud(null);
    if (typeof onQuest === "function") onQuest(quest);
    return quest;
  }

  function destroy() {
    destroyed = true;
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
    domElement.removeEventListener("pointerdown", onPointerDown);
    for (const id of [...meshes.keys()]) removeMesh(id);
    if (group.parent) group.parent.remove(group);
    geometry.dispose();
    for (const m of materials) m.dispose();
    hud.remove();
    style.remove();
  }

  refreshHud(null);

  return {
    core,
    update,
    start,
    collect: handleCollect,
    spawnCandy: handleSpawn,
    markVisited: handleMarkVisited,
    destroy,
  };
}
