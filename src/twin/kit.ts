/**
 * Shared building blocks for the 3D digital twins: motion maths, cached
 * geometry, procedural textures and small reusable props.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type Vec3 = [number, number, number];

/* ── Motion maths ─────────────────────────────────────────── */

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const smoothstep = (t: number) => t * t * (3 - 2 * t);

/** Frame-rate independent exponential approach toward `target`. */
export const damp = (cur: number, target: number, lambda: number, dt: number) =>
  cur + (target - cur) * (1 - Math.exp(-lambda * dt));

export const wrapAngle = (a: number) => ((((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;

/** Damped rotation that always takes the short way round. */
export const dampAngle = (cur: number, target: number, lambda: number, dt: number) =>
  cur + wrapAngle(target - cur) * (1 - Math.exp(-lambda * dt));

/* ── Geometry ─────────────────────────────────────────────── */

const rboxCache = new Map<string, THREE.BufferGeometry>();

/** Rounded box, cached by size so identical machines share one buffer. */
export function rbox(w: number, h: number, d: number, r = 0.06): THREE.BufferGeometry {
  const key = `${w}|${h}|${d}|${r}`;
  let g = rboxCache.get(key);
  if (!g) {
    g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
    rboxCache.set(key, g);
  }
  return g;
}

/** Invisible pick target: raycasts still hit it, the renderer skips it. */
const proxyMaterial = new THREE.MeshBasicMaterial({ visible: false });
export function proxy(w: number, h: number, d: number, y = h / 2): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), proxyMaterial);
  m.position.y = y;
  m.visible = false;
  return m;
}

/** Flat strip that follows a path, UVs measured in "widths" along it. */
export function ribbonGeometry(points: THREE.Vector3[], width: number, closed = false): THREE.BufferGeometry {
  const n = points.length;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let dist = 0;
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const prev = i === 0 ? (closed ? points[n - 2] : p) : points[i - 1];
    const next = i === n - 1 ? (closed ? points[1] : p) : points[i + 1];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const L = Math.hypot(tx, tz) || 1;
    const nx = -tz / L;
    const nz = tx / L;
    if (i > 0) dist += p.distanceTo(points[i - 1]);
    pos.push(p.x + (nx * width) / 2, p.y, p.z + (nz * width) / 2, p.x - (nx * width) / 2, p.y, p.z - (nz * width) / 2);
    uv.push(dist / width, 1, dist / width, 0);
    if (i < n - 1) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Closed rounded-rectangle path on the floor (for AMR / AGV loops). */
export function roundedLoop(minX: number, maxX: number, minZ: number, maxZ: number, r: number, y = 0): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [];
  const corner = (cx: number, cz: number, a0: number) => {
    for (let i = 0; i <= 6; i++) {
      const a = a0 + (i / 6) * (Math.PI / 2);
      pts.push(new THREE.Vector3(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r));
    }
  };
  corner(maxX - r, maxZ - r, 0);
  corner(minX + r, maxZ - r, Math.PI / 2);
  corner(minX + r, minZ + r, Math.PI);
  corner(maxX - r, minZ + r, Math.PI * 1.5);
  return new THREE.CatmullRomCurve3(pts, true, 'centripetal');
}

/* ── Textures ─────────────────────────────────────────────── */

export function canvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  opts: { srgb?: boolean; wrap?: boolean; aniso?: number } = {},
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  if (opts.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  if (opts.wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = opts.aniso ?? 4;
  return t;
}

export function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

let softShadowTex: THREE.CanvasTexture | null = null;
function softShadowTexture() {
  if (!softShadowTex) {
    softShadowTex = canvasTexture(
      128,
      128,
      (ctx) => {
        // Shadow-only trick: draw the shape off-canvas, keep just its blur.
        ctx.shadowColor = '#000';
        ctx.shadowBlur = 20;
        ctx.shadowOffsetX = 512;
        ctx.fillStyle = '#000';
        roundRectPath(ctx, 28 - 512, 28, 72, 72, 12);
        ctx.fill();
      },
      { srgb: false },
    );
  }
  return softShadowTex;
}

/** Soft ambient-occlusion style shadow pad to ground an object. */
export function contactShadow(w: number, d: number, opacity = 0.3): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 1.55, d * 1.55),
    new THREE.MeshBasicMaterial({
      map: softShadowTexture(),
      transparent: true,
      opacity,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.014;
  m.renderOrder = 1;
  return m;
}

/** Chevron strip texture for animated "flow" routes. */
export function flowTexture(color: string): THREE.CanvasTexture {
  return canvasTexture(
    64,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.2;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
      ctx.fillRect(0, 0, w, 4);
      ctx.fillRect(0, h - 4, w, 4);
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(24, 16);
      ctx.lineTo(40, 32);
      ctx.lineTo(24, 48);
      ctx.stroke();
    },
    { wrap: true },
  );
}

const HEAT_STOPS: [number, [number, number, number]][] = [
  [0, [64, 156, 255]],
  [0.35, [52, 199, 89]],
  [0.6, [255, 214, 10]],
  [0.8, [255, 159, 10]],
  [1, [255, 69, 58]],
];

export function heatColor(t: number): [number, number, number] {
  for (let i = 1; i < HEAT_STOPS.length; i++) {
    const [t1, c1] = HEAT_STOPS[i];
    if (t <= t1) {
      const [t0, c0] = HEAT_STOPS[i - 1];
      const k = (t - t0) / (t1 - t0);
      return [lerp(c0[0], c1[0], k), lerp(c0[1], c1[1], k), lerp(c0[2], c1[2], k)];
    }
  }
  return HEAT_STOPS[HEAT_STOPS.length - 1][1];
}

export interface Bounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Floor heat-map texture from soft radial "hot spots" (v = 0..1). */
export function heatTexture(spots: { x: number; z: number; r: number; v: number }[], b: Bounds, res = 512) {
  const W = res;
  const H = Math.round((res * (b.maxZ - b.minZ)) / (b.maxX - b.minX));
  return canvasTexture(W, H, (ctx) => {
    const sx = W / (b.maxX - b.minX);
    const sz = H / (b.maxZ - b.minZ);
    ctx.globalCompositeOperation = 'lighter';
    spots.forEach((s) => {
      const cx = (s.x - b.minX) * sx;
      const cy = (s.z - b.minZ) * sz;
      const r = s.r * sx;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(255,255,255,${s.v})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    });
    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      // Spots are drawn white with additive blending, so intensity accumulates
      // in alpha (colour channels read back un-premultiplied, i.e. always 255).
      const t = Math.min(1, d[i + 3] / 255);
      const [r, g, bl] = heatColor(t);
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = bl;
      d[i + 3] = Math.round(Math.min(1, t * 1.7) * 200);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.putImageData(img, 0, 0);
  });
}

/** Scales every material opacity in a group by k (0 hides the group). */
export function setFade(group: THREE.Object3D, k: number) {
  group.visible = k > 0.004;
  if (!group.visible) return;
  group.traverse((o) => {
    const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!mat) return;
    (Array.isArray(mat) ? mat : [mat]).forEach((m) => {
      if (m.userData.baseOpacity === undefined) m.userData.baseOpacity = m.opacity;
      m.opacity = m.userData.baseOpacity * k;
    });
  });
}

/* ── Shared props ─────────────────────────────────────────── */

const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function std(color: number, roughness = 0.5, metalness = 0, emissive?: number, emissiveIntensity = 1) {
  const key = `${color}|${roughness}|${metalness}|${emissive ?? ''}|${emissiveIntensity}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    if (emissive !== undefined) {
      m.emissive.setHex(emissive);
      m.emissiveIntensity = emissiveIntensity;
    }
    matCache.set(key, m);
  }
  return m;
}

const capsuleLegs = new THREE.CapsuleGeometry(0.13, 0.5, 4, 10);
const capsuleTorso = new THREE.CapsuleGeometry(0.17, 0.32, 4, 12);
const headGeo = new THREE.SphereGeometry(0.115, 16, 12);
const capGeo = new THREE.SphereGeometry(0.128, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);

/** Architectural-model style figure. */
export function buildPerson(top: number, hat = 0xf5f5f7): THREE.Group {
  const g = new THREE.Group();
  const legs = new THREE.Mesh(capsuleLegs, std(0x2a3140, 0.8));
  legs.position.y = 0.38;
  legs.scale.set(1.12, 1, 0.78);
  const torso = new THREE.Mesh(capsuleTorso, std(top, 0.62));
  torso.position.y = 1.0;
  torso.scale.z = 0.72;
  const head = new THREE.Mesh(headGeo, std(0xe6c2a0, 0.7));
  head.position.y = 1.43;
  const cap = new THREE.Mesh(capGeo, std(hat, 0.4));
  cap.position.y = 1.45;
  [legs, torso, head].forEach((m) => (m.castShadow = true));
  g.add(legs, torso, head, cap, contactShadow(0.5, 0.5, 0.22));
  return g;
}

export type TowerState = 'run' | 'warn' | 'alarm' | 'idle';

export interface Tower {
  group: THREE.Group;
  set: (state: TowerState, t: number) => void;
}

const towerSeg = new THREE.CylinderGeometry(0.05, 0.05, 0.085, 14);
const towerPole = new THREE.CylinderGeometry(0.018, 0.018, 0.3, 8);

/** Andon stack light: green / amber / red. */
export function buildTower(): Tower {
  const off = { g: std(0x1e3a2a, 0.4), a: std(0x4a3a14, 0.4), r: std(0x4a1d1d, 0.4) };
  const on = {
    g: std(0x30d158, 0.3, 0, 0x30d158, 1.6),
    a: std(0xffb020, 0.3, 0, 0xffb020, 1.8),
    r: std(0xff453a, 0.3, 0, 0xff453a, 1.8),
  };
  const group = new THREE.Group();
  const pole = new THREE.Mesh(towerPole, std(0xc9ced6, 0.3, 0.8));
  pole.position.y = 0.15;
  const segG = new THREE.Mesh(towerSeg, off.g);
  const segA = new THREE.Mesh(towerSeg, off.a);
  const segR = new THREE.Mesh(towerSeg, off.r);
  segG.position.y = 0.345;
  segA.position.y = 0.432;
  segR.position.y = 0.519;
  group.add(pole, segG, segA, segR);
  return {
    group,
    set: (state, t) => {
      const blink = Math.sin(t * 6.5) > -0.2;
      segG.material = state === 'run' || state === 'warn' ? on.g : off.g;
      segA.material = (state === 'warn' && blink) || state === 'idle' ? on.a : off.a;
      segR.material = state === 'alarm' && blink ? on.r : off.r;
    },
  };
}

/** Low-profile mobile robot. Forward is +Z. */
export function buildRobot(load: 'magazine' | 'cart', accent = 0x0a84ff): THREE.Group {
  const g = new THREE.Group();
  const skirt = new THREE.Mesh(rbox(0.8, 0.12, 1.12, 0.05), std(0x2b2f36, 0.6, 0.3));
  skirt.position.y = 0.08;
  const body = new THREE.Mesh(rbox(0.76, 0.24, 1.08, 0.1), std(0xf5f6f8, 0.32, 0.05));
  body.position.y = 0.25;
  body.castShadow = true;
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.045, 0.02), std(accent, 0.3, 0, accent, 2));
  strip.position.set(0, 0.22, 0.551);
  const lidar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 16), std(0x1c1e22, 0.4, 0.4));
  lidar.position.set(0, 0.41, 0.34);
  g.add(skirt, body, strip, lidar);
  if (load === 'magazine') {
    const rack = new THREE.Mesh(rbox(0.62, 0.62, 0.72, 0.04), std(0x3a404b, 0.5, 0.35));
    rack.position.y = 0.69;
    rack.castShadow = true;
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.48, 0.02), std(0x0f6b46, 0.5, 0.15));
    face.position.set(0, 0.69, 0.365);
    g.add(rack, face);
  } else {
    const tote = new THREE.Mesh(rbox(0.66, 0.46, 0.86, 0.05), std(0xdfe3e8, 0.55));
    tote.position.y = 0.6;
    tote.castShadow = true;
    const lid = new THREE.Mesh(rbox(0.68, 0.06, 0.88, 0.03), std(accent, 0.45));
    lid.position.y = 0.85;
    g.add(tote, lid);
  }
  g.add(contactShadow(0.85, 1.15, 0.28));
  return g;
}
