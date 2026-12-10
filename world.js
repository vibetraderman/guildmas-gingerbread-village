import * as THREE from "three";
import { M, canvasTexture, bake, box } from "./assets.js";

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Height of the mountain terrain at a world position. Plateau is flat at y=0. */
export function heightAt(x, z) {
  const r = Math.hypot(x, z * 0.95);
  const plateau = Math.sin(x * 0.4) * 0.045 + Math.cos(z * 0.35) * 0.045;
  const valley =
    -9
    - smoothstep(15, 32, r) * 6
    + Math.sin(x * 0.11) * 1.1
    + Math.cos(z * 0.09) * 0.9
    + Math.sin((x + z) * 0.06) * 1.4;
  const rim = smoothstep(12.5, 15.0, r);
  let h = plateau * (1 - rim) + valley * rim;

  const ridge = smoothstep(34, 72, r);
  h += ridge * (11 + 9 * Math.sin(x * 0.075 + 1.1) * Math.cos(z * 0.055 - 0.4));
  return h;
}

function makeSky(scene) {
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 256;
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#03060f");
  grad.addColorStop(0.34, "#081226");
  grad.addColorStop(0.58, "#152647");
  grad.addColorStop(0.78, "#2b4670");
  grad.addColorStop(1, "#4d6389");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 8, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  scene.background = tex;

  const count = 1100;
  const pos = new Float32Array(count * 3);
  const phase = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const r = 110 + Math.random() * 80;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * 0.5 * Math.PI;
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos[i * 3 + 1] = r * Math.cos(phi) * 0.95 + 6;
    pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    phase[i] = Math.random() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPixel: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float uTime;
      uniform float uPixel;
      attribute float aPhase;
      varying float vTwinkle;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (1.6 + 1.6 * fract(aPhase * 3.7)) * uPixel;
        vTwinkle = 0.45 + 0.55 * abs(sin(uTime * 0.8 + aPhase));
      }
    `,
    fragmentShader: `
      varying float vTwinkle;
      void main() {
        vec2 d = gl_PointCoord - vec2(0.5);
        float r = length(d);
        if (r > 0.5) discard;
        gl_FragColor = vec4(0.86, 0.92, 1.0, smoothstep(0.5, 0.0, r) * vTwinkle * 0.9);
      }
    `
  });
  const stars = new THREE.Points(geo, mat);
  stars.frustumCulled = false;
  scene.add(stars);
  return { stars, mat };
}

function makeMoon(scene) {
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xf6f8ff })
  );
  moon.position.set(-46, 34, -78);
  scene.add(moon);

  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(5.6, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xb8ccff, transparent: true, opacity: 0.12, depthWrite: false })
  );
  halo.position.copy(moon.position);
  scene.add(halo);
}

function makeAurora(scene) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float band = sin(vUv.x * 7.0 + uTime * 0.25) * 0.5 + 0.5;
        float band2 = sin(vUv.x * 3.1 - uTime * 0.17 + 1.7) * 0.5 + 0.5;
        float curtain = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
        float a = curtain * (0.22 + 0.35 * band * band2);
        vec3 col = mix(vec3(0.25, 0.85, 0.6), vec3(0.35, 0.55, 0.95), band);
        gl_FragColor = vec4(col, a * 0.5);
      }
    `
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(160, 46), mat);
  plane.position.set(-10, 44, -95);
  scene.add(plane);
  return mat;
}

function makeTerrain(scene) {
  const geo = new THREE.PlaneGeometry(190, 190, 170, 170);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  }
  geo.computeVertexNormals();

  const colors = new Float32Array(pos.count * 3);
  const snowC = new THREE.Color(0xdfe9f8);
  const rockC = new THREE.Color(0x39414f);
  const mix = new THREE.Color();
  const normal = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const t = smoothstep(0.42, 0.82, normal.getY(i));
    mix.copy(rockC).lerp(snowC, t);
    colors[i * 3] = mix.r;
    colors[i * 3 + 1] = mix.g;
    colors[i * 3 + 2] = mix.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 })
  );
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

/* ---------- water ---------- */

function waterMaterial(renderer, opts = {}) {
  const { speed = 0.35, tint = 0x6fa8c9, foam = 1, vertical = false } = opts;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTint: { value: new THREE.Color(tint) },
      uSpeed: { value: speed },
      uFoam: { value: foam },
      uVertical: { value: vertical ? 1 : 0 }
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uTint;
      uniform float uSpeed;
      uniform float uFoam;
      uniform float uVertical;
      varying vec2 vUv;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }

      void main() {
        vec2 uv = vUv;
        if (uVertical < 0.5) uv.y *= 0.35;
        float t = uTime * uSpeed;
        float n = noise(vec2(uv.x * 6.0, uv.y * 14.0 + t * 4.0));
        float streak = smoothstep(0.55, 0.95, n);
        vec3 col = uTint * (0.55 + 0.45 * n);
        col = mix(col, vec3(0.92, 0.97, 1.0), streak * 0.55 * uFoam);
        float edge = smoothstep(0.0, 0.12, uv.x) * smoothstep(1.0, 0.88, uv.x);
        float alpha = (0.55 + 0.4 * streak) * edge;
        if (uVertical > 0.5) {
          alpha *= smoothstep(0.0, 0.1, uv.y) * smoothstep(1.0, 0.86, uv.y);
        }
        gl_FragColor = vec4(col, alpha * 0.92);
      }
    `
  });
}

function ribbonGeometry(points, width, renderer) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 120;
  const pos = [];
  const uv = [];
  const idx = [];
  const up = new THREE.Vector3(0, 1, 0);
  const tan = new THREE.Vector3();
  const side = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPointAt(t);
    curve.getTangentAt(t, tan);
    side.crossVectors(tan, up).normalize();
    const w = width * (0.7 + 0.3 * Math.sin(t * Math.PI));
    for (const s of [-1, 1]) {
      pos.push(p.x + side.x * w * s * 0.5, p.y, p.z + side.z * w * s * 0.5);
      uv.push(s === -1 ? 0 : 1, t * 14);
    }
    if (i < segs) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function makeWater(scene, renderer) {
  const materials = [];

  // waterfall: pours off the western rim, visible from the approach
  const wfMat = waterMaterial(renderer, { speed: 1.15, tint: 0x8fc4dd, foam: 1.4, vertical: true });
  const wfGeo = new THREE.PlaneGeometry(3.2, 10.2, 1, 1);
  const waterfall = new THREE.Mesh(wfGeo, wfMat);
  waterfall.position.set(-13.0, -4.4, 3.2);
  waterfall.rotation.y = 0.38;
  waterfall.rotation.x = 0.05;
  scene.add(waterfall);
  materials.push(wfMat);

  // stream: from the pool at the base, along the terrace and toward the viewer
  const pts = [];
  const path = [
    [-13.0, 3.6], [-9.6, 6.2], [-5.0, 9.0], [0.5, 11.6],
    [7.0, 13.8], [14.0, 15.4], [22.0, 16.2], [30.0, 16.6]
  ];
  for (const [x, z] of path) pts.push(new THREE.Vector3(x, heightAt(x, z) + 0.3, z));
  const streamMat = waterMaterial(renderer, { speed: 0.5, tint: 0x74a9c8, foam: 0.9 });
  const stream = new THREE.Mesh(ribbonGeometry(pts, 3.6, renderer), streamMat);
  scene.add(stream);
  materials.push(streamMat);

  // pool at the base of the fall
  const poolMat = waterMaterial(renderer, { speed: 0.25, tint: 0x74a9c8, foam: 0.6 });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(3.4, 28), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(-13.0, heightAt(-13.0, 3.6) + 0.35, 3.6);
  scene.add(pool);
  materials.push(poolMat);

  // frozen pond on the plateau (skating)
  const iceMat = new THREE.MeshStandardMaterial({
    color: 0x9fc6e0, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85
  });
  const pond = new THREE.Mesh(new THREE.CircleGeometry(2.1, 30), iceMat);
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(-6.2, 0.03, 7.2);
  scene.add(pond);

  // rock lip under the fall
  const lip = new THREE.Group();
  lip.add(box(4.8, 1.2, 2.4, M.rock, -12.6, -0.7, 3.2));
  lip.add(box(2.6, 0.9, 1.5, M.rock, -11.2, -1.0, 1.4));
  lip.add(box(2.4, 0.8, 1.3, M.rock, -11.4, -1.1, 5.0));
  scene.add(lip);
  bake(lip);

  // mist at the base and along the fall
  const mistTex = canvasTexture(96, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(235,244,255,0.55)");
    g.addColorStop(0.5, "rgba(210,228,245,0.22)");
    g.addColorStop(1, "rgba(200,220,240,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });

  const mists = [];
  for (let i = 0; i < 10; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: mistTex, transparent: true, depthWrite: false, opacity: 0.3
    }));
    const baseY = heightAt(-13.0, 3.6) + 0.6;
    sp.position.set(-13.0 + (Math.random() - 0.5) * 4.6, baseY + Math.random() * 2.5, 3.6 + (Math.random() - 0.5) * 2);
    sp.scale.setScalar(3 + Math.random() * 3);
    sp.userData = { baseY, offset: Math.random() };
    scene.add(sp);
    mists.push(sp);
  }

  return { materials, mists, waterfall };
}

function makeClouds(scene) {
  const tex = canvasTexture(128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(214,226,246,0.5)");
    g.addColorStop(0.55, "rgba(190,208,236,0.22)");
    g.addColorStop(1, "rgba(180,200,230,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });

  const clouds = [];
  for (let i = 0; i < 16; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, transparent: true, depthWrite: false, opacity: 0.35
    }));
    const angle = Math.random() * Math.PI * 2;
    const radius = 26 + Math.random() * 50;
    sp.position.set(Math.cos(angle) * radius, -12 + Math.random() * 4, Math.sin(angle) * radius - 10);
    sp.scale.set(24 + Math.random() * 22, 10 + Math.random() * 8, 1);
    scene.add(sp);
    clouds.push(sp);
  }
  return clouds;
}

export function makeWorld(scene, renderer) {
  makeSky(scene);
  makeMoon(scene);
  const aurora = makeAurora(scene);
  const terrain = makeTerrain(scene);
  const water = makeWater(scene, renderer);
  const clouds = makeClouds(scene);

  return {
    heightAt,
    terrain,
    clouds,
    update(t) {
      aurora.uniforms.uTime.value = t;
      for (const m of water.materials) m.uniforms.uTime.value = t;
      for (let i = 0; i < water.mists.length; i++) {
        const sp = water.mists[i];
        const p = (t * 0.12 + sp.userData.offset) % 1;
        sp.position.y = sp.userData.baseY + p * 3.2;
        sp.material.opacity = 0.32 * (1 - p);
        sp.scale.setScalar(3 + p * 3.5);
      }
    }
  };
}
