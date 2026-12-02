import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Activity,
  AlertTriangle,
  Archive,
  Bot,
  Boxes,
  Cpu,
  Eye,
  Flame,
  Layers,
  Route,
  ShieldCheck,
  Thermometer,
  type LucideIcon,
} from 'lucide-react';
import { createTwinEngine, type TwinEngine, type ViewPreset } from '../twin/engine';
import {
  buildPerson,
  buildRobot,
  buildTower,
  canvasTexture,
  clamp,
  contactShadow,
  dampAngle,
  damp,
  easeInOut,
  flowTexture,
  heatColor,
  heatTexture,
  lerp,
  proxy,
  rbox,
  ribbonGeometry,
  roundedLoop,
  roundRectPath,
  setFade,
  std,
  type Tower,
  type TowerState,
  type Vec3,
} from '../twin/kit';
import TwinShell, {
  HudBar,
  HudRow,
  HudSection,
  HudSeg,
  HudStat,
  InspectorCard,
  MiniBars,
  useTwinHud,
  wallClock,
  type InspectorProps,
  type Tone,
  type TwinLabel,
} from '../twin/TwinShell';

/* ==========================================================================
   Line definition
   ========================================================================== */

type Overlay = 'none' | 'thermal' | 'amr' | 'esd';
type Kind = 'loader' | 'printer' | 'spi' | 'mounter' | 'reflow' | 'aoi' | 'coater' | 'fct' | 'unloader';

interface Station {
  kind: Kind;
  code: string;
  name: string;
  x: number;
  len: number;
  depth: number;
}

const STATIONS: Station[] = [
  { kind: 'loader', code: 'LD', name: '上板机', x: -25.0, len: 1.5, depth: 1.35 },
  { kind: 'printer', code: 'PRT', name: '锡膏印刷机', x: -21.8, len: 2.3, depth: 1.85 },
  { kind: 'spi', code: 'SPI', name: '3D SPI 锡膏检测', x: -18.5, len: 2.3, depth: 1.85 },
  { kind: 'mounter', code: 'NPM-A', name: '高速贴片机 A', x: -12.2, len: 4.8, depth: 2.1 },
  { kind: 'mounter', code: 'NPM-B', name: '高速贴片机 B', x: -5.6, len: 4.8, depth: 2.1 },
  { kind: 'reflow', code: 'RFL', name: '十温区氮气回流焊', x: 5.8, len: 9.8, depth: 2.0 },
  { kind: 'aoi', code: 'AOI', name: '3D AOI 光学检测', x: 14.6, len: 2.4, depth: 1.85 },
  { kind: 'coater', code: 'CC', name: '选择性三防涂覆', x: 18.4, len: 2.3, depth: 1.8 },
  { kind: 'fct', code: 'FCT', name: 'FCT 针床功能测试', x: 22.2, len: 2.4, depth: 1.75 },
  { kind: 'unloader', code: 'UL', name: '收板机', x: 25.4, len: 1.5, depth: 1.35 },
];

const LINES = [
  { id: 'L1', code: 'SMT-01', z: -8.6, product: 'FOC 变频驱动板', takt: 2.5, oee: 93.8, share: 0.35 },
  { id: 'L2', code: 'SMT-02', z: 0, product: '蒸烤微温控板', takt: 2.8, oee: 91.2, share: 0.31 },
  { id: 'L3', code: 'SMT-03', z: 8.6, product: '嵌入式电源板', takt: 2.65, oee: 94.6, share: 0.34 },
];

const ALERT_ID = 'L2-NPM-B';
const ZONES = [150, 168, 178, 186, 195, 212, 236, 246.5, 182, 96];
const zoneRgb = (t: number) => heatColor(clamp((t - 80) / 170, 0, 1));
const zoneCss = (t: number) => {
  const [r, g, b] = zoneRgb(t);
  return `rgb(${r | 0}, ${g | 0}, ${b | 0})`;
};

const VIEWS: ViewPreset[] = [
  { key: 'overview', label: '车间全景', pos: [-30, 50, 61], look: [0, 0, 0.5] },
  { key: 'print', label: '印刷 · SPI', pos: [-33, 12, 16], look: [-20.4, 1, 0] },
  { key: 'mount', label: '贴片机群', pos: [-19.5, 13, 18.5], look: [-8.9, 1, 0] },
  { key: 'reflow', label: '回流焊', pos: [-3, 15, 20], look: [6, 1, 0] },
  { key: 'test', label: 'AOI · FCT', pos: [31, 13, 17], look: [19.5, 1, 0] },
  { key: 'kitting', label: 'MSD 备料', pos: [-11, 14, -0.5], look: [-1, 1.2, -15.5] },
];

const LABELS: (TwinLabel & { pos: Vec3 })[] = [
  { id: 'print', code: 'PRT', text: '锡膏印刷 · 3D SPI', pos: [-20.1, 1.95, -8.6] },
  { id: 'mount', code: 'NPM', text: '高速贴片 98,400 CPH', pos: [-8.9, 2.05, -8.6] },
  { id: 'reflow', code: 'RFL', text: '十温区回流 246.5°C', pos: [5.8, 2.4, -8.6] },
  { id: 'test', code: 'AOI', text: '3D AOI · FCT 测试', pos: [18.4, 2.2, -8.6] },
  { id: 'msd', code: 'MSD', text: '防潮柜 · 飞达备料', pos: [-2, 2.3, -16.6] },
  { id: 'alert', code: 'SMT-02', text: '贴片机 B · 飞达缺料', pos: [-5.6, 2.15, 0], tone: 'warn' },
];

const SPEEDS = [1, 6, 60, 240] as const;
const SPEED_MULT: Record<number, number> = { 1: 0.4, 6: 1, 60: 2.6, 240: 4.8 };

const AMR_TASKS = ['空料框回收 → SMT-01 上板机', '成品料框 → 五厂总装线边', '飞达补料 → SMT-02 贴片机 B'];

/* ==========================================================================
   Procedural textures
   ========================================================================== */

function pcbTexture(stage: 0 | 1 | 2) {
  return canvasTexture(256, 208, (ctx, W, H) => {
    ctx.fillStyle = '#0b6b46';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#d8b24c';
    ctx.fillRect(0, 0, W, 9);
    ctx.fillRect(0, H - 9, W, 9);
    ctx.fillStyle = '#efd99a';
    [
      [14, 20],
      [W - 14, H - 20],
    ].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    });
    const pad = stage === 0 ? '#d4ae4a' : '#c6cbd3';
    [
      [18, 20],
      [134, 20],
      [18, 110],
      [134, 110],
    ].forEach(([x, y]) => {
      ctx.strokeStyle = 'rgba(255,255,255,0.32)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, 104, 78);
      ctx.strokeStyle = 'rgba(150, 220, 175, 0.28)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(x + 8, y + 52 + i * 4);
        ctx.lineTo(x + 56, y + 52 + i * 4);
        ctx.lineTo(x + 60, y + 70);
        ctx.stroke();
      }
      ctx.fillStyle = pad;
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(x + 12 + i * 7, y + 9, 4, 6);
        ctx.fillRect(x + 12 + i * 7, y + 39, 4, 6);
      }
      for (let i = 0; i < 4; i++) ctx.fillRect(x + 66 + i * 9, y + 52, 5, 9);
      ctx.fillRect(x + 64, y + 12, 30, 24);
      if (stage === 2) {
        ctx.fillStyle = '#1a1d23';
        ctx.fillRect(x + 11, y + 15, 40, 24);
        ctx.fillStyle = '#2b2f37';
        ctx.fillRect(x + 63, y + 11, 32, 26);
        ctx.fillStyle = '#8f6c42';
        for (let i = 0; i < 4; i++) ctx.fillRect(x + 66 + i * 9, y + 53, 5, 7);
        ctx.fillStyle = '#d4d8de';
        ctx.beginPath();
        ctx.arc(x + 26, y + 62, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  });
}

function floorTexture() {
  return canvasTexture(
    2048,
    1216,
    (ctx, W, H) => {
      const sx = W / 64;
      const sz = H / 38;
      const X = (x: number) => (x + 32) * sx;
      const Z = (z: number) => (z + 19) * sz;
      ctx.fillStyle = '#f2f3f5';
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(0, 0, 0, 0.045)';
      ctx.lineWidth = 1;
      for (let x = -32; x <= 32; x += 1.2) {
        ctx.beginPath();
        ctx.moveTo(X(x), 0);
        ctx.lineTo(X(x), H);
        ctx.stroke();
      }
      for (let z = -19; z <= 19; z += 1.2) {
        ctx.beginPath();
        ctx.moveTo(0, Z(z));
        ctx.lineTo(W, Z(z));
        ctx.stroke();
      }

      // Work cells around each line
      LINES.forEach((l) => {
        roundRectPath(ctx, X(-26.7), Z(l.z - 2.3), 53.4 * sx, 4.6 * sz, 16);
        ctx.fillStyle = 'rgba(10, 132, 255, 0.04)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(10, 132, 255, 0.22)';
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      // Walkway borders + AMR lane
      ctx.strokeStyle = 'rgba(242, 182, 54, 0.85)';
      ctx.lineWidth = 3;
      roundRectPath(ctx, X(-29.6), Z(-13.4), 59.2 * sx, 28.8 * sz, 3.4 * sx);
      ctx.stroke();
      roundRectPath(ctx, X(-27.6), Z(-11.4), 55.2 * sx, 24.8 * sz, 1.4 * sx);
      ctx.stroke();
      ctx.setLineDash([16, 12]);
      ctx.strokeStyle = 'rgba(10, 132, 255, 0.4)';
      ctx.lineWidth = 2.5;
      roundRectPath(ctx, X(-28.6), Z(-12.4), 57.2 * sx, 26.8 * sz, 2.4 * sx);
      ctx.stroke();
      ctx.setLineDash([]);

      // MSD kitting zone hatch
      ctx.save();
      roundRectPath(ctx, X(-24.4), Z(-18.4), 48.8 * sx, 4.3 * sz, 10);
      ctx.clip();
      ctx.strokeStyle = 'rgba(48, 120, 200, 0.08)';
      ctx.lineWidth = 6;
      for (let x = X(-26); x < X(26); x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, Z(-18.4));
        ctx.lineTo(x + 60, Z(-14.1));
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = 'rgba(70, 76, 88, 0.5)';
      ctx.font = '600 30px -apple-system, "SF Pro Display", "PingFang SC", sans-serif';
      LINES.forEach((l) => ctx.fillText(l.code, X(-26.2), Z(l.z - 1.35)));
      ctx.font = '500 20px ui-monospace, "SF Mono", Menlo, monospace';
      ctx.fillStyle = 'rgba(70, 76, 88, 0.42)';
      ctx.fillText('AMR LANE  ·  1.2 m/s', X(-26.4), Z(14.0));
      ctx.fillText('MSD · ESD KITTING', X(-23.8), Z(-14.6));
    },
    { aniso: 8 },
  );
}

/* ==========================================================================
   Scene construction
   ========================================================================== */

interface MachineRef {
  id: string;
  line: number;
  st: number;
  tower: Tower;
  state: TowerState;
}

interface SmtScene {
  machines: Map<string, MachineRef>;
  amrPhase: (i: number) => 'moving' | 'docked';
  tick: (dt: number, t: number, mult: number) => void;
  setOverlay: (o: Overlay) => void;
}

function place<T extends THREE.Object3D>(obj: T, x: number, y: number, z: number, shadow = false): T {
  obj.position.set(x, y, z);
  if (shadow) {
    obj.castShadow = true;
    obj.receiveShadow = true;
  }
  return obj;
}

function buildSmt(engine: TwinEngine): SmtScene {
  const { scene } = engine;

  const M = {
    white: new THREE.MeshStandardMaterial({ color: 0xf5f6f8, roughness: 0.3, metalness: 0.04 }),
    graphite: new THREE.MeshStandardMaterial({ color: 0x2a2e35, roughness: 0.5, metalness: 0.35 }),
    slate: new THREE.MeshStandardMaterial({ color: 0x4b5260, roughness: 0.45, metalness: 0.4 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xc8cdd5, roughness: 0.26, metalness: 0.85 }),
    belt: new THREE.MeshStandardMaterial({ color: 0x1f2227, roughness: 0.8, metalness: 0.1 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xdfe8f3,
      roughness: 0.05,
      metalness: 0,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      envMapIntensity: 1.6,
    }),
    head: new THREE.MeshStandardMaterial({ color: 0xff9f0a, roughness: 0.35, metalness: 0.1 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x0a84ff, roughness: 0.4 }),
    scan: new THREE.MeshBasicMaterial({ color: 0x64d2ff, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false }),
    screen: new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.2, emissive: 0x2c6ecb, emissiveIntensity: 0.7 }),
    reelBlue: new THREE.MeshStandardMaterial({ color: 0x2f6fd6, roughness: 0.45 }),
    reelDark: new THREE.MeshStandardMaterial({ color: 0x1c1e23, roughness: 0.55 }),
  };

  /* ── Floor, apron, walls ─────────────────────────────── */
  const apronMat = new THREE.MeshStandardMaterial({ color: 0xe1e4e8, roughness: 0.95 });
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(320, 260), apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.31;
  apron.receiveShadow = true;
  scene.add(apron);

  const floorMat = new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.82 });
  const slabSide = new THREE.MeshStandardMaterial({ color: 0xc9cdd4, roughness: 0.8 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(64, 0.3, 38), [slabSide, slabSide, floorMat, slabSide, slabSide, slabSide]);
  slab.position.y = -0.15;
  slab.receiveShadow = true;
  scene.add(slab);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.75 });
  const capMat = std(0x3a3f47, 0.5, 0.3);
  const back = place(new THREE.Mesh(new THREE.BoxGeometry(64.4, 2.8, 0.3), wallMat), 0, 1.4, -19.15, true);
  const backCap = place(new THREE.Mesh(new THREE.BoxGeometry(64.4, 0.06, 0.34), capMat), 0, 2.83, -19.15);
  scene.add(back, backCap);
  [-1, 1].forEach((s) => {
    scene.add(place(new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.1, 38.3), wallMat), s * 32.15, 0.55, 0, true));
    scene.add(place(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 38.3), capMat), s * 32.15, 1.13, 0));
  });
  for (let x = -32; x <= 32; x += 8) {
    scene.add(place(new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.2, 0.32), capMat), x, 1.6, -18.95, true));
  }

  /* ── Board materials & slots ─────────────────────────── */
  const boardMats = ([0, 1, 2] as const).map(
    (s) => new THREE.MeshStandardMaterial({ map: pcbTexture(s), roughness: 0.42, metalness: 0.12 }),
  );
  const boardGeo = new THREE.BoxGeometry(0.62, 0.03, 0.5);
  const BOARD_Y = 0.945;

  const slots: number[] = [];
  STATIONS.forEach((s, i) => {
    if (s.kind === 'reflow') [-3.6, -1.2, 1.2, 3.6].forEach((o) => slots.push(s.x + o));
    else slots.push(s.x);
    const nxt = STATIONS[i + 1];
    if (!nxt) return;
    const a = s.x + s.len / 2;
    const gap = nxt.x - nxt.len / 2 - a;
    if (gap >= 0.85) {
      const n = Math.max(1, Math.floor(gap / 1.25));
      for (let k = 1; k <= n; k++) slots.push(a + (gap * k) / (n + 1));
    }
  });
  const PRT_X = STATIONS[1].x;
  const NPMA_X = STATIONS[3].x;
  const slotStage = slots.map((x) => (x <= PRT_X + 0.01 ? 0 : x <= NPMA_X + 0.01 ? 1 : 2));
  const S = slots.length;

  /* ── Builders ─────────────────────────────────────────── */
  const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, shadow = false) =>
    place(new THREE.Mesh(geo, mat), x, y, z, shadow);

  const glassCabinet = (len: number, depth: number, upH: number) => {
    const g = new THREE.Group();
    const baseH = 0.9;
    const cap = 0.42;
    const inner = len - cap * 2;
    g.add(mesh(rbox(len, baseH, depth, 0.05), M.graphite, 0, baseH / 2, 0, true));
    [-1, 1].forEach((s) => {
      g.add(mesh(rbox(cap, upH, depth, 0.06), M.white, s * (len / 2 - cap / 2), baseH + upH / 2, 0, true));
      g.add(mesh(new THREE.BoxGeometry(inner, 0.06, 0.08), M.white, 0, baseH + upH - 0.03, s * (depth / 2 - 0.04)));
      g.add(mesh(new THREE.BoxGeometry(inner, upH - 0.06, 0.02), M.glass, 0, baseH + (upH - 0.06) / 2, s * (depth / 2 - 0.03)));
    });
    g.add(mesh(new THREE.BoxGeometry(inner, 0.02, depth - 0.16), M.glass, 0, baseH + upH - 0.02, 0));
    g.add(mesh(new THREE.BoxGeometry(inner, 0.02, depth - 0.12), M.slate, 0, baseH + 0.01, 0));
    g.add(contactShadow(len, depth, 0.34));
    return { g, inner, top: baseH + upH };
  };

  const conveyor = (len: number) => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(len, 0.14, 0.72), M.slate, 0, 0.8, 0, true));
    g.add(mesh(new THREE.BoxGeometry(len, 0.02, 0.56), M.belt, 0, 0.89, 0));
    [-0.31, 0.31].forEach((z) => g.add(mesh(new THREE.BoxGeometry(len, 0.06, 0.04), M.steel, 0, 0.93, z)));
    [-1, 1].forEach((s) =>
      [-0.3, 0.3].forEach((z) => g.add(mesh(new THREE.BoxGeometry(0.05, 0.74, 0.05), M.graphite, s * (len / 2 - 0.08), 0.37, z))),
    );
    return g;
  };

  /* ── Machines ─────────────────────────────────────────── */
  const machines = new Map<string, MachineRef>();
  type Anim = (st: number) => void;
  const anims: Anim[] = [];
  const zoneMats: THREE.MeshStandardMaterial[] = [];
  const magazines: { obj: THREE.Object3D; line: number; dir: 1 | -1 }[] = [];
  const reelGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.04, 20);
  reelGeo.rotateZ(Math.PI / 2);

  LINES.forEach((line, li) => {
    const lz = line.z;

    STATIONS.forEach((s, si) => {
      const id = `${line.id}-${s.code}`;
      const g = new THREE.Group();
      g.position.set(s.x, 0, lz);
      const ph = li * 1.7 + si * 0.9;
      let top = 1.7;

      if (s.kind === 'loader' || s.kind === 'unloader') {
        g.add(mesh(rbox(s.len, 0.9, s.depth, 0.05), M.white, 0, 0.45, 0, true));
        g.add(mesh(rbox(s.len + 0.02, 0.08, s.depth + 0.02, 0.03), M.graphite, 0, 0.04, 0));
        const mag = new THREE.Group();
        [-0.42, 0.42].forEach((x) =>
          [-0.36, 0.36].forEach((z) => mag.add(mesh(new THREE.BoxGeometry(0.05, 0.86, 0.05), M.graphite, x, 0.43, z))),
        );
        mag.add(mesh(new THREE.BoxGeometry(0.9, 0.04, 0.78), M.graphite, 0, 0.88, 0));
        for (let k = 0; k < 8; k++) mag.add(mesh(boardGeo, boardMats[s.kind === 'loader' ? 0 : 2], 0, 0.09 + k * 0.1, 0));
        mag.position.y = 0.92;
        g.add(mag);
        magazines.push({ obj: mag, line: li, dir: s.kind === 'loader' ? 1 : -1 });
        g.add(mesh(rbox(0.32, 0.24, 0.05, 0.02), M.graphite, -0.3, 0.68, s.depth / 2 + 0.02));
        g.add(mesh(new THREE.PlaneGeometry(0.26, 0.18), M.screen, -0.3, 0.68, s.depth / 2 + 0.047));
        g.add(contactShadow(s.len, s.depth, 0.3));
        top = 0.9;
      } else if (s.kind === 'reflow') {
        g.add(mesh(rbox(s.len, 0.86, s.depth, 0.05), M.graphite, 0, 0.43, 0, true));
        g.add(mesh(rbox(s.len, 0.6, s.depth + 0.06, 0.08), M.white, 0, 1.16, 0, true));
        g.add(mesh(new THREE.BoxGeometry(s.len - 0.12, 0.018, 0.01), M.graphite, 0, 0.93, s.depth / 2 + 0.035));
        const pitch = (s.len - 1.1) / 10;
        for (let z = 0; z < 10; z++) {
          const [r, gg, b] = zoneRgb(ZONES[z]);
          const m = new THREE.MeshStandardMaterial({
            color: 0x2a2f37,
            roughness: 0.4,
            metalness: 0.3,
            emissive: new THREE.Color(r / 255, gg / 255, b / 255),
            emissiveIntensity: 0.6,
          });
          zoneMats.push(m);
          g.add(mesh(new THREE.BoxGeometry(pitch - 0.08, 0.024, s.depth - 0.34), m, -s.len / 2 + 0.55 + pitch * (z + 0.5), 1.472, 0));
        }
        const mouth = std(0x2a1a10, 0.5, 0, 0xff7a1a, 1.6);
        [-1, 1].forEach((d) => g.add(mesh(new THREE.BoxGeometry(0.03, 0.16, 0.72), mouth, d * (s.len / 2 + 0.005), 0.96, 0)));
        [-1, 1].forEach((d) => {
          const c = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.8, 20), M.steel, d * (s.len / 2 - 1.2), 1.86, -s.depth / 2 + 0.45, true);
          g.add(c);
        });
        g.add(mesh(rbox(0.52, 0.36, 0.08, 0.03), M.graphite, -s.len / 2 + 0.6, 1.12, s.depth / 2 + 0.07));
        g.add(mesh(new THREE.PlaneGeometry(0.44, 0.28), M.screen, -s.len / 2 + 0.6, 1.12, s.depth / 2 + 0.112));
        g.add(contactShadow(s.len, s.depth, 0.34));
        top = 1.48;
      } else if (s.kind === 'fct') {
        g.add(mesh(rbox(s.len, 0.92, s.depth, 0.05), M.graphite, 0, 0.46, 0, true));
        g.add(mesh(new THREE.BoxGeometry(s.len - 0.5, 0.04, s.depth - 0.5), M.steel, 0, 0.94, 0));
        g.add(mesh(new THREE.BoxGeometry(s.len - 0.1, 1.0, s.depth - 0.1), M.glass, 0, 1.42, 0));
        [-1, 1].forEach((x) =>
          [-1, 1].forEach((z) =>
            g.add(mesh(new THREE.BoxGeometry(0.07, 1.0, 0.07), M.white, x * (s.len / 2 - 0.06), 1.42, z * (s.depth / 2 - 0.06))),
          ),
        );
        g.add(mesh(rbox(s.len, 0.1, s.depth, 0.04), M.white, 0, 1.97, 0, true));
        const ram = mesh(rbox(1.15, 0.18, 1.0, 0.04), M.blue, 0, 1.6, 0, true);
        g.add(ram);
        anims.push((st) => {
          const p = (st * 0.42 + ph) % 1;
          const press = p < 0.18 ? easeInOut(p / 0.18) : p < 0.55 ? 1 : p < 0.75 ? 1 - easeInOut((p - 0.55) / 0.2) : 0;
          ram.position.y = 1.78 - press * 0.66;
        });
        g.add(contactShadow(s.len, s.depth, 0.34));
        top = 2.02;
      } else {
        const upH = s.kind === 'mounter' ? 0.95 : 0.8;
        const cab = glassCabinet(s.len, s.depth, upH);
        g.add(cab.g);
        top = cab.top;
        const inner = cab.inner;

        if (s.kind === 'mounter') {
          const front = s.depth / 2 - 0.42;
          [1, -1].forEach((side, gi) => {
            const beam = mesh(new THREE.BoxGeometry(inner - 0.1, 0.08, 0.12), M.steel, 0, 1.62, 0);
            const head = mesh(rbox(0.3, 0.22, 0.24, 0.04), M.head, 0, -0.1, 0, true);
            const nozzle = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 10), M.graphite, 0, -0.27, 0);
            head.add(nozzle);
            beam.add(head);
            g.add(beam);
            const gph = ph + gi * 0.37;
            anims.push((st) => {
              const p = (st * 1.55 + gph) % 1;
              const k = p < 0.5 ? easeInOut(p * 2) : 1 - easeInOut((p - 0.5) * 2);
              beam.position.z = side * lerp(front, 0.08, k);
              head.position.x = Math.sin(st * 3.3 + gph * 4) * (inner / 2 - 0.45);
              nozzle.position.y = -0.27 - Math.max(0, Math.sin(p * Math.PI * 4)) * 0.07;
            });
          });
          g.add(mesh(rbox(s.len - 0.6, 0.62, 0.46, 0.04), M.steel, 0, 0.36, s.depth / 2 + 0.25, true));
          for (let r = 0; r < 14; r++) {
            g.add(mesh(reelGeo, r % 3 === 0 ? M.reelBlue : M.reelDark, -1.82 + r * 0.28, 0.86, s.depth / 2 + 0.42, true));
          }
        } else if (s.kind === 'printer') {
          g.add(mesh(new THREE.BoxGeometry(inner - 0.12, 0.012, s.depth - 0.5), M.steel, 0, 1.15, 0));
          const squeegee = mesh(new THREE.BoxGeometry(0.07, 0.14, s.depth - 0.6), M.graphite, 0, 1.24, 0);
          g.add(squeegee);
          anims.push((st) => (squeegee.position.x = Math.sin(st * 1.2 + ph) * (inner / 2 - 0.22)));
        } else if (s.kind === 'spi' || s.kind === 'aoi' || s.kind === 'coater') {
          const beam = mesh(new THREE.BoxGeometry(0.1, 0.08, s.depth - 0.3), M.steel, 0, 1.5, 0);
          const head = mesh(rbox(0.24, 0.2, 0.24, 0.04), s.kind === 'coater' ? M.head : M.white, 0, -0.12, 0, true);
          beam.add(head);
          g.add(beam);
          let bar: THREE.Mesh | null = null;
          if (s.kind !== 'coater') {
            bar = mesh(new THREE.BoxGeometry(0.035, 0.01, s.depth - 0.4), M.scan, 0, 0.96, 0);
            g.add(bar);
          }
          anims.push((st) => {
            if (s.kind === 'coater') {
              beam.position.x = Math.cos(st * 2.2 + ph) * 0.42;
              head.position.z = Math.sin(st * 2.2 + ph) * 0.3;
            } else {
              beam.position.x = Math.sin(st * 1.3 + ph) * (inner / 2 - 0.25);
              head.position.z = Math.sin(st * 3.1 + ph) * (s.depth / 2 - 0.45);
              if (bar) bar.position.x = beam.position.x;
            }
          });
        }
      }

      const tower = buildTower();
      tower.group.position.set(s.len / 2 - 0.22, top, -s.depth / 2 + 0.22);
      g.add(tower.group);

      const p = proxy(s.len + 0.05, top + 0.1, s.depth + (s.kind === 'mounter' ? 0.9 : 0.05));
      if (s.kind === 'mounter') p.position.z = 0.42;
      g.add(p);
      engine.addPickable(p, id);
      machines.set(id, { id, line: li, st: si, tower, state: id === ALERT_ID ? 'warn' : 'run' });
      scene.add(g);

      // Conveyor module to the next station
      const nxt = STATIONS[si + 1];
      if (nxt) {
        const a = s.x + s.len / 2;
        const b = nxt.x - nxt.len / 2;
        if (b - a > 0.05) {
          const c = conveyor(b - a + 0.1);
          c.position.set((a + b) / 2, 0, lz);
          scene.add(c);
        }
      }
    });

    // Operators: feeder bank and AOI review station
    [
      [-12.6, lz + 1.95],
      [14.2, lz + 1.75],
    ].forEach(([x, z], k) => {
      const op = buildPerson(0x7cb6f2);
      op.position.set(x, 0, z);
      op.rotation.y = Math.PI;
      op.userData.sway = li * 2 + k;
      scene.add(op);
      anims.push((st) => (op.rotation.y = Math.PI + Math.sin(st * 0.5 + op.userData.sway) * 0.35));
    });
  });

  // Technician answering the feeder alert on SMT-02
  const tech = buildPerson(0xffb340, 0xffb340);
  tech.position.set(-4.6, 0, 1.95);
  tech.rotation.y = Math.PI + 0.3;
  scene.add(tech);
  const cart = new THREE.Group();
  cart.add(mesh(rbox(0.9, 0.7, 0.55, 0.04), M.slate, 0, 0.42, 0, true));
  for (let r = 0; r < 4; r++) cart.add(mesh(reelGeo, r % 2 ? M.reelDark : M.reelBlue, -0.3 + r * 0.2, 0.98, 0, true));
  cart.add(contactShadow(0.9, 0.55, 0.28));
  cart.position.set(-3.4, 0, 2.15);
  scene.add(cart);

  /* ── Boards flowing (indexed stop-and-go transfer) ───── */
  interface LineSim {
    occ: (THREE.Mesh | null)[];
    from: Float32Array;
    pool: THREE.Mesh[];
    timer: number;
    hopT: number;
    hopping: boolean;
    takt: number;
    counter: number;
    magStep: number;
  }
  const sims: LineSim[] = LINES.map((line, li) => {
    const sim: LineSim = {
      occ: new Array(S).fill(null),
      from: new Float32Array(S),
      pool: [],
      timer: li * 0.7,
      hopT: 0,
      hopping: false,
      takt: line.takt,
      counter: li * 3,
      magStep: 0,
    };
    for (let i = 0; i < S + 2; i++) {
      const b = new THREE.Mesh(boardGeo, boardMats[0]);
      b.position.set(slots[0], BOARD_Y, line.z);
      b.castShadow = true;
      scene.add(b);
      if (i < S && (i + li) % 9 !== 4) {
        b.position.x = slots[i];
        b.material = boardMats[slotStage[i]];
        sim.occ[i] = b;
      } else {
        b.visible = false;
        sim.pool.push(b);
      }
    }
    return sim;
  });

  const stepLine = (sim: LineSim, sdt: number) => {
    sim.timer += sdt;
    if (!sim.hopping && sim.timer >= sim.takt * 0.42) {
      const exiting = sim.occ[S - 1];
      if (exiting) {
        exiting.visible = false;
        sim.pool.push(exiting);
      }
      for (let i = S - 1; i > 0; i--) sim.occ[i] = sim.occ[i - 1];
      sim.counter++;
      const spawn = sim.counter % 9 !== 4 ? (sim.pool.pop() ?? null) : null;
      if (spawn) {
        spawn.visible = true;
        spawn.position.x = slots[0] - 1;
        spawn.material = boardMats[0];
        sim.magStep++;
      }
      sim.occ[0] = spawn;
      for (let i = 0; i < S; i++) {
        const b = sim.occ[i];
        if (b) sim.from[i] = b.position.x;
      }
      sim.hopping = true;
      sim.hopT = 0;
    }
    if (sim.hopping) {
      sim.hopT = Math.min(1, sim.hopT + sdt / (sim.takt * 0.5));
      const k = easeInOut(sim.hopT);
      for (let i = 0; i < S; i++) {
        const b = sim.occ[i];
        if (b) b.position.x = lerp(sim.from[i], slots[i], k);
      }
      if (sim.hopT >= 1) {
        sim.hopping = false;
        sim.timer = 0;
        for (let i = 0; i < S; i++) {
          const b = sim.occ[i];
          if (b) b.material = boardMats[slotStage[i]];
        }
      }
    }
  };

  /* ── MSD dry cabinets & kitting carts ─────────────────── */
  const shelfGeo = new THREE.BoxGeometry(2.0, 0.02, 0.62);
  const cabReelGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.05, 18);
  cabReelGeo.rotateX(Math.PI / 2);
  const reelSlots: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  for (let k = 0; k < 10; k++) {
    const x = -22 + k * 4.9;
    const cab = new THREE.Group();
    cab.position.set(x, 0, -16.6);
    cab.add(mesh(rbox(2.2, 2.0, 0.86, 0.05), M.graphite, 0, 1.0, 0, true));
    cab.add(mesh(new THREE.BoxGeometry(2.0, 1.78, 0.02), M.glass, 0, 1.02, 0.44));
    for (let sh = 0; sh < 4; sh++) {
      cab.add(mesh(shelfGeo, M.steel, 0, 0.3 + sh * 0.44, 0.05));
      for (let r = 0; r < 6; r++) {
        if ((k * 7 + sh * 3 + r) % 5 === 0) continue;
        dummy.position.set(x - 0.82 + r * 0.33, 0.47 + sh * 0.44, -16.6 + 0.2);
        dummy.updateMatrix();
        reelSlots.push(dummy.matrix.clone());
      }
    }
    cab.add(mesh(new THREE.BoxGeometry(0.34, 0.12, 0.01), std(0x0b1a10, 0.3, 0, 0x30d158, 1.2), 0.62, 1.86, 0.441));
    cab.add(contactShadow(2.2, 0.86, 0.3));
    const p = proxy(2.25, 2.05, 0.95);
    cab.add(p);
    engine.addPickable(p, `MSD-${String(k + 1).padStart(2, '0')}`);
    scene.add(cab);
  }
  const reelInst = new THREE.InstancedMesh(cabReelGeo, M.reelBlue, reelSlots.length);
  reelSlots.forEach((m, i) => {
    reelInst.setMatrixAt(i, m);
    reelInst.setColorAt(i, new THREE.Color(i % 4 === 0 ? 0x1c1e23 : i % 7 === 0 ? 0xd9dde3 : 0x2f6fd6));
  });
  scene.add(reelInst);

  [-15, -7.5, 7.5, 15].forEach((x) => {
    const c = new THREE.Group();
    c.add(mesh(rbox(1.6, 0.72, 0.7, 0.04), M.slate, 0, 0.44, 0, true));
    for (let f = 0; f < 9; f++) c.add(mesh(new THREE.BoxGeometry(0.1, 0.28, 0.56), M.graphite, -0.64 + f * 0.16, 0.94, 0));
    c.add(contactShadow(1.6, 0.7, 0.28));
    c.position.set(x, 0, -14.4);
    scene.add(c);
  });

  /* ── AMRs on a closed loop with docking stops ─────────── */
  const loop = roundedLoop(-28.6, 28.6, -12.4, 14.4, 2.4);
  const loopLen = loop.getLength();
  const samples = loop.getSpacedPoints(600);
  const uAt = (x: number, z: number) => {
    let best = 0;
    let bd = Infinity;
    samples.forEach((p, i) => {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best / 600;
  };
  const stops = [
    ...LINES.map((l) => uAt(-28.6, l.z)),
    uAt(0, -12.4),
    ...LINES.map((l) => uAt(28.6, l.z)),
  ];
  const amrs = [0, 0.34, 0.67].map((u, i) => {
    const g = buildRobot('magazine');
    scene.add(g);
    const p = proxy(0.95, 1.1, 1.25);
    g.add(p);
    engine.addPickable(p, `AMR-0${i + 1}`);
    return { g, u, dwell: 0, yaw: 0, docked: false, mine: stops.filter((_, k) => (k + i) % 2 === 0) };
  });

  /* ── Overlays ─────────────────────────────────────────── */
  const bounds = { minX: -32, maxX: 32, minZ: -19, maxZ: 19 };
  const ovThermal = new THREE.Group();
  {
    const spots: { x: number; z: number; r: number; v: number }[] = [];
    LINES.forEach((l) => {
      spots.push({ x: 5.8, z: l.z, r: 7.2, v: 0.8 }, { x: 8.1, z: l.z, r: 3.6, v: 0.55 });
      [-12.2, -5.6].forEach((x) => spots.push({ x, z: l.z, r: 3.2, v: 0.32 }));
      spots.push({ x: -21.8, z: l.z, r: 2.2, v: 0.2 }, { x: 14.6, z: l.z, r: 2, v: 0.18 }, { x: 22.2, z: l.z, r: 2, v: 0.2 });
    });
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(64, 38),
      new THREE.MeshBasicMaterial({ map: heatTexture(spots, bounds), transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false }),
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = 0.03;
    plane.renderOrder = 2;
    ovThermal.add(plane);
  }

  const amrFlow = flowTexture('#0a84ff');
  const ovAmr = new THREE.Group();
  {
    const pts = loop.getSpacedPoints(360).map((p) => p.setY(0.04));
    const ribbon = new THREE.Mesh(
      ribbonGeometry(pts, 1.1, true),
      new THREE.MeshBasicMaterial({ map: amrFlow, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
    );
    ribbon.renderOrder = 2;
    ovAmr.add(ribbon);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x0a84ff, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false });
    stops.forEach((u) => {
      const p = loop.getPointAt(u);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 40), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(p.x, 0.045, p.z);
      ovAmr.add(ring);
    });
  }

  const ovEsd = new THREE.Group();
  {
    const fill = new THREE.Mesh(
      new THREE.PlaneGeometry(55, 23.6),
      new THREE.MeshBasicMaterial({ color: 0x30d158, transparent: true, opacity: 0.1, depthWrite: false, toneMapped: false }),
    );
    fill.rotation.x = -Math.PI / 2;
    fill.position.set(0, 0.03, 0.4);
    ovEsd.add(fill);
    const edge = roundedLoop(-27.5, 27.5, -11.4, 12.2, 1.4, 0.05).getSpacedPoints(200);
    ovEsd.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(edge),
        new THREE.LineBasicMaterial({ color: 0x30d158, transparent: true, opacity: 1, toneMapped: false }),
      ),
    );
    const postMat = std(0x30d158, 0.4, 0, 0x30d158, 1.2);
    LINES.forEach((l) =>
      [-26.9, 26.9].forEach((x) => ovEsd.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 12), postMat, x, 0.55, l.z + 1.6))),
    );
  }
  const overlays: Record<Exclude<Overlay, 'none'>, THREE.Group> = { thermal: ovThermal, amr: ovAmr, esd: ovEsd };
  const fade: Record<Exclude<Overlay, 'none'>, number> = { thermal: 0, amr: 0, esd: 0 };
  Object.values(overlays).forEach((g) => {
    setFade(g, 0);
    scene.add(g);
  });
  let overlay: Overlay = 'none';

  /* ── Theme ────────────────────────────────────────────── */
  engine.onTheme((p) => {
    floorMat.color.setHex(p.slab);
    apronMat.color.setHex(p.apron);
    wallMat.color.setHex(p.wall);
  });

  /* ── Per-frame update ─────────────────────────────────── */
  let st = 0;
  const tangent = new THREE.Vector3();

  return {
    machines,
    amrPhase: (i) => (amrs[i]?.docked ? 'docked' : 'moving'),
    setOverlay: (o) => (overlay = o),
    tick: (dt, t, mult) => {
      const sdt = dt * mult;
      st += sdt;

      sims.forEach((sim) => stepLine(sim, sdt));
      anims.forEach((a) => a(st));
      machines.forEach((m) => m.tower.set(m.state, t));

      magazines.forEach((m) => {
        const step = sims[m.line].magStep % 8;
        const target = 0.92 + ((m.dir === 1 ? step : 7 - step) - 3.5) * 0.04;
        m.obj.position.y = damp(m.obj.position.y, target, 6, dt);
      });

      const heat = fade.thermal;
      zoneMats.forEach((m, i) => {
        m.emissiveIntensity = (0.42 + heat * 1.4) * (1 + Math.sin(t * 1.8 + i * 0.7) * 0.06);
      });

      amrs.forEach((a) => {
        if (a.dwell > 0) {
          a.dwell -= sdt;
          a.docked = true;
        } else {
          a.docked = false;
          const prev = a.u;
          a.u = (a.u + (sdt * 1.5) / loopLen) % 1;
          const hit = a.mine.find((s) => (prev < s && a.u >= s) || (prev > a.u && (s > prev || s <= a.u)));
          if (hit !== undefined && sdt > 0) {
            a.u = hit;
            a.dwell = 2.2;
          }
        }
        const p = loop.getPointAt(a.u);
        a.g.position.set(p.x, 0, p.z);
        loop.getTangentAt(a.u, tangent);
        a.yaw = dampAngle(a.yaw, Math.atan2(tangent.x, tangent.z), 8, dt);
        a.g.rotation.y = a.yaw;
      });

      (Object.keys(overlays) as Exclude<Overlay, 'none'>[]).forEach((k) => {
        const target = overlay === k ? 1 : 0;
        if (Math.abs(fade[k] - target) < 0.002 && fade[k] === target) return;
        fade[k] = damp(fade[k], target, 9, dt);
        if (Math.abs(fade[k] - target) < 0.003) fade[k] = target;
        setFade(overlays[k], fade[k]);
      });
      amrFlow.offset.x -= sdt * 1.2;
    },
  };
}

/* ==========================================================================
   Inspector content
   ========================================================================== */

interface Described extends Omit<InspectorProps, 'onLocate' | 'onClose' | 'onFollow' | 'following'> {
  movable?: boolean;
  short: string;
}

const KIND_ICON: Record<Kind, LucideIcon> = {
  loader: Archive,
  printer: Layers,
  spi: Eye,
  mounter: Cpu,
  reflow: Flame,
  aoi: Eye,
  coater: ShieldCheck,
  fct: Activity,
  unloader: Archive,
};

function describe(id: string, minutes: number, amrPhase: (i: number) => 'moving' | 'docked'): Described | null {
  const ratio = minutes / 720;
  if (id.startsWith('AMR-')) {
    const i = Number(id.slice(4)) - 1;
    const docked = amrPhase(i) === 'docked';
    return {
      icon: Bot,
      kicker: 'AMR · 洁净车间物流',
      title: `${id} 料框转运`,
      short: `${id} 料框转运`,
      tone: docked ? 'info' : 'ok',
      status: docked ? '停靠装卸中' : '行驶中 · 1.2 m/s',
      rows: [
        ['当前任务', AMR_TASKS[i]],
        ['载具', 'PCBA 防静电料框'],
        ['电量', `${Math.round(86 - i * 9 - ratio * 18)}%`],
        ['今日搬运', `${Math.round(120 + ratio * 260 - i * 14)} 次`],
      ],
      movable: true,
    };
  }
  if (id.startsWith('MSD-')) {
    const k = Number(id.slice(4));
    return {
      icon: Archive,
      kicker: 'MSD · 湿敏元件管控',
      title: `防潮柜 ${id}`,
      short: `防潮柜 ${id}`,
      tone: 'ok',
      status: '湿度受控',
      rows: [
        ['柜内湿度', `${(2.4 + k * 0.13).toFixed(1)} % RH`],
        ['温度', '24.6 °C'],
        ['在库料盘', `${96 + k * 7} 盘`],
        ['MSL 管控', 'Level 3 · 168 h'],
      ],
    };
  }
  const [lineId, ...rest] = id.split('-');
  const code = rest.join('-');
  const li = LINES.findIndex((l) => l.id === lineId);
  const si = STATIONS.findIndex((s) => s.code === code);
  if (li < 0 || si < 0) return null;
  const line = LINES[li];
  const s = STATIONS[si];
  const warn = id === ALERT_ID;
  const boards = Math.round((1800 + ratio * 4100) * line.share);
  const specific: [string, string][] = {
    loader: [
      ['料框', '8 / 8 槽'],
      ['上板节拍', `${line.takt} s`],
    ],
    printer: [
      ['印刷压力', '6.5 kg'],
      ['钢网寿命', '12,480 / 80,000 次'],
    ],
    spi: [
      ['锡膏体积', '98.6 %'],
      ['SPI 直通率', '99.82 %'],
    ],
    mounter: [
      ['贴装速度', '49,200 CPH'],
      ['抛料率', warn ? '0.041 %' : '0.026 %'],
      ['飞达', warn ? '23 / 24 站 · #17 缺料' : '24 / 24 站'],
    ],
    reflow: [
      ['峰值温度', '246.5 °C'],
      ['残氧浓度', '610 ppm'],
      ['链速', '0.92 m/min'],
    ],
    aoi: [
      ['AOI 直通率', '99.64 %'],
      ['误判率', '0.82 %'],
    ],
    coater: [
      ['涂覆膜厚', '45 μm'],
      ['涂覆良率', '99.91 %'],
    ],
    fct: [
      ['测试通过率', '99.92 %'],
      ['单板测试', '18 s'],
    ],
    unloader: [
      ['料框', `${boards % 8} / 8 槽`],
      ['下线去向', 'AMR → 五厂总装'],
    ],
  }[s.kind] as [string, string][];
  const oee = (line.oee + ((si * 7) % 5) * 0.4 - (warn ? 2.6 : 0)).toFixed(1);
  return {
    icon: KIND_ICON[s.kind],
    kicker: `${line.code} · ${s.code}`,
    title: s.name,
    short: `${line.code} · ${s.name}`,
    tone: warn ? 'warn' : 'ok',
    status: warn ? '预警 · 飞达 #17 缺料，约 6 分钟后待料' : '运行中',
    rows: [['产线', `${line.code} · ${line.product}`], ...specific, ['今日过板', `${boards.toLocaleString()} 块`], ['设备 OEE', `${oee}%`]],
    extra:
      s.kind === 'reflow' ? (
        <div className="tw-insp-extra">
          <MiniBars values={ZONES} max={260} colors={ZONES.map(zoneCss)} labels={ZONES.map((_, i) => `Z${i + 1}`)} />
        </div>
      ) : undefined,
  };
}

/* ==========================================================================
   Component
   ========================================================================== */

export default function SmtTwin3D() {
  const hud = useTwinHud();
  const engineRef = useRef<TwinEngine | null>(null);
  const sceneRef = useRef<SmtScene | null>(null);
  const [activeView, setActiveView] = useState<string | null>(VIEWS[0].key);
  const [overlay, setOverlay] = useState<Overlay>('none');
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(6);
  const [minutes, setMinutes] = useState(115);
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [following, setFollowing] = useState(false);
  const simRef = useRef({ playing: true, speed: 6, overlay: 'none' as Overlay });

  useEffect(() => {
    simRef.current.playing = playing;
    simRef.current.speed = speed;
  }, [playing, speed]);

  useEffect(() => {
    simRef.current.overlay = overlay;
    sceneRef.current?.setOverlay(overlay);
  }, [overlay]);

  const { hostRef, stageRef, labelEls, showHint } = hud;
  useEffect(() => {
    const host = hostRef.current;
    const stage = stageRef.current;
    if (!host || !stage) return;
    const engine = createTwinEngine({
      host,
      stage,
      fov: 30,
      near: 0.5,
      far: 420,
      view: VIEWS[0],
      distance: [6, 120],
      polar: [0.16, 1.32],
      targetBounds: { minX: -30, maxX: 30, minZ: -18, maxZ: 18 },
      shadow: { size: 2048, half: 40, pos: [28, 62, 34], far: 170 },
      fog: [120, 300],
      onHover: setHovered,
      onSelect: (id) => {
        setSelected(id);
        setFollowing(false);
      },
      onUserMove: () => setActiveView(null),
      onWheelBlocked: showHint,
    });
    engineRef.current = engine;
    const built = buildSmt(engine);
    sceneRef.current = built;
    built.setOverlay(simRef.current.overlay);
    engine.setLabels(
      LABELS.map((l) => ({ id: l.id, pos: l.pos })),
      (id) => labelEls.current[id] ?? null,
    );

    let acc = 0;
    engine.onTick((dt, t) => {
      const { playing: on, speed: spd } = simRef.current;
      built.tick(dt, t, on ? SPEED_MULT[spd] : 0);
      if (!on) return;
      acc += dt * (spd / 60);
      if (acc >= 0.2) {
        const step = acc;
        acc = 0;
        setMinutes((m) => (m + step >= 720 ? 0 : m + step));
      }
    });

    return () => {
      engine.dispose();
      engineRef.current = null;
      sceneRef.current = null;
    };
  }, [hostRef, stageRef, labelEls, showHint]);

  const selectId = (id: string | null, focus = true) => {
    const e = engineRef.current;
    setSelected(id);
    setFollowing(false);
    e?.select(id);
    e?.follow(null);
    if (id && focus) {
      e?.focus(id);
      setActiveView(null);
    }
  };

  const goView = (v: ViewPreset) => {
    setActiveView(v.key);
    engineRef.current?.flyTo(v.pos, v.look);
  };

  const goLine = (i: number) => {
    setActiveView(null);
    engineRef.current?.flyTo([-15, 12.5, LINES[i].z + 18], [-1, 1, LINES[i].z]);
  };

  const amrPhase = (i: number) => sceneRef.current?.amrPhase(i) ?? 'moving';
  const info = selected ? describe(selected, minutes, amrPhase) : null;
  const tip = hovered ? (describe(hovered, minutes, amrPhase)?.short ?? null) : null;
  const ratio = minutes / 720;
  const boards = Math.round(1800 + ratio * 4100);

  const panel = (
    <>
      <HudSection icon={Activity} title="实时产出" aside="Live">
        <div className="tw-stats">
          <HudStat label="今日 PCBA" value={boards.toLocaleString()} unit="块" />
          <HudStat label="贴装速度" value="98,400" unit="CPH" />
        </div>
        <div className="tw-note">
          抛料率 <b>0.028%</b> · AOI 直通率 <b>99.64%</b>
        </div>
      </HudSection>
      <HudSection icon={Layers} title="产线状态" aside="3 / 3 运行">
        <div className="tw-rows">
          {LINES.map((l, i) => (
            <HudRow
              key={l.id}
              tone={(i === 1 ? 'warn' : 'ok') as Tone}
              title={l.code}
              sub={i === 1 ? '贴片机 B 飞达缺料预警' : l.product}
              value={`${l.takt}s`}
              onClick={() => goLine(i)}
            />
          ))}
        </div>
      </HudSection>
      <HudSection icon={Eye} title="分析图层">
        <HudSeg
          value={overlay}
          onChange={setOverlay}
          options={[
            { key: 'none', label: '实景', icon: Eye },
            { key: 'thermal', label: '炉温热场', icon: Flame },
            { key: 'amr', label: 'AMR 动线', icon: Route },
            { key: 'esd', label: 'ESD 防护', icon: ShieldCheck },
          ]}
        />
      </HudSection>
      <HudSection icon={Thermometer} title="回流炉温曲线" aside="10 温区">
        <MiniBars values={ZONES} max={260} colors={ZONES.map(zoneCss)} labels={ZONES.map((_, i) => `Z${i + 1}`)} />
        <div className="tw-note">
          峰值 <b>246.5°C</b> · 残氧 <b>610</b> ppm · 链速 <b>0.92</b> m/min
        </div>
      </HudSection>
      <HudSection icon={Boxes} title="五厂核心板卡内供" aside="JIT 2h">
        <HudBar label="FOC 变频板" pct={82} value="2,010" color="var(--accent)" />
        <HudBar label="蒸烤微温控板" pct={76} value="1,520" color="#30b0c7" />
        <HudBar label="嵌洗电源板" pct={75} value="1,210" color="#5e5ce6" />
      </HudSection>
    </>
  );

  return (
    <TwinShell
      hud={hud}
      icon={Cpu}
      kicker="Digital Twin · 电控车间"
      title="SMT 贴装与 PCBA 全流程孪生"
      views={VIEWS}
      activeView={activeView}
      onView={goView}
      labels={LABELS}
      tip={tip}
      panel={panel}
      status={
        <button type="button" className="tw-status" data-tone="warn" onClick={() => selectId(ALERT_ID)}>
          <AlertTriangle size={14} />1 项预警
          <small>SMT-02 · 贴片机 B</small>
        </button>
      }
      inspector={
        info && selected ? (
          <InspectorCard
            {...info}
            following={following}
            onFollow={
              info.movable
                ? () => {
                    const next = !following;
                    setFollowing(next);
                    engineRef.current?.follow(next ? selected : null);
                    if (next) engineRef.current?.focus(selected, 0.9);
                  }
                : undefined
            }
            onLocate={() => {
              engineRef.current?.focus(selected);
              setActiveView(null);
            }}
            onClose={() => selectId(null)}
          />
        ) : null
      }
      onEscape={() => selectId(null)}
      timeline={{
        playing,
        onToggle: () => setPlaying((v) => !v),
        onReset: () => setMinutes(115),
        clock: wallClock(8, minutes),
        minutes,
        max: 720,
        onScrub: setMinutes,
        speed,
        speeds: SPEEDS,
        onSpeed: setSpeed,
        ticks: ['08:00', '11:00', '14:00', '17:00', '20:00'],
      }}
    />
  );
}
