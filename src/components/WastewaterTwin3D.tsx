import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Activity, CircleAlert, Droplets, Eye, FlaskConical, Gauge, Layers, Route, Waves, Workflow } from 'lucide-react';
import { equipmentPoints, readPoint, WATER_STAGES, type WaterScenario } from '../data/wastewater';
import TwinShell, { HudRow, HudSection, HudSeg, HudStat, InspectorCard, useTwinHud, wallClock } from '../twin/TwinShell';
import { createTwinEngine, type TwinEngine, type ViewPreset } from '../twin/engine';
import { buildWastewaterModel, waterView, WATER_FOV, type WaterLayer } from '../twin/wastewaterModel';

const VIEWS = [
  waterView(null, 1.85),
  ...WATER_STAGES.filter(s => ['intake', 'process', 'deep', 'sludge'].includes(s.id)).map(s => waterView(s, 1.85)),
];
const SPEEDS = [1, 6, 60, 240] as const;
const SHIFT_MINUTES = 720;
const labelAnchors = WATER_STAGES.map(s => ({ id: s.id, pos: [s.target[0], 3.5, s.target[2]] as [number, number, number] }));
type WaterModel = ReturnType<typeof buildWastewaterModel>;

export default function WastewaterTwin3D({ scenario, onProcess }: { scenario: WaterScenario; onProcess: () => void }) {
  const hud = useTwinHud();
  const { hostRef, stageRef, labelEls, setPanelOpen, showHint } = hud;
  const engine = useRef<TwinEngine | null>(null);
  const model = useRef<WaterModel | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [activeView, setActiveView] = useState<string | null>('site');
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [layer, setLayer] = useState<WaterLayer>('site');
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(6);
  const [seconds, setSeconds] = useState(0);
  const time = useRef(0);
  const state = useRef({ scenario, playing, speed, layer });
  useLayoutEffect(() => {
    state.current = { scenario, playing, speed, layer };
    model.current?.setLayer(layer);
    model.current?.renderTime(time.current, scenario);
  }, [scenario, playing, speed, layer]);

  useEffect(() => {
    if (unavailable) return;
    const host = hostRef.current;
    const stage = stageRef.current;
    if (!host || !stage) return;
    const narrow = host.clientWidth < 750;
    if (narrow) setPanelOpen(false);
    const initialAspect = (host.clientWidth - (narrow ? 0 : 286)) / host.clientHeight;
    let builtEngine: TwinEngine | undefined;
    const lost = () => setUnavailable(true);
    try {
      builtEngine = createTwinEngine({
        host, stage, fov: WATER_FOV, near: 0.5, far: 750,
        view: waterView(null, initialAspect), distance: [6, 480], polar: [0.12, 1.38],
        targetBounds: { minX: -48, maxX: 45, minZ: -25, maxZ: 28 },
        shadow: { size: 1024, half: 61, pos: [-44, 72, 36], far: 190 }, fog: [230, 640],
        onHover: setHovered, onUserMove: () => setActiveView(null), onWheelBlocked: showHint,
        onSelect: id => {
          setSelected(id);
          if (id && host.clientWidth < 1050) setPanelOpen(false);
        },
      });
      engine.current = builtEngine;
      const built = buildWastewaterModel(builtEngine);
      model.current = built;
      built.setLayer(state.current.layer);
      built.renderTime(time.current, state.current.scenario);
      builtEngine.setLabels(labelAnchors, id => labelEls.current[id] ?? null);
      builtEngine.renderer.domElement.addEventListener('webglcontextlost', lost);
      let sinceReadout = 0;
      builtEngine.onTick(dt => {
        if (!state.current.playing) return;
        time.current = (time.current + dt * state.current.speed) % (SHIFT_MINUTES * 60);
        built.renderTime(time.current, state.current.scenario);
        sinceReadout += dt;
        if (sinceReadout >= 0.2) {
          sinceReadout = 0;
          setSeconds(time.current);
        }
      });
    } catch {
      lost();
    }
    return () => {
      builtEngine?.renderer.domElement.removeEventListener('webglcontextlost', lost);
      model.current?.dispose();
      model.current = null;
      builtEngine?.dispose();
      engine.current = null;
    };
  }, [unavailable, hostRef, stageRef, labelEls, setPanelOpen, showHint]);

  function goView(v: ViewPreset) {
    const host = hostRef.current;
    if (!host) return;
    const context = WATER_STAGES.find(s => s.id === v.key) ?? null;
    const keepPanel = hud.panelOpen && host.clientWidth >= 750;
    if (!keepPanel) setPanelOpen(false);
    const fitted = waterView(context, (host.clientWidth - (keepPanel ? 286 : 0)) / host.clientHeight);
    setSelected(null);
    engine.current?.select(null);
    setActiveView(v.key);
    engine.current?.flyTo(fitted.pos, fitted.look);
  }
  function inspect(id: string | null, locate = true) {
    setSelected(id);
    engine.current?.select(id);
    if (!id) return;
    if ((hostRef.current?.clientWidth ?? 0) < 1050) setPanelOpen(false);
    if (locate) {
      engine.current?.focus(id);
      setActiveView(null);
    }
  }
  function seek(minutes: number) {
    time.current = minutes * 60;
    setSeconds(time.current);
    model.current?.renderTime(time.current, scenario);
  }
  function togglePlayback() {
    setSeconds(time.current);
    setPlaying(v => !v);
  }

  if (unavailable) return (
    <section className="lg-card ww-unavailable">
      <img src="/covers/wastewater-twin.webp" alt="污水站厂区总览" />
      <div role="status">当前浏览器未能显示三维场景。</div>
      <div>
        <button type="button" className="btn-apple" onClick={() => setUnavailable(false)}>重试三维</button>
        <button type="button" className="btn-glass" onClick={onProcess}>查看工艺与测点</button>
      </div>
    </section>
  );

  const labels = WATER_STAGES.map(s => ({
    id: s.id, code: s.code, text: s.name, tone: s.points.some(id => scenario.changes[id]?.alarm) ? 'warn' as const : 'info' as const,
  }));
  const asset = selected ? model.current?.assets.get(selected) : null;
  const area = WATER_STAGES.find(s => s.id === asset?.stage);
  const points = asset ? equipmentPoints(asset.id) : [];
  const alarm = points.map(id => scenario.changes[id]?.alarm).find(Boolean);
  const fm1 = readPoint('fm-1.instantFlow', scenario, seconds);
  const fm2 = readPoint('fm-2.instantFlow', scenario, seconds);
  const outlet = readPoint('fm-outfall.instantFlow', scenario, seconds);
  const ph = readPoint('tk-outfall.pH', scenario, seconds);
  const representative: Record<string, string> = {
    intake: 'tk-collection-1', process: 'tk-fenton', deep: 'tk-daf',
    outfall: 'tk-outfall', chemical: 'tk-ph-pac', sludge: 'sp-1',
  };

  return (
    <div className="ww-twin">
      <TwinShell
        hud={hud} icon={Waves} kicker="Digital Twin · 公用工程" title="污水站工艺孪生"
        views={VIEWS} activeView={activeView} onView={goView} labels={labels}
        tip={hovered ? model.current?.assets.get(hovered)?.name ?? null : null}
        panel={<>
          <HudSection icon={Activity} title="进出水监测" aside="仿真">
            <div className="tw-stats">
              <HudStat label="两路进水合计" value={(Number(fm1.value) + Number(fm2.value)).toFixed(1)} unit="m³/h" />
              <HudStat label="排放口流量" value={Number(outlet.value).toFixed(1)} unit="m³/h" />
            </div>
            <div className="tw-note">排放口 pH <b>{ph.value}</b> · {scenario.name}</div>
          </HudSection>
          <HudSection icon={Layers} title="分析图层">
            <HudSeg value={layer} onChange={setLayer} options={[
              { key: 'site', label: '实景', icon: Eye }, { key: 'water', label: '主水路', icon: Waves },
              { key: 'chemical', label: '加药', icon: FlaskConical }, { key: 'sludge', label: '排泥', icon: Route },
            ]} />
          </HudSection>
          <HudSection icon={Workflow} title="工段定位">
            <div className="tw-rows">
              {WATER_STAGES.map(s => <HudRow key={s.id} title={s.name} sub={s.summary}
                value={s.code} tone={s.points.some(id => scenario.changes[id]?.alarm) ? 'warn' : s.branch ? 'info' : 'ok'}
                onClick={() => inspect(representative[s.id])} />)}
            </div>
          </HudSection>
        </>}
        status={<button type="button" className="tw-status" data-tone={scenario.focus ? 'warn' : 'ok'}
          onClick={() => inspect(scenario.focus === 'intake' ? 'tk-collection-1' : 'tk-outfall')}>
          {scenario.focus ? <CircleAlert size={14} /> : <Droplets size={14} />}
          {scenario.name}<small>本地仿真</small>
        </button>}
        inspector={asset && area && <InspectorCard icon={Gauge} kicker={asset.id} title={asset.name}
          tone={alarm ? 'warn' : 'info'} status={alarm ?? '只读仿真'}
          rows={[['所属工段', area.name], ...points.map(id => {
            const p = readPoint(id, scenario, seconds);
            return [p.label, `${p.value} ${p.unit}`.trim()] as [string, string];
          })]}
          extra={<div className="tw-note ww-insp-flow">{area.path.join(' → ')}</div>}
          onLocate={() => inspect(asset.id)} onClose={() => inspect(null)} />}
        onEscape={() => inspect(null)}
        timeline={{
          playing, onToggle: togglePlayback, onReset: () => seek(0), clock: wallClock(8, seconds / 60),
          minutes: seconds / 60, max: SHIFT_MINUTES, onScrub: seek, speed, speeds: SPEEDS, onSpeed: setSpeed,
          ticks: ['08:00', '11:00', '14:00', '17:00', '20:00'],
        }}
      />
    </div>
  );
}
