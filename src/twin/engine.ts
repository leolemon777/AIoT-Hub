/**
 * Shared runtime for the 3D twins: renderer + studio lighting, damped orbit
 * camera with cinematic fly-to, hover / click picking with focus brackets,
 * projected labels, theme following and a visibility-aware render loop.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { canvasTexture, clamp, damp, easeInOut, lerp, wrapAngle, type Vec3 } from './kit';

export interface ViewPreset {
  key: string;
  label: string;
  pos: Vec3;
  look: Vec3;
}

export type TwinTheme = 'light' | 'dark';

export interface Palette {
  background: number;
  apron: number;
  slab: number;
  wall: number;
  exposure: number;
  hemiSky: number;
  hemiGround: number;
  hemi: number;
  sun: number;
  env: number;
}

export const PALETTES: Record<TwinTheme, Palette> = {
  light: {
    background: 0xeceef1,
    apron: 0xe1e4e8,
    slab: 0xffffff,
    wall: 0xe6e8ec,
    exposure: 1.0,
    hemiSky: 0xffffff,
    hemiGround: 0xcdd2da,
    hemi: 0.85,
    sun: 2.3,
    env: 0.55,
  },
  dark: {
    background: 0x151517,
    apron: 0x1c1d20,
    slab: 0x5d6168,
    wall: 0x3f4248,
    exposure: 0.95,
    hemiSky: 0xc4cee2,
    hemiGround: 0x17181b,
    hemi: 0.42,
    sun: 1.55,
    env: 0.38,
  },
};

export const readTheme = (): TwinTheme =>
  document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';

export interface LabelAnchor {
  id: string;
  pos: Vec3;
}

export interface EngineOptions {
  host: HTMLElement;
  stage: HTMLElement;
  fov: number;
  near: number;
  far: number;
  view: ViewPreset;
  distance: [number, number];
  polar: [number, number];
  targetBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  shadow: { size: number; half: number; pos: Vec3; far: number };
  fog: [number, number];
  onHover?: (id: string | null) => void;
  onSelect?: (id: string | null) => void;
  onUserMove?: () => void;
  onWheelBlocked?: () => void;
}

export interface TwinEngine {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  readonly theme: TwinTheme;
  readonly palette: Palette;
  flyTo: (pos: Vec3 | THREE.Vector3, look: Vec3 | THREE.Vector3, duration?: number) => void;
  focus: (id: string, duration?: number) => void;
  follow: (id: string | null) => void;
  addPickable: (obj: THREE.Object3D, id: string) => void;
  select: (id: string | null) => void;
  setLabels: (anchors: LabelAnchor[], getEl: (id: string) => HTMLElement | null) => void;
  onTick: (cb: (dt: number, t: number) => void) => void;
  onTheme: (cb: (p: Palette, t: TwinTheme) => void) => void;
  dispose: () => void;
}

const ACCENT = 0x0a84ff;
const toV3 = (v: Vec3 | THREE.Vector3) => (v instanceof THREE.Vector3 ? v.clone() : new THREE.Vector3(...v));

/** Corner brackets (like a camera focus reticle) around a box of size s. */
function bracketPositions(s: THREE.Vector3): Float32Array {
  const hx = s.x / 2;
  const hy = s.y / 2;
  const hz = s.z / 2;
  const L = clamp(Math.min(s.x, s.y, s.z) * 0.34, 0.16, 0.9);
  const out: number[] = [];
  for (const cx of [-1, 1])
    for (const cy of [-1, 1])
      for (const cz of [-1, 1]) {
        const x = cx * hx;
        const y = cy * hy;
        const z = cz * hz;
        out.push(x, y, z, x - cx * Math.min(L, hx), y, z);
        out.push(x, y, z, x, y - cy * Math.min(L, hy), z);
        out.push(x, y, z, x, y, z - cz * Math.min(L, hz));
      }
  return new Float32Array(out);
}

export function createTwinEngine(o: EngineOptions): TwinEngine {
  const { host, stage } = o;
  let w = host.clientWidth || 1200;
  let h = host.clientHeight || 720;
  let theme = readTheme();
  let palette = PALETTES[theme];

  /* ── Scene, camera, renderer ─────────────────────────── */
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(palette.background);
  scene.fog = new THREE.Fog(palette.background, o.fog[0], o.fog[1]);

  const camera = new THREE.PerspectiveCamera(o.fov, w / h, o.near, o.far);
  camera.position.set(...o.view.pos);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(w, h);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = palette.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  host.replaceChildren(renderer.domElement);
  const dom = renderer.domElement;

  // Studio reflections: a soft procedural room baked into a PMREM env map.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envTex = pmrem.fromScene(room, 0.04).texture;
  room.traverse((c) => (c as THREE.Mesh).geometry?.dispose());
  scene.environment = envTex;
  scene.environmentIntensity = palette.env;

  const hemi = new THREE.HemisphereLight(palette.hemiSky, palette.hemiGround, palette.hemi);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff8ef, palette.sun);
  sun.position.set(...o.shadow.pos);
  sun.castShadow = true;
  sun.shadow.mapSize.set(o.shadow.size, o.shadow.size);
  Object.assign(sun.shadow.camera, {
    left: -o.shadow.half,
    right: o.shadow.half,
    top: o.shadow.half,
    bottom: -o.shadow.half,
    near: 1,
    far: o.shadow.far,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.035;
  scene.add(sun, sun.target);

  /* ── Orbit controls (damped, zoom-to-cursor) ─────────── */
  const controls = new OrbitControls(camera, dom);
  controls.target.set(...o.view.look);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.rotateSpeed = 0.6;
  controls.panSpeed = 0.9;
  controls.zoomSpeed = 1.1;
  controls.zoomToCursor = true;
  controls.screenSpacePanning = false;
  controls.minDistance = o.distance[0];
  controls.maxDistance = o.distance[1];
  controls.minPolarAngle = o.polar[0];
  controls.maxPolarAngle = o.polar[1];
  controls.update();

  let gesture = false;
  let gestureMoved = false;
  let dragging = false;
  controls.addEventListener('start', () => {
    gesture = true;
    gestureMoved = false;
    dragging = true;
    host.classList.add('is-dragging');
  });
  controls.addEventListener('change', () => {
    if (gesture && !gestureMoved) {
      gestureMoved = true;
      flight = null;
      o.onUserMove?.();
    }
  });
  controls.addEventListener('end', () => {
    gesture = false;
    dragging = false;
    host.classList.remove('is-dragging');
  });

  // Plain scrolling keeps scrolling the page; pinch / ⌘-scroll zooms.
  const onWheelCapture = (e: WheelEvent) => {
    if (e.target !== dom) return;
    if (e.ctrlKey || e.metaKey || document.fullscreenElement === stage) return;
    e.stopPropagation();
    o.onWheelBlocked?.();
  };
  stage.addEventListener('wheel', onWheelCapture, { capture: true });

  /* ── Cinematic fly-to (orbits around a moving target) ─── */
  interface Flight {
    t: number;
    dur: number;
    l0: THREE.Vector3;
    l1: THREE.Vector3;
    s0: THREE.Spherical;
    s1: THREE.Spherical;
    lift: number;
  }
  let flight: Flight | null = null;
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const sph = new THREE.Spherical();

  const flyTo: TwinEngine['flyTo'] = (pos, look, dur = 1.3) => {
    const p1 = toV3(pos);
    const l1 = toV3(look);
    const l0 = controls.target.clone();
    const s0 = new THREE.Spherical().setFromVector3(tmp.copy(camera.position).sub(l0));
    const s1 = new THREE.Spherical().setFromVector3(tmp.copy(p1).sub(l1));
    s1.theta = s0.theta + wrapAngle(s1.theta - s0.theta);
    flight = { t: 0, dur, l0, l1, s0, s1, lift: Math.min(0.35, l0.distanceTo(l1) / 120) };
    controls.enabled = false;
  };

  /* ── Picking & highlight ─────────────────────────────── */
  const pickMap = new Map<string, THREE.Object3D>();
  const pickList: THREE.Object3D[] = [];
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let pointerInside = false;
  let downX = 0;
  let downY = 0;
  let downT = 0;
  let hoverId: string | null = null;
  let selectedId: string | null = null;
  let followId: string | null = null;

  const setHover = (id: string | null) => {
    if (id === hoverId) return;
    hoverId = id;
    host.classList.toggle('is-hovering', !!id);
    o.onHover?.(id);
  };

  const onPointerMove = (e: PointerEvent) => {
    const r = dom.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    pointerInside = true;
  };
  const pickAtPointer = () => {
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(pickList, true)[0];
    for (let obj: THREE.Object3D | null = hit?.object ?? null; obj; obj = obj.parent) {
      if (obj.userData.pickId) return obj.userData.pickId as string;
    }
    return null;
  };
  const onPointerLeave = () => {
    pointerInside = false;
    setHover(null);
  };
  const onPointerDown = (e: PointerEvent) => {
    downX = e.clientX;
    downY = e.clientY;
    downT = performance.now();
  };
  const onPointerUp = (e: PointerEvent) => {
    if (e.button !== 0) return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5 || performance.now() - downT > 650) return;
    // A tap (or a quick click) can land before a hover frame has run.
    onPointerMove(e);
    selectedId = pickAtPointer();
    setHover(selectedId);
    if (!selectedId) followId = null;
    o.onSelect?.(selectedId);
  };
  const onDblClick = () => {
    if (hoverId) focusId(hoverId);
  };
  dom.addEventListener('dblclick', onDblClick);
  dom.addEventListener('pointermove', onPointerMove);
  dom.addEventListener('pointerleave', onPointerLeave);
  dom.addEventListener('pointerdown', onPointerDown);
  dom.addEventListener('pointerup', onPointerUp);

  const frameMats: LineMaterial[] = [];
  const mkFrame = (opacity: number, linewidth: number) => {
    const mat = new LineMaterial({ color: ACCENT, linewidth, transparent: true, opacity, depthTest: false, fog: false });
    mat.resolution.set(w, h);
    frameMats.push(mat);
    const f = new LineSegments2(new LineSegmentsGeometry(), mat);
    f.renderOrder = 999;
    f.frustumCulled = false;
    f.visible = false;
    f.userData.size = new THREE.Vector3();
    scene.add(f);
    return f;
  };
  const hoverFrame = mkFrame(0.6, 2);
  const selFrame = mkFrame(1, 2.75);

  const haloTex = canvasTexture(
    128,
    128,
    (ctx) => {
      const g = ctx.createRadialGradient(64, 64, 18, 64, 64, 62);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.72, 'rgba(255,255,255,0.55)');
      g.addColorStop(0.8, 'rgba(255,255,255,1)');
      g.addColorStop(0.86, 'rgba(255,255,255,0.35)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    },
    { srgb: false },
  );
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      color: ACCENT,
      map: haloTex,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.renderOrder = 998;
  halo.visible = false;
  scene.add(halo);

  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();

  const measure = (obj: THREE.Object3D) => {
    box.setFromObject(obj);
    box.getSize(size);
    box.getCenter(center);
  };

  const placeFrame = (frame: LineSegments2, id: string | null) => {
    const obj = id ? pickMap.get(id) : undefined;
    frame.visible = !!obj;
    if (!obj) return;
    measure(obj);
    size.addScalar(0.24);
    const prev = frame.userData.size as THREE.Vector3;
    if (prev.distanceToSquared(size) > 1e-4) {
      prev.copy(size);
      frame.geometry.setPositions(bracketPositions(size));
    }
    frame.position.copy(center);
  };

  function focusId(id: string, dur = 1.2) {
    const obj = pickMap.get(id);
    if (!obj) return;
    measure(obj);
    const look = new THREE.Vector3(center.x, Math.min(center.y, 1.4), center.z);
    const radius = Math.max(size.x, size.y, size.z);
    // Optional per-object approach, e.g. down a rack aisle instead of through it.
    const hint = (obj.userData.focus ?? {}) as { phi?: number; theta?: number; radius?: number };
    sph.setFromVector3(tmp.copy(camera.position).sub(controls.target));
    sph.radius = clamp(hint.radius ?? radius * 2.1 + 9, o.distance[0], o.distance[1] * 0.55);
    sph.phi = clamp(hint.phi ?? 0.92, o.polar[0], o.polar[1]);
    if (hint.theta !== undefined) sph.theta = hint.theta;
    flyTo(look.clone().add(tmp.setFromSpherical(sph)), look, dur);
    o.onUserMove?.();
  }

  /* ── Labels (projected DOM, hidden under HUD panels) ─── */
  let anchors: { id: string; pos: THREE.Vector3; hidden?: boolean }[] = [];
  let labelEl: (id: string) => HTMLElement | null = () => null;
  const proj = new THREE.Vector3();
  const tipEl = () => stage.querySelector<HTMLElement>('[data-twin-tip]');

  const positionEl = (el: HTMLElement, p: THREE.Vector3, occl: DOMRect[], sr: DOMRect, force?: boolean) => {
    proj.copy(p).project(camera);
    const sx = (proj.x * 0.5 + 0.5) * w;
    const sy = (-proj.y * 0.5 + 0.5) * h;
    const off = proj.z > 1 || Math.abs(proj.x) > 1.05 || proj.y > 1.05 || proj.y < -1.05;
    const ax = sr.left + sx;
    const ay = sr.top + sy;
    const covered = occl.some((r) => ax > r.left - 70 && ax < r.right + 70 && ay > r.top - 6 && ay < r.bottom + 40);
    const hide = force === false || off || covered;
    el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
    const v = hide ? '1' : '0';
    if (el.dataset.hidden !== v) el.dataset.hidden = v;
  };

  const updateLabels = () => {
    const sr = stage.getBoundingClientRect();
    const occl = Array.from(stage.querySelectorAll<HTMLElement>('[data-occlude]')).map((el) => el.getBoundingClientRect());
    anchors.forEach((a) => {
      const el = labelEl(a.id);
      if (el) positionEl(el, a.pos, occl, sr);
    });
    const tip = tipEl();
    if (tip) {
      const obj = hoverId && hoverId !== selectedId ? pickMap.get(hoverId) : undefined;
      if (obj) {
        measure(obj);
        tmp2.set(center.x, box.max.y + 0.2, center.z);
        positionEl(tip, tmp2, [], sr);
      } else if (tip.dataset.hidden !== '1') tip.dataset.hidden = '1';
    }
  };

  /* ── Theme ───────────────────────────────────────────── */
  const themeCbs: ((p: Palette, t: TwinTheme) => void)[] = [];
  const applyTheme = (t: TwinTheme) => {
    theme = t;
    palette = PALETTES[t];
    (scene.background as THREE.Color).setHex(palette.background);
    (scene.fog as THREE.Fog).color.setHex(palette.background);
    hemi.color.setHex(palette.hemiSky);
    hemi.groundColor.setHex(palette.hemiGround);
    hemi.intensity = palette.hemi;
    sun.intensity = palette.sun;
    renderer.toneMappingExposure = palette.exposure;
    scene.environmentIntensity = palette.env;
    themeCbs.forEach((cb) => cb(palette, t));
  };
  const mo = new MutationObserver(() => {
    const t = readTheme();
    if (t !== theme) applyTheme(t);
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  /* ── Insets: keep the scene centred in the area the HUD leaves free ── */
  let insetX = 0;
  let insetY = 0;
  let appliedX = Number.NaN;
  let appliedY = Number.NaN;
  const applyInsets = (dt: number) => {
    const d = stage.dataset;
    const l = Number(d.insetLeft || 0);
    const r = Number(d.insetRight || 0);
    const t = Number(d.insetTop || 0);
    const b = Number(d.insetBottom || 0);
    insetX = damp(insetX, (l - r) / 2, 7, dt);
    insetY = damp(insetY, (t - b) / 2, 7, dt);
    if (!Number.isFinite(appliedX) || Math.abs(insetX - appliedX) > 0.05 || Math.abs(insetY - appliedY) > 0.05) {
      appliedX = insetX;
      appliedY = insetY;
      camera.setViewOffset(w, h, -insetX, -insetY, w, h);
    }
  };

  const ro = new ResizeObserver(() => {
    const nw = host.clientWidth;
    const nh = host.clientHeight;
    if (!nw || !nh || (nw === w && nh === h)) return;
    w = nw;
    h = nh;
    renderer.setSize(w, h);
    frameMats.forEach((m) => m.resolution.set(w, h));
    camera.aspect = w / h;
    appliedX = Number.NaN;
    camera.updateProjectionMatrix();
  });
  ro.observe(host);

  /* ── Loop (paused while off-screen or tab hidden) ────── */
  const tickCbs: ((dt: number, t: number) => void)[] = [];
  let visible = true;
  const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting), { threshold: 0 });
  io.observe(stage);

  const clampTarget = () => {
    const t = controls.target;
    const b = o.targetBounds;
    const cx = clamp(t.x, b.minX, b.maxX);
    const cz = clamp(t.z, b.minZ, b.maxZ);
    const cy = clamp(t.y, 0, 6);
    if (cx !== t.x || cz !== t.z || cy !== t.y) {
      camera.position.x += cx - t.x;
      camera.position.y += cy - t.y;
      camera.position.z += cz - t.z;
      t.set(cx, cy, cz);
    }
  };

  let lastTs = performance.now();
  let elapsed = 0;
  let raf = 0;
  let frameNo = 0;

  const frame = (ts: number) => {
    raf = requestAnimationFrame(frame);
    const raw = Math.max(0, ts - lastTs) / 1000;
    lastTs = ts;
    if (!visible || document.hidden) return;
    const dt = Math.min(raw, 0.05);
    elapsed += dt;
    frameNo++;

    tickCbs.forEach((cb) => cb(dt, elapsed));
    applyInsets(dt);

    if (flight) {
      flight.t += dt;
      const k = easeInOut(clamp(flight.t / flight.dur, 0, 1));
      controls.target.lerpVectors(flight.l0, flight.l1, k);
      sph.set(
        lerp(flight.s0.radius, flight.s1.radius, k) * (1 + Math.sin(k * Math.PI) * flight.lift),
        lerp(flight.s0.phi, flight.s1.phi, k),
        lerp(flight.s0.theta, flight.s1.theta, k),
      );
      camera.position.copy(controls.target).add(tmp.setFromSpherical(sph));
      camera.lookAt(controls.target);
      if (k >= 1) {
        flight = null;
        controls.enabled = true;
        controls.update();
      }
    } else {
      if (followId) {
        const obj = pickMap.get(followId);
        if (obj) {
          measure(obj);
          tmp.set(center.x - controls.target.x, 0, center.z - controls.target.z).multiplyScalar(1 - Math.exp(-5 * dt));
          controls.target.add(tmp);
          camera.position.add(tmp);
        }
      }
      controls.update();
      clampTarget();
    }

    if (pointerInside && !dragging && !flight && frameNo % 2 === 0) {
      setHover(pickAtPointer());
    }

    placeFrame(hoverFrame, hoverId && hoverId !== selectedId ? hoverId : null);
    placeFrame(selFrame, selectedId);
    if (selFrame.visible) {
      const s = Math.max(size.x, size.z) * 1.05 + 1.2;
      halo.visible = true;
      halo.position.set(center.x, 0.04, center.z);
      halo.scale.set(s, s, 1);
      (halo.material as THREE.MeshBasicMaterial).opacity = 0.42 + Math.sin(elapsed * 3.2) * 0.18;
    } else halo.visible = false;

    renderer.render(scene, camera);
    updateLabels();
  };
  raf = requestAnimationFrame(frame);

  return {
    scene,
    camera,
    renderer,
    get theme() {
      return theme;
    },
    get palette() {
      return palette;
    },
    flyTo,
    focus: focusId,
    follow: (id) => {
      followId = id;
    },
    addPickable: (obj, id) => {
      obj.userData.pickId = id;
      pickMap.set(id, obj);
      pickList.push(obj);
    },
    select: (id) => {
      selectedId = id;
      if (!id) followId = null;
    },
    setLabels: (a, getEl) => {
      anchors = a.map((x) => ({ id: x.id, pos: new THREE.Vector3(...x.pos) }));
      labelEl = getEl;
    },
    onTick: (cb) => tickCbs.push(cb),
    onTheme: (cb) => {
      themeCbs.push(cb);
      cb(palette, theme);
    },
    dispose: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      stage.removeEventListener('wheel', onWheelCapture, { capture: true });
      dom.removeEventListener('dblclick', onDblClick);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerleave', onPointerLeave);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((m) => {
          Object.values(m).forEach((v) => {
            if (v && (v as THREE.Texture).isTexture) (v as THREE.Texture).dispose();
          });
          m.dispose();
        });
      });
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      host.replaceChildren();
    },
  };
}
