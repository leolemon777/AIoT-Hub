import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Activity,
  Cpu,
  Info,
  Pause,
  Play,
  SkipBack,
  Thermometer,
} from 'lucide-react';

type SmtOverlay = 'none' | 'thermal' | 'amr' | 'esd';

interface Preset {
  key: string;
  label: string;
  pos: [number, number, number];
  look: [number, number, number];
}

const SMT_VIEWS: Preset[] = [
  { key: 'overview', label: '车间全景', pos: [-34, 34, 52], look: [1, 1.2, 2] },
  { key: 'mounter', label: '高速贴片机群', pos: [-14, 15, 28], look: [-8, 1.5, 2] },
  { key: 'reflow', label: '十温区回流焊', pos: [4, 16, 29], look: [6, 1.6, 2] },
  { key: 'aoi_fct', label: '3D AOI 与 FCT', pos: [24, 15, 27], look: [19, 1.4, 2] },
  { key: 'kitting', label: 'MSD 电子备料区', pos: [-26, 20, -28], look: [-6, 1.5, -14] },
];

const ZONE_LABELS: { id: string; label: string; pos: [number, number, number] }[] = [
  { id: 'spi', label: '锡膏印刷 & 3D SPI', pos: [-20, 3.8, -8] },
  { id: 'npm', label: '高速贴片机群 (98,000 CPH)', pos: [-8, 4.1, 0] },
  { id: 'oven', label: '十温区充氮回流焊 (246.5°C)', pos: [6.5, 4.3, 0] },
  { id: 'aoi', label: '3D AOI & FCT 针床测试', pos: [19.5, 3.8, 8] },
  { id: 'msd', label: 'ESD 防静电飞达备料区', pos: [0, 4.2, -16.5] },
];

function formatClock(mins: number): string {
  const sec = Math.floor((480 + mins) * 60);
  const hh = Math.floor(sec / 3600) % 24;
  const mm = Math.floor((sec % 3600) / 60);
  const ss = sec % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function createCleanroomFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  // Luminous Cleanroom ESD Pearl-Mint Concrete
  ctx.fillStyle = '#EEF2F5';
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle cleanroom anti-static grid tiles
  ctx.strokeStyle = '#E1E7EE';
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= c.width; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, c.height);
    ctx.stroke();
  }
  for (let y = 0; y <= c.height; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(c.width, y);
    ctx.stroke();
  }

  // Yellow ESD Safety Boundary Corridors around the 3 SMT Lines
  ctx.strokeStyle = '#EAB308';
  ctx.lineWidth = 4;
  [265, 512, 758].forEach((ly, idx) => {
    ctx.strokeRect(140, ly - 92, 1768, 184);
    ctx.fillStyle = '#7B8494';
    ctx.font = '700 26px Inter, sans-serif';
    ctx.fillText(`SMT-0${idx + 1}`, 76, ly + 8);
  });

  // AMR Magnetic / QR Navigation Corridor at Front
  ctx.save();
  ctx.setLineDash([16, 12]);
  ctx.strokeStyle = '#60A5FA';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(120, 925);
  ctx.lineTo(1928, 925);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createPcbPanelTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d')!;

  // Authentic Emerald-Green Solder Mask PCB Panel (2×2 array)
  ctx.fillStyle = '#0D7A4E';
  ctx.fillRect(0, 0, 256, 192);

  // Gold ENIG edge rails & fiducials
  ctx.strokeStyle = '#EAB308';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 244, 180);

  // 4 Sub-boards with black IC packages & gold copper pads
  [
    [22, 20],
    [136, 20],
    [22, 102],
    [136, 102],
  ].forEach(([bx, by]) => {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, 96, 68);

    // Main MCU & FOC IGBT Power Module
    ctx.fillStyle = '#1E2430';
    ctx.fillRect(bx + 14, by + 14, 28, 28);
    ctx.fillRect(bx + 54, by + 12, 30, 20);

    // Gold SMD pads & capacitor banks
    ctx.fillStyle = '#FACC15';
    for (let px = 0; px < 4; px++) {
      ctx.fillRect(bx + 14 + px * 8, by + 48, 5, 10);
      ctx.fillRect(bx + 56 + px * 8, by + 40, 4, 8);
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildEsdOperator(): THREE.Group {
  const g = new THREE.Group();
  // Cleanroom light-blue ESD smock + dark trousers + white ESD cap
  const legs = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.76, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 }),
  );
  legs.position.y = 0.38;
  legs.castShadow = true;
  g.add(legs);

  const smock = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.64, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.55 }),
  );
  smock.position.y = 1.06;
  smock.castShadow = true;
  g.add(smock);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xf2c6a0, roughness: 0.6 }),
  );
  head.position.y = 1.5;
  g.add(head);

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.142, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
  );
  cap.position.y = 1.52;
  g.add(cap);
  return g;
}

function buildCleanroomAmr(pcbTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.34, 0.82),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.15 }),
  );
  base.position.y = 0.22;
  base.castShadow = true;
  g.add(base);

  const bumper = new THREE.Mesh(
    new THREE.BoxGeometry(1.19, 0.07, 0.86),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.4 }),
  );
  bumper.position.y = 0.12;
  g.add(bumper);

  // Antistatic PCBA Magazine Rack on top of AMR
  const rack = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 0.68, 0.62),
    new THREE.MeshStandardMaterial({ color: 0x27303f, roughness: 0.5, metalness: 0.4 }),
  );
  rack.position.y = 0.73;
  rack.castShadow = true;
  g.add(rack);

  const topPcb = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.04, 0.48),
    new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.5 }),
  );
  topPcb.position.y = 1.09;
  g.add(topPcb);
  return g;
}

export default function SmtTwin3D() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeView, setActiveView] = useState<string>('overview');
  const [overlay, setOverlay] = useState<SmtOverlay>('none');
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 6 | 60 | 240>(6);
  const [simMinutes, setSimMinutes] = useState<number>(115);
  const [showNote, setShowNote] = useState(false);

  const labelElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const overlayGroupRef = useRef<THREE.Group | null>(null);
  const simRef = useRef({ playing: true, speed: 6 });

  useEffect(() => {
    simRef.current.playing = playing;
    simRef.current.speed = speed;
  }, [playing, speed]);

  const camCtrlRef = useRef({
    targetPos: new THREE.Vector3(...SMT_VIEWS[0].pos),
    targetLook: new THREE.Vector3(...SMT_VIEWS[0].look),
  });

  const selectView = (v: Preset) => {
    setActiveView(v.key);
    camCtrlRef.current.targetPos.set(...v.pos);
    camCtrlRef.current.targetLook.set(...v.look);
  };

  useEffect(() => {
    const grp = overlayGroupRef.current;
    if (!grp) return;
    grp.children.forEach((c) => {
      c.visible = c.name === `ov_${overlay}`;
    });
  }, [overlay]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const w = container.clientWidth || 1100;
    const h = container.clientHeight || 680;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe6eaef);

    const camera = new THREE.PerspectiveCamera(26, w / h, 0.5, 280);
    camera.position.set(...SMT_VIEWS[0].pos);
    const curLook = new THREE.Vector3(...SMT_VIEWS[0].look);
    camera.lookAt(curLook);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Bright Cleanroom Daylight Lighting + Soft Shadows
    scene.add(new THREE.AmbientLight(0xffffff, 0.52));
    scene.add(new THREE.HemisphereLight(0xffffff, 0xcfd6e2, 0.9));

    const sun = new THREE.DirectionalLight(0xfffef9, 1.28);
    sun.position.set(42, 68, 36);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -46;
    sun.shadow.camera.right = 46;
    sun.shadow.camera.top = 38;
    sun.shadow.camera.bottom = -38;
    sun.shadow.camera.near = 15;
    sun.shadow.camera.far = 160;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);

    const floorTex = createCleanroomFloorTexture();
    const pcbTex = createPcbPanelTexture();

    // Outer Ground & Cleanroom Slab (64m × 38m)
    const outer = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 160),
      new THREE.MeshStandardMaterial({ color: 0xd9dee6, roughness: 0.94 }),
    );
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = -0.06;
    outer.receiveShadow = true;
    scene.add(outer);

    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(64, 0.3, 38),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 }),
    );
    slab.position.set(0, -0.15, 0);
    slab.receiveShadow = true;
    scene.add(slab);

    // Low Cutaway Cleanroom Partition Walls with Glass Observation Strip
    const matWall = new THREE.MeshStandardMaterial({ color: 0xd0d6e0, roughness: 0.72 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(64.4, 2.3, 0.32), matWall);
    backWall.position.set(0, 1.15, -19.1);
    backWall.castShadow = true;
    scene.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.3, 38.4), matWall);
    leftWall.position.set(-32.1, 1.15, 0);
    leftWall.castShadow = true;
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.3, 38.4), matWall);
    rightWall.position.set(32.1, 1.15, 0);
    rightWall.castShadow = true;
    scene.add(rightWall);

    // Shared SMT Machine Materials
    const matCabinetWhite = new THREE.MeshStandardMaterial({
      color: 0xf4f6f9,
      roughness: 0.36,
      metalness: 0.12,
    });
    const matBaseDark = new THREE.MeshStandardMaterial({
      color: 0x262f3d,
      roughness: 0.58,
      metalness: 0.32,
    });
    const matSlateTrim = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.44,
      metalness: 0.45,
    });
    const matWindow = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.14,
      metalness: 0.5,
    });
    const matStainless = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.25,
      metalness: 0.78,
    });
    const matReelBlue = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.45,
    });
    const matReelDark = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.55,
    });
    const matTowerOk = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.65,
    });
    const matReflowGlow = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.85,
    });
    const matPcb = new THREE.MeshStandardMaterial({
      map: pcbTex,
      roughness: 0.42,
      metalness: 0.2,
    });

    const addTowerLight = (parent: THREE.Object3D, x: number, y: number, z: number) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), matStainless);
      pole.position.set(x, y + 0.21, z);
      parent.add(pole);
      const green = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.16, 10), matTowerOk);
      green.position.set(x, y + 0.46, z);
      parent.add(green);
    };

    // Build 3 Full Parallel High-Speed SMT Production Lines (Z = -8.6, 0.0, +8.6)
    const mounterHeads: { mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }[] = [];
    const fctPresses: THREE.Mesh[] = [];
    const flowingPcbs: { mesh: THREE.Mesh; lineZ: number }[] = [];

    const lineZs = [-8.6, 0.0, 8.6];

    lineZs.forEach((lz, lineIdx) => {
      const lineGroup = new THREE.Group();

      // Continuous SMEMA Twin-Rail PCB Conveyor Spine (-26m to +26m)
      const railBed = new THREE.Mesh(new THREE.BoxGeometry(52, 0.88, 0.82), matBaseDark);
      railBed.position.set(0, 0.44, lz);
      railBed.castShadow = true;
      railBed.receiveShadow = true;
      lineGroup.add(railBed);

      [-0.36, 0.36].forEach((rz) => {
        const guide = new THREE.Mesh(new THREE.BoxGeometry(52.2, 0.06, 0.05), matStainless);
        guide.position.set(0, 0.91, lz + rz);
        lineGroup.add(guide);
      });

      // [A] Automatic Magazine PCB Loader (-25.0)
      const loader = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.55, 1.35), matCabinetWhite);
      loader.position.set(-25.0, 0.78, lz);
      loader.castShadow = true;
      lineGroup.add(loader);

      // [B] DEK Solder Paste Printer (-21.8) + KohYoung 3D SPI (-18.5)
      [-21.8, -18.5].forEach((mx, i) => {
        const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.72, 1.85), matCabinetWhite);
        body.position.set(mx, 0.86, lz);
        body.castShadow = true;
        body.receiveShadow = true;
        lineGroup.add(body);

        const win = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.52, 1.89), matWindow);
        win.position.set(mx, 1.32, lz);
        lineGroup.add(win);

        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(2.34, 0.14, 1.88),
          i === 1 ? new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 }) : matSlateTrim,
        );
        trim.position.set(mx, 1.66, lz);
        lineGroup.add(trim);
        addTowerLight(lineGroup, mx + 0.85, 1.73, lz - 0.65);
      });

      // [C] Dual High-Speed Modular Chip Mounters (-12.2 and -5.6) WITH SMD FEEDER REEL BANKS!
      [-12.2, -5.6].forEach((mx, mIdx) => {
        const mounter = new THREE.Group();
        const lower = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.92, 2.15), matBaseDark);
        lower.position.y = 0.46;
        lower.castShadow = true;
        mounter.add(lower);

        const upper = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.96, 2.05), matCabinetWhite);
        upper.position.y = 1.4;
        upper.castShadow = true;
        upper.receiveShadow = true;
        mounter.add(upper);

        // Wide smoked safety window
        const visor = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.48, 2.09), matWindow);
        visor.position.y = 1.42;
        mounter.add(visor);

        // Front Feeder Cart Bank + 14 Round SMD Component Tape Reels!
        const feederCart = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.68, 0.48), matStainless);
        feederCart.position.set(0, 0.58, 1.26);
        feederCart.castShadow = true;
        mounter.add(feederCart);

        const reelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.045, 14);
        reelGeo.rotateZ(Math.PI / 2);
        for (let r = 0; r < 14; r++) {
          const reel = new THREE.Mesh(reelGeo, r % 3 === 0 ? matReelBlue : matReelDark);
          reel.position.set(-1.82 + r * 0.28, 0.86, 1.46);
          reel.castShadow = true;
          mounter.add(reel);
        }

        // Animated High-Speed X-Y Pick-and-Place Head inside Mounter
        const head = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.32, 0.52),
          new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 }),
        );
        head.position.set(mx, 1.4, lz);
        scene.add(head);
        mounterHeads.push({ mesh: head, baseX: mx, baseZ: lz, phase: lineIdx * 1.7 + mIdx * 2.3 });

        addTowerLight(mounter, 2.05, 1.88, -0.75);
        mounter.position.set(mx, 0, lz);
        lineGroup.add(mounter);
      });

      // [D] 10-Zone Nitrogen Reflow Soldering Oven (+5.8, length 9.8m!)
      const oven = new THREE.Group();
      const ovenBase = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.86, 1.95), matBaseDark);
      ovenBase.position.y = 0.43;
      ovenBase.castShadow = true;
      oven.add(ovenBase);

      const ovenHood = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.92, 2.08), matCabinetWhite);
      ovenHood.position.y = 1.32;
      ovenHood.castShadow = true;
      ovenHood.receiveShadow = true;
      oven.add(ovenHood);

      // 10 Distinct Thermal Zone Top Panels
      for (let zIdx = 0; zIdx < 10; zIdx++) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 1.82), matSlateTrim);
        panel.position.set(-4.25 + zIdx * 0.94, 1.81, 0);
        oven.add(panel);
      }

      // Warm Reflow Thermal Glow at Tunnel Entry & Exit
      [-4.91, 4.91].forEach((gx) => {
        const glow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.76), matReflowGlow);
        glow.position.set(gx, 0.98, 0);
        oven.add(glow);
      });

      // Dual Stainless-Steel Nitrogen Exhaust Chimneys
      [-3.8, 3.8].forEach((ex) => {
        const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.45, 14), matStainless);
        duct.position.set(ex, 2.48, -0.45);
        duct.castShadow = true;
        oven.add(duct);
      });

      addTowerLight(oven, -4.4, 1.78, 0.78);
      oven.position.set(5.8, 0, lz);
      lineGroup.add(oven);

      // [E] Post-Reflow 3D AOI (+14.6) + Conformal Coating (+18.4) + FCT Bed-of-Nails Tester (+22.2)
      const aoi = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.78, 1.88), matCabinetWhite);
      aoi.position.set(14.6, 0.89, lz);
      aoi.castShadow = true;
      lineGroup.add(aoi);
      const aoiWin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 1.92), matWindow);
      aoiWin.position.set(14.6, 1.34, lz);
      lineGroup.add(aoiWin);
      addTowerLight(lineGroup, 15.4, 1.78, lz - 0.65);

      const coater = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.68, 1.82), matCabinetWhite);
      coater.position.set(18.4, 0.84, lz);
      coater.castShadow = true;
      lineGroup.add(coater);

      // Pneumatic FCT Bed-of-Nails Press Station
      const fctBase = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.92, 1.75), matBaseDark);
      fctBase.position.set(22.2, 0.46, lz);
      fctBase.castShadow = true;
      lineGroup.add(fctBase);

      const fctGlass = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 1.1, 1.7),
        new THREE.MeshPhysicalMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.28 }),
      );
      fctGlass.position.set(22.2, 1.46, lz);
      lineGroup.add(fctGlass);

      const fctRam = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.22, 1.05),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 }),
      );
      fctRam.position.set(22.2, 1.55, lz);
      scene.add(fctRam);
      fctPresses.push(fctRam);

      // [F] Magazine Unloader (+25.4)
      const unloader = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.55, 1.35), matCabinetWhite);
      unloader.position.set(25.4, 0.78, lz);
      unloader.castShadow = true;
      lineGroup.add(unloader);

      // Cleanroom ESD Operators monitoring Feeder Bank & AOI
      const op1 = buildEsdOperator();
      op1.position.set(-9.0, 0, lz + 2.15);
      op1.rotation.y = Math.PI;
      lineGroup.add(op1);

      const op2 = buildEsdOperator();
      op2.position.set(14.6, 0, lz + 1.85);
      op2.rotation.y = Math.PI;
      lineGroup.add(op2);

      // 14 Emerald-Green & Gold PCBA Panels gliding down each SMT line
      for (let p = 0; p < 14; p++) {
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 0.52), matPcb);
        pcb.position.set(-24.5 + p * 3.6, 0.92, lz);
        scene.add(pcb);
        flowingPcbs.push({ mesh: pcb, lineZ: lz });
      }

      scene.add(lineGroup);
    });

    // Back-Wall MSD Dry Cabinets & ESD Feeder Kitting Supermarket (Z = -16.2)
    for (let i = 0; i < 12; i++) {
      const rx = -24 + i * 4.3;
      const cab = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 2.25, 1.25),
        i % 3 === 0 ? matBaseDark : matCabinetWhite,
      );
      cab.position.set(rx, 1.125, -16.5);
      cab.castShadow = true;
      cab.receiveShadow = true;
      scene.add(cab);
    }

    // 3 Autonomous Cleanroom AMRs shuttling PCBA magazines & reels along front corridor
    const amrs: { mesh: THREE.Group; offset: number; dir: number }[] = [];
    [0, 0.36, 0.71].forEach((off, idx) => {
      const amr = buildCleanroomAmr(pcbTex);
      amr.position.set(-22 + idx * 18, 0, 15.2);
      scene.add(amr);
      amrs.push({ mesh: amr, offset: off, dir: idx % 2 === 0 ? 1 : -1 });
    });

    // Floor Analytical Overlays (Thermal / AMR / ESD)
    const ovGroup = new THREE.Group();
    const mkLayer = (
      name: string,
      boxes: { x: number; z: number; w: number; d: number; c: number; op: number }[],
    ) => {
      const g = new THREE.Group();
      g.name = name;
      g.visible = false;
      boxes.forEach((b) => {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(b.w, b.d),
          new THREE.MeshBasicMaterial({
            color: b.c,
            transparent: true,
            opacity: b.op,
            depthWrite: false,
          }),
        );
        m.rotation.x = -Math.PI / 2;
        m.position.set(b.x, 0.06, b.z);
        g.add(m);
      });
      return g;
    };

    ovGroup.add(
      mkLayer('ov_thermal', [
        { x: 5.8, z: -8.6, w: 11.5, d: 4.5, c: 0xef4444, op: 0.34 },
        { x: 5.8, z: 0.0, w: 11.5, d: 4.5, c: 0xef4444, op: 0.34 },
        { x: 5.8, z: 8.6, w: 11.5, d: 4.5, c: 0xef4444, op: 0.34 },
        { x: -9, z: 0, w: 16, d: 24, c: 0x10b981, op: 0.16 },
      ]),
    );
    ovGroup.add(
      mkLayer('ov_amr', [
        { x: 0, z: 15.2, w: 56, d: 3.4, c: 0x0284c7, op: 0.34 },
        { x: -26, z: 0, w: 3.2, d: 32, c: 0x38bdf8, op: 0.28 },
        { x: 26, z: 0, w: 3.2, d: 32, c: 0x38bdf8, op: 0.28 },
      ]),
    );
    ovGroup.add(
      mkLayer('ov_esd', [
        { x: 0, z: 0, w: 58, d: 33, c: 0x10b981, op: 0.2 },
      ]),
    );
    scene.add(ovGroup);
    overlayGroupRef.current = ovGroup;

    // Orbit & Zoom Interaction
    let dragging = false;
    let px = 0;
    let py = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      px = e.clientX;
      py = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - px;
      const dy = e.clientY - py;
      px = e.clientX;
      py = e.clientY;
      const offset = camCtrlRef.current.targetPos.clone().sub(camCtrlRef.current.targetLook);
      const sph = new THREE.Spherical().setFromVector3(offset);
      sph.theta -= dx * 0.0055;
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
      const len = Math.max(16, Math.min(105, offset.length() + e.deltaY * 0.04));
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

    // 60fps Render Loop
    let rafId = 0;
    let simPhase = 0;
    let clockAcc = 0;
    const clock = new THREE.Clock();
    const projVec = new THREE.Vector3();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const { playing: isPlay, speed: spd } = simRef.current;

      if (isPlay) {
        const mult = spd === 1 ? 0.4 : spd === 6 ? 1.0 : spd === 60 ? 2.6 : 4.8;
        simPhase += dt * mult;
        clockAcc += dt * (spd / 60);
        if (clockAcc >= 0.06) {
          const step = clockAcc;
          clockAcc = 0;
          setSimMinutes((m) => (m + step >= 720 ? 0 : m + step));
        }

        // PCB panels gliding down the 3 SMT lines
        flowingPcbs.forEach((item) => {
          item.mesh.position.x += dt * 1.65 * mult;
          if (item.mesh.position.x > 25.0) item.mesh.position.x = -24.8;
        });

        // High-speed X-Y pick-and-place heads darting rapidly
        mounterHeads.forEach((h) => {
          h.mesh.position.x = h.baseX + Math.sin(simPhase * 8.5 + h.phase) * 1.35;
          h.mesh.position.z = h.baseZ + Math.cos(simPhase * 11.0 + h.phase) * 0.42;
        });

        // Pneumatic FCT bed-of-nails press stroke
        fctPresses.forEach((ram, idx) => {
          ram.position.y = 1.32 + Math.abs(Math.sin(simPhase * 2.2 + idx)) * 0.34;
        });

        // Cleanroom AMRs cruising front corridor
        amrs.forEach((a, idx) => {
          const u = (simPhase * 0.045 + a.offset) % 1;
          const pingPong = u < 0.5 ? u * 2 : (1 - u) * 2;
          a.mesh.position.x = -24 + pingPong * 48;
          a.mesh.position.z = 14.6 + (idx % 2) * 1.4;
          a.mesh.rotation.y = u < 0.5 ? Math.PI / 2 : -Math.PI / 2;
        });
      }

      camera.position.lerp(camCtrlRef.current.targetPos, 0.08);
      curLook.lerp(camCtrlRef.current.targetLook, 0.08);
      camera.lookAt(curLook);

      renderer.render(scene, camera);

      const cw = container.clientWidth;
      const ch = container.clientHeight;
      ZONE_LABELS.forEach((z) => {
        const el = labelElsRef.current[z.id];
        if (!el) return;
        projVec.set(...z.pos).project(camera);
        if (projVec.z > 1) {
          el.style.opacity = '0';
          return;
        }
        const sx = (projVec.x * 0.5 + 0.5) * cw;
        const sy = (-projVec.y * 0.5 + 0.5) * ch;
        const hide = sx < 330 || sx > cw - 60 || sy < 86 || sy > ch - 104;
        el.style.opacity = hide ? '0' : '1';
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
      pcbTex.dispose();
      renderer.dispose();
    };
  }, []);

  const ratio = Math.min(1, Math.max(0.15, simMinutes / 720));
  const boardsDone = Math.round(1800 + ratio * 4100);

  return (
    <div className="crate-twin-stage">
      <div className="crate-canvas" ref={containerRef} />

      <div className="crate-labels-layer" aria-hidden="true">
        {ZONE_LABELS.map((z) => (
          <div
            key={z.id}
            ref={(el) => {
              labelElsRef.current[z.id] = el;
            }}
            className="crate-zone-pill"
          >
            {z.label}
          </div>
        ))}
      </div>

      {/* Top Floating Liquid-Glass Header */}
      <div className="crate-hud-top">
        <div className="crate-title-lockup">
          <Cpu size={18} strokeWidth={2} />
          <span className="crate-title-text">
            电控车间 · SMT 贴装与 PCBA 全流程数字孪生
          </span>
        </div>

        <div className="crate-view-pills">
          {SMT_VIEWS.map((v) => (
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

      {/* Left Floating Telemetry Stack */}
      <aside className="crate-left-stack">
        <div className="crate-card">
          <div className="crate-card-label">
            <Activity size={13} />
            <span>SMT 高速线实时工艺监控</span>
          </div>

          <div className="crate-kpi-pair num">
            <div className="crate-kpi-box">
              <div className="crate-micro">已产控制板 (PCBA)</div>
              <div className="crate-big">{boardsDone.toLocaleString()}</div>
            </div>
            <div className="crate-kpi-box">
              <div className="crate-micro">贴装速度 (CPH)</div>
              <div className="crate-big">98,400</div>
            </div>
          </div>

          <div className="crate-split-note num">
            抛料率 0.028% · 3D AOI 直通率 99.64%
          </div>

          <div className="crate-card-label" style={{ marginTop: 4 }}>
            <Thermometer size={13} />
            <span>充氮回流焊炉温与环境</span>
          </div>
          <div className="crate-split-note num">
            峰值 246.5°C · 残氧 610 ppm · ESD 100%
          </div>

          <div className="crate-overlay-grid" style={{ marginTop: 4 }}>
            {(
              [
                ['none', '常规实景'],
                ['thermal', '炉温热场'],
                ['amr', 'AMR 动线'],
                ['esd', 'ESD 防护区'],
              ] as [SmtOverlay, string][]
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
            onClick={() => setShowNote((v) => !v)}
          >
            <Info size={13} />
            <span>{showNote ? '收起工艺说明' : 'SMT 产线数字孪生说明'}</span>
          </button>
          {showNote && (
            <div className="crate-why-note">
              还原上板机 → 锡膏印刷与 3D SPI → 双机高速贴片（含飞达料盘架）→ 十温区氮气回流焊 → 3D AOI → 三防涂覆与 FCT 针床全工序。
            </div>
          )}
        </div>

        <div className="crate-card">
          <div className="crate-card-head">
            <strong>五厂核心板卡内供进度</strong>
            <span className="num" style={{ fontSize: 11, color: '#71717a' }}>
              JIT 2h 齐套
            </span>
          </div>

          <div className="crate-wave-block num" style={{ borderTop: 'none', paddingTop: 2 }}>
            <div className="crate-wave-row" style={{ gridTemplateColumns: '64px 1fr 42px' }}>
              <span>FOC变频板</span>
              <div className="crate-bar"><i style={{ width: '82%', background: '#0071e3' }} /></div>
              <span>2010块</span>
            </div>
            <div className="crate-wave-row" style={{ gridTemplateColumns: '64px 1fr 42px' }}>
              <span>燃热恒温板</span>
              <div className="crate-bar"><i style={{ width: '76%', background: '#12a165' }} /></div>
              <span>1520块</span>
            </div>
            <div className="crate-wave-row" style={{ gridTemplateColumns: '64px 1fr 42px' }}>
              <span>嵌洗电源板</span>
              <div className="crate-bar"><i style={{ width: '75%', background: '#e06d2b' }} /></div>
              <span>1210块</span>
            </div>
          </div>
        </div>
      </aside>

      <div className="crate-right-chip">
        <Cpu size={14} />
        <span>十万级防静电洁净车间 · 6/6 线满载</span>
      </div>

      {/* Bottom Playback Timeline */}
      <div className="crate-timeline-bar">
        <div className="crate-timeline-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="crate-play-btn"
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <button
              type="button"
              className="crate-icon-sq"
              onClick={() => setSimMinutes(115)}
            >
              <SkipBack size={14} />
            </button>
            <span className="crate-clock num">{formatClock(simMinutes)}</span>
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
          />
          <div className="crate-time-ticks num">
            <span>08:00</span>
            <span>11:00</span>
            <span>14:00</span>
            <span>17:00</span>
            <span>20:00</span>
          </div>
        </div>
      </div>
    </div>
  );
}
