import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Activity,
  AlertTriangle,
  Bot,
  Boxes,
  Container,
  DoorOpen,
  Eye,
  Flame,
  Forklift,
  Package,
  PackageCheck,
  Route,
  SlidersHorizontal,
  Truck,
  Warehouse,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import { createTwinEngine, type TwinEngine, type ViewPreset } from '../twin/engine';
import {
  buildPerson,
  buildRobot,
  canvasTexture,
  contactShadow,
  damp,
  dampAngle,
  easeInOut,
  flowTexture,
  heatTexture,
  lerp,
  proxy,
  rbox,
  ribbonGeometry,
  roundedLoop,
  roundRectPath,
  setFade,
  std,
  wrapAngle,
  type Vec3,
} from '../twin/kit';
import TwinShell, {
  HudBar,
  HudRow,
  HudSection,
  HudSeg,
  HudStat,
  InspectorCard,
  useTwinHud,
  wallClock,
  type InspectorProps,
  type TwinLabel,
} from '../twin/TwinShell';

/* ==========================================================================
   Layout & data
   ========================================================================== */

type Overlay = 'none' | 'density' | 'traffic' | 'congestion';

const PRIORITY = [0xe5484d, 0xf5a524, 0x30a46c];
const PRIORITY_CSS = ['#e5484d', '#f5a524', '#30a46c'];

const ROWS = 21;
const ROW_X0 = -52.4;
const ROW_PITCH = 4.8;
const BAYS = 15;
const LEVELS = 5;
const LEVEL_H = 1.28;
const BAY_LEN = 2.55;
const RACK_Z0 = -35;
const RACK_Z1 = RACK_Z0 + BAYS * BAY_LEN;

const DOCK_XS = [-46, -39, -32, -25, -18, -11, -4, 3, 24, 32, 40];
const DOCKED = [-18, -11, 24];
const MOVING_DOCK = -32;
const TRUCK_Z = 30.9;
const PACK_XS = [-4, 3.2, 10.4, 17.6, 24.8, 32];
const CONVEYOR = { x0: -6.5, x1: 36.5, z: 7.6 };

const VIEWS: ViewPreset[] = [
  { key: 'overview', label: '全景总览', pos: [-70, 84, 118], look: [-4, 0, 5] },
  { key: 'storage', label: '立体存储', pos: [-24, 38, 32], look: [-15, 0, -13] },
  { key: 'pack', label: '分拣包装', pos: [-4, 22, 33], look: [14, 1, 9] },
  { key: 'receiving', label: '来料收货', pos: [58, 30, 58], look: [32, 1, 18] },
  { key: 'shipping', label: '发运月台', pos: [-52, 30, 64], look: [-20, 1, 24] },
  { key: 'yard', label: '月台车场', pos: [-10, 42, 86], look: [-14, 1, 36] },
];

const LABELS: (TwinLabel & { pos: Vec3 })[] = [
  { id: 'storage', code: 'ASRS', text: '高架存储 · 21 排 5 层', pos: [-4, 7.2, -16] },
  { id: 'sort', code: 'SORT', text: '分拣输送线 1.8 m/s', pos: [15, 1.6, CONVEYOR.z] },
  { id: 'pack', code: 'PACK', text: '包装集货 · 6 工位', pos: [28.4, 1.7, 10.6] },
  { id: 'ship', code: 'SHIP', text: '发运月台 D01–D08', pos: [-21.5, 3.1, 24.3] },
  { id: 'recv', code: 'RECV', text: '来料收货 D09–D11', pos: [32, 3.1, 24.3] },
  { id: 'yard', code: 'YARD', text: '车场调度 · 干线进出', pos: [MOVING_DOCK, 4.4, 40] },
];

const SPEEDS = [1, 6, 60, 240] as const;
const SPEED_MULT: Record<number, number> = { 1: 0.35, 6: 1, 60: 2.6, 240: 5 };

const TRUCKS = [
  { id: 'TRK-01', dock: -18, plate: '浙B·5F218', carrier: '顺丰干线', dir: '发运 · 华东 RDC', cab: 0x2b3038 },
  { id: 'TRK-02', dock: -11, plate: '浙B·7K603', carrier: '德邦快运', dir: '发运 · 华南 RDC', cab: 0xf2f3f5 },
  { id: 'TRK-03', dock: 24, plate: '浙B·3M951', carrier: '供应商直送', dir: '来料 · 钣金件', cab: 0x1f4fa8 },
  { id: 'TRK-04', dock: MOVING_DOCK, plate: '浙B·9D427', carrier: '中通快运', dir: '发运 · 华北 RDC', cab: 0x2b3038 },
];

/* ==========================================================================
   Procedural textures
   ========================================================================== */

function cardboardTexture(base: string, tape: string) {
  return canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.03)';
    for (let i = 0; i < 420; i++) ctx.fillRect((i * 73) % 256, (i * 131) % 256, 3, 1);
    ctx.strokeStyle = 'rgba(80, 54, 24, 0.3)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 250);
    ctx.fillStyle = tape;
    ctx.fillRect(0, 114, 256, 28);
    ctx.fillStyle = '#f6f5f1';
    ctx.fillRect(24, 26, 62, 38);
    ctx.fillStyle = '#3f3f46';
    for (let bx = 30; bx < 80; bx += 5) ctx.fillRect(bx, 34, bx % 10 === 0 ? 3 : 1.5, 22);
  });
}

function palletTexture() {
  return canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#5c472d';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#ad8c60' : '#b9996d';
      ctx.fillRect(0, i * 51.2 + 4, 256, 43);
    }
  });
}

function trailerTexture() {
  return canvasTexture(512, 128, (ctx) => {
    ctx.fillStyle = '#f1f2f4';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = 'rgba(100, 110, 125, 0.16)';
    ctx.lineWidth = 1.5;
    for (let x = 24; x < 512; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 6);
      ctx.lineTo(x, 120);
      ctx.stroke();
    }
    ctx.fillStyle = '#cfd3da';
    ctx.fillRect(0, 0, 512, 6);
    ctx.fillRect(0, 118, 512, 10);
    ctx.fillStyle = '#0a84ff';
    ctx.fillRect(0, 100, 512, 5);
  });
}

function floorTexture() {
  return canvasTexture(
    4096,
    2190,
    (ctx, W, H) => {
      const X = (x: number) => ((x + 58) / 116) * W;
      const Z = (z: number) => ((z + 38) / 62) * H;
      const s = W / 116;
      ctx.fillStyle = '#f1f2f4';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(0,0,0,0.04)';
      ctx.lineWidth = 2;
      for (let x = -58; x <= 58; x += 2.4) {
        ctx.beginPath();
        ctx.moveTo(X(x), 0);
        ctx.lineTo(X(x), H);
        ctx.stroke();
      }
      for (let z = -38; z <= 24; z += 2.4) {
        ctx.beginPath();
        ctx.moveTo(0, Z(z));
        ctx.lineTo(W, Z(z));
        ctx.stroke();
      }

      // Row codes at aisle mouths
      ctx.fillStyle = 'rgba(70, 76, 88, 0.55)';
      ctx.font = '600 34px ui-monospace, "SF Mono", Menlo, monospace';
      ctx.textAlign = 'center';
      for (let r = 0; r < ROWS; r++) ctx.fillText(`A${String(r + 1).padStart(2, '0')}`, X(ROW_X0 + r * ROW_PITCH), Z(4.05));

      // Pack & sort zone
      roundRectPath(ctx, X(-7.6), Z(6.2), 45.6 * s, 7.1 * s, 24);
      ctx.fillStyle = 'rgba(10, 132, 255, 0.045)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(10, 132, 255, 0.24)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // AGV lane
      ctx.setLineDash([22, 16]);
      ctx.strokeStyle = 'rgba(10, 132, 255, 0.38)';
      ctx.lineWidth = 3.5;
      roundRectPath(ctx, X(-50), Z(4.6), 96 * s, 9.6 * s, 3 * s);
      ctx.stroke();

      // Receiving staging (dashed)
      ctx.strokeStyle = 'rgba(213, 169, 120, 0.95)';
      ctx.lineWidth = 5;
      ctx.strokeRect(X(21), Z(14.6), 30 * s, 6 * s);
      ctx.setLineDash([]);

      // Dock lanes
      ctx.strokeStyle = 'rgba(213, 169, 120, 0.9)';
      ctx.lineWidth = 4;
      DOCK_XS.forEach((dx) => ctx.strokeRect(X(dx - 1.5), Z(20.2), 3 * s, 3.5 * s));

      // Walkway
      ctx.strokeStyle = 'rgba(242, 182, 54, 0.85)';
      ctx.lineWidth = 4;
      [15.3, 15.9].forEach((z) => {
        ctx.beginPath();
        ctx.moveTo(X(-56), Z(z));
        ctx.lineTo(X(56), Z(z));
        ctx.stroke();
      });

      ctx.textAlign = 'left';
      ctx.font = '500 28px ui-monospace, "SF Mono", Menlo, monospace';
      ctx.fillStyle = 'rgba(70, 76, 88, 0.45)';
      ctx.fillText('PACK & SORT', X(-7), Z(6.0));
      ctx.fillText('RECEIVING STAGING', X(21.2), Z(14.3));
      ctx.fillText('AGV LANE  ·  1.0 m/s', X(-49.6), Z(14.0));
    },
    { aniso: 8 },
  );
}

function yardTexture() {
  return canvasTexture(
    2048,
    720,
    (ctx, W, H) => {
      const X = (x: number) => ((x + 58) / 116) * W;
      const Z = (z: number) => ((z - 24.4) / 41) * H;
      ctx.fillStyle = '#e4e6ea';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 4;
      DOCK_XS.forEach((dx) =>
        [-1.9, 1.9].forEach((o) => {
          ctx.beginPath();
          ctx.moveTo(X(dx + o), Z(25));
          ctx.lineTo(X(dx + o), Z(44));
          ctx.stroke();
        }),
      );
      ctx.setLineDash([30, 22]);
      ctx.strokeStyle = 'rgba(242, 182, 54, 0.9)';
      ctx.beginPath();
      ctx.moveTo(0, Z(52));
      ctx.lineTo(W, Z(52));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(70, 76, 88, 0.4)';
      ctx.font = '500 22px ui-monospace, "SF Mono", Menlo, monospace';
      ctx.textAlign = 'center';
      DOCK_XS.forEach((dx, i) => ctx.fillText(`D${String(i + 1).padStart(2, '0')}`, X(dx), Z(45.6)));
    },
    { aniso: 8 },
  );
}

/* ==========================================================================
   Vehicles
   ========================================================================== */

function buildTruck(trailerTex: THREE.Texture, cabColor: number) {
  const truck = new THREE.Group();
  const cab = std(cabColor, 0.3, 0.25);
  const side = new THREE.MeshStandardMaterial({ map: trailerTex, roughness: 0.5, metalness: 0.08 });
  const plain = std(0xeef0f3, 0.5, 0.06);
  const chrome = std(0xc9ced6, 0.24, 0.85);
  const tire = std(0x1a1d22, 0.85);
  const glass = std(0x141b26, 0.12, 0.5);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x: number, y: number, z: number, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    truck.add(m);
    return m;
  };
  add(new THREE.BoxGeometry(2.52, 2.82, 12.6), [side, side, plain, plain, plain, plain], 0, 2.48, 0);
  add(new THREE.BoxGeometry(1.45, 0.28, 11.8), tire, 0, 0.94, 0.2);
  add(new THREE.BoxGeometry(1.15, 0.34, 6.2), tire, 0, 0.8, 7.6);
  add(rbox(2.26, 2.05, 1.95, 0.14), cab, 0, 2.02, 7.85);
  add(rbox(2.14, 0.45, 1.15, 0.12), cab, 0, 3.12, 7.55).rotation.x = 0.22;
  add(new THREE.BoxGeometry(2.04, 0.72, 0.06), glass, 0, 2.44, 8.83, false);
  [-1.13, 1.13].forEach((x) => add(new THREE.BoxGeometry(0.05, 0.66, 1.1), glass, x, 2.42, 7.95, false));
  add(rbox(1.78, 1.25, 1.85, 0.12), cab, 0, 1.56, 9.7);
  [-1.02, 1.02].forEach((x) => add(rbox(0.42, 0.62, 1.45, 0.1), cab, x, 1.15, 9.8));
  add(new THREE.BoxGeometry(1.36, 0.96, 0.08), chrome, 0, 1.54, 10.64, false);
  add(rbox(2.32, 0.34, 0.24, 0.06), chrome, 0, 0.78, 10.74);
  [-1.14, 1.14].forEach((x) => {
    add(new THREE.CylinderGeometry(0.055, 0.055, 2.5, 10), chrome, x, 2.4, 6.82);
    add(new THREE.CylinderGeometry(0.28, 0.28, 1.45, 16), chrome, x * 0.86, 0.76, 7.85).rotation.x = Math.PI / 2;
  });
  const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.34, 20);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.36, 12);
  hubGeo.rotateZ(Math.PI / 2);
  const wheels: THREE.Mesh[] = [];
  [-4.6, -3.45, 5.7, 6.85, 9.85].forEach((z) =>
    [-1.03, 1.03].forEach((x) => {
      const w = add(wheelGeo, tire, x, 0.48, z);
      w.add(new THREE.Mesh(hubGeo, chrome));
      wheels.push(w);
    }),
  );
  truck.add(contactShadow(2.6, 22, 0.32));
  truck.children[truck.children.length - 1].position.z = 2.2;
  return { group: truck, wheels };
}

interface ForkliftRig {
  group: THREE.Group;
  carriage: THREE.Group;
  innerMast: THREE.Group;
  cargo: THREE.Object3D;
  wheels: THREE.Mesh[];
}

function buildForklift(palletTex: THREE.Texture, boxTex: THREE.Texture, cargoColor: number | undefined, reach: boolean): ForkliftRig {
  const group = new THREE.Group();
  const body = std(reach ? 0xffa31a : 0xffb340, 0.34, 0.15);
  const weight = std(0x2b2f36, 0.45, 0.3);
  const steel = std(0x1e2229, 0.55, 0.35);
  const tire = std(0x15181d, 0.88);
  const chrome = std(0xdbe1ea, 0.2, 0.85);
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, shadow = false) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    parent.add(m);
    return m;
  };
  add(group, new THREE.BoxGeometry(1.12, 0.26, 1.95), steel, 0, 0.3, -0.32, true);
  add(group, rbox(1.18, 0.56, 1.36, 0.1), body, 0, 0.68, -0.22, true);
  const cwGeo = new THREE.CylinderGeometry(0.59, 0.59, 0.68, 22, 1, false, Math.PI * 0.5, Math.PI);
  cwGeo.rotateY(Math.PI * 0.5);
  add(group, cwGeo, weight, 0, 0.68, -0.88, true);

  const wheels: THREE.Mesh[] = [];
  const fw = new THREE.CylinderGeometry(0.32, 0.32, 0.25, 18);
  fw.rotateZ(Math.PI / 2);
  const rw = new THREE.CylinderGeometry(0.24, 0.24, 0.21, 18);
  rw.rotateZ(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(0.14, 0.14, 0.27, 12);
  hub.rotateZ(Math.PI / 2);
  [-0.58, 0.58].forEach((x) => {
    const w = add(group, fw, tire, x, 0.32, 0.36, true);
    w.add(new THREE.Mesh(hub, chrome));
    wheels.push(w);
  });
  [-0.49, 0.49].forEach((x) => {
    const w = add(group, rw, tire, x, 0.24, -0.96, true);
    w.add(new THREE.Mesh(hub, chrome));
    wheels.push(w);
  });

  add(group, new THREE.BoxGeometry(0.46, 0.12, 0.44), steel, 0, 1.02, -0.38);
  add(group, new THREE.BoxGeometry(0.44, 0.44, 0.1), steel, 0, 1.26, -0.58).rotation.x = -0.15;
  add(group, new THREE.TorusGeometry(0.14, 0.026, 8, 18), steel, 0, 1.46, 0.06).rotation.x = 1.15;
  const driver = buildPerson(0x2f6fd6);
  driver.scale.setScalar(0.92);
  driver.position.set(0, 0.36, -0.36);
  driver.children.splice(driver.children.length - 1, 1);
  group.add(driver);

  [-0.51, 0.51].forEach((x) => {
    add(group, new THREE.BoxGeometry(0.06, 1.34, 0.06), steel, x, 1.56, 0.22, true).rotation.x = -0.16;
    add(group, new THREE.BoxGeometry(0.06, 1.3, 0.06), steel, x, 1.56, -0.82, true);
    add(group, new THREE.BoxGeometry(0.06, 0.06, 1.22), steel, x, 2.18, -0.26);
  });
  for (let z = -0.78; z <= 0.22; z += 0.25) add(group, new THREE.BoxGeometry(1.06, 0.04, 0.045), steel, 0, 2.18, z);
  add(group, new THREE.CylinderGeometry(0.065, 0.075, 0.14, 12), std(0xffb020, 0.3, 0, 0xffb020, 1.6), 0.38, 2.27, -0.72);

  const mastH = reach ? 3.25 : 2.35;
  [-0.38, 0.38].forEach((x) => add(group, new THREE.BoxGeometry(0.095, mastH, 0.14), steel, x, mastH / 2 + 0.18, 0.68, true));
  [0.9, 1.75, mastH].forEach((y) => add(group, new THREE.BoxGeometry(0.84, 0.08, 0.1), steel, 0, y, 0.68));

  const innerMast = new THREE.Group();
  [-0.3, 0.3].forEach((x) => add(innerMast, new THREE.BoxGeometry(0.072, mastH * 0.92, 0.11), steel, x, (mastH * 0.92) / 2 + 0.22, 0.72, true));
  add(innerMast, new THREE.BoxGeometry(0.68, 0.08, 0.12), steel, 0, mastH * 0.92 + 0.2, 0.72);
  group.add(innerMast);

  const carriage = new THREE.Group();
  carriage.position.y = 0.18;
  add(carriage, new THREE.BoxGeometry(0.92, 0.36, 0.08), steel, 0, 0.34, 0.8);
  [0.68, 0.92, 1.08].forEach((y) => add(carriage, new THREE.BoxGeometry(0.88, 0.035, 0.04), steel, 0, y, 0.8));
  [-0.26, 0.26].forEach((x) => {
    add(carriage, new THREE.BoxGeometry(0.11, 0.44, 0.05), steel, x, 0.28, 0.85);
    add(carriage, new THREE.BoxGeometry(0.11, 0.048, 1.12), steel, x, 0.08, 1.38, true);
  });
  const cargo = new THREE.Group();
  add(cargo, new THREE.BoxGeometry(1.02, 0.11, 1.04), new THREE.MeshStandardMaterial({ map: palletTex, roughness: 0.88 }), 0, 0.16, 1.38, true);
  add(
    cargo,
    new THREE.BoxGeometry(0.9, 0.74, 0.9),
    cargoColor ? std(cargoColor, 0.6) : new THREE.MeshStandardMaterial({ map: boxTex, roughness: 0.82 }),
    0,
    0.58,
    1.38,
    true,
  );
  carriage.add(cargo);
  group.add(carriage);
  group.add(contactShadow(1.3, 2.6, 0.28));
  return { group, carriage, innerMast, cargo, wheels };
}

/* ==========================================================================
   Scene
   ========================================================================== */

interface WarehouseScene {
  rowOcc: number[];
  forkliftState: (i: number) => string;
  truckState: (i: number) => string;
  tick: (dt: number, t: number, mult: number) => void;
  setOverlay: (o: Overlay) => void;
}

const FK_PHASES = [
  ['enter', 7, '驶入巷道'],
  ['turn', 1.2, '对位货架'],
  ['lift', 3, '门架举升'],
  ['place', 0.8, '货物上架'],
  ['lower', 2.4, '门架下降'],
  ['turnBack', 1.2, '回正'],
  ['exit', 6, '倒车驶出'],
  ['load', 1.8, '巷口取货'],
] as const;

function buildWarehouse(engine: TwinEngine): WarehouseScene {
  const { scene } = engine;
  const boxA = cardboardTexture('#caa577', '#dab98d');
  const boxB = cardboardTexture('#be9767', '#cfa97a');
  const boxC = cardboardTexture('#d4b387', '#e3c79e');
  const palletTex = palletTexture();
  const trailerTex = trailerTexture();
  const palletMat = new THREE.MeshStandardMaterial({ map: palletTex, roughness: 0.88 });

  const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x: number, y: number, z: number, shadow = false) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    return m;
  };

  /* ── Ground ───────────────────────────────────────────── */
  const apronMat = new THREE.MeshStandardMaterial({ color: 0xe1e4e8, roughness: 0.95 });
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(420, 340), apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(0, -0.36, 20);
  apron.receiveShadow = true;
  scene.add(apron);

  const yardMat = new THREE.MeshStandardMaterial({ map: yardTexture(), roughness: 0.92 });
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(116, 41), yardMat);
  yard.rotation.x = -Math.PI / 2;
  yard.position.set(0, -0.005, 24.4 + 20.5);
  yard.receiveShadow = true;
  scene.add(yard);

  const floorMat = new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.86 });
  const slabSide = std(0xc9cdd4, 0.8);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(116, 0.35, 62), [slabSide, slabSide, floorMat, slabSide, slabSide, slabSide]);
  slab.position.set(0, -0.175, -7);
  slab.receiveShadow = true;
  scene.add(slab);

  /* ── Shell: walls, columns, docks ─────────────────────── */
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.78 });
  const capMat = std(0x3a3f47, 0.5, 0.3);
  scene.add(mesh(new THREE.BoxGeometry(116.6, 2.8, 0.36), wallMat, 0, 1.4, -38.18, true));
  scene.add(mesh(new THREE.BoxGeometry(116.6, 0.06, 0.4), capMat, 0, 2.83, -38.18));
  [-1, 1].forEach((s) => {
    scene.add(mesh(new THREE.BoxGeometry(0.36, 1.4, 62.4), wallMat, s * 58.18, 0.7, -7, true));
    scene.add(mesh(new THREE.BoxGeometry(0.4, 0.06, 62.4), capMat, s * 58.18, 1.43, -7));
  });
  scene.add(mesh(new THREE.BoxGeometry(116.6, 0.95, 0.42), wallMat, 0, 0.475, 24, true));
  scene.add(mesh(new THREE.BoxGeometry(116.6, 0.05, 0.46), capMat, 0, 0.975, 24));
  for (let x = -56; x <= 56; x += 8) scene.add(mesh(new THREE.BoxGeometry(0.28, 3.3, 0.28), capMat, x, 1.65, -37.95, true));

  const sealMat = std(0x2c3440, 0.72);
  const doorMat = std(0xd5d9df, 0.55, 0.2);
  const lightOn = std(0x30d158, 0.3, 0, 0x30d158, 1.8);
  const lightOff = std(0xff453a, 0.3, 0, 0xff453a, 1.2);
  const docks = DOCK_XS.map((dx, i) => {
    scene.add(mesh(new THREE.BoxGeometry(2.75, 2.4, 0.06), std(0x1a1d22, 0.8), dx, 1.22, 24.16));
    const door = mesh(new THREE.BoxGeometry(2.75, 2.35, 0.08), doorMat, dx, 1.25, 24.24);
    for (let k = 1; k < 8; k++) door.add(mesh(new THREE.BoxGeometry(2.74, 0.015, 0.09), std(0xb8bec7, 0.5, 0.2), 0, -1.175 + k * 0.294, 0));
    scene.add(door);
    [-1.46, 1.46].forEach((o) => scene.add(mesh(new THREE.BoxGeometry(0.24, 2.65, 0.48), sealMat, dx + o, 1.38, 24.4, true)));
    scene.add(mesh(new THREE.BoxGeometry(3.16, 0.26, 0.48), sealMat, dx, 2.6, 24.4, true));
    const light = mesh(new THREE.BoxGeometry(0.14, 0.14, 0.05), lightOff, dx + 1.75, 2.2, 24.66);
    scene.add(light);
    const p = proxy(3.2, 2.8, 0.8);
    p.position.set(dx, 1.4, 24.4);
    scene.add(p);
    engine.addPickable(p, `D-${String(i + 1).padStart(2, '0')}`);
    return { x: dx, door, light, open: DOCKED.includes(dx) ? 1 : 0 };
  });

  /* ── High-bay racking (instanced) ─────────────────────── */
  const upr: THREE.Matrix4[] = [];
  const brace: THREE.Matrix4[] = [];
  const guard: THREE.Matrix4[] = [];
  const beam: THREE.Matrix4[] = [];
  const pal: THREE.Matrix4[] = [];
  const cartons: THREE.Matrix4[][] = [[], [], []];
  const rowOcc: number[] = [];
  const dummy = new THREE.Object3D();
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const push = (arr: THREE.Matrix4[], x: number, y: number, z: number, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, ry, rz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    arr.push(dummy.matrix.clone());
  };

  for (let r = 0; r < ROWS; r++) {
    const rx = ROW_X0 + r * ROW_PITCH;
    const faces = r === 0 ? [0] : [-0.66, 0.66];
    let filled = 0;
    let total = 0;
    const hot = 1 - Math.min(1, Math.abs(rx + 12) / 44);
    faces.forEach((fx) => {
      const cx = rx + fx;
      push(guard, cx, 0.28, RACK_Z1 + 0.12);
      for (let lv = 0; lv < LEVELS; lv++) push(brace, cx, 0.68 + lv * LEVEL_H, RACK_Z1, 0, lv % 2 ? -0.62 : 0.62);
      for (let b = 0; b <= BAYS; b++) {
        const bz = RACK_Z0 + b * BAY_LEN;
        [-0.48, 0.48].forEach((ox) => push(upr, cx + ox, (LEVELS * LEVEL_H) / 2 + 0.25, bz));
        if (b === BAYS) continue;
        const mid = bz + BAY_LEN / 2;
        for (let lv = 0; lv < LEVELS; lv++) {
          const ly = 0.2 + lv * LEVEL_H;
          [-0.48, 0.48].forEach((ox) => push(beam, cx + ox, ly, mid));
          [-0.62, 0.62].forEach((pz) => {
            total++;
            if (rand() > 0.8 + hot * 0.12) return;
            filled++;
            const wz = mid + pz;
            push(pal, cx, ly + 0.08, wz);
            if (rand() > 0.35) {
              [-0.26, 0.26].forEach((cz) => {
                const bh = 0.48 + rand() * 0.38;
                push(cartons[Math.floor(rand() * 3)], cx, ly + 0.14 + bh / 2, wz + cz, (rand() - 0.5) * 0.07, 0, 0.86, bh / 0.72, 0.46);
              });
            } else {
              const bh = 0.68 + rand() * 0.26;
              push(cartons[Math.floor(rand() * 3)], cx, ly + 0.14 + bh / 2, wz, (rand() - 0.5) * 0.06, 0, 0.92, bh / 0.72, 0.94);
            }
          });
        }
      }
    });
    rowOcc.push(filled / total);
    const p = proxy(r === 0 ? 1.1 : 2.42, LEVELS * LEVEL_H + 0.5, BAYS * BAY_LEN);
    p.position.set(rx, (LEVELS * LEVEL_H + 0.5) / 2, (RACK_Z0 + RACK_Z1) / 2);
    p.userData.focus = { phi: 0.9, theta: -0.62, radius: 44 };
    scene.add(p);
    engine.addPickable(p, `A${String(r + 1).padStart(2, '0')}`);
  }

  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, arr: THREE.Matrix4[], cast = true) => {
    const im = new THREE.InstancedMesh(geo, mat, arr.length);
    arr.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = cast;
    im.receiveShadow = true;
    scene.add(im);
  };
  const rackBlue = std(0x2f5f9a, 0.45, 0.2);
  inst(new THREE.BoxGeometry(0.065, LEVELS * LEVEL_H + 0.5, 0.065), rackBlue, upr);
  inst(new THREE.BoxGeometry(0.045, 1.32, 0.045), rackBlue, brace, false);
  inst(new THREE.BoxGeometry(0.95, 0.54, 0.14), std(0xf2b636, 0.4), guard, false);
  inst(new THREE.BoxGeometry(0.05, 0.075, BAY_LEN - 0.06), std(0xe0782b, 0.45, 0.15), beam, false);
  inst(new THREE.BoxGeometry(1.06, 0.11, 1.08), palletMat, pal, false);
  const cartonGeo = new THREE.BoxGeometry(0.96, 0.72, 0.96);
  [boxA, boxB, boxC].forEach((tex, i) => inst(cartonGeo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.84 }), cartons[i]));

  /* ── Sortation conveyor with live parcels ─────────────── */
  const convLen = CONVEYOR.x1 - CONVEYOR.x0;
  const convX = (CONVEYOR.x0 + CONVEYOR.x1) / 2;
  const beltTex = canvasTexture(
    64,
    32,
    (ctx) => {
      ctx.fillStyle = '#2a2e35';
      ctx.fillRect(0, 0, 64, 32);
      ctx.fillStyle = '#3c424c';
      for (let x = 0; x < 64; x += 16) ctx.fillRect(x, 0, 6, 32);
    },
    { wrap: true },
  );
  beltTex.repeat.set(convLen / 0.32, 1);
  const conv = new THREE.Group();
  conv.position.set(convX, 0, CONVEYOR.z);
  conv.add(mesh(new THREE.BoxGeometry(convLen, 0.16, 1.1), std(0x4b5260, 0.45, 0.4), 0, 0.66, 0, true));
  conv.add(mesh(new THREE.BoxGeometry(convLen, 0.02, 0.92), new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.7 }), 0, 0.75, 0));
  [-0.52, 0.52].forEach((z) => conv.add(mesh(new THREE.BoxGeometry(convLen, 0.12, 0.05), std(0xc9ced6, 0.26, 0.85), 0, 0.8, z)));
  for (let x = -convLen / 2 + 0.5; x <= convLen / 2; x += 3) {
    [-0.45, 0.45].forEach((z) => conv.add(mesh(new THREE.BoxGeometry(0.06, 0.6, 0.06), std(0x2a2e35, 0.5, 0.3), x, 0.3, z)));
  }
  conv.add(contactShadow(convLen, 1.1, 0.25));
  const convProxy = proxy(convLen, 1, 1.3);
  conv.add(convProxy);
  engine.addPickable(convProxy, 'CONV');
  scene.add(conv);

  const PARCELS = 46;
  const parcels = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: boxC, roughness: 0.8 }), PARCELS);
  parcels.castShadow = true;
  const parcelData = Array.from({ length: PARCELS }, (_, i) => {
    const w = 0.38 + rand() * 0.26;
    const h = 0.22 + rand() * 0.26;
    const d = 0.32 + rand() * 0.3;
    const pr = rand();
    parcels.setColorAt(i, new THREE.Color(pr < 0.12 ? 0xf3a0a2 : pr < 0.24 ? 0xf8d38a : 0xffffff));
    return { x: CONVEYOR.x0 + (i / PARCELS) * convLen + rand() * 0.4, w, h, d, z: (rand() - 0.5) * 0.3, ry: (rand() - 0.5) * 0.3 };
  });
  scene.add(parcels);

  /* ── Pack stations ────────────────────────────────────── */
  const benchMat = std(0xdfe3e8, 0.5, 0.1);
  const workers: THREE.Group[] = [];
  PACK_XS.forEach((px, i) => {
    const g = new THREE.Group();
    g.position.set(px, 0, 10.6);
    g.add(mesh(rbox(3.2, 0.08, 1.45, 0.03), benchMat, 0, 0.9, 0, true));
    [-1.45, 1.45].forEach((x) => g.add(mesh(new THREE.BoxGeometry(0.08, 0.86, 1.3), std(0x4b5260, 0.45, 0.4), x, 0.43, 0)));
    g.add(mesh(rbox(0.5, 0.36, 0.06, 0.02), std(0x1c1e22, 0.4), -0.8, 1.22, -0.5));
    g.add(mesh(new THREE.PlaneGeometry(0.44, 0.3), std(0x0b1220, 0.2, 0, 0x2c6ecb, 0.7), -0.8, 1.22, -0.468));
    for (let k = 0; k < 3; k++) g.add(mesh(rbox(0.5, 0.42, 0.5, 0.03), std(PRIORITY[(i + k) % 3], 0.6), -0.95 + k * 0.92, 0.21, 2.05, true));
    g.add(mesh(rbox(0.52, 0.3, 0.42, 0.03), new THREE.MeshStandardMaterial({ map: boxA, roughness: 0.84 }), 0.5, 1.09, 0, true));
    g.add(contactShadow(3.2, 1.45, 0.26));
    const w = buildPerson(i % 2 ? 0x5e9be8 : 0xffb340);
    w.position.set(0.2, 0, 1.15);
    w.rotation.y = Math.PI;
    g.add(w);
    workers.push(w);
    const p = proxy(3.3, 1.8, 2.8);
    p.position.z = 0.6;
    g.add(p);
    engine.addPickable(p, `P-0${i + 1}`);
    scene.add(g);
  });

  /* ── Outbound staging & inbound receiving pallets ─────── */
  for (let i = 0; i < 36; i++) {
    const sx = -47 + i * 1.48;
    if (Math.abs(sx - 6) < 3) continue;
    scene.add(mesh(new THREE.BoxGeometry(0.95, 0.1, 0.95), palletMat, sx, 0.05, 21.6));
    const h = 0.56 + (i % 3) * 0.16;
    scene.add(mesh(rbox(0.84, h, 0.84, 0.03), std(PRIORITY[i % 3], 0.62), sx, 0.1 + h / 2, 21.6, true));
  }
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 12; c++) {
      if ((r * 5 + c) % 7 === 3) continue;
      const x = 22.6 + c * 2.4;
      const z = 15.6 + r * 1.9;
      scene.add(mesh(new THREE.BoxGeometry(1.0, 0.1, 1.0), palletMat, x, 0.05, z));
      const h = 0.7 + ((r + c) % 3) * 0.22;
      scene.add(mesh(new THREE.BoxGeometry(0.9, h, 0.9), new THREE.MeshStandardMaterial({ map: [boxA, boxB, boxC][(r + c) % 3], roughness: 0.84 }), x, 0.1 + h / 2, z, true));
    }
  const scanner = buildPerson(0xffb340);
  scanner.position.set(36, 0, 13.6);
  scene.add(scanner);

  /* ── Forklifts ────────────────────────────────────────── */
  interface RackFk {
    rig: ForkliftRig;
    a: [number, number];
    b: [number, number];
    rackYaw: number;
    maxLift: number;
    phase: number;
    t: number;
    yaw: number;
  }
  const rackCfg: { x: number; depth: number; yaw: number; lift: number; color?: number; offset: number }[] = [
    { x: -21.2, depth: -10.5, yaw: -Math.PI / 2, lift: 4.15, offset: 0 },
    { x: -11.6, depth: -6.5, yaw: Math.PI / 2, lift: 3.85, color: 0xf5a524, offset: 9 },
    { x: -30.8, depth: -14, yaw: Math.PI / 2, lift: 4.35, offset: 15 },
    { x: -40.4, depth: -9, yaw: -Math.PI / 2, lift: 3.6, color: 0xe5484d, offset: 5 },
  ];
  const rackFks: RackFk[] = rackCfg.map((c) => {
    const rig = buildForklift(palletTex, boxA, c.color, true);
    scene.add(rig.group);
    const fk: RackFk = { rig, a: [c.x, 15], b: [c.x, c.depth], rackYaw: c.yaw, maxLift: c.lift, phase: 0, t: 0, yaw: Math.PI };
    let rem = c.offset;
    while (rem > FK_PHASES[fk.phase][1]) {
      rem -= FK_PHASES[fk.phase][1];
      fk.phase = (fk.phase + 1) % FK_PHASES.length;
    }
    fk.t = rem;
    return fk;
  });

  interface PatrolFk {
    rig: ForkliftRig;
    curve: THREE.CatmullRomCurve3;
    len: number;
    u: number;
    dwell: number;
    yaw: number;
    stops: number[];
  }
  const patrolCfg = [
    { box: [-26, 14, 17.2, 19.6], color: 0xe5484d, u: 0.1 },
    { box: [6, 38, 16.4, 19.8], color: 0x30a46c, u: 0.5 },
    { box: [-44, -12, 16.6, 19.4], color: 0xf5a524, u: 0.8 },
  ];
  const patrolFks: PatrolFk[] = patrolCfg.map((c) => {
    const rig = buildForklift(palletTex, boxA, c.color, false);
    scene.add(rig.group);
    const curve = roundedLoop(c.box[0], c.box[1], c.box[2], c.box[3], 1.1);
    return { rig, curve, len: curve.getLength(), u: c.u, dwell: 0, yaw: 0, stops: [0.12, 0.62] };
  });
  const allFk = [...patrolFks.map((p) => p.rig), ...rackFks.map((r) => r.rig)];
  allFk.forEach((rig, i) => {
    const p = proxy(1.4, 2.6, 3.2);
    p.position.z = 0.3;
    // Aisle trucks are framed from above, looking down the aisle.
    if (i >= patrolFks.length) p.userData.focus = { phi: 0.62, theta: 0.16, radius: 17 };
    rig.group.add(p);
    engine.addPickable(p, `FL-0${i + 1}`);
  });

  const setMast = (rig: ForkliftRig, lift: number) => {
    rig.carriage.position.y = lift;
    rig.innerMast.position.y = Math.max(0, lift - 1.35) * 0.62;
  };

  /* ── AGVs on the cross-aisle loop ─────────────────────── */
  const agvLoop = roundedLoop(-50, 46, 4.6, 14.2, 3);
  const agvLen = agvLoop.getLength();
  const agvs = [0.05, 0.38, 0.71].map((u, i) => {
    const g = buildRobot('cart', 0x0a84ff);
    const p = proxy(0.95, 1.1, 1.25);
    g.add(p);
    engine.addPickable(p, `AGV-0${i + 1}`);
    scene.add(g);
    return { g, u, dwell: 0, yaw: 0 };
  });
  const agvStops = PACK_XS.map((x) => {
    const pts = agvLoop.getSpacedPoints(400);
    let best = 0;
    let bd = Infinity;
    pts.forEach((p, k) => {
      const d = (p.x - x) ** 2 + (p.z - 14.2) ** 2;
      if (d < bd) {
        bd = d;
        best = k;
      }
    });
    return best / 400;
  });

  /* ── Trucks ───────────────────────────────────────────── */
  const trucks = TRUCKS.map((cfg) => {
    const t = buildTruck(trailerTex, cfg.cab);
    t.group.position.set(cfg.dock, 0, cfg.dock === MOVING_DOCK ? 58 : TRUCK_Z);
    const p = proxy(2.7, 3.9, 22);
    p.position.z = 2.2;
    t.group.add(p);
    engine.addPickable(p, cfg.id);
    scene.add(t.group);
    return t;
  });
  const moving = trucks[3];
  const TRUCK_CYCLE = [
    ['arrive', 12],
    ['docked', 16],
    ['depart', 10],
    ['away', 7],
  ] as const;
  let truckPhase = 1;
  let truckT = 4;
  let truckZ = TRUCK_Z;

  /* ── Overlays ─────────────────────────────────────────── */
  const slabBounds = { minX: -58, maxX: 58, minZ: -38, maxZ: 24 };
  const floorPlane = (map: THREE.Texture) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(116, 62),
      new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, 0.035, -7);
    m.renderOrder = 2;
    return m;
  };

  const ovDensity = new THREE.Group();
  {
    // Pick frequency along each aisle: fast movers sit near the aisle mouth
    // and in the middle aisles closest to pack-out.
    const spots: { x: number; z: number; r: number; v: number }[] = [];
    for (let r = 0; r < ROWS - 1; r++) {
      const ax = ROW_X0 + r * ROW_PITCH + ROW_PITCH / 2;
      const hotX = 1 - Math.min(1, Math.abs(ax + 14) / 40);
      const occ = (rowOcc[r] + rowOcc[r + 1]) / 2;
      for (let z = RACK_Z0 + 1.5; z < RACK_Z1; z += 2.6) {
        const front = (z - RACK_Z0) / (RACK_Z1 - RACK_Z0);
        spots.push({ x: ax, z, r: 2.3, v: occ * (0.08 + hotX * (0.2 + front * front * 0.64)) });
      }
      spots.push({ x: ax, z: RACK_Z1 + 1.0, r: 2.2, v: 0.1 + hotX * 0.24 });
    }
    PACK_XS.forEach((x) => spots.push({ x, z: 10.4, r: 3, v: 0.26 }));
    ovDensity.add(floorPlane(heatTexture(spots, slabBounds, 1024)));
  }

  const flowMats: THREE.Texture[] = [];
  const ribbon = (pts: THREE.Vector3[], width: number, color: string, closed: boolean) => {
    const tex = flowTexture(color);
    flowMats.push(tex);
    const m = new THREE.Mesh(
      ribbonGeometry(pts.map((p) => p.clone().setY(0.045)), width, closed),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
    );
    m.renderOrder = 3;
    return m;
  };
  const ovTraffic = new THREE.Group();
  patrolFks.forEach((p) => ovTraffic.add(ribbon(p.curve.getSpacedPoints(160), 1.3, '#ff9f0a', true)));
  rackFks.forEach((f) =>
    ovTraffic.add(ribbon([new THREE.Vector3(f.a[0], 0, f.a[1]), new THREE.Vector3(f.b[0], 0, f.b[1])], 1.3, '#ff9f0a', false)),
  );
  ovTraffic.add(ribbon(agvLoop.getSpacedPoints(300), 1.0, '#0a84ff', true));
  ovTraffic.add(
    ribbon(
      [new THREE.Vector3(56, 0, 52), new THREE.Vector3(-56, 0, 52)],
      2.2,
      '#8e8e93',
      false,
    ),
  );

  const blobTex = canvasTexture(
    128,
    128,
    (ctx) => {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 62);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    },
    { srgb: false },
  );
  const ovCongestion = new THREE.Group();
  const blobs = [
    { x: -15, z: 20.4, r: 13, c: 0xff453a },
    { x: 12, z: 11, r: 10, c: 0xff9f0a },
    { x: 35, z: 17.5, r: 9, c: 0xff9f0a },
    { x: MOVING_DOCK, z: 30, r: 7, c: 0xff453a },
  ].map((b) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: blobTex, color: b.c, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(b.x, 0.05, b.z);
    m.scale.set(b.r, b.r, 1);
    m.renderOrder = 3;
    m.userData.r = b.r;
    ovCongestion.add(m);
    return m;
  });

  const overlays: Record<Exclude<Overlay, 'none'>, THREE.Group> = {
    density: ovDensity,
    traffic: ovTraffic,
    congestion: ovCongestion,
  };
  const fade: Record<Exclude<Overlay, 'none'>, number> = { density: 0, traffic: 0, congestion: 0 };
  Object.values(overlays).forEach((g) => {
    setFade(g, 0);
    scene.add(g);
  });
  let overlay: Overlay = 'none';

  engine.onTheme((p) => {
    floorMat.color.setHex(p.slab);
    yardMat.color.setHex(p.slab);
    apronMat.color.setHex(p.apron);
    wallMat.color.setHex(p.wall);
  });

  /* ── Per-frame update ─────────────────────────────────── */
  let st = 0;
  const tan = new THREE.Vector3();
  const pm = new THREE.Matrix4();
  const pq = new THREE.Quaternion();
  const pe = new THREE.Euler();
  const pv = new THREE.Vector3();
  const ps = new THREE.Vector3();

  const followLoop = (
    o: { u: number; dwell: number; yaw: number },
    curve: THREE.CatmullRomCurve3,
    len: number,
    speed: number,
    stops: number[],
    dwellFor: number,
    sdt: number,
    dt: number,
    obj: THREE.Object3D,
  ) => {
    let movingNow = false;
    if (o.dwell > 0) o.dwell -= sdt;
    else if (sdt > 0) {
      const prev = o.u;
      o.u = (o.u + (sdt * speed) / len) % 1;
      movingNow = true;
      const hit = stops.find((s) => (prev < s && o.u >= s) || (prev > o.u && (s > prev || s <= o.u)));
      if (hit !== undefined) {
        o.u = hit;
        o.dwell = dwellFor;
      }
    }
    const p = curve.getPointAt(o.u);
    obj.position.set(p.x, 0, p.z);
    curve.getTangentAt(o.u, tan);
    o.yaw = dampAngle(o.yaw, Math.atan2(tan.x, tan.z), 7, dt);
    obj.rotation.y = o.yaw;
    return movingNow;
  };

  return {
    rowOcc,
    forkliftState: (i) => {
      if (i < patrolFks.length) return patrolFks[i].dwell > 0 ? '装卸作业' : '月台转运';
      const f = rackFks[i - patrolFks.length];
      return f ? FK_PHASES[f.phase][2] : '';
    },
    truckState: (i) => {
      if (i < 3) return i === 2 ? '卸货中' : '装车中';
      return ({ arrive: '倒车入库', docked: '装车中', depart: '驶离月台', away: '车场待命' } as const)[TRUCK_CYCLE[truckPhase][0]];
    },
    setOverlay: (o) => (overlay = o),
    tick: (dt, t, mult) => {
      const sdt = dt * mult;
      st += sdt;

      // Rack forklifts: drive in → turn → lift → put away → lower → reverse out
      rackFks.forEach((f) => {
        f.t += sdt;
        while (f.t >= FK_PHASES[f.phase][1]) {
          f.t -= FK_PHASES[f.phase][1];
          f.phase = (f.phase + 1) % FK_PHASES.length;
        }
        const [name, dur] = FK_PHASES[f.phase];
        const k = easeInOut(f.t / dur);
        const aisleYaw = Math.atan2(f.b[0] - f.a[0], f.b[1] - f.a[1]);
        let x = f.b[0];
        let z = f.b[1];
        let lift = 0.18;
        let roll = 0;
        if (name === 'enter') {
          x = lerp(f.a[0], f.b[0], k);
          z = lerp(f.a[1], f.b[1], k);
          f.yaw = aisleYaw;
          roll = 1;
        } else if (name === 'turn') f.yaw = aisleYaw + wrapAngle(f.rackYaw - aisleYaw) * k;
        else if (name === 'lift') lift = lerp(0.18, f.maxLift, k);
        else if (name === 'place') lift = f.maxLift;
        else if (name === 'lower') lift = lerp(f.maxLift, 0.18, k);
        else if (name === 'turnBack') f.yaw = f.rackYaw + wrapAngle(aisleYaw - f.rackYaw) * k;
        else if (name === 'exit') {
          x = lerp(f.b[0], f.a[0], k);
          z = lerp(f.b[1], f.a[1], k);
          f.yaw = aisleYaw;
          roll = -1;
        } else {
          x = f.a[0];
          z = f.a[1];
        }
        f.rig.cargo.visible = !(name === 'lower' || name === 'turnBack' || name === 'exit');
        f.rig.group.position.set(x, 0, z);
        f.rig.group.rotation.y = f.yaw;
        setMast(f.rig, lift);
        if (roll) f.rig.wheels.forEach((w) => (w.rotation.x += roll * sdt * 4.2 * Math.sin(Math.PI * Math.min(1, f.t / dur))));
      });

      // Dock forklifts: rounded loops with load / unload stops
      patrolFks.forEach((f) => {
        const movingNow = followLoop(f, f.curve, f.len, 2.4, f.stops, 2.6, sdt, dt, f.rig.group);
        const lift = f.dwell > 0 ? 0.18 + Math.sin(Math.PI * (1 - f.dwell / 2.6)) * 1.1 : 0.22;
        setMast(f.rig, lift);
        if (movingNow) f.rig.wheels.forEach((w) => (w.rotation.x += sdt * 6));
      });

      agvs.forEach((a) => followLoop(a, agvLoop, agvLen, 1.6, agvStops, 1.8, sdt, dt, a.g));

      // Conveyor parcels
      beltTex.offset.x -= (sdt * 1.8) / 0.32;
      parcelData.forEach((p, i) => {
        p.x += sdt * 1.8;
        if (p.x > CONVEYOR.x1 - 0.3) p.x = CONVEYOR.x0 + 0.3;
        pv.set(p.x, 0.76 + p.h / 2, CONVEYOR.z + p.z);
        pq.setFromEuler(pe.set(0, p.ry, 0));
        ps.set(p.w, p.h, p.d);
        pm.compose(pv, pq, ps);
        parcels.setMatrixAt(i, pm);
      });
      parcels.instanceMatrix.needsUpdate = true;

      workers.forEach((w, i) => (w.rotation.y = Math.PI + Math.sin(st * 0.7 + i * 1.3) * 0.35));

      // Truck backing into D03, loading, departing
      truckT += sdt;
      while (truckT >= TRUCK_CYCLE[truckPhase][1]) {
        truckT -= TRUCK_CYCLE[truckPhase][1];
        truckPhase = (truckPhase + 1) % TRUCK_CYCLE.length;
      }
      const [tName, tDur] = TRUCK_CYCLE[truckPhase];
      const tk = easeInOut(truckT / tDur);
      const prevZ = truckZ;
      truckZ = tName === 'arrive' ? lerp(58, TRUCK_Z, tk) : tName === 'docked' ? TRUCK_Z : tName === 'depart' ? lerp(TRUCK_Z, 58, tk) : 58;
      moving.group.position.z = truckZ;
      moving.wheels.forEach((w) => (w.rotation.x += (truckZ - prevZ) / 0.48));

      docks.forEach((d) => {
        const target = DOCKED.includes(d.x) || (d.x === MOVING_DOCK && tName === 'docked' && truckT > 1 && truckT < tDur - 1.5) ? 1 : 0;
        d.open = damp(d.open, target, 3, dt);
        d.door.position.y = 1.25 + d.open * 2.05;
        d.door.scale.y = 1 - d.open * 0.82;
        d.light.material = d.open > 0.5 ? lightOn : lightOff;
      });

      // Overlays
      (Object.keys(overlays) as Exclude<Overlay, 'none'>[]).forEach((k) => {
        const target = overlay === k ? 1 : 0;
        if (fade[k] === target) return;
        fade[k] = damp(fade[k], target, 9, dt);
        if (Math.abs(fade[k] - target) < 0.003) fade[k] = target;
        setFade(overlays[k], fade[k]);
      });
      flowMats.forEach((tex) => (tex.offset.x -= Math.max(sdt, dt * 0.25) * 1.1));
      if (fade.congestion > 0) {
        blobs.forEach((b, i) => {
          const s = b.userData.r * (1 + Math.sin(t * 2.4 + i) * 0.08);
          b.scale.set(s, s, 1);
        });
      }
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

const FK_TASKS = ['D05 月台转运', 'D10 来料卸货', 'D02 集货装车', '上架 → A07-12-5', '上架 → A09-08-4', '补货 → A05-03-5', '上架 → A03-11-3'];
const ROW_SKU = ['吸油烟机整机', '燃气灶整机', '洗碗机整机', '净水机整机', '蒸烤微一体机', '电控板料箱', '包材 · 纸箱'];

function describe(id: string, minutes: number, s: WarehouseScene | null): Described | null {
  const ratio = minutes / 720;
  if (id.startsWith('FL-')) {
    const i = Number(id.slice(3)) - 1;
    const reach = i >= 3;
    const state = s?.forkliftState(i) ?? '';
    return {
      icon: Forklift,
      kicker: reach ? '前移式高位叉车' : '平衡重叉车',
      title: `叉车 ${id}`,
      short: `叉车 ${id} · ${state}`,
      tone: 'ok',
      status: `作业中 · ${state}`,
      rows: [
        ['当前任务', FK_TASKS[i]],
        ['举升高度', reach ? '最高 6.4 m' : '最高 3.0 m'],
        ['电量', `${Math.round(92 - i * 6 - ratio * 30)}%`],
        ['当班作业', `${Math.round(40 + ratio * 120 + i * 7)} 托`],
      ],
      movable: true,
    };
  }
  if (id.startsWith('AGV-')) {
    const i = Number(id.slice(4)) - 1;
    return {
      icon: Bot,
      kicker: 'AGV · 料箱搬运',
      title: `AGV ${id}`,
      short: `AGV ${id}`,
      tone: 'ok',
      status: '自主导航中 · 1.0 m/s',
      rows: [
        ['当前任务', ['补包材 → P-02', '成品箱 → 集货区', '空箱回收 → 分拣线'][i]],
        ['电量', `${Math.round(78 - i * 11 - ratio * 20)}%`],
        ['今日搬运', `${Math.round(160 + ratio * 300 - i * 20)} 次`],
      ],
      movable: true,
    };
  }
  const trk = TRUCKS.findIndex((t) => t.id === id);
  if (trk >= 0) {
    const t = TRUCKS[trk];
    const state = s?.truckState(trk) ?? '';
    const dock = DOCK_XS.indexOf(t.dock) + 1;
    return {
      icon: Truck,
      kicker: t.dir,
      title: `${t.plate}`,
      short: `${t.plate} · ${state}`,
      tone: trk === 3 ? 'warn' : 'info',
      status: state,
      rows: [
        ['承运商', t.carrier],
        ['月台', `D${String(dock).padStart(2, '0')}`],
        ['装载率', `${Math.min(98, Math.round(36 + ratio * 70 + trk * 9))}%`],
        ['预计离场', ['10:40', '11:15', '10:05', '12:30'][trk]],
      ],
      movable: trk === 3,
    };
  }
  if (/^A\d\d$/.test(id)) {
    const r = Number(id.slice(1)) - 1;
    const occ = s?.rowOcc[r] ?? 0.85;
    return {
      icon: Boxes,
      kicker: '高架货架 · 5 层',
      title: `${id} 排`,
      short: `${id} 排 · 占用 ${Math.round(occ * 100)}%`,
      tone: occ > 0.9 ? 'warn' : 'ok',
      status: occ > 0.9 ? `高位占用 ${Math.round(occ * 100)}%` : `占用 ${Math.round(occ * 100)}%`,
      rows: [
        ['货位', `${r === 0 ? 150 : 300} 个`],
        ['在库托盘', `${Math.round(occ * (r === 0 ? 150 : 300))} 托`],
        ['主存品类', ROW_SKU[r % ROW_SKU.length]],
        ['最近作业', `${(r * 7) % 50 + 2} 分钟前`],
      ],
    };
  }
  if (id.startsWith('D-')) {
    const k = Number(id.slice(2));
    const x = DOCK_XS[k - 1];
    const busy = DOCKED.includes(x) || (x === MOVING_DOCK && s?.truckState(3) === '装车中');
    const recv = k >= 9;
    return {
      icon: DoorOpen,
      kicker: recv ? '来料收货月台' : '发运月台',
      title: `月台 D${String(k).padStart(2, '0')}`,
      short: `月台 D${String(k).padStart(2, '0')}`,
      tone: busy ? 'info' : 'neutral',
      status: busy ? (recv ? '卸货中' : '装车中') : '空闲',
      rows: [
        ['当前车辆', busy ? (TRUCKS.find((t) => t.dock === x)?.plate ?? '—') : '—'],
        ['今日作业', `${Math.round(4 + ratio * 8 + (k % 3))} 车次`],
        ['平均停靠', `${38 + (k % 4) * 6} 分钟`],
      ],
    };
  }
  if (id.startsWith('P-')) {
    const k = Number(id.slice(2));
    return {
      icon: PackageCheck,
      kicker: '包装集货工位',
      title: `打包台 ${id}`,
      short: `打包台 ${id}`,
      tone: 'ok',
      status: '作业中',
      rows: [
        ['今日打包', `${Math.round(320 + ratio * 900 + k * 23)} 件`],
        ['节拍', `${(16 + (k % 3) * 1.5).toFixed(1)} s / 件`],
        ['异常件', `${k % 3} 件`],
      ],
    };
  }
  if (id === 'CONV') {
    return {
      icon: Workflow,
      kicker: '交叉带分拣',
      title: '分拣输送线',
      short: '分拣输送线',
      tone: 'ok',
      status: '运行中 · 1.8 m/s',
      rows: [
        ['在线包裹', '46 件'],
        ['分拣效率', '4,800 件/h'],
        ['分拣准确率', '99.98%'],
      ],
    };
  }
  return null;
}

/* ==========================================================================
   Component
   ========================================================================== */

export default function CrateTwin3D() {
  const hud = useTwinHud();
  const engineRef = useRef<TwinEngine | null>(null);
  const sceneRef = useRef<WarehouseScene | null>(null);
  const [activeView, setActiveView] = useState<string | null>(VIEWS[0].key);
  const [overlay, setOverlay] = useState<Overlay>('none');
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(6);
  const [minutes, setMinutes] = useState(213);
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
      fov: 28,
      near: 1,
      far: 600,
      view: VIEWS[0],
      distance: [10, 190],
      polar: [0.16, 1.3],
      targetBounds: { minX: -56, maxX: 56, minZ: -36, maxZ: 50 },
      shadow: { size: 4096, half: 82, pos: [62, 108, 54], far: 280 },
      fog: [190, 430],
      onHover: setHovered,
      onSelect: (id) => {
        setSelected(id);
        setFollowing(false);
      },
      onUserMove: () => setActiveView(null),
      onWheelBlocked: showHint,
    });
    engineRef.current = engine;
    const built = buildWarehouse(engine);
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

  const info = selected ? describe(selected, minutes, sceneRef.current) : null;
  const tip = hovered ? (describe(hovered, minutes, sceneRef.current)?.short ?? null) : null;
  const ratio = Math.min(1, Math.max(0.08, minutes / 720));
  const units = Math.round(6800 + ratio * 42600);
  const wave = (offset: number) => Math.min(100, Math.max(12, Math.round((ratio * 145 - offset) * 1.1)));

  const panel = (
    <>
      <HudSection icon={Activity} title="仓储作业效率" aside="Live">
        <div className="tw-stats">
          <HudStat label="累计处理" value={units.toLocaleString()} unit="件" />
          <HudStat label="小时产出" value="13,680" unit="UPH" />
        </div>
        <div className="tw-note">
          行走 <b>39%</b> · 作业 <b>61%</b> · 拣选准确率 <b>99.98%</b>
        </div>
      </HudSection>
      <HudSection icon={Eye} title="分析图层">
        <HudSeg
          value={overlay}
          onChange={setOverlay}
          options={[
            { key: 'none', label: '实景', icon: Eye },
            { key: 'density', label: '拣选热力', icon: Flame },
            { key: 'traffic', label: '车辆动线', icon: Route },
            { key: 'congestion', label: '拥堵预警', icon: AlertTriangle },
          ]}
        />
      </HudSection>
      <HudSection icon={Forklift} title="作业资源" aside="实时">
        <div className="tw-rows">
          <HudRow title="叉车" sub="3 台月台转运 · 4 台高位上架" value="7 / 7" onClick={() => selectId('FL-04')} />
          <HudRow title="AGV" sub="包材补给与成品转运" value="3 / 3" tone="info" onClick={() => selectId('AGV-01')} />
          <HudRow title="分拣输送线" sub="4,800 件/h" value="1.8m/s" onClick={() => selectId('CONV')} />
          <HudRow title="月台" sub="D03 干线车辆进出" value="4 / 11" tone="warn" onClick={() => goView(VIEWS[4])} />
        </div>
      </HudSection>
      <HudSection icon={Package} title="发运波次 WAVE-06" aside="09:15">
        <div className="tw-wave">
          <div>
            <span>计划</span>
            <b>1,070</b>
          </div>
          <div>
            <span>齐套</span>
            <b>1,052</b>
          </div>
          <div>
            <span>在检</span>
            <b>{Math.round(280 + ratio * 420)}</b>
          </div>
          <div>
            <span>已发</span>
            <b>{Math.round(ratio * 840)}</b>
          </div>
        </div>
        <HudBar label="加急急单" pct={wave(10)} value="41/43" color={PRIORITY_CSS[0]} />
        <HudBar label="标准排程" pct={wave(22)} value="78/91" color={PRIORITY_CSS[1]} />
        <HudBar label="常规齐套" pct={wave(5)} value="53/56" color={PRIORITY_CSS[2]} />
      </HudSection>
      <HudSection icon={SlidersHorizontal} title="发运优先级">
        <div className="tw-legend">
          {['加急急单', '标准排程', '常规齐套'].map((l, i) => (
            <span key={l}>
              <i style={{ background: PRIORITY_CSS[i] }} />
              {l}
            </span>
          ))}
        </div>
      </HudSection>
    </>
  );

  const InspIcon: LucideIcon = info?.icon ?? Container;

  return (
    <TwinShell
      hud={hud}
      icon={Warehouse}
      kicker="Digital Twin · 智能物流"
      title="中央立体库与发运孪生"
      views={VIEWS}
      activeView={activeView}
      onView={goView}
      labels={LABELS}
      tip={tip}
      panel={panel}
      status={
        <button type="button" className="tw-status" onClick={() => selectId('TRK-04')}>
          <Truck size={14} />
          月台 4 / 11
          <small>D03 · {sceneRef.current?.truckState(3) ?? '倒车入库'}</small>
        </button>
      }
      inspector={
        info && selected ? (
          <InspectorCard
            {...info}
            icon={InspIcon}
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
        onReset: () => setMinutes(213),
        clock: wallClock(6, minutes),
        minutes,
        max: 720,
        onScrub: setMinutes,
        speed,
        speeds: SPEEDS,
        onSpeed: setSpeed,
        ticks: ['06:00', '09:00', '12:00', '15:00', '18:00'],
      }}
    />
  );
}
