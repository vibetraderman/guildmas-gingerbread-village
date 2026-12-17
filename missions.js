/**
 * Hidden Stars + Carol Lamps for Gingerbread Village (docs/upgrade-design.md "Missions").
 *
 * Pure core `createMissionsCore` has no imports and no DOM/THREE access at
 * import time, so Node tests can import this module safely. `initMissions`
 * is browser glue with THREE injected by the caller.
 *
 * Core API:
 *   createMissionsCore({ totalStars = 8, melody, lampNotes } = {}) -> core
 *     melody:    note-name sequence, default the Jingle Bells opening
 *                ["E","E","E","E","E","E","E","G","C","D","E"] (11 notes).
 *                Numeric frequencies are also accepted.
 *     lampNotes: note bound to each lamp index (default LAMP_NOTES, 7 lamps:
 *                ["E","G","C","D","E","G","C"] — every melody pitch reachable).
 *   core.collectStar(id) -> { found: [...ids], total, complete }
 *     Re-collecting the same star (or null/undefined) is a no-op.
 *   core.pressLamp(index) -> { advanced, noteIndex, total, complete, freq, note }
 *     index is a lamp index (0..6) or a note name/frequency. Advances only
 *     when the pressed lamp's note equals melody[noteIndex]; a wrong lamp
 *     soft-resets noteIndex to 0. freq is always the pressed lamp's own
 *     note frequency, so a wrong note still sounds. Once complete, further
 *     presses are no-ops (advanced:false, noteIndex stays at total).
 *   core.getState() -> { stars: { found, foundCount, total, complete },
 *                        lamps: { noteIndex, total, complete } }
 *
 * Glue API:
 *   initMissions({ scene, THREE, camera, domElement, audio, onProgress,
 *                  core?, totalStars?, melody?, lampNotes? }) -> handle
 *     onProgress(state) fires on any state change (core.getState() shape).
 *     audio.bell(...) on collect/press if provided (adapts to both
 *       audio.bell(freq, volume) and VillageAudio.bell(when, freq, velocity));
 *       audio failures never throw.
 *   handle = { core, tryCollect(ev) -> bool handled, update(nowMs), destroy() }
 *     tryCollect(ev) raycasts a pointer event (stars first, then lamps);
 *     integration should call it before house picking. The module also
 *     listens for pointerdown itself; duplicate delivery of the same
 *     press (down + up forwarding) is de-duplicated.
 */

export const NOTE_FREQS = { C: 523.25, D: 587.33, E: 659.25, G: 783.99 };
export const MELODY = ["E", "E", "E", "E", "E", "E", "E", "G", "C", "D", "E"];
export const MELODY_NOTES = MELODY;
export const LAMP_NOTES = ["E", "G", "C", "D", "E", "G", "C"];
export const LAMP_COUNT = 7;
export const TOTAL_STARS = 8;

// Landmark spots, verified against village.js: centre tree at (0, 0.2)
// (existing treetop star at y 6.5, this one floats just above); bakery
// houseDef (-15, -9); tower model at (30, -18) h 12.5; helipad pad centre
// (-17, 24) r 3.4 — star sits beside the pad, never on it; bridge deck
// midpoint (65, -3, -35) offset 3.2 perpendicular + raised — never on the
// deck path; far-peak hut world ~(100.1, -72.4) on the mesa (mesa centre
// ~(104.3, -6.2, -69.2), hut local (-4.2, -3.2)) — star above its roof;
// waterfall rim west; NE camp camp(27, -27) (the other camp is (-13, -34)).
export const STAR_SPOTS = [
  { id: "centre-tree", pos: [0, 7.5, 0.2] },
  { id: "bakery", pos: [-15, 5, -9] },
  { id: "watchtower", pos: [30, 13, -18] },
  { id: "helipad", pos: [-12.5, 1.2, 21] },
  { id: "bridge", pos: [67, -1, -32.7] },
  { id: "far-peak", pos: [100.1, -2.5, -72.4] },
  { id: "waterfall", pos: [-38, 3, 10] },
  { id: "campsite", pos: [27, 2.2, -27] },
];

function freqOf(note) {
  if (typeof note === "number" && Number.isFinite(note)) return note;
  if (typeof note === "string" && Object.prototype.hasOwnProperty.call(NOTE_FREQS, note)) {
    return NOTE_FREQS[note];
  }
  return null;
}

export function createMissionsCore(options = {}) {
  const totalStars = Number.isFinite(options.totalStars) && options.totalStars > 0
    ? Math.floor(options.totalStars) : TOTAL_STARS;
  const melody = Array.isArray(options.melody) && options.melody.length
    ? [...options.melody] : [...MELODY];
  const lampNotes = Array.isArray(options.lampNotes) && options.lampNotes.length
    ? [...options.lampNotes] : [...LAMP_NOTES];

  const found = [];
  const foundSet = new Set();
  let noteIndex = 0;

  const starsComplete = () => found.length >= totalStars;
  const lampsComplete = () => noteIndex >= melody.length;

  function collectStar(id) {
    if (id !== null && id !== undefined && !foundSet.has(id) && !starsComplete()) {
      foundSet.add(id);
      found.push(id);
    }
    return { found: [...found], total: totalStars, complete: starsComplete() };
  }

  function resolveLamp(index) {
    // A note name or raw frequency identifies the pressed note directly.
    if (typeof index === "string" && freqOf(index) !== null) return index;
    if (typeof index === "number" && !Number.isInteger(index) && freqOf(index) !== null) return index;
    if (Number.isInteger(index) && index >= 0 && index < lampNotes.length) return lampNotes[index];
    return undefined;
  }

  function notesEqual(a, b) {
    if (a === b) return true;
    const fa = freqOf(a);
    const fb = freqOf(b);
    return fa !== null && fb !== null && fa === fb;
  }

  function pressLamp(index) {
    const note = resolveLamp(index);
    const freq = freqOf(note);
    if (lampsComplete()) {
      return { advanced: false, noteIndex, total: melody.length, complete: true, freq, note };
    }
    if (note !== undefined && notesEqual(note, melody[noteIndex])) {
      noteIndex += 1;
      return { advanced: true, noteIndex, total: melody.length, complete: lampsComplete(), freq, note };
    }
    // Wrong lamp (or unknown index): keep progress, just do not advance.
    return { advanced: false, noteIndex, total: melody.length, complete: false, freq, note };
  }

  function getState() {
    return {
      stars: { found: [...found], foundCount: found.length, total: totalStars, complete: starsComplete() },
      lamps: {
        noteIndex,
        total: melody.length,
        complete: lampsComplete(),
        next: lampsComplete() ? null : melody[noteIndex],
      },
    };
  }

  return { collectStar, pressLamp, getState };
}

/* ---------------- browser glue ---------------- */

const LAMP_RING_RADIUS = 10;
const STAR_BELL_FREQ = 1174.66;
const POP_MS = 300;

const HUD_CSS = `
.missions-hud{position:fixed;right:16px;bottom:16px;z-index:5;pointer-events:none;
 padding:8px 14px;border-radius:999px;color:#fdf3e3;background:rgba(24,14,10,.82);
 border:1px solid rgba(253,243,227,.18);backdrop-filter:blur(10px);
 font:600 14px/1.4 system-ui,sans-serif;white-space:nowrap}
@media(max-width:520px){.missions-hud{right:10px;bottom:10px;font-size:12px;padding:6px 10px}}
`;

/* Radial gradient sprite texture, used for the star halo and lamp glow. */
function radialTexture(THREE) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* Note letter drawn on a canvas so every lamp says which pitch it plays. */
function noteTexture(THREE, letter) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, size, size);
  ctx.font = "700 76px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 10;
  ctx.strokeStyle = "rgba(24,14,10,0.85)";
  ctx.strokeText(letter, size / 2, size / 2 + 4);
  ctx.fillStyle = "#ffe9b0";
  ctx.fillText(letter, size / 2, size / 2 + 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* Ring outline texture for the lamp pulse and star pickup burst. */
function ringTexture(THREE) {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.strokeStyle = "rgba(255,255,255,1)";
  ctx.lineWidth = 7;
  ctx.shadowColor = "rgba(255,255,255,.9)";
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 14, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function initMissions(options = {}) {
  const { scene, THREE, camera, domElement, audio, onProgress } = options;
  const showHud = options.hud !== false;
  const core = options.core || createMissionsCore({
    totalStars: options.totalStars,
    melody: options.melody,
    lampNotes: options.lampNotes,
  });

  if (!scene || !THREE || !camera || !domElement || typeof document === "undefined") {
    return { core, tryCollect: () => false, hoverTest: () => false, update: () => {}, destroy: () => {} };
  }

  /* HUD pill (module-owned DOM + injected style); the stamp book supersedes it. */
  let style = null;
  let hud = null;
  if (showHud) {
    style = document.createElement("style");
    style.id = "missions-style";
    style.textContent = HUD_CSS;
    document.head.appendChild(style);

    hud = document.createElement("div");
    hud.className = "missions-hud";
    hud.setAttribute("aria-label", "Hidden Stars and Carol Lamps progress");
    hud.textContent = "";
    (domElement.parentElement || document.body).appendChild(hud);
  }

  const group = new THREE.Group();
  group.name = "missions";
  scene.add(group);

  /* Hidden stars */
  const starGeo = new THREE.OctahedronGeometry(0.45);
  const hitGeo = new THREE.SphereGeometry(1.7, 8, 6);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const glowTex = radialTexture(THREE);
  const ringTex = ringTexture(THREE);
  const sparks = []; // { sprite, vx, vy, vz, born, life }
  const rings = [];  // { sprite, born, life, from, to }
  const starMeshes = []; // { mesh, hit, id, baseY, phase, collected }
  for (const [i, spot] of STAR_SPOTS.entries()) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffc94d, emissive: 0xffaa00, emissiveIntensity: 0.9,
      metalness: 0.6, roughness: 0.3,
    });
    const mesh = new THREE.Mesh(starGeo, mat);
    mesh.position.set(spot.pos[0], spot.pos[1], spot.pos[2]);
    mesh.castShadow = true;
    mesh.userData = { kind: "star", starId: spot.id };
    group.add(mesh);

    /* Soft halo so the star reads at village distance. */
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xffcc66, transparent: true, opacity: 0.75,
      depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    glow.scale.setScalar(2.6);
    glow.position.copy(mesh.position);
    group.add(glow);

    /* Forgiving hit area: the visible gem is only 0.9 units across. */
    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.position.copy(mesh.position);
    hit.userData = { kind: "star-hit", starId: spot.id };
    group.add(hit);

    starMeshes.push({ mesh, glow, hit, id: spot.id, baseY: spot.pos[1], phase: i * 1.37, collected: false });
  }

  /* Carol lamps: 7 orbs on posts in a ring around the plaza */
  const lampNotes = Array.isArray(options.lampNotes) && options.lampNotes.length
    ? options.lampNotes : LAMP_NOTES;
  const postGeo = new THREE.CylinderGeometry(0.07, 0.09, 1.7, 8);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x4a3428, roughness: 0.9 });
  const orbGeo = new THREE.SphereGeometry(0.26, 14, 10);
  const lampHitGeo = new THREE.SphereGeometry(0.95, 8, 6);
  const lampHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const lampMeshes = []; // { orb, hit, mat, index, litUntil }
  for (let i = 0; i < LAMP_COUNT; i++) {
    const a = (i / LAMP_COUNT) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * LAMP_RING_RADIUS;
    const z = Math.sin(a) * LAMP_RING_RADIUS;
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(x, 0.85, z);
    group.add(post);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffe9b0, emissive: 0xffc46b, emissiveIntensity: 0.55, roughness: 0.4,
    });
    const orb = new THREE.Mesh(orbGeo, mat);
    orb.position.set(x, 1.95, z);
    orb.userData = { kind: "lamp", lampIndex: i };
    group.add(orb);

    /* Note letter above the lamp: which pitch this lamp plays. */
    const note = lampNotes[i % lampNotes.length];
    const label = new THREE.Sprite(new THREE.SpriteMaterial({
      map: noteTexture(THREE, note), transparent: true, depthWrite: false,
    }));
    label.scale.setScalar(0.95);
    label.position.set(x, 2.7, z);
    group.add(label);

    /* Forgiving hit area for tapping the small orb. */
    const hit = new THREE.Mesh(lampHitGeo, lampHitMat);
    hit.position.copy(orb.position);
    hit.userData = { kind: "lamp", lampIndex: i };
    group.add(hit);

    lampMeshes.push({ orb, hit, label, mat, index: i, litUntil: 0 });
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const popping = []; // { rec, startedAt }
  let destroyed = false;

  function ensureAudio() {
    if (!audio) return;
    try {
      if (!audio.ctx && typeof audio.unlock === "function") audio.unlock();
    } catch { /* audio must never break collection */ }
  }

  function ringBell(freq, velocity = 0.8) {
    ensureAudio();
    if (!audio || typeof audio.bell !== "function" || !freq) return;
    try {
      // VillageAudio.bell(when, freq, velocity); simple doubles take (freq, volume).
      if (audio.ctx) audio.bell(audio.ctx.currentTime, freq, velocity);
      else audio.bell(freq, velocity);
    } catch { /* audio must never break collection */ }
  }

  function sfx(name) {
    ensureAudio();
    if (!audio || typeof audio.sfx !== "function") return false;
    try {
      if (!audio.ctx) return false;
      audio.sfx(name);
      return true;
    } catch { return false; }
  }

  function playNote(freq, velocity = 1) {
    ensureAudio();
    if (!audio || typeof audio.note !== "function" || !audio.ctx || !freq) return false;
    try {
      audio.note(freq, velocity);
      return true;
    } catch { return false; }
  }

  /* Play the full Jingle Bells tune after the player completes the lamps. */
  function playCarolCelebration() {
    ensureAudio();
    if (!audio || !audio.ctx || typeof audio.playCarol !== "function") return;
    try {
      const start = audio.ctx.currentTime + 1.15;
      const length = audio.playCarol(start, 10.0);
      if (Number.isFinite(length)) audio.nextCarol = start + length + 8;
    } catch { /* celebration must never break the game */ }
  }

  function spawnRing(pos, color, from = 0.6, to = 4.2, life = 520) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: ringTex, color, transparent: true, opacity: 0.95,
      depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    sprite.position.copy(pos);
    sprite.scale.setScalar(from);
    group.add(sprite);
    rings.push({ sprite, born: performance.now(), life, from, to });
  }

  function spawnSparks(pos, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, color, transparent: true, opacity: 1,
        depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      const size = 0.5 + Math.random() * 0.55;
      sprite.position.copy(pos);
      sprite.scale.setScalar(size);
      group.add(sprite);
      const a = Math.random() * Math.PI * 2;
      const up = 0.5 + Math.random() * 1.9;
      const spread = 0.9 + Math.random() * 1.7;
      sparks.push({
        sprite,
        ox: pos.x, oy: pos.y, oz: pos.z,
        vx: Math.cos(a) * spread,
        vy: up,
        vz: Math.sin(a) * spread,
        size,
        born: performance.now(),
        life: 620 + Math.random() * 300,
      });
    }
  }

  function refreshHud() {
    if (!hud) return;
    const s = core.getState();
    hud.textContent = `\u2B50 ${s.stars.foundCount}/${s.stars.total} \u00B7 \uD83D\uDD14 ${s.lamps.noteIndex}/${s.lamps.total}`;
  }

  function notify() {
    refreshHud();
    if (typeof onProgress === "function") {
      try { onProgress(core.getState()); } catch { /* listener must not break picking */ }
    }
  }

  function lightLamp(index, now) {
    for (const rec of lampMeshes) {
      if (rec.index === index) {
        rec.mat.emissiveIntensity = 2.4;
        rec.orb.scale.setScalar(1.3);
        rec.litUntil = now + 1200;
      }
    }
  }

  function dimLamps() {
    const complete = core.getState().lamps.complete;
    for (const rec of lampMeshes) {
      rec.mat.emissiveIntensity = complete ? 2.0 : 0.55;
      rec.orb.scale.setScalar(1);
      rec.litUntil = 0;
    }
  }

  function handleStar(rec, now) {
    const before = core.getState().stars.foundCount;
    rec.collected = true;
    rec.hit.visible = false;
    const pos = rec.mesh.position.clone();
    popping.push({ rec, startedAt: now });
    spawnSparks(pos, 0xffd166, 16);
    spawnRing(pos, 0xffd166, 0.6, 6.4, 640);
    const res = core.collectStar(rec.id);
    if (!sfx("star")) ringBell(STAR_BELL_FREQ, 0.9);
    if (res.found.length !== before) notify();
    return res;
  }

  function handleLamp(index, now) {
    const before = core.getState().lamps.noteIndex;
    const res = core.pressLamp(index);
    const orbPos = lampMeshes[index].orb.position.clone();
    if (res.advanced) {
      if (!playNote(res.freq, 1)) ringBell(res.freq, 0.9);
      sfx("sparkle");
      lightLamp(index, now);
      spawnRing(orbPos, res.complete ? 0x8fd6ff : 0xffe9b0, 0.4, res.complete ? 5.2 : 3.4, res.complete ? 650 : 480);
      if (res.complete) {
        spawnSparks(orbPos, 0x8fd6ff, 14);
        dimLamps();
        playCarolCelebration();
      }
    } else if (!sfx("miss")) {
      ringBell(res.freq, 0.5);
    }
    if (res.advanced || res.noteIndex !== before) notify();
    return res;
  }

  // De-dupe: our pointerdown listener plus an integrator forwarding the
  // same press to tryCollect (e.g. on pointerup) must only count once.
  let lastListenerHit = null; // { x, y, key, stamp }

  function tryCollect(ev, fromListener = false) {
    if (destroyed || !ev || !Number.isFinite(ev.clientX) || !Number.isFinite(ev.clientY)) return false;
    const now = Number.isFinite(ev.timeStamp) ? ev.timeStamp : performance.now();
    const rect = domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    // Stars first, then lamps.
    const starRecs = starMeshes.filter((r) => !r.collected);
    const starHits = raycaster.intersectObjects(starRecs.map((r) => r.hit), false);
    let handledKey = null;
    if (starHits.length) {
      const rec = starRecs.find((r) => r.hit === starHits[0].object);
      if (rec) { handledKey = `star:${rec.id}`; handleStar(rec, now); }
    } else {
      const lampHits = raycaster.intersectObjects(lampMeshes.map((r) => r.hit), false);
      if (lampHits.length) {
        const index = lampHits[0].object.userData.lampIndex;
        if (Number.isInteger(index) && index >= 0 && index < lampMeshes.length) {
          handledKey = `lamp:${index}`;
          handleLamp(index, now);
        }
      }
    }
    if (!handledKey) return false;
    if (fromListener) {
      lastListenerHit = { x: ev.clientX, y: ev.clientY, stamp: now, event: ev };
    }
    return true;
  }

  function tryCollectDeduped(ev) {
    // Pre-check: a non-pointerdown (or redelivered) event at the same spot
    // shortly after our pointerdown handling is the same press.
    if (ev && lastListenerHit && Number.isFinite(ev.clientX)) {
      const sameEvent = ev === lastListenerHit.event;
      const sameSpot = ev.clientX === lastListenerHit.x && ev.clientY === lastListenerHit.y;
      const stamp = Number.isFinite(ev.timeStamp) ? ev.timeStamp : performance.now();
      const forwarded = ev.type && ev.type !== "pointerdown";
      if (sameEvent || (sameSpot && forwarded && stamp - lastListenerHit.stamp >= 0 && stamp - lastListenerHit.stamp < 750)) {
        return true; // already handled by the pointerdown listener
      }
    }
    return tryCollect(ev, false);
  }

  function onPointerDown(ev) {
    tryCollect(ev, true);
  }
  domElement.addEventListener("pointerdown", onPointerDown);

  /* Raycast a pointer event at the current scene state, without side effects. */
  function castAt(ev) {
    if (destroyed || !ev || !Number.isFinite(ev.clientX) || !Number.isFinite(ev.clientY)) return null;
    const rect = domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const starRecs = starMeshes.filter((r) => !r.collected);
    const starHits = raycaster.intersectObjects(starRecs.map((r) => r.hit), false);
    if (starHits.length) {
      const rec = starRecs.find((r) => r.hit === starHits[0].object);
      if (rec) return { type: "star", rec };
    }
    const lampHits = raycaster.intersectObjects(lampMeshes.map((r) => r.hit), false);
    if (lampHits.length) {
      const index = lampHits[0].object.userData.lampIndex;
      if (Number.isInteger(index) && index >= 0 && index < lampMeshes.length) return { type: "lamp", index };
    }
    return null;
  }

  /* True when the pointer is over a collectable star or a carol lamp. */
  function hoverTest(ev) {
    return castAt(ev) !== null;
  }

  function update(nowMs) {
    const now = Number.isFinite(nowMs) ? nowMs : performance.now();
    const real = performance.now();
    const t = now / 1000;
    for (const rec of starMeshes) {
      if (rec.collected) continue;
      rec.mesh.rotation.y = t * 1.2 + rec.phase;
      const y = rec.baseY + Math.sin(t * 1.6 + rec.phase) * 0.22;
      rec.mesh.position.y = y;
      rec.hit.position.y = y;
      rec.glow.position.y = y;
      rec.glow.material.opacity = 0.55 + Math.sin(t * 2.4 + rec.phase) * 0.2;
    }
    for (let i = popping.length - 1; i >= 0; i--) {
      const { rec, startedAt } = popping[i];
      const p = (now - startedAt) / POP_MS;
      if (p >= 1) {
        group.remove(rec.mesh);
        group.remove(rec.glow);
        group.remove(rec.hit);
        rec.glow.material.dispose();
        popping.splice(i, 1);
      } else {
        rec.mesh.scale.setScalar(1 + Math.sin(Math.max(0, p) * Math.PI) * 0.9);
        rec.mesh.rotation.y += 0.35;
        rec.glow.scale.setScalar(2.6 * (1 + p * 1.6));
        rec.glow.material.opacity = 0.7 * (1 - p);
      }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      const sec = (real - s.born) / 1000;
      const p = (real - s.born) / s.life;
      if (p >= 1) {
        group.remove(s.sprite);
        s.sprite.material.dispose();
        sparks.splice(i, 1);
        continue;
      }
      s.sprite.position.set(
        s.ox + s.vx * sec,
        s.oy + s.vy * sec - 2.4 * sec * sec,
        s.oz + s.vz * sec
      );
      s.sprite.material.opacity = 1 - p;
      s.sprite.scale.setScalar(s.size * (1 - p * 0.6));
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      const p = (real - r.born) / r.life;
      if (p >= 1) {
        group.remove(r.sprite);
        r.sprite.material.dispose();
        rings.splice(i, 1);
        continue;
      }
      r.sprite.scale.setScalar(r.from + (r.to - r.from) * p);
      r.sprite.material.opacity = 0.95 * (1 - p);
    }
    const complete = core.getState().lamps.complete;
    for (const rec of lampMeshes) {
      if (!complete && rec.litUntil && now > rec.litUntil) {
        rec.mat.emissiveIntensity = 0.55;
        rec.orb.scale.setScalar(1);
        rec.litUntil = 0;
      }
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    domElement.removeEventListener("pointerdown", onPointerDown);
    if (group.parent) group.parent.remove(group);
    starGeo.dispose();
    hitGeo.dispose();
    hitMat.dispose();
    lampHitGeo.dispose();
    lampHitMat.dispose();
    glowTex.dispose();
    ringTex.dispose();
    for (const s of sparks) { group.remove(s.sprite); s.sprite.material.dispose(); }
    sparks.length = 0;
    for (const r of rings) { group.remove(r.sprite); r.sprite.material.dispose(); }
    rings.length = 0;
    for (const rec of starMeshes) rec.mesh.material.dispose();
    postGeo.dispose();
    postMat.dispose();
    orbGeo.dispose();
    for (const rec of lampMeshes) {
      rec.mat.dispose();
      if (rec.label) {
        rec.label.material.map?.dispose();
        rec.label.material.dispose();
      }
    }
    if (hud) hud.remove();
    if (style) style.remove();
  }

  refreshHud();

  return { core, tryCollect: tryCollectDeduped, hoverTest, update, destroy };
}
