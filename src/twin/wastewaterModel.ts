import * as THREE from 'three';
import { proxy, rbox, type Vec3 } from './kit';
import type { TwinEngine, ViewPreset } from './engine';
import { readPoint, type StageId, type WaterStage, type WaterScenario } from '../data/wastewater';

const concrete = 0xcad5d3;
const steel = 0x758f98;
const graphite = 0x344d56;
const rail = 0xe9b345;
const waterPipe = 0x218e98;
const dosingPipe = 0xb88249;
const sludgePipe = 0xab6b58;
const motor = 0x2e7987;

// The overview plate and the initial 3D camera share the same composition.
export const OVERVIEW_ASPECT = 1.85;
export const WATER_FOV = 30;
export function waterView(stage: WaterStage | null, aspect: number): ViewPreset {
  const look: Vec3 = stage ? [...stage.target] : [-1, 0.5, 4.5];
  const span = stage?.span ?? 98;
  const distance = span / (2 * Math.tan(THREE.MathUtils.degToRad(WATER_FOV / 2)) * Math.min(aspect, OVERVIEW_ASPECT));
  const offset = new THREE.Vector3(0.27, 0.94, 1.12).normalize().multiplyScalar(distance * (stage ? 1.15 : 1.27));
  return { key: stage?.id ?? 'site', label: stage?.name ?? '全站', look, pos: [look[0] + offset.x, look[1] + offset.y, look[2] + offset.z] };
}

// All fixed structures use three instanced primitives, including guardrails,
// pump fins and the modelled pipework. No external meshes or textures.
export type WaterLayer = 'site' | 'water' | 'chemical' | 'sludge';
export interface WaterAsset { id: string; name: string; stage: StageId }

export function buildWastewaterModel(engine: TwinEngine) {
  const { scene, renderer } = engine;
  const assets = new Map<string, WaterAsset>();
  function asset(id: string, name: string, stage: StageId, x: number, z: number, w: number, d: number, h = 2.7) {
    const hit = proxy(w, h, d, h / 2 + 0.3);
    hit.position.x = x;
    hit.position.z = z;
    assets.set(id, { id, name, stage });
    scene.add(hit);
    engine.addPickable(hit, id);
  }
  const geometries = {
    box: new THREE.BoxGeometry(1, 1, 1),
    drum: new THREE.CylinderGeometry(0.5, 0.5, 1, 16),
    joint: new THREE.SphereGeometry(0.5, 10, 6),
  };
  type Shape = keyof typeof geometries;
  const batches: Record<Shape, { matrix: THREE.Matrix4; color: number }[]> = { box: [], drum: [], joint: [] };
  const pose = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  function part(shape: Shape, pos: Vec3, size: Vec3, color: number, rotation?: THREE.Quaternion) {
    pose.position.set(...pos);
    pose.scale.set(...size);
    pose.quaternion.identity();
    if (rotation) pose.quaternion.copy(rotation);
    pose.updateMatrix();
    batches[shape].push({ matrix: pose.matrix.clone(), color });
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    part('box', [x, y, z], [w, h, d], color);
  }
  function drum(x: number, y: number, z: number, diameter: number, h: number, color: number) {
    part('drum', [x, y, z], [diameter, h, diameter], color);
  }
  function rod(a: Vec3, b: Vec3, diameter: number, color: number) {
    const direction = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const length = direction.length();
    if (!length) return;
    const rotation = new THREE.Quaternion().setFromUnitVectors(up, direction.normalize());
    part('drum', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      [diameter, length, diameter], color, rotation);
  }
  function pipe(path: Vec3[], diameter: number, color: number) {
    path.slice(1).forEach((end, i) => {
      rod(path[i], end, diameter, color);
      if (i > 0) part('joint', path[i], [diameter, diameter, diameter], color);
    });
  }
  function platform(x: number, z: number, w: number, d: number) {
    box(x, 0.12, z, w, 0.30, d, graphite);
    box(x, 0.38, z, w, 0.24, d, 0xacbcbc);
  }
  function fence(x1: number, z1: number, x2: number, z2: number, y: number) {
    const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 2.7));
    for (let i = 0; i <= n; i++) {
      const x = x1 + (x2 - x1) * i / n;
      const z = z1 + (z2 - z1) * i / n;
      rod([x, y, z], [x, y + 0.85, z], 0.085, steel);
    }
    rod([x1, y + 0.40, z1], [x2, y + 0.40, z2], 0.065, steel);
    rod([x1, y + 0.85, z1], [x2, y + 0.85, z2], 0.115, rail);
  }

  // A cutaway plinth exposes the water surface while retaining the source
  // tankLayout X/Z centres. Vessel depths are diagrammatic.
  const plinth = new THREE.Mesh(rbox(95, 1.65, 53, 0.54), new THREE.MeshStandardMaterial({ color: 0x3b555c, roughness: 0.9 }));
  plinth.position.set(-1, -1.0, 1);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  scene.add(plinth);
  box(-1, -0.15, 1, 94.35, 0.24, 52.35, 0x7f9598);
  // Expansion joints, access roads and inset drain grilles.
  for (let x = -44; x <= 43; x += 5) box(x, -0.023, 1, 0.055, 0.012, 52, 0x667d80);
  for (let z = -22; z <= 25; z += 5) box(-1, -0.019, z, 94, 0.012, 0.055, 0x667d80);
  for (const z of [-7.5, 7.8, 24]) {
    box(-1, 0.01, z, 92, 0.06, 2.35, 0x546d73);
    for (let x = -44; x < 44; x += 3.4) box(x, 0.052, z, 1.25, 0.016, 0.075, 0xc1c5ad);
  }
  for (let x = -42; x < 24; x += 2) {
    box(x, 0.52, 5, 1.6, 0.045, 0.52, graphite);
    for (let n = 0; n < 5; n++) box(x - 0.64 + n * 0.32, 0.55, 5, 0.065, 0.03, 0.48, steel);
  }
  platform(-29, 17.7, 20, 11.8);
  platform(-10, 0, 70, 11);
  platform(20, -15, 46, 13);
  platform(-22.5, -15, 32, 9);
  platform(15, 15, 30, 12);

  const intakeSurfaces: THREE.Mesh[] = [];
  const mixerCenters: [number, number][] = [];
  function basin(id: string, name: string, stage: StageId, x: number, z: number, w: number, d: number, tint: number, mixer = false) {
    asset(id, name, stage, x, z, w, d);
    const top = 2.05;
    const thick = 0.32;
    for (const side of [-1, 1]) {
      box(x, 1.15, z + side * (d - thick) / 2, w, 1.8, thick, concrete);
      box(x + side * (w - thick) / 2, 1.15, z, thick, 1.8, d - thick * 2, concrete);
      box(x, top + 0.035, z + side * (d - thick) / 2, w, 0.09, thick + 0.12, 0xe4e8dc);
    }
    if (stage === 'intake') {
      const surface = new THREE.Mesh(new THREE.BoxGeometry(w - thick * 2, 0.09, d - thick * 2),
        new THREE.MeshStandardMaterial({ color: tint, roughness: 0.26, metalness: 0.12 }));
      surface.position.set(x, 1.45, z);
      surface.receiveShadow = true;
      scene.add(surface);
      intakeSurfaces.push(surface);
    } else {
      box(x, 1.64, z, w - thick * 2, 0.08, d - thick * 2, tint);
      const glint = new THREE.Color(tint).lerp(new THREE.Color(0xc5f3e5), 0.23).getHex();
      for (let i = 0; i < 6; i++) {
        const shift = Math.sin(i * 2.7 + x);
        box(x + shift * w * 0.19, 1.69, z + (i / 6 - 0.41) * d * 0.8, 0.55 + (i % 3) * 0.24, 0.018, 0.055, glint);
      }
    }
    fence(x - w / 2 + 0.2, z - d / 2 + 0.16, x + w / 2 - 0.2, z - d / 2 + 0.16, top);
    // Stainless ladder at the front wall.
    for (const dx of [-0.29, 0.29]) rod([x + dx, 0.54, z + d / 2 + 0.14], [x + dx, 2.48, z + d / 2 + 0.14], 0.082, steel);
    for (let y = 0.73; y < 2.08; y += 0.31) rod([x - 0.29, y, z + d / 2 + 0.14], [x + 0.29, y, z + d / 2 + 0.14], 0.07, steel);
    if (mixer) {
      mixerCenters.push([x, z]);
      box(x, 2.22, z, 0.9, 0.18, d + 0.15, steel);
      fence(x - 0.42, z - d / 2, x - 0.42, z + d / 2, 2.32);
      drum(x, 2.53, z, 0.78, 0.48, graphite);
      drum(x, 2.98, z, 0.66, 0.57, motor);
      for (let i = 0; i < 3; i++) drum(x, 2.78 + i * 0.13, z, 0.75, 0.06, 0x91b2b4);
    }
  }
  function pump(x: number, z: number, scale = 1) {
    const s = scale;
    box(x, 0.58, z, 1.18 * s, 0.22, 2.08 * s, concrete);
    rod([x, 0.95, z - 0.65 * s], [x, 0.95, z + 0.34 * s], 0.68 * s, motor);
    for (let n = 0; n < 4; n++) rod([x, 0.95, z + (-0.56 + n * 0.17) * s], [x, 0.95, z + (-0.49 + n * 0.17) * s], 0.75 * s, 0x62939a);
    drum(x, 1.02, z + 0.58 * s, 0.85 * s, 0.5 * s, waterPipe);
    drum(x, 1.39, z + 0.58 * s, 0.40 * s, 0.32 * s, steel);
  }
  basin('tk-collection-1', '收集池一', 'intake', -32, 19, 6, 6, 0x4c9493);
  basin('tk-collection-2', '收集池二', 'intake', -26, 19, 6, 6, 0x438f8b);
  for (const x of [-34, -32, -29, -27, -25, -23]) {
    pump(x, 14.2);
    pipe([[x, 1.5, 14.78], [x, 2.05, 14.78], [x, 2.05, 13]], 0.22, waterPipe);
  }
  pipe([[-34, 2.05, 13], [-23, 2.05, 13]], 0.37, waterPipe);

  // pH1, Fenton, pH2, coagulation and flocculation share overflow walls.
  const reactions = [
    ['tk-ph1', 'pH 1 调节池', 0x488c85], ['tk-fenton', '芬顿池', 0x959967],
    ['tk-ph2', 'pH 2 调节池', 0x689783], ['tk-coagulation', '混凝池', 0x52948c], ['tk-flocculation', '絮凝池', 0x5e9e92],
  ] as const;
  reactions.forEach(([id, name, tint], i) => basin(id, name, 'process', -40 + i * 6, 0, 6, 6, tint, true));
  basin('tk-clarifier', '沉淀池刮泥机', 'process', 2, 0, 8, 8, 0x458f8a);
  box(2, 2.22, 0, 8.2, 0.23, 1.02, graphite);
  fence(-2, -0.47, 6, -0.47, 2.34);
  drum(2, 2.64, 0, 1.1, 0.62, motor);
  basin('tk-ph3', 'pH 3 调节池', 'process', 11, 0, 6, 6, 0x499fa1, true);
  basin('tk-intermediate', '中间池', 'process', 19, 0, 6, 6, 0x47a2a1);
  basin('tk-daf', '气浮池', 'deep', 8, -15, 8, 8, 0x72b9ab);
  for (let x = 5.1; x < 11.4; x += 0.8) box(x, 2.02, -15, 0.18, 0.18, 6.7, 0xc4d7c8);
  for (const z of [-18.15, -11.85]) box(8, 2.24, z, 7.1, 0.25, 0.24, graphite);
  basin('tk-mixing', '混合池', 'deep', 18, -15, 6, 6, 0x52bba9, true);
  basin('tk-drainage', '排水池', 'deep', 27, -15, 6, 6, 0x49b3ac);
  basin('tk-sludge', '污泥池', 'sludge', 5, 15, 8, 8, 0x81775a, true);

  // Six chemical skids sit along the north side of the reaction train.
  const chemicalTanks = [
    ['tk-ph-pac', '物化 PAC 桶'], ['tk-ph-cacl2', '氯化钙桶'], ['tk-ph-pam', '物化 PAM 桶'],
    ['tk-daf-pac', '气浮 PAC 桶'], ['tk-daf-pam', '气浮 PAM 桶'], ['tk-screw-pam', '叠螺机 PAM 桶'],
  ];
  for (const [i, [id, name]] of chemicalTanks.entries()) {
    const x = -35 + 5 * i;
    asset(id, name, 'chemical', x, -15, 3.35, 3.35, 3.85);
    drum(x, 0.67, -15, 3.48, 0.31, graphite);
    drum(x, 2.27, -15, 2.9, 3.04, 0xd4e1d9);
    drum(x, 3.8, -15, 2.91, 0.21, 0xe2e9d9);
    drum(x, 3.99, -15, 0.97, 0.26, steel);
    for (const y of [1.1, 2.65, 3.48]) drum(x, y, -15, 2.98, 0.09, i % 2 === 0 ? 0x59938c : 0xa99c76);
    for (const dx of [-0.62, 0.62]) {
      pump(x + dx, -12.45, 0.55);
      pipe([[x, 1.15, -13.65], [x + dx, 1.15, -13.65], [x + dx, 1.15, -12.45]], 0.13, dosingPipe);
    }
  }
  // Dosing routes have separate takeoffs to the actual receiving stages.
  const doses: [number, number, number, number][] = [
    [-35, -22, -3, -10.8], [-30, -28, -3, -10.2], [-25, -16, -3, -9.6],
    [-20, 5.5, -18.8, -21.8], [-15, 9.7, -18.8, -22.5], [-10, 15, 15, -23.2],
  ];
  const chemicalLines: Vec3[][] = [];
  for (const [x, toX, toZ, track] of doses) {
    const path: Vec3[] = [[x, 1.1, -12.15], [x + 1.9, 1.1, -12.15], [x + 1.9, 1.1, track]];
    if (toZ === 15) path.push([-5.8, 1.1, track], [-5.8, 1.1, 9.8], [toX, 1.1, 9.8]);
    else path.push([toX, 1.1, track]);
    path.push([toX, 1.1, toZ - 0.65], [toX, 2.35, toZ - 0.65], [toX, 2.35, toZ]);
    pipe(path, 0.18, dosingPipe);
    chemicalLines.push(path);
  }

  // Simplified pipe centrelines retain the original upstream/downstream links.
  const mains: Vec3[][] = [
    [[-30, 2.05, 13], [-30, 0.35, 12], [-44, 0.35, 12], [-44, 0.35, -4.3], [-40, 0.35, -4.3], [-40, 1.5, -4.3], [-40, 1.5, -2.9]],
    [[-13, 1.4, 0], [-2, 1.4, 0]], [[6, 1.4, 0], [8, 1.4, 0]], [[14, 1.4, 0], [16, 1.4, 0]],
    [[19, 1.4, -3], [19, 1.4, -5], [0.6, 1.4, -5], [0.6, 1.4, -20.3], [5.3, 1.4, -20.3], [5.3, 1.4, -19]],
    [[11, 1.4, -19], [11, 1.4, -20.3], [16.5, 1.4, -20.3], [16.5, 1.4, -18]],
    [[19.5, 1.4, -18], [19.5, 1.4, -19.6], [25.5, 1.4, -19.6], [25.5, 1.4, -18]],
    [[30, 1.14, -15], [39.95, 1.14, -15]],
  ];
  for (const line of mains) pipe(line, 0.43, waterPipe);
  const mud: Vec3[][] = [
    [[2, 1.25, 4], [2, 1.25, 8.9], [5, 1.25, 8.9], [5, 1.25, 11]],
    [[10, 1.25, -11], [10, 1.25, -9.5], [23.8, 1.25, -9.5], [23.8, 1.25, 8.9], [5, 1.25, 8.9]],
    [[9, 1.25, 15], [17.3, 1.25, 15]],
  ];
  for (const line of mud) pipe(line, 0.41, sludgePipe);
  for (const [x, z] of [[1, 5.4], [3, 5.4], [13.1, -12.2], [14.6, -12.2], [10.6, 15], [12, 15], [17.8, -4.7], [20, -4.7], [31.4, -15.5], [33, -15.5]]) pump(x, z, 0.8);

  // Outfall measuring flume and sample cabinets. The source stops at the pool.
  box(40, 0.87, -15, 3.5, 0.8, 2.5, concrete);
  box(40, 1.29, -15, 3.05, 0.12, 2.1, 0x52b8b4);
  asset('tk-outfall', '排放口检测池', 'outfall', 40, -15, 3.6, 2.6, 1.3);
  asset('fm-outfall', '排放口流量计', 'outfall', 36.5, -15, 1.25, 1.3, 1.8);
  asset('v-outflow', '排放总阀', 'outfall', 34.8, -15, 1.4, 1.2, 2.25);
  asset('sp-1', '叠螺脱水机', 'sludge', 19.25, 15, 5.5, 2.5, 2.6);
  for (const x of [35.6, 37]) {
    box(x, 1.42, -12.3, 1.12, 1.82, 0.78, 0xdbe3dc);
    box(x, 1.85, -11.89, 0.65, 0.42, 0.08, graphite);
    box(x, 1.84, -11.84, 0.47, 0.25, 0.04, 0x64c0ba);
  }
  drum(34.8, 1.58, -15, 0.7, 0.83, steel);
  box(34.8, 2.12, -15, 0.81, 0.34, 0.5, rail);
  drum(36.5, 1.48, -15, 0.63, 0.66, motor);
  pipe([[39.1, 1.32, -14.5], [39.1, 0.74, -12.3], [37, 0.74, -12.3]], 0.14, steel);

  // Open steel frame keeps the screw press and bagging end visible.
  for (const x of [15.5, 24, 28]) for (const z of [11.4, 18.7]) box(x, 2.63, z, 0.23, 4.3, 0.23, graphite);
  for (const z of [11.4, 18.7]) box(21.75, 4.78, z, 12.85, 0.32, 0.30, steel);
  for (const x of [15.5, 19.5, 24, 28]) box(x, 4.79, 15.05, 0.25, 0.3, 7.6, steel);
  for (let z = 11.22; z < 14.48; z += 0.37) box(21.75, 4.99, z, 13, 0.13, 0.38, 0xa2b9bc);
  for (const x of [17.6, 20.6]) box(x, 1.04, 15, 0.36, 1.02, 1.75, graphite);
  rod([17.1, 1.6, 15], [21.4, 2.65, 15], 1.35, steel);
  for (let i = 0; i < 12; i++) {
    const x = 17.35 + i * 0.32;
    const y = 1.66 + i * 0.078;
    rod([x, y, 15], [x + 0.10, y + 0.024, 15], 1.50, 0xd6dbcb);
  }
  box(21.6, 2.24, 15, 0.9, 0.5, 1.1, graphite);
  for (const x of [23, 25]) {
    box(x, 0.65, 15.8, 1.59, 0.28, 1.62, 0x9a7a54);
    box(x, 1.44, 15.8, 1.38, 1.37, 1.4, 0xdedbc3);
    for (const dz of [-0.44, 0.44]) box(x, 2.15, 15.8 + dz, 1.1, 0.13, 0.12, rail);
  }

  const material = new THREE.MeshStandardMaterial({ roughness: 0.66, metalness: 0.10 });
  const color = new THREE.Color();
  (Object.keys(geometries) as Shape[]).forEach((shape) => {
    const parts = batches[shape];
    const mesh = new THREE.InstancedMesh(geometries[shape], material, parts.length);
    parts.forEach((p, i) => {
      mesh.setMatrixAt(i, p.matrix);
      mesh.setColorAt(i, color.setHex(p.color));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  });


  const ground = new THREE.Mesh(new THREE.PlaneGeometry(650, 650),
    new THREE.MeshStandardMaterial({ color: 0x203d46, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.9;
  ground.receiveShadow = true;
  scene.add(ground);
  const grid = new THREE.GridHelper(400, 80, 0x527278, 0x486770);
  grid.position.y = -1.88;
  grid.material.transparent = true;
  grid.material.opacity = 0.36;
  scene.add(grid);
  engine.onTheme((palette, theme) => {
    ground.material.color.setHex(palette.apron);
    grid.material.opacity = theme === 'light' ? 0.12 : 0.19;
    plinth.material.color.setHex(theme === 'light' ? 0x73868c : 0x475b64);
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  // Flow tracers and the optional pipe overlays follow the very same paths.
  const flowGroups = ([
    ['water', mains, 0x197aaf, 0x82efff], ['chemical', chemicalLines, 0xd59626, 0xffdb81],
    ['sludge', mud, 0xba6048, 0xf2b485],
  ] as const).map(([kind, paths, layerColor, tracerColor]) => {
    const routes = paths.map(points => {
      const curve = new THREE.CurvePath<THREE.Vector3>();
      points.slice(1).forEach((end, i) => {
        curve.add(new THREE.LineCurve3(new THREE.Vector3(...points[i]), new THREE.Vector3(...end)));
      });
      const length = curve.getLength();
      return { curve, length, count: Math.max(1, Math.ceil(length / 5)) };
    });
    const segments = routes.flatMap(r => r.curve.curves) as THREE.LineCurve3[];
    const highlight = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.43, 0.43, 1, 8),
      new THREE.MeshBasicMaterial({ color: layerColor, transparent: true, opacity: 0.52, depthWrite: false }), segments.length);
    segments.forEach((line, i) => {
      const dir = line.v2.clone().sub(line.v1);
      pose.position.lerpVectors(line.v1, line.v2, 0.5);
      pose.scale.set(1, dir.length(), 1);
      pose.quaternion.setFromUnitVectors(up, dir.normalize());
      pose.updateMatrix();
      highlight.setMatrixAt(i, pose.matrix);
    });
    highlight.visible = false;
    scene.add(highlight);
    const markers = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.36),
      new THREE.MeshBasicMaterial({ color: tracerColor }), routes.reduce((n, r) => n + r.count, 0));
    markers.frustumCulled = false;
    markers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(markers);
    return { kind, routes, markers, highlight };
  });

  // Moving equipment is kept separate from the fixed instanced shells.
  const rotorMaterial = new THREE.MeshStandardMaterial({ color: 0xacc7ca, roughness: 0.4, metalness: 0.34 });
  const rake = new THREE.Mesh(new THREE.BoxGeometry(7.05, 0.17, 0.38), rotorMaterial);
  rake.position.set(2, 1.84, 0);
  scene.add(rake);
  const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.43, 6.6),
    new THREE.MeshStandardMaterial({ color: rail, roughness: 0.5 }));
  carriage.position.set(8, 2.51, -15);
  scene.add(carriage);
  const paddles = new THREE.InstancedMesh(new THREE.BoxGeometry(2.12, 0.14, 0.32), rotorMaterial, mixerCenters.length);
  const ripples = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.025, 4, 36),
    new THREE.MeshBasicMaterial({ color: 0xafd8c8, transparent: true, opacity: 0.6 }), mixerCenters.length * 2);
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xcde9dd }), 44);
  for (const mesh of [paddles, ripples, bubbles]) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  // Visible helix turns around the inclined press shaft.
  const helixPoints = Array.from({ length: 81 }, (_, i) => {
    const turn = i / 80 * Math.PI * 12;
    return new THREE.Vector3(Math.cos(turn) * 0.77, (i / 80 - 0.5) * 4.08, Math.sin(turn) * 0.77);
  });
  const helix = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helixPoints), 80, 0.065, 5, false),
    new THREE.MeshStandardMaterial({ color: 0xe7ce83, metalness: 0.26, roughness: 0.45 }));
  const press = new THREE.Group();
  press.position.set(19.25, 2.13, 15);
  press.quaternion.setFromUnitVectors(up, new THREE.Vector3(4.3, 1.05, 0).normalize());
  press.add(helix);
  scene.add(press);
  const cursor = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  let lastTime = -1;
  let lastScenario: WaterScenario | undefined;
  function renderTime(seconds: number, scenario: WaterScenario) {
    if (seconds === lastTime && scenario === lastScenario) return;
    lastTime = seconds;
    lastScenario = scenario;
    intakeSurfaces.forEach((surface, i) => {
      const id = i === 0 ? 'tk-collection-1.levelValue' : 'tk-collection-2.levelValue';
      const level = Number(readPoint(id, scenario, seconds).value);
      surface.position.y = 0.54 + Math.min(level / 1.9, 1) * 1.44;
    });
    for (const { markers, routes } of flowGroups) {
      let i = 0;
      for (const { curve, length, count } of routes) {
        for (let n = 0; n < count; n++) {
          curve.getPoint((seconds * 0.9 / length + (n + 0.2) / count) % 1, cursor);
          markers.setMatrixAt(i++, matrix.makeTranslation(cursor.x, cursor.y + 0.14, cursor.z));
        }
      }
      markers.instanceMatrix.needsUpdate = true;
    }
    rake.rotation.y = seconds * 0.095;
    carriage.position.x = 8 + 2.94 * Math.sin(seconds * 0.15);
    helix.rotation.y = seconds * 0.85;
    mixerCenters.forEach(([x, z], i) => {
      pose.position.set(x, 1.79, z);
      pose.scale.setScalar(1);
      pose.rotation.set(0, i + seconds * 0.63, 0);
      pose.updateMatrix();
      paddles.setMatrixAt(i, pose.matrix);
      for (let j = 0; j < 2; j++) {
        const phase = (seconds * 0.07 + i * 0.17 + j / 2) % 1;
        pose.position.y = 1.73;
        pose.scale.setScalar(0.48 + phase * 1.73);
        pose.rotation.set(-Math.PI / 2, 0, 0);
        pose.updateMatrix();
        ripples.setMatrixAt(i * 2 + j, pose.matrix);
      }
    });
    paddles.instanceMatrix.needsUpdate = true;
    ripples.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < bubbles.count; i++) {
      const phase = (seconds * 0.24 + i * 0.367) % 1;
      pose.position.set(8 + Math.sin(i * 23.21) * 3.22, 1.65 + phase * 0.36, -15 + Math.sin(i * 6.79) * 3.17);
      pose.scale.setScalar(0.55 + Math.sin(phase * Math.PI) * 0.85);
      pose.updateMatrix();
      bubbles.setMatrixAt(i, pose.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
  }
  return {
    assets, renderTime,
    setLayer(layer: WaterLayer) {
      for (const group of flowGroups) {
        group.highlight.visible = layer === group.kind;
        group.markers.visible = layer === 'site' || layer === group.kind;
      }
    },
    dispose() {
      scene.traverse(obj => { if (obj instanceof THREE.InstancedMesh) obj.dispose(); });
    },
  };
}
