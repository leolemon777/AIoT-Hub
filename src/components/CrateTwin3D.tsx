import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Activity,
  Box,
  Factory,
  Info,
  Pause,
  Play,
  SkipBack,
  SlidersHorizontal,
  Warehouse,
} from 'lucide-react';
import { PlantConfig } from '../data/plants';

type TwinMode = 'warehouse' | 'factory';
type OverlayMode = 'none' | 'density' | 'traffic' | 'congestion';

interface CameraPreset {
  key: string;
  label: string;
  pos: [number, number, number];
  look: [number, number, number];
}

interface ZoneAnchor {
  id: string;
  label: string;
  pos: [number, number, number];
}

interface Props {
  mode: TwinMode;
  plant?: PlantConfig;
}

// Architectural telephoto framing matching CrateOS sweeping diagonal perspective
const WAREHOUSE_VIEWS: CameraPreset[] = [
  { key: 'shipping', label: '发运月台', pos: [-50, 44, 88], look: [-3, 0.8, 22.5] },
  { key: 'overview', label: '全景总览', pos: [-66, 66, 92], look: [0, 0, 5] },
  { key: 'receiving', label: '来料收货', pos: [54, 40, 72], look: [24, 1.0, 16] },
  { key: 'pack', label: '分拣包装', pos: [-10, 32, 54], look: [6, 1.0, 12] },
  { key: 'yard', label: '月台车场', pos: [-22, 34, 88], look: [-6, 1.0, 32] },
];

const FACTORY_VIEWS: CameraPreset[] = [
  { key: 'overview', label: '车间全景', pos: [-60, 56, 92], look: [4, 0.8, 12] },
  { key: 'lines', label: '总装产线', pos: [26, 36, 58], look: [22, 1.5, -2] },
  { key: 'supermarket', label: '线边超市', pos: [-54, 40, 52], look: [-24, 1.5, -4] },
  { key: 'shipping', label: '成品月台', pos: [-48, 42, 86], look: [-4, 0.8, 22] },
  { key: 'yard', label: '发运车场', pos: [-18, 32, 86], look: [-4, 1.0, 32] },
];

function formatSimClock(minutesFromStart: number): string {
  const totalSec = Math.floor((360 + minutesFromStart) * 60);
  const hh = Math.floor(totalSec / 3600) % 24;
  const mm = Math.floor((totalSec % 3600) / 60);
  const ss = totalSec % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

/* ============================================================================
   Procedural PBR Textures (Cardboard Cartons, Wood Pallets, Trailer Panels, Floor)
   ============================================================================ */

function createCardboardTexture(baseHex: string, tapeHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle paper fiber noise
  ctx.fillStyle = 'rgba(0,0,0,0.035)';
  for (let i = 0; i < 450; i++) {
    ctx.fillRect((i * 73) % 256, (i * 131) % 256, 3, 1);
  }

  // Subtle dark border seam so stacked cartons read as crisp separate boxes
  ctx.strokeStyle = 'rgba(72, 48, 22, 0.34)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 250);

  // Packing tape across center flap
  ctx.fillStyle = tapeHex;
  ctx.fillRect(0, 114, 256, 28);
  ctx.strokeStyle = 'rgba(80, 55, 28, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  // Crisp tiny white shipping barcode label on upper corner
  ctx.fillStyle = '#f5f5f2';
  ctx.fillRect(24, 26, 62, 38);
  ctx.fillStyle = '#3f3f46';
  for (let bx = 30; bx < 80; bx += 5) {
    ctx.fillRect(bx, 34, bx % 10 === 0 ? 3 : 1.5, 22);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createWoodPalletTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5c472d';
  ctx.fillRect(0, 0, 256, 256);

  // 5 horizontal pine planks
  const slats = 5;
  const h = 256 / slats;
  for (let i = 0; i < slats; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#b7976b' : '#ad8c60';
    ctx.fillRect(0, i * h + 4, 256, h - 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTrailerSideTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  // Crisp off-white aluminum panels
  ctx.fillStyle = '#ededf0';
  ctx.fillRect(0, 0, 512, 128);

  // Vertical riveted panel seams
  ctx.strokeStyle = 'rgba(100, 110, 125, 0.22)';
  ctx.lineWidth = 1.5;
  for (let x = 24; x < 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 6);
    ctx.lineTo(x, 120);
    ctx.stroke();
  }

  // Top & bottom brushed aluminum trim rail
  ctx.fillStyle = '#c9ced6';
  ctx.fillRect(0, 0, 512, 6);
  ctx.fillRect(0, 118, 512, 10);

  // Red & white DOT reflective conspicuity stripe along bottom edge
  for (let x = 10; x < 500; x += 28) {
    ctx.fillStyle = (x / 28) % 2 === 0 ? '#dc2626' : '#f8fafc';
    ctx.fillRect(x, 113, 14, 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createWarehouseFloorTexture(mode: TwinMode): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4096;
  c.height = 2048;
  const ctx = c.getContext('2d')!;

  // Crisp bright architectural concrete slab (#F0F1F4)
  ctx.fillStyle = '#F0F1F4';
  ctx.fillRect(0, 0, c.width, c.height);

  // Fine square concrete expansion joints
  ctx.strokeStyle = '#E2E5EC';
  ctx.lineWidth = 2;
  const step = 64;
  for (let x = 0; x <= c.width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, c.height);
    ctx.stroke();
  }
  for (let y = 0; y <= c.height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(c.width, y);
    ctx.stroke();
  }

  // Painted Aisle Entrance Numbers (22 down to 01) cleanly aligned to rack aisles
  ctx.fillStyle = '#8C93A1';
  ctx.font = '600 32px Inter, sans-serif';
  ctx.textAlign = 'center';
  const totalAisles = mode === 'warehouse' ? 21 : 10;
  for (let i = 0; i < totalAisles; i++) {
    // Map world rack aisle X to texture X (world X -58..+58 -> tex 0..4096)
    const worldX = -50 + i * (mode === 'warehouse' ? 4.8 : 4.8);
    const tx = ((worldX + 58) / 116) * 4096;
    const aisleNum = String(totalAisles - i).padStart(2, '0');
    ctx.fillText(aisleNum, tx, 1345);
  }

  // Slim warm-tan staging lane boxes in front of Shipping docks (world Z ~ +13..+20)
  ctx.strokeStyle = '#D5A978';
  ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const worldX = -46 + i * 7.8;
    const tx = ((worldX + 58) / 116) * 4096;
    ctx.strokeRect(tx - 95, 1520, 190, 320);
  }

  // Large dashed Receiving staging box on right side (world X +20..+52)
  ctx.save();
  ctx.setLineDash([22, 16]);
  ctx.strokeStyle = '#D5A978';
  ctx.lineWidth = 5;
  ctx.strokeRect(2760, 1460, 1140, 440);
  ctx.restore();

  // Factory production lane floor guides on right half
  if (mode === 'factory') {
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 4;
    for (let lane = 0; lane < 3; lane++) {
      ctx.strokeRect(2160, 220 + lane * 365, 1740, 275);
    }
    ctx.strokeStyle = '#DF9E63';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(2075, 130);
    ctx.lineTo(2075, 1380);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/* ============================================================================
   Finely Detailed 1:1 Scale 3D Industrial Assets
   ============================================================================ */

function createDetailedSemiTruck(
  trailerTex: THREE.CanvasTexture,
  cabColorHex = 0x2047b8,
): THREE.Group {
  const truck = new THREE.Group();

  const matCab = new THREE.MeshStandardMaterial({ color: cabColorHex, roughness: 0.32, metalness: 0.22 });
  const matTrailerSide = new THREE.MeshStandardMaterial({ map: trailerTex, roughness: 0.52, metalness: 0.08 });
  const matTrailerPlain = new THREE.MeshStandardMaterial({ color: 0xebedf0, roughness: 0.56, metalness: 0.06 });
  const matChrome = new THREE.MeshStandardMaterial({ color: 0xc2c8d2, roughness: 0.25, metalness: 0.78 });
  const matTire = new THREE.MeshStandardMaterial({ color: 0x1b2029, roughness: 0.85 });
  const matGlass = new THREE.MeshStandardMaterial({ color: 0x182233, roughness: 0.14, metalness: 0.45 });

  // 53-ft Dry Van Trailer (width 2.52m, height 2.8m, length 12.6m)
  // Rear doors at z = -6.3m, nose at z = +6.3m
  const trailerMats = [
    matTrailerSide, // +X right
    matTrailerSide, // -X left
    matTrailerPlain, // +Y roof
    matTrailerPlain, // -Y bottom
    matTrailerPlain, // +Z nose
    matTrailerPlain, // -Z rear doors
  ];
  const trailer = new THREE.Mesh(new THREE.BoxGeometry(2.52, 2.82, 12.6), trailerMats);
  trailer.position.set(0, 2.48, 0);
  trailer.castShadow = true;
  trailer.receiveShadow = true;
  truck.add(trailer);

  // Subtle dark chassis rail & landing gear cleanly recessed beneath trailer
  const subFrame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.28, 11.8), matTire);
  subFrame.position.set(0, 0.94, 0.2);
  subFrame.castShadow = true;
  truck.add(subFrame);

  // Landing gear legs
  [-0.7, 0.7].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.78, 0.12), matTire);
    leg.position.set(lx, 0.52, 3.6);
    truck.add(leg);
  });

  // Tractor Frame extending from fifth wheel (+4.8) to front bumper (+10.9)
  const tractorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.34, 6.2), matTire);
  tractorFrame.position.set(0, 0.8, 7.6);
  tractorFrame.castShadow = true;
  truck.add(tractorFrame);

  // Conventional Royal-Blue Day Cab (z = +7.0 to +8.9)
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.26, 2.05, 1.95), matCab);
  cab.position.set(0, 2.02, 7.85);
  cab.castShadow = true;
  cab.receiveShadow = true;
  truck.add(cab);

  // Aerodynamic Roof Fairing
  const fairing = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.45, 1.15), matCab);
  fairing.position.set(0, 3.12, 7.55);
  fairing.rotation.x = 0.22;
  fairing.castShadow = true;
  truck.add(fairing);

  // Wrap-around dark windshield & side door windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.74, 0.08), matGlass);
  windshield.position.set(0, 2.42, 8.83);
  truck.add(windshield);

  [-1.14, 1.14].forEach((sx) => {
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 1.15), matGlass);
    sideWin.position.set(sx, 2.4, 7.95);
    truck.add(sideWin);
  });

  // Tapered Engine Hood (z = +8.8 to +10.65)
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.78, 1.25, 1.85), matCab);
  hood.position.set(0, 1.56, 9.7);
  hood.castShadow = true;
  truck.add(hood);

  // Front Wheel Fenders
  [-1.02, 1.02].forEach((fx) => {
    const fender = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 1.45), matCab);
    fender.position.set(fx, 1.15, 9.8);
    fender.castShadow = true;
    truck.add(fender);
  });

  // Chrome Radiator Grille & Front Bumper
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.98, 0.1), matChrome);
  grille.position.set(0, 1.54, 10.64);
  truck.add(grille);

  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.36, 0.24), matChrome);
  bumper.position.set(0, 0.78, 10.74);
  bumper.castShadow = true;
  truck.add(bumper);

  // Dual Chrome Exhaust Stacks & Cylindrical Fuel Tanks
  [-1.14, 1.14].forEach((sx) => {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.5, 8), matChrome);
    stack.position.set(sx, 2.4, 6.82);
    stack.castShadow = true;
    truck.add(stack);

    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.45, 12), matChrome);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(sx * 0.86, 0.76, 7.85);
    truck.add(tank);
  });

  // Properly Recessed Wheels with Crisp Silver Hubs (never clipping through trailer!)
  const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.34, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.36, 12);
  hubGeo.rotateZ(Math.PI / 2);

  // Trailer rear tandem + Tractor drive tandem + Front steer axle
  const axleZs = [-4.6, -3.45, 5.7, 6.85, 9.85];
  axleZs.forEach((wz) => {
    [-1.03, 1.03].forEach((wx) => {
      const tire = new THREE.Mesh(wheelGeo, matTire);
      tire.position.set(wx, 0.48, wz);
      tire.castShadow = true;
      truck.add(tire);

      const hub = new THREE.Mesh(hubGeo, matChrome);
      hub.position.set(wx, 0.48, wz);
      truck.add(hub);
    });
  });

  return truck;
}

interface ForkliftRig {
  group: THREE.Group;
  carriage: THREE.Group;
  innerMast: THREE.Group;
  pistonRod: THREE.Mesh;
  wheels: THREE.Mesh[];
}

function createDetailedForklift(
  palletTex: THREE.CanvasTexture,
  boxTex: THREE.CanvasTexture,
  carryColor?: number,
  isHighReach = false,
): ForkliftRig {
  const group = new THREE.Group();

  const matBodyYellow = new THREE.MeshStandardMaterial({
    color: isHighReach ? 0xf59e0b : 0xeab308,
    roughness: 0.35,
    metalness: 0.18,
  });
  const matCounterweight = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.42,
    metalness: 0.22,
  });
  const matDarkSteel = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    roughness: 0.56,
    metalness: 0.36,
  });
  const matTire = new THREE.MeshStandardMaterial({
    color: 0x161a21,
    roughness: 0.88,
  });
  const matChrome = new THREE.MeshStandardMaterial({
    color: 0xdbe2ec,
    roughness: 0.2,
    metalness: 0.85,
  });
  const matBeacon = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.7,
  });

  // 1. Lower Heavy Steel Under-Chassis
  const underFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.26, 1.95), matDarkSteel);
  underFrame.position.set(0, 0.3, -0.32);
  underFrame.castShadow = true;
  group.add(underFrame);

  // 2. Sculpted Engine/Battery Body + Heavy Rounded Rear Counterweight
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 1.36), matBodyYellow);
  mainBody.position.set(0, 0.68, -0.22);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  group.add(mainBody);

  const rearGeo = new THREE.CylinderGeometry(
    0.59,
    0.59,
    0.68,
    18,
    1,
    false,
    Math.PI * 0.5,
    Math.PI,
  );
  rearGeo.rotateY(Math.PI * 0.5);
  const cwMesh = new THREE.Mesh(rearGeo, matCounterweight);
  cwMesh.position.set(0, 0.68, -0.88);
  cwMesh.castShadow = true;
  group.add(cwMesh);

  // Front Wheel Arches
  [-0.56, 0.56].forEach((fx) => {
    const fender = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.74), matBodyYellow);
    fender.position.set(fx, 0.58, 0.35);
    group.add(fender);
  });

  // 3. 4 Real Rubber Tires + Silver Hubs (larger front drive tires, smaller rear steer tires)
  const wheels: THREE.Mesh[] = [];
  const frontWheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.25, 16);
  frontWheelGeo.rotateZ(Math.PI / 2);
  const frontHubGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.27, 12);
  frontHubGeo.rotateZ(Math.PI / 2);

  [-0.58, 0.58].forEach((wx) => {
    const fw = new THREE.Mesh(frontWheelGeo, matTire);
    fw.position.set(wx, 0.32, 0.36);
    fw.castShadow = true;
    fw.add(new THREE.Mesh(frontHubGeo, matChrome));
    group.add(fw);
    wheels.push(fw);
  });

  const rearWheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.21, 16);
  rearWheelGeo.rotateZ(Math.PI / 2);
  const rearHubGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.23, 12);
  rearHubGeo.rotateZ(Math.PI / 2);

  [-0.49, 0.49].forEach((wx) => {
    const rw = new THREE.Mesh(rearWheelGeo, matTire);
    rw.position.set(wx, 0.24, -0.96);
    rw.castShadow = true;
    rw.add(new THREE.Mesh(rearHubGeo, matChrome));
    group.add(rw);
    wheels.push(rw);
  });

  // 4. Driver Cockpit: Molded Seat, Steering Column + Wheel & Seated Hard-Hat Operator
  const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.44), matDarkSteel);
  seatBase.position.set(0, 1.02, -0.38);
  group.add(seatBase);
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.1), matDarkSteel);
  seatBack.position.set(0, 1.26, -0.58);
  seatBack.rotation.x = -0.15;
  group.add(seatBack);

  const steerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.58, 8), matDarkSteel);
  steerCol.position.set(0, 1.2, 0.16);
  steerCol.rotation.x = -0.36;
  group.add(steerCol);

  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.026, 8, 16), matDarkSteel);
  steerWheel.position.set(0, 1.46, 0.06);
  steerWheel.rotation.x = 1.15;
  group.add(steerWheel);

  const driverTorso = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.46, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.65 }),
  );
  driverTorso.position.set(0, 1.3, -0.36);
  driverTorso.castShadow = true;
  group.add(driverTorso);

  const driverHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.6 }),
  );
  driverHead.position.set(0, 1.64, -0.36);
  group.add(driverHead);

  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.148, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }),
  );
  helmet.position.set(0, 1.66, -0.36);
  group.add(helmet);

  // 5. Angled 4-Post ROPS Overhead Safety Guard + Roof Grille + Amber Strobe
  [-0.51, 0.51].forEach((px) => {
    const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.34, 0.06), matDarkSteel);
    frontPost.position.set(px, 1.56, 0.22);
    frontPost.rotation.x = -0.16;
    frontPost.castShadow = true;
    group.add(frontPost);

    const rearPost = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.3, 0.06), matDarkSteel);
    rearPost.position.set(px, 1.56, -0.82);
    rearPost.castShadow = true;
    group.add(rearPost);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.22), matDarkSteel);
    topRail.position.set(px, 2.18, -0.26);
    topRail.castShadow = true;
    group.add(topRail);
  });

  for (let rz = -0.78; rz <= 0.22; rz += 0.25) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.04, 0.045), matDarkSteel);
    bar.position.set(0, 2.18, rz);
    group.add(bar);
  }

  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.14, 10), matBeacon);
  beacon.position.set(0.38, 2.27, -0.72);
  group.add(beacon);

  // 6. Outer Hydraulic Mast Stage + Dual Tilt Cylinders + Central Lift Cylinder
  const outerMastH = isHighReach ? 3.25 : 2.35;
  [-0.38, 0.38].forEach((mx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.095, outerMastH, 0.14), matDarkSteel);
    rail.position.set(mx, outerMastH / 2 + 0.18, 0.68);
    rail.castShadow = true;
    group.add(rail);

    const tiltCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.46, 8), matChrome);
    tiltCyl.rotation.x = Math.PI / 2 - 0.15;
    tiltCyl.position.set(mx, 0.58, 0.44);
    group.add(tiltCyl);
  });

  [0.9, 1.75, outerMastH].forEach((cy) => {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.1), matDarkSteel);
    tie.position.set(0, cy, 0.68);
    group.add(tie);
  });

  const cylBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.068, outerMastH * 0.72, 10),
    matDarkSteel,
  );
  cylBarrel.position.set(0, (outerMastH * 0.72) / 2 + 0.2, 0.66);
  group.add(cylBarrel);

  const pistonRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, outerMastH * 0.85, 10),
    matChrome,
  );
  pistonRod.position.set(0, outerMastH * 0.6, 0.66);
  group.add(pistonRod);

  // 7. Telescoping Inner Mast Stage
  const innerMast = new THREE.Group();
  [-0.3, 0.3].forEach((mx) => {
    const innerRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.072, outerMastH * 0.92, 0.11),
      matDarkSteel,
    );
    innerRail.position.set(mx, (outerMastH * 0.92) / 2 + 0.22, 0.72);
    innerRail.castShadow = true;
    innerMast.add(innerRail);
  });
  const innerTopTie = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.12), matDarkSteel);
  innerTopTie.position.set(0, outerMastH * 0.92 + 0.2, 0.72);
  innerMast.add(innerTopTie);
  group.add(innerMast);

  // 8. Moving Fork Carriage + Load Backrest Grille + Forged L-Shaped Forks + Pallet Load
  const carriage = new THREE.Group();
  carriage.position.set(0, 0.18, 0);

  const carriagePlate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.36, 0.08), matDarkSteel);
  carriagePlate.position.set(0, 0.34, 0.8);
  carriage.add(carriagePlate);

  [-0.42, 0, 0.42].forEach((bx) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.62, 0.04), matDarkSteel);
    post.position.set(bx, 0.78, 0.8);
    carriage.add(post);
  });
  [0.68, 0.92, 1.08].forEach((by) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.035, 0.04), matDarkSteel);
    bar.position.set(0, by, 0.8);
    carriage.add(bar);
  });

  [-0.26, 0.26].forEach((fx) => {
    const shank = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, 0.05), matDarkSteel);
    shank.position.set(fx, 0.28, 0.85);
    carriage.add(shank);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.048, 1.12), matDarkSteel);
    blade.position.set(fx, 0.08, 1.38);
    blade.castShadow = true;
    carriage.add(blade);
  });

  const pal = new THREE.Mesh(
    new THREE.BoxGeometry(1.02, 0.11, 1.04),
    new THREE.MeshStandardMaterial({ map: palletTex, roughness: 0.88 }),
  );
  pal.position.set(0, 0.16, 1.38);
  pal.castShadow = true;
  carriage.add(pal);

  const cargoMat = carryColor
    ? new THREE.MeshStandardMaterial({ color: carryColor, roughness: 0.62 })
    : new THREE.MeshStandardMaterial({ map: boxTex, roughness: 0.82 });
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.74, 0.9), cargoMat);
  cargo.position.set(0, 0.58, 1.38);
  cargo.castShadow = true;
  cargo.receiveShadow = true;
  carriage.add(cargo);

  group.add(carriage);

  return { group, carriage, innerMast, pistonRod, wheels };
}

function createWorker(vestColorHex = 0xeab308): THREE.Group {
  const w = new THREE.Group();
  const pants = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.78, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x263245, roughness: 0.8 }),
  );
  pants.position.y = 0.39;
  pants.castShadow = true;
  w.add(pants);

  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.58, 0.24),
    new THREE.MeshStandardMaterial({ color: vestColorHex, roughness: 0.65 }),
  );
  torso.position.y = 1.07;
  torso.castShadow = true;
  w.add(torso);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.6 }),
  );
  head.position.y = 1.5;
  head.castShadow = true;
  w.add(head);

  return w;
}

export default function CrateTwin3D({ mode, plant }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const views = mode === 'warehouse' ? WAREHOUSE_VIEWS : FACTORY_VIEWS;
  const [activeView, setActiveView] = useState<string>(views[0].key);
  const [overlay, setOverlay] = useState<OverlayMode>('none');
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 6 | 60 | 240>(6);
  const [simMinutes, setSimMinutes] = useState<number>(213);
  const [showWhy, setShowWhy] = useState(false);

  const labelElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const overlayGroupRef = useRef<THREE.Group | null>(null);
  const simStateRef = useRef({ playing: true, speed: 6 });

  useEffect(() => {
    simStateRef.current.playing = playing;
    simStateRef.current.speed = speed;
  }, [playing, speed]);

  useEffect(() => {
    setActiveView(views[0].key);
    setOverlay('none');
  }, [mode, plant?.id]);

  const camCtrlRef = useRef({
    targetPos: new THREE.Vector3(...views[0].pos),
    targetLook: new THREE.Vector3(...views[0].look),
  });

  const zoneAnchors: ZoneAnchor[] = useMemo(() => {
    if (mode === 'warehouse') {
      return [
        { id: 'storage', label: 'STORAGE 立体存储区', pos: [-2, 7.6, -15] },
        { id: 'pack', label: 'PACK 包装集货', pos: [10, 4.4, 9.5] },
        { id: 'ship', label: 'SORTATION & SHIP 分拣发运', pos: [-16, 4.0, 16.5] },
        { id: 'recv', label: 'RECEIVING 来料收货', pos: [34, 4.0, 15.5] },
        { id: 'yard', label: 'YARD 干线车场', pos: [18, 4.0, 34] },
      ];
    }
    const z = plant?.twinZones ?? [];
    return [
      { id: 'sup', label: 'LINE-SIDE 线边高架超市', pos: [-20, 7.4, -10] },
      { id: 'z1', label: z[0]?.name ?? '前道冲焊单元', pos: [20, 5.2, -21] },
      { id: 'z2', label: z[1]?.name ?? '总装智能主线', pos: [24, 5.2, -7] },
      { id: 'z3', label: z[3]?.name ?? '视觉质检下线', pos: [26, 5.2, 6] },
      { id: 'yard', label: 'DOCK & YARD 发运月台', pos: [10, 4.0, 34] },
    ];
  }, [mode, plant]);

  const selectView = (preset: CameraPreset) => {
    setActiveView(preset.key);
    camCtrlRef.current.targetPos.set(...preset.pos);
    camCtrlRef.current.targetLook.set(...preset.look);
  };

  useEffect(() => {
    const grp = overlayGroupRef.current;
    if (!grp) return;
    grp.children.forEach((child) => {
      child.visible = child.name === `overlay_${overlay}`;
    });
  }, [overlay]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const w = container.clientWidth || 1240;
    const h = container.clientHeight || 700;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe6e8ec);

    // Architectural telephoto FOV = 25° (authentic CrateOS proportion & crisp geometry!)
    const camera = new THREE.PerspectiveCamera(25, w / h, 1, 450);
    camera.position.set(...views[0].pos);
    const curLook = new THREE.Vector3(...views[0].look);
    camera.lookAt(curLook);
    camCtrlRef.current.targetPos.set(...views[0].pos);
    camCtrlRef.current.targetLook.set(...views[0].look);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Bright Even Architectural Daylight + Crisp Soft Directional Shadows
    scene.add(new THREE.AmbientLight(0xffffff, 0.45));
    const hemi = new THREE.HemisphereLight(0xffffff, 0xd0d5de, 0.92);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffdf8, 1.32);
    sun.position.set(68, 105, 52);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -90;
    sun.shadow.camera.right = 90;
    sun.shadow.camera.top = 80;
    sun.shadow.camera.bottom = -80;
    sun.shadow.camera.near = 25;
    sun.shadow.camera.far = 250;
    sun.shadow.bias = -0.00035;
    sun.shadow.normalBias = 0.04;
    scene.add(sun);

    const fill = new THREE.DirectionalLight(0xdce8ff, 0.32);
    fill.position.set(-60, 40, -40);
    scene.add(fill);

    // Procedural PBR Textures
    const floorTex = createWarehouseFloorTexture(mode);
    const boxTexA = createCardboardTexture('#caa577', '#dab98d');
    const boxTexB = createCardboardTexture('#be9767', '#cfa97a');
    const boxTexC = createCardboardTexture('#d4b387', '#e3c79e');
    const palletTex = createWoodPalletTexture();
    const trailerTex = createTrailerSideTexture();

    // 1. Neutral Light-Gray Yard & Apron (#D7DAE0)
    const yard = new THREE.Mesh(
      new THREE.PlaneGeometry(340, 260),
      new THREE.MeshStandardMaterial({ color: 0xd7dae0, roughness: 0.94 }),
    );
    yard.rotation.x = -Math.PI / 2;
    yard.position.set(0, -0.05, 20);
    yard.receiveShadow = true;
    scene.add(yard);

    // Long dashed warm-amber yard boundary line on right side
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xc2935c });
    for (let z = -34; z <= 68; z += 3.6) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 1.9), dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(66, -0.01, z);
      scene.add(dash);
    }

    // 2. Expansive Concrete Warehouse Floor Slab (116m × 62m: X -58..+58, Z -38..+24)
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(116, 0.35, 62),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9, metalness: 0.02 }),
    );
    slab.position.set(0, -0.175, -7);
    slab.receiveShadow = true;
    scene.add(slab);

    // 3. Sleek Low Cutaway Architectural Perimeter Walls + Slim Steel Columns + Flush Dock Seals
    const matWall = new THREE.MeshStandardMaterial({ color: 0xcbd0d8, roughness: 0.82 });
    const matColumn = new THREE.MeshStandardMaterial({ color: 0x3a4658, roughness: 0.5, metalness: 0.45 });
    const matDockSeal = new THREE.MeshStandardMaterial({ color: 0x2c3b4e, roughness: 0.72 });
    const matDoorInner = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.78 });

    // Back, Left, Right slim cutaway concrete walls
    const wallH = 2.6;
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(116.6, wallH, 0.36), matWall);
    backWall.position.set(0, wallH / 2, -38.18);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    scene.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.36, wallH, 62.4), matWall);
    leftWall.position.set(-58.18, wallH / 2, -7);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.36, wallH, 62.4), matWall);
    rightWall.position.set(58.18, wallH / 2, -7);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    scene.add(rightWall);

    // Front Low Cutaway Dock Parapet Wall (lets interior staged boxes shine clearly!)
    const frontDockWall = new THREE.Mesh(new THREE.BoxGeometry(116.6, 0.95, 0.42), matWall);
    frontDockWall.position.set(0, 0.475, 24.0);
    frontDockWall.castShadow = true;
    frontDockWall.receiveShadow = true;
    scene.add(frontDockWall);

    // Slim Structural Steel I-Beam Columns evenly along perimeter
    for (let x = -56; x <= 56; x += 8) {
      const colB = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.3, 0.26), matColumn);
      colB.position.set(x, 1.65, -37.95);
      colB.castShadow = true;
      scene.add(colB);
    }

    // 11 Realistic Dock Bays along front wall (flush slim cushion seals, NOT bulky black arches!)
    const dockXs = [-46, -39, -32, -25, -18, -11, -4, 3, 24, 32, 40];
    dockXs.forEach((dx) => {
      // Recessed roll-up door panel
      const door = new THREE.Mesh(new THREE.BoxGeometry(2.75, 2.35, 0.08), matDoorInner);
      door.position.set(dx, 1.25, 24.22);
      scene.add(door);

      // Slim vertical dock bumper cushion seals (only 0.24m wide!)
      [-1.46, 1.46].forEach((ox) => {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.65, 0.48), matDockSeal);
        pad.position.set(dx + ox, 1.38, 24.4);
        pad.castShadow = true;
        scene.add(pad);
      });
      const headPad = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.26, 0.48), matDockSeal);
      headPad.position.set(dx, 2.6, 24.4);
      headPad.castShadow = true;
      scene.add(headPad);
    });

    // 4. High-Density Architectural Selective Pallet Racking (21 Aisles × 5 Levels = 4,500+ Textured Cartons!)
    const uprightMats: THREE.Matrix4[] = [];
    const braceMats: THREE.Matrix4[] = [];
    const guardMats: THREE.Matrix4[] = [];
    const beamMats: THREE.Matrix4[] = [];
    const palletMats: THREE.Matrix4[] = [];
    const cartonA: THREE.Matrix4[] = [];
    const cartonB: THREE.Matrix4[] = [];
    const cartonC: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    let seed = mode === 'warehouse' ? 1337 : 2026;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    // Double-deep back-to-back selective rack rows
    const rackRowCount = mode === 'warehouse' ? 21 : 10;
    const rackStartX = -52.4;
    const rackPitchX = 4.8;
    const baysAlongZ = 15;
    const levels = 5;
    const levelH = 1.28;
    const bayLenZ = 2.55;

    for (let r = 0; r < rackRowCount; r++) {
      const rx = rackStartX + r * rackPitchX;
      // Two back-to-back rack faces per row (except aisle 0 on far left)
      const subOffsets = r === 0 ? [0] : [-0.66, 0.66];

      subOffsets.forEach((subX) => {
        const cx = rx + subX;

        // Yellow safety foot guard at aisle front end
        dummy.position.set(cx, 0.28, -35.0 + baysAlongZ * bayLenZ + 0.12);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        guardMats.push(dummy.matrix.clone());

        // Diagonal end-frame cross bracing on front face (signature CrateOS realism!)
        for (let lv = 0; lv < levels; lv++) {
          dummy.position.set(cx, 0.68 + lv * levelH, -35.0 + baysAlongZ * bayLenZ);
          dummy.rotation.set(0, 0, lv % 2 === 0 ? 0.62 : -0.62);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          braceMats.push(dummy.matrix.clone());
        }

        for (let b = 0; b <= baysAlongZ; b++) {
          const bz = -35.0 + b * bayLenZ;
          // Slender cobalt-blue steel uprights
          [-0.48, 0.48].forEach((ox) => {
            dummy.position.set(cx + ox, (levels * levelH) / 2 + 0.25, bz);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            uprightMats.push(dummy.matrix.clone());
          });

          if (b < baysAlongZ) {
            const bayCenterZ = bz + bayLenZ / 2;
            for (let lv = 0; lv < levels; lv++) {
              const ly = 0.2 + lv * levelH;
              // Slender gray horizontal load beams
              [-0.48, 0.48].forEach((ox) => {
                dummy.position.set(cx + ox, ly, bayCenterZ);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                beamMats.push(dummy.matrix.clone());
              });

              // 2 Pallets per bay (~86% occupancy with multi-box stacks!)
              [-0.62, 0.62].forEach((pz) => {
                if (rand() > 0.86) return;
                const pWorldZ = bayCenterZ + pz;
                dummy.position.set(cx, ly + 0.08, pWorldZ);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                palletMats.push(dummy.matrix.clone());

                // Stack 2 neat corrugated cartons per pallet with subtle varied dimensions
                const subCount = rand() > 0.35 ? 2 : 1;
                if (subCount === 1) {
                  const bh = 0.68 + rand() * 0.26;
                  dummy.position.set(cx, ly + 0.14 + bh / 2, pWorldZ);
                  dummy.rotation.set(0, (rand() - 0.5) * 0.06, 0);
                  dummy.scale.set(0.92, bh / 0.72, 0.94);
                  dummy.updateMatrix();
                  const p = rand();
                  if (p < 0.34) cartonA.push(dummy.matrix.clone());
                  else if (p < 0.67) cartonB.push(dummy.matrix.clone());
                  else cartonC.push(dummy.matrix.clone());
                } else {
                  [-0.26, 0.26].forEach((cz) => {
                    const bh = 0.48 + rand() * 0.38;
                    dummy.position.set(cx, ly + 0.14 + bh / 2, pWorldZ + cz);
                    dummy.rotation.set(0, (rand() - 0.5) * 0.07, 0);
                    dummy.scale.set(0.86, bh / 0.72, 0.46);
                    dummy.updateMatrix();
                    const p = rand();
                    if (p < 0.34) cartonA.push(dummy.matrix.clone());
                    else if (p < 0.67) cartonB.push(dummy.matrix.clone());
                    else cartonC.push(dummy.matrix.clone());
                  });
                }
              });
            }
          }
        }
      });
    }

    const addInst = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      arr: THREE.Matrix4[],
      cast = true,
    ) => {
      if (!arr.length) return;
      const im = new THREE.InstancedMesh(geo, mat, arr.length);
      arr.forEach((m, i) => im.setMatrixAt(i, m));
      im.castShadow = cast;
      im.receiveShadow = true;
      scene.add(im);
    };

    const matRackBlue = new THREE.MeshStandardMaterial({ color: 0x2462a8, roughness: 0.46 });
    const matRackBeam = new THREE.MeshStandardMaterial({ color: 0xb7c0cc, roughness: 0.52 });
    const matGuardYellow = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4 });

    addInst(new THREE.BoxGeometry(0.065, levels * levelH + 0.5, 0.065), matRackBlue, uprightMats, true);
    addInst(new THREE.BoxGeometry(0.045, 1.32, 0.045), matRackBlue, braceMats, false);
    addInst(new THREE.BoxGeometry(0.95, 0.54, 0.14), matGuardYellow, guardMats, false);
    addInst(new THREE.BoxGeometry(0.05, 0.075, bayLenZ - 0.06), matRackBeam, beamMats, false);
    addInst(
      new THREE.BoxGeometry(1.06, 0.11, 1.08),
      new THREE.MeshStandardMaterial({ map: palletTex, roughness: 0.88 }),
      palletMats,
      false,
    );

    const cartonGeo = new THREE.BoxGeometry(0.96, 0.72, 0.96);
    addInst(cartonGeo, new THREE.MeshStandardMaterial({ map: boxTexA, roughness: 0.84 }), cartonA, true);
    addInst(cartonGeo, new THREE.MeshStandardMaterial({ map: boxTexB, roughness: 0.85 }), cartonB, true);
    addInst(cartonGeo, new THREE.MeshStandardMaterial({ map: boxTexC, roughness: 0.82 }), cartonC, true);

    // 5. Pack Benches & Human Workers (Warehouse) OR Automated Assembly Lines (Factory)
    const priorityHex = [0xd64545, 0xd99126, 0x2e9b63];
    const movingProducts: THREE.Mesh[] = [];

    if (mode === 'warehouse') {
      const matTable = new THREE.MeshStandardMaterial({ color: 0xb7bfca, roughness: 0.58 });
      for (let i = 0; i < 6; i++) {
        const px = -4 + i * 7.2;
        const table = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.92, 1.45), matTable);
        table.position.set(px, 0.46, 10.6);
        table.castShadow = true;
        table.receiveShadow = true;
        scene.add(table);

        // Miniature Worker operating at each Pack station
        const worker = createWorker(i % 2 === 0 ? 0xeab308 : 0x3b82f6);
        worker.position.set(px, 0, 11.75);
        scene.add(worker);

        // Small neatly staged priority parcels next to pack bench
        for (let k = 0; k < 3; k++) {
          const pkg = new THREE.Mesh(
            new THREE.BoxGeometry(0.56, 0.48, 0.56),
            new THREE.MeshStandardMaterial({ color: priorityHex[(i + k) % 3], roughness: 0.62 }),
          );
          pkg.position.set(px - 0.95 + k * 0.92, 0.24, 12.65);
          pkg.castShadow = true;
          scene.add(pkg);
        }
      }
    } else {
      // Factory Right-Half Automated Assembly & Inspection Lines (architectural daylight scale)
      const matConv = new THREE.MeshStandardMaterial({ color: 0xd4d9e2, roughness: 0.48, metalness: 0.2 });
      const matCellRoof = new THREE.MeshStandardMaterial({ color: 0x3b485b, roughness: 0.42, metalness: 0.45 });
      const matCopperRoof = new THREE.MeshStandardMaterial({ color: 0xd97a33, roughness: 0.4 });
      const matGlass = new THREE.MeshPhysicalMaterial({
        color: 0x93c5fd,
        transparent: true,
        opacity: 0.24,
        roughness: 0.14,
      });

      [-24, -10.5, 3].forEach((lz, lineIdx) => {
        const belt = new THREE.Mesh(new THREE.BoxGeometry(46, 0.85, 2.2), matConv);
        belt.position.set(27, 0.425, lz);
        belt.castShadow = true;
        belt.receiveShadow = true;
        scene.add(belt);

        // 3 Precision Automated Cells per Assembly Line
        [12, 27, 42].forEach((cx, cIdx) => {
          const glass = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.1, 3.4), matGlass);
          glass.position.set(cx, 1.65, lz);
          scene.add(glass);

          const cap = new THREE.Mesh(
            new THREE.BoxGeometry(5.4, 0.28, 3.6),
            cIdx === 1 ? matCopperRoof : matCellRoof,
          );
          cap.position.set(cx, 3.28, lz);
          cap.castShadow = true;
          scene.add(cap);

          [-2.6, 2.6].forEach((ox) => {
            [-1.68, 1.68].forEach((oz) => {
              const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.25, 0.14), matCellRoof);
              p.position.set(cx + ox, 1.62, lz + oz);
              p.castShadow = true;
              scene.add(p);
            });
          });

          const op = createWorker(0xeab308);
          op.position.set(cx, 0, lz + 2.45);
          scene.add(op);
        });

        for (let k = 0; k < 10; k++) {
          const item = new THREE.Mesh(
            new THREE.BoxGeometry(1.15, 0.65, 1.05),
            new THREE.MeshStandardMaterial({ color: priorityHex[(lineIdx + k) % 3], roughness: 0.55 }),
          );
          item.position.set(6 + k * 4.4, 1.2, lz);
          item.castShadow = true;
          scene.add(item);
          movingProducts.push(item);
        }
      });
    }

    // 6. Tidy Rows of Small Color-Coded Staging Pallets along Shipping Dock Wall
    for (let i = 0; i < 36; i++) {
      const sx = -47 + i * 1.48;
      if (Math.abs(sx - 6) < 3) continue; // keep cross-aisle open
      const col = priorityHex[i % 3];
      const pal = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.1, 0.95),
        new THREE.MeshStandardMaterial({ map: palletTex, roughness: 0.88 }),
      );
      pal.position.set(sx, 0.05, 21.0);
      scene.add(pal);

      const boxH = 0.56 + (i % 3) * 0.16;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, boxH, 0.84),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.62 }),
      );
      box.position.set(sx, 0.1 + boxH / 2, 21.0);
      box.castShadow = true;
      box.receiveShadow = true;
      scene.add(box);
    }

    // 7. Animated 4-Wheel Counterbalance & High-Reach Forklifts with Live Hydraulic Mast Lifting
    const forklifts: {
      rig: ForkliftRig;
      path: [number, number][];
      offset: number;
      rate: number;
      maxLift: number;
      modeType: 'patrol' | 'rack_lift';
      rackRotY?: number;
    }[] = [];

    const forkliftCfgs: {
      path: [number, number][];
      color?: number;
      rate: number;
      highReach: boolean;
      maxLift: number;
      modeType: 'patrol' | 'rack_lift';
      rackRotY?: number;
    }[] = [
      // Dock & Staging Counterbalance Forklifts (patrolling + lifting at dock/pack staging)
      {
        path: [[-26, 17.2], [14, 17.2], [14, 19.6], [-26, 19.6]],
        color: 0xd64545,
        rate: 0.022,
        highReach: false,
        maxLift: 1.35,
        modeType: 'patrol',
      },
      {
        path: [[6, 16.2], [38, 16.2], [38, 19.8], [6, 19.8]],
        color: 0x2e9b63,
        rate: 0.02,
        highReach: false,
        maxLift: 1.25,
        modeType: 'patrol',
      },
      {
        path: [[-42, 16.6], [-12, 16.6], [-12, 19.2], [-42, 19.2]],
        color: 0xd99126,
        rate: 0.019,
        highReach: false,
        maxLift: 1.3,
        modeType: 'patrol',
      },
      // High-Reach Rack Forklifts (drive into aisle -> pause & telescopically lift pallet to 4.4m rack!)
      {
        path: [[-21.2, 15.0], [-21.2, -10.5]],
        rate: 0.032,
        highReach: true,
        maxLift: 4.15,
        modeType: 'rack_lift',
        rackRotY: -Math.PI / 2,
      },
      {
        path: [[-11.6, 15.0], [-11.6, -6.5]],
        color: 0xd99126,
        rate: 0.028,
        highReach: true,
        maxLift: 3.85,
        modeType: 'rack_lift',
        rackRotY: Math.PI / 2,
      },
      {
        path: [[-30.8, 15.0], [-30.8, -14.0]],
        rate: 0.026,
        highReach: true,
        maxLift: 4.35,
        modeType: 'rack_lift',
        rackRotY: Math.PI / 2,
      },
      {
        path: [[-2.0, 15.0], [-2.0, -9.0]],
        color: 0xd64545,
        rate: 0.03,
        highReach: true,
        maxLift: 3.6,
        modeType: 'rack_lift',
        rackRotY: -Math.PI / 2,
      },
    ];

    forkliftCfgs.forEach((cfg, idx) => {
      const rig = createDetailedForklift(palletTex, boxTexA, cfg.color, cfg.highReach);
      rig.group.position.set(cfg.path[0][0], 0, cfg.path[0][1]);
      scene.add(rig.group);
      forklifts.push({
        rig,
        path: cfg.path,
        offset: idx * 0.19,
        rate: cfg.rate,
        maxLift: cfg.maxLift,
        modeType: cfg.modeType,
        rackRotY: cfg.rackRotY,
      });
    });

    // 8. Detailed Royal-Blue & White 53-ft Semi-Trucks Docked at Shipping & Receiving Bays
    // Dock wall exterior face is Z = +24.21; Trailer rear is at local z = -6.3 -> truck placed at Z = +30.9
    const truckDockZ = 30.9;
    [-18, -11, 24].forEach((tx, idx) => {
      const t = createDetailedSemiTruck(trailerTex, idx === 0 ? 0x1e44b5 : 0x244ec9);
      t.position.set(tx, 0, truckDockZ);
      scene.add(t);
    });

    // One actively maneuvering semi-truck backing into bay X = -32
    const movingTruck = createDetailedSemiTruck(trailerTex, 0x2249bd);
    movingTruck.position.set(-32, 0, 35);
    scene.add(movingTruck);

    // 9. Interactive Architectural Floor Overlays (Density / Traffic / Congestion)
    const ovGroup = new THREE.Group();
    const mkLayer = (
      name: string,
      rects: { x: number; z: number; w: number; d: number; color: number; op: number }[],
    ) => {
      const grp = new THREE.Group();
      grp.name = name;
      grp.visible = false;
      rects.forEach((r) => {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(r.w, r.d),
          new THREE.MeshBasicMaterial({
            color: r.color,
            transparent: true,
            opacity: r.op,
            depthWrite: false,
          }),
        );
        m.rotation.x = -Math.PI / 2;
        m.position.set(r.x, 0.08, r.z);
        grp.add(m);
      });
      return grp;
    };

    ovGroup.add(
      mkLayer('overlay_density', [
        { x: -30, z: -12, w: 28, d: 34, color: 0xef4444, op: 0.3 },
        { x: 0, z: -12, w: 28, d: 34, color: 0xf59e0b, op: 0.25 },
        { x: 30, z: -10, w: 32, d: 32, color: 0x10b981, op: 0.22 },
      ]),
    );
    ovGroup.add(
      mkLayer('overlay_traffic', [
        { x: 0, z: 17.5, w: 98, d: 5.5, color: 0x0284c7, op: 0.34 },
        { x: -26, z: -8, w: 3.4, d: 44, color: 0x38bdf8, op: 0.32 },
        { x: -16.4, z: -8, w: 3.4, d: 44, color: 0x38bdf8, op: 0.3 },
        { x: -16, z: 33, w: 46, d: 15, color: 0x0284c7, op: 0.2 },
      ]),
    );
    ovGroup.add(
      mkLayer('overlay_congestion', [
        { x: -15, z: 20.5, w: 32, d: 6.5, color: 0xf43f5e, op: 0.36 },
        { x: 10, z: 11.2, w: 34, d: 5.2, color: 0xf59e0b, op: 0.3 },
        { x: 34, z: 18, w: 24, d: 8.5, color: 0xf59e0b, op: 0.25 },
      ]),
    );
    scene.add(ovGroup);
    overlayGroupRef.current = ovGroup;

    // Orbit Drag & Wheel Zoom
    let dragging = false;
    let prevX = 0;
    let prevY = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;

      const offset = camCtrlRef.current.targetPos.clone().sub(camCtrlRef.current.targetLook);
      const sph = new THREE.Spherical().setFromVector3(offset);
      sph.theta -= dx * 0.005;
      sph.phi = Math.max(0.28, Math.min(1.22, sph.phi - dy * 0.0045));
      offset.setFromSpherical(sph);
      camCtrlRef.current.targetPos.copy(camCtrlRef.current.targetLook).add(offset);
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const offset = camCtrlRef.current.targetPos.clone().sub(camCtrlRef.current.targetLook);
      const len = Math.max(32, Math.min(165, offset.length() + e.deltaY * 0.06));
      offset.setLength(len);
      camCtrlRef.current.targetPos.copy(camCtrlRef.current.targetLook).add(offset);
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const nw = container.clientWidth;
      const nh = container.clientHeight;
      if (nw > 0 && nh > 0) {
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      }
    });
    ro.observe(container);

    // 60fps Animation Loop
    let rafId = 0;
    let simPhase = 0;
    let clockAcc = 0;
    const clock = new THREE.Clock();
    const projVec = new THREE.Vector3();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const { playing: isPlay, speed: spd } = simStateRef.current;

      if (isPlay) {
        const mult = spd === 1 ? 0.35 : spd === 6 ? 1.0 : spd === 60 ? 2.6 : 5.0;
        simPhase += dt * mult;
        clockAcc += dt * (spd / 60);
        if (clockAcc >= 0.06) {
          const stepMin = clockAcc;
          clockAcc = 0;
          setSimMinutes((m) => (m + stepMin >= 720 ? 0 : m + stepMin));
        }

        forklifts.forEach((fk) => {
          const { rig, path: pts, modeType, maxLift, rackRotY } = fk;
          let liftH = 0.18;
          let moving = true;

          if (modeType === 'rack_lift') {
            // 4-phase realistic warehouse cycle:
            // 0.00..0.30 drive into aisle -> 0.30..0.68 stop, turn toward rack & telescopically lift/lower -> 0.68..0.98 drive back out
            const cyc = (simPhase * fk.rate + fk.offset) % 1;
            const a = pts[0];
            const b = pts[1];
            if (cyc < 0.3) {
              const t = cyc / 0.3;
              rig.group.position.set(a[0] + (b[0] - a[0]) * t, 0, a[1] + (b[1] - a[1]) * t);
              rig.group.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
            } else if (cyc < 0.68) {
              moving = false;
              rig.group.position.set(b[0], 0, b[1]);
              const sub = (cyc - 0.3) / 0.38; // 0..1
              // Smoothly turn forks toward rack bay, extend hydraulic mast up to upper tier, then retract
              rig.group.rotation.y = rackRotY ?? Math.PI / 2;
              const liftCurve = Math.sin(sub * Math.PI); // 0 -> 1 -> 0
              liftH = 0.18 + liftCurve * (maxLift - 0.18);
            } else {
              const t = (cyc - 0.68) / 0.32;
              rig.group.position.set(b[0] + (a[0] - b[0]) * t, 0, b[1] + (a[1] - b[1]) * t);
              rig.group.rotation.y = Math.atan2(a[0] - b[0], a[1] - b[1]);
            }
          } else {
            // Dock & Staging patrol forklifts with subtle lift/lower at staging turns
            const totalSeg = pts.length;
            const u = ((simPhase * fk.rate + fk.offset) % 1) * totalSeg;
            const idx = Math.floor(u);
            const frac = u - idx;
            const a = pts[idx % totalSeg];
            const b = pts[(idx + 1) % totalSeg];
            rig.group.position.set(a[0] + (b[0] - a[0]) * frac, 0, a[1] + (b[1] - a[1]) * frac);
            rig.group.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
            // Lift forks smoothly when turning/staging on short segments
            if (idx % 2 === 1) {
              liftH = 0.18 + Math.sin(frac * Math.PI) * maxLift;
            }
          }

          // Apply 2-stage telescopic hydraulic mast kinematics
          rig.carriage.position.y = liftH;
          const stage2 = Math.max(0, liftH - 1.35) * 0.62;
          rig.innerMast.position.y = stage2;
          rig.pistonRod.position.y = 1.45 + liftH * 0.42;

          if (moving) {
            rig.wheels.forEach((w) => {
              w.rotation.x += dt * 4.5 * mult;
            });
          }
        });

        const truckCycle = (Math.sin(simPhase * 0.22) + 1) * 0.5;
        movingTruck.position.set(-32, 0, truckDockZ + truckCycle * 11);

        movingProducts.forEach((prod) => {
          prod.position.x += dt * 2.2 * mult;
          if (prod.position.x > 49) prod.position.x = 5;
        });
      }

      camera.position.lerp(camCtrlRef.current.targetPos, 0.08);
      curLook.lerp(camCtrlRef.current.targetLook, 0.08);
      camera.lookAt(curLook);

      renderer.render(scene, camera);

      const cw = container.clientWidth;
      const ch = container.clientHeight;
      zoneAnchors.forEach((anchor) => {
        const el = labelElsRef.current[anchor.id];
        if (!el) return;
        projVec.set(...anchor.pos).project(camera);
        if (projVec.z > 1) {
          el.style.opacity = '0';
          return;
        }
        const sx = (projVec.x * 0.5 + 0.5) * cw;
        const sy = (-projVec.y * 0.5 + 0.5) * ch;
        const hiddenBehindHud =
          sx < 340 || sx > cw - 65 || sy < 86 || sy > ch - 104;
        el.style.opacity = hiddenBehindHud ? '0' : '1';
        el.style.transform = `translate(-50%, -50%) translate(${sx}px, ${sy}px)`;
      });
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      floorTex.dispose();
      boxTexA.dispose();
      boxTexB.dispose();
      boxTexC.dispose();
      palletTex.dispose();
      trailerTex.dispose();
      renderer.dispose();
    };
  }, [mode, plant?.id]);

  const progressRatio = Math.min(1, Math.max(0.08, simMinutes / 720));
  const unitsProcessed =
    mode === 'warehouse'
      ? Math.round(6800 + progressRatio * 42600)
      : Math.round((plant?.mes.planToday ?? 2400) * (0.35 + progressRatio * 0.62));
  const uphValue = mode === 'warehouse' ? 13680 : Math.round((plant?.mes.planToday ?? 2400) / 8);

  const waveProgress = (offset: number) =>
    Math.min(100, Math.max(12, Math.round((progressRatio * 145 - offset) * 1.1)));

  return (
    <div className="crate-twin-stage">
      <div className="crate-canvas" ref={containerRef} />

      <div className="crate-labels-layer" aria-hidden="true">
        {zoneAnchors.map((a) => (
          <div
            key={a.id}
            ref={(el) => {
              labelElsRef.current[a.id] = el;
            }}
            className="crate-zone-pill"
          >
            {a.label}
          </div>
        ))}
      </div>

      {/* Top Floating White Header */}
      <div className="crate-hud-top">
        <div className="crate-title-lockup">
          {mode === 'warehouse' ? (
            <Warehouse size={18} strokeWidth={2} />
          ) : (
            <Factory size={18} strokeWidth={2} />
          )}
          <span className="crate-title-text">
            {mode === 'warehouse'
              ? '方太中央立体库与发运孪生'
              : `${plant?.name ?? '智能工厂'} · 产线与线边仓孪生`}
          </span>
        </div>

        <div className="crate-view-pills">
          {views.map((v) => (
            <button
              key={v.key}
              type="button"
              className={`crate-pill-btn ${activeView === v.key ? 'active' : ''}`}
              onClick={() => selectView(v)}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {/* Left Floating White Stack */}
      <aside className="crate-left-stack">
        <div className="crate-card">
          <div className="crate-card-label">
            <SlidersHorizontal size={13} />
            <span>{mode === 'warehouse' ? '发运优先级 (Service Level)' : '工单状态分级'}</span>
          </div>
          <div className="crate-legend-row">
            <span>
              <i className="crate-dot" style={{ background: '#d64545' }} /> 加急急单
            </span>
            <span>
              <i className="crate-dot" style={{ background: '#d99126' }} /> 标准排程
            </span>
            <span>
              <i className="crate-dot" style={{ background: '#2e9b63' }} /> 常规齐套
            </span>
          </div>

          <div className="crate-card-label" style={{ marginTop: 8 }}>
            <Activity size={13} />
            <span>{mode === 'warehouse' ? '仓储作业效率' : '产线实时节拍'}</span>
          </div>

          <div className="crate-kpi-pair num">
            <div className="crate-kpi-box">
              <div className="crate-micro">累计处理 (UNITS)</div>
              <div className="crate-big">{unitsProcessed.toLocaleString()}</div>
            </div>
            <div className="crate-kpi-box">
              <div className="crate-micro">小时产出 (UPH)</div>
              <div className="crate-big">{uphValue.toLocaleString()}</div>
            </div>
          </div>

          <div className="crate-split-note num">
            <span>
              {mode === 'warehouse'
                ? '行走 39% · 作业 61%'
                : `OEE ${plant?.mes.oeePct ?? 95.6}% · FPY ${plant?.mes.fpyPct ?? 99.6}%`}
            </span>
          </div>

          <div className="crate-overlay-grid">
            {(
              [
                ['none', '常规实景'],
                ['density', mode === 'warehouse' ? '拣选热力' : '产能密度'],
                ['traffic', '车辆动线'],
                ['congestion', '拥堵预警'],
              ] as [OverlayMode, string][]
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                className={`crate-ov-btn ${overlay === k ? 'active' : ''}`}
                onClick={() => setOverlay(k)}
              >
                {lbl}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="crate-why-btn"
            onClick={() => setShowWhy((v) => !v)}
          >
            <Info size={13} />
            <span>{showWhy ? '收起场景说明' : '视图与仿真说明'}</span>
          </button>

          {showWhy && (
            <div className="crate-why-note">
              按 1:1 真实大型物流仓比例构建（21 排 5 层高架库 + 干线装卸月台）。支持鼠标拖拽旋转、滚轮缩放、视角切换及倍速回放。
            </div>
          )}
        </div>

        <div className="crate-card">
          <div className="crate-card-head">
            <strong>{mode === 'warehouse' ? '发运波次 (Waves)' : '在制工单波次'}</strong>
            <span className="num" style={{ fontSize: 11, color: '#71717a' }}>
              实时同步
            </span>
          </div>

          <div className="crate-wave-stats num">
            <div>
              <span>计划</span>
              <strong>1,070</strong>
            </div>
            <div>
              <span>齐套</span>
              <strong>1,052</strong>
            </div>
            <div>
              <span>在检</span>
              <strong>{Math.round(280 + progressRatio * 420)}</strong>
            </div>
            <div>
              <span>已发</span>
              <strong>{Math.round(progressRatio * 840)}</strong>
            </div>
          </div>

          <div className="crate-wave-block num">
            <div className="crate-wave-title">
              <strong>WAVE-06</strong>
              <span>09:15</span>
            </div>
            <div className="crate-wave-row">
              <span><i className="crate-dot" style={{ background: '#d64545' }} />加急</span>
              <div className="crate-bar"><i style={{ width: `${waveProgress(10)}%`, background: '#d64545' }} /></div>
              <span>41/43</span>
            </div>
            <div className="crate-wave-row">
              <span><i className="crate-dot" style={{ background: '#d99126' }} />标准</span>
              <div className="crate-bar"><i style={{ width: `${waveProgress(22)}%`, background: '#d99126' }} /></div>
              <span>78/91</span>
            </div>
            <div className="crate-wave-row">
              <span><i className="crate-dot" style={{ background: '#2e9b63' }} />常规</span>
              <div className="crate-bar"><i style={{ width: `${waveProgress(5)}%`, background: '#2e9b63' }} /></div>
              <span>53/56</span>
            </div>
          </div>
        </div>
      </aside>

      <div className="crate-right-chip">
        <Box size={14} />
        <span>
          {mode === 'warehouse' ? '月台装车中 · 4 辆干线车在线' : `${plant?.mes.activeLines ?? '全线运行'}`}
        </span>
      </div>

      {/* Bottom Playback & Timeline Bar */}
      <div className="crate-timeline-bar">
        <div className="crate-timeline-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="crate-play-btn"
              onClick={() => setPlaying((p) => !p)}
              title={playing ? '暂停仿真' : '继续仿真'}
            >
              {playing ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <button
              type="button"
              className="crate-icon-sq"
              onClick={() => setSimMinutes(213)}
              title="回到高峰波次起点"
            >
              <SkipBack size={14} />
            </button>
            <span className="crate-clock num">{formatSimClock(simMinutes)}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            {([1, 6, 60, 240] as const).map((s) => (
              <button
                key={s}
                type="button"
                className={`crate-speed-btn num ${speed === s ? 'active' : ''}`}
                onClick={() => setSpeed(s)}
              >
                {s}×
              </button>
            ))}
          </div>
        </div>

        <div className="crate-scrubber-wrap">
          <input
            type="range"
            min={0}
            max={720}
            step={1}
            value={Math.round(simMinutes)}
            onChange={(e) => setSimMinutes(+e.target.value)}
            className="crate-scrubber"
            aria-label="回放时间轴"
          />
          <div className="crate-time-ticks num">
            <span>06:00</span>
            <span>09:00</span>
            <span>12:00</span>
            <span>15:00</span>
            <span>18:00</span>
          </div>
        </div>
      </div>
    </div>
  );
}
