import * as THREE from "three";
import { M, canvasTexture, bake, box } from "./assets.js";

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Stream centreline in world XZ, from the waterfall pool to the valley. */
export const STREAM_PATH = [
  [-41.2, 3.6], [-45.0, 7.5], [-49.0, 14.0], [-50.0, 23.0],
  [-46.0, 31.0], [-38.0, 38.0], [-28.0, 43.0], [-16.0, 46.0], [-4.0, 46.5]
];

let streamSamplesXZ = null;

function streamCurveSamples() {
  if (!streamSamplesXZ) {
    const curve = new THREE.CatmullRomCurve3(
      STREAM_PATH.map(([x, z]) => new THREE.Vector3(x, 0, z))
    );
    streamSamplesXZ = [];
    const n = 160;
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n);
      streamSamplesXZ.push([p.x, p.z]);
    }
  }
  return streamSamplesXZ;
}

function distanceToStream(x, z) {
  const samples = streamCurveSamples();
  let best = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const dx = x - samples[i][0];
    const dz = z - samples[i][1];
    const d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/** Height of the mountain terrain at a world position. Plateau is flat at y=0. */
export function heightAt(x, z) {
  const r = Math.hypot(x, z * 0.95);
  const plateau = Math.sin(x * 0.4) * 0.045 + Math.cos(z * 0.35) * 0.045;
  const valley =
    -9
    - smoothstep(44, 70, r) * 6
    + Math.sin(x * 0.11) * 1.1
    + Math.cos(z * 0.09) * 0.9
    + Math.sin((x + z) * 0.06) * 1.4;
  const rim = smoothstep(41, 46, r);
  let h = plateau * (1 - rim) + valley * rim;

  const ridge = smoothstep(74, 130, r);
  h += ridge * (11 + 9 * Math.sin(x * 0.075 + 1.1) * Math.cos(z * 0.055 - 0.4));

  // carve a channel so the stream sits in the ground instead of on top of it
  const d = distanceToStream(x, z);
  if (d < 4.6) {
    const depth = (1 - smoothstep(1.0, 5.2, d)) * 2.4;
    h -= depth * smoothstep(40, 43, r);
  }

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
    uniforms: { uTime: { value: 0 }, uIntensity: { value: 1.0 } },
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
      uniform float uIntensity;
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

        float drift = uTime * 0.06;

        // vertical curtains, several overlapping frequencies
        float c1 = sin(uv.x * 9.0 + drift * 3.0) * 0.5 + 0.5;
        float c2 = sin(uv.x * 4.3 - drift * 2.1 + 1.7) * 0.5 + 0.5;
        float c3 = sin(uv.x * 15.0 + drift * 1.4 + 0.6) * 0.5 + 0.5;
        float curtain = c1 * 0.55 + c2 * 0.3 + c3 * 0.15;

        // soft vertical rays
        float rays = noise(vec2(uv.x * 34.0, uTime * 0.12)) * 0.7
                   + noise(vec2(uv.x * 12.0, uTime * 0.05)) * 0.3;

        // band shape: brightest low, fading upward, soft edges
        float band = smoothstep(0.02, 0.32, uv.y) * smoothstep(1.0, 0.55, uv.y);
        float edge = smoothstep(0.0, 0.18, uv.x) * smoothstep(1.0, 0.82, uv.x);

        float a = band * edge * (0.18 + 0.62 * curtain * rays);
        vec3 green = vec3(0.16, 0.95, 0.62);
        vec3 teal = vec3(0.2, 0.75, 0.95);
        vec3 violet = vec3(0.55, 0.4, 0.95);
        vec3 col = mix(green, teal, smoothstep(0.3, 0.8, uv.y));
        col = mix(col, violet, smoothstep(0.72, 1.0, uv.y) * 0.55);

        gl_FragColor = vec4(col, a * uIntensity);
      }
    `
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(300, 86), mat);
  plane.position.set(-8, 60, -128);
  plane.renderOrder = -1;
  scene.add(plane);

  // second, nearer curtain for depth
  const mat2 = mat.clone();
  mat2.uniforms = {
    uTime: mat.uniforms.uTime,
    uIntensity: { value: 0.45 }
  };
  const plane2 = new THREE.Mesh(new THREE.PlaneGeometry(220, 60), mat2);
  plane2.position.set(26, 48, -86);
  plane2.renderOrder = -1;
  scene.add(plane2);

  return mat;
}

function makeTerrain(scene) {
  const geo = new THREE.PlaneGeometry(360, 360, 170, 170);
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

/** Water ribbon that follows the lowest point across its width, so it never floats. */
function streamGeometry(points, width) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 220;
  const pos = [];
  const uv = [];
  const idx = [];
  const up = new THREE.Vector3(0, 1, 0);
  const tan = new THREE.Vector3();
  const side = new THREE.Vector3();
  const half = width / 2;

  for (let i = 0; i <= segs; i++) {
    const t = 0.04 + (i / segs) * 0.9;
    const p = curve.getPointAt(t);
    curve.getTangentAt(t, tan);
    side.crossVectors(tan, up).normalize();

    const lx = p.x + side.x * half;
    const lz = p.z + side.z * half;
    const rx = p.x - side.x * half;
    const rz = p.z - side.z * half;

    const y = Math.min(
      heightAt(p.x, p.z),
      heightAt(lx, lz),
      heightAt(rx, rz)
    ) + 0.14;

    pos.push(lx, y, lz, rx, y, rz);
    uv.push(0, t * 18, 1, t * 18);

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

export function ribbonGeometry(points, width) {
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
  const wfGeo = new THREE.PlaneGeometry(3.4, 10.2, 1, 1);
  const waterfall = new THREE.Mesh(wfGeo, wfMat);
  waterfall.position.set(-41.4, -4.4, 3.2);
  waterfall.rotation.y = 0.38;
  waterfall.rotation.x = 0.05;
  scene.add(waterfall);
  materials.push(wfMat);

  // stream: from the pool at the base, along the carved channel toward the viewer
  const pts = [];
  const guide = new THREE.CatmullRomCurve3(
    STREAM_PATH.map(([x, z]) => new THREE.Vector3(x, 0, z))
  );
  const samples = 220;
  for (let i = 0; i <= samples; i++) {
    const p = guide.getPointAt(i / samples);
    pts.push(new THREE.Vector3(p.x, heightAt(p.x, p.z) + 0.22, p.z));
  }
  const streamMat = waterMaterial(renderer, { speed: 0.5, tint: 0x74a9c8, foam: 0.9 });
  const stream = new THREE.Mesh(streamGeometry(pts, 2.4), streamMat);
  scene.add(stream);
  materials.push(streamMat);

  // pool at the base of the fall
  const poolMat = waterMaterial(renderer, { speed: 0.25, tint: 0x74a9c8, foam: 0.6 });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(3.4, 28), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(-42.6, heightAt(-42.6, 4.8) + 0.2, 4.8);
  scene.add(pool);
  materials.push(poolMat);

  // rock lip under the fall
  const lip = new THREE.Group();
  lip.add(box(5.2, 1.2, 2.4, M.rock, -41.0, -0.7, 3.2));
  lip.add(box(2.8, 0.9, 1.5, M.rock, -39.6, -1.0, 1.4));
  lip.add(box(2.6, 0.8, 1.3, M.rock, -39.8, -1.1, 5.0));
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
    const baseY = heightAt(-41.4, 3.6) + 0.6;
    sp.position.set(-41.4 + (Math.random() - 0.5) * 4.6, baseY + Math.random() * 2.5, 3.6 + (Math.random() - 0.5) * 2);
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
    const radius = 46 + Math.random() * 80;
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
