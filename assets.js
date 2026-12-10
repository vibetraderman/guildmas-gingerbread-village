import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const tmpM = new THREE.Matrix4();

export function canvasTexture(size, draw, repeat = 1, renderer = null) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = renderer ? Math.min(4, renderer.capabilities.getMaxAnisotropy()) : 1;
  return tex;
}

const doughTex = canvasTexture(256, (ctx, s) => {
  ctx.fillStyle = "#a86a3f";
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 900; i++) {
    const a = 0.06 + Math.random() * 0.16;
    ctx.fillStyle = Math.random() > 0.45 ? `rgba(70,38,18,${a})` : `rgba(226,178,120,${a})`;
    ctx.beginPath();
    ctx.arc(Math.random() * s, Math.random() * s, Math.random() * 2.2 + 0.4, 0, Math.PI * 2);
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

export const snowTex = canvasTexture(256, (ctx, s) => {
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

export const M = {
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
  gold: new THREE.MeshStandardMaterial({
    color: 0xf0c35c, roughness: 0.3, metalness: 0.45, emissive: 0x3a2500, emissiveIntensity: 0.5
  }),
  chocolate: new THREE.MeshStandardMaterial({ color: 0x4a2c1c, roughness: 0.75 }),
  giftRed: new THREE.MeshStandardMaterial({ color: 0xb8342f, roughness: 0.6 }),
  giftGreen: new THREE.MeshStandardMaterial({ color: 0x2c6b4c, roughness: 0.6 }),
  giftBlue: new THREE.MeshStandardMaterial({ color: 0x35507f, roughness: 0.6 }),
  rock: new THREE.MeshStandardMaterial({ color: 0x4a5568, roughness: 0.95, flatShading: true })
};

export const gumdropMats = [0xe25555, 0x3f9e63, 0xf0c24a, 0x6d5bd0, 0xef8fb4].map(
  (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.3 })
);

export const vertexMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });

export function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

export function sphere(r, mat, x = 0, y = 0, z = 0, seg = 16) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 4)), mat);
  m.position.set(x, y, z);
  return m;
}

export function gumdrop(x, y, z, s = 0.16) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(s, 10, 8),
    gumdropMats[Math.floor(Math.random() * gumdropMats.length)]
  );
  m.position.set(x, y, z);
  m.scale.y = 1.2;
  return m;
}

export function candyCane(height = 2.2, radius = 0.1) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 12), M.candy);
  shaft.position.y = height / 2;
  g.add(shaft);

  const hook = new THREE.Mesh(new THREE.TorusGeometry(height * 0.17, radius, 8, 18, Math.PI), M.candy);
  hook.position.y = height;
  g.add(hook);
  return g;
}

export function icingScallops(group, width, y, z, count = 8, r = 0.11) {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const s = sphere(r, M.icing, -width / 2 + t * width, y, z, 10);
    s.scale.y = 1.35;
    group.add(s);
  }
}

/** Merge every static mesh inside a group into one mesh per material. */
export function bake(group, keep = []) {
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
    geo.deleteAttribute("color");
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

/* ---------- vertex-coloured part assembly (used for NPCs) ---------- */

const color = new THREE.Color();

export function paint(geo, hex) {
  color.set(hex);
  const count = geo.attributes.position.count;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = color.r;
    arr[i * 3 + 1] = color.g;
    arr[i * 3 + 2] = color.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return geo;
}

/** parts: [{ geo, color, matrix? }] -> one vertex-coloured mesh */
export function partMesh(parts) {
  const geos = [];
  for (const p of parts) {
    let g = p.geo.clone();
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute("uv");
    if (p.matrix) g.applyMatrix4(p.matrix);
    paint(g, p.color);
    geos.push(g);
  }
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, vertexMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function at(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  return m;
}
