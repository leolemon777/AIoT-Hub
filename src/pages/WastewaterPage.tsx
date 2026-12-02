import { lazy, Suspense, useState, type CSSProperties } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, CircleAlert, Crosshair, Layers, RotateCcw, Waves } from 'lucide-react';
import SegThumb from '../components/SegThumb';
import { OVERVIEW_POINTS, readPoint, WATER_SCENARIOS, WATER_STAGES, type WaterScenario, type WaterStage } from '../data/wastewater';
import './WastewaterPage.css';

const WastewaterTwin3D = lazy(() => import('../components/WastewaterTwin3D'));

function hasAlarm(stage: WaterStage, scenario: WaterScenario) {
  return stage.points.some(id => scenario.changes[id]?.alarm);
}

function StationPlan({ stage, scenario, onSelect }: {
  stage: WaterStage | null;
  scenario: WaterScenario;
  onSelect: (stage: WaterStage | null) => void;
}) {
  return (
    <section className="ww-viewer" aria-label="污水站厂区总览图">
      <div className="ww-view-head"><h2><Layers size={17} /> 厂区总览</h2></div>
      <div className="ww-viewport">
        <img className="ww-plate" src="/covers/wastewater-twin.webp" width="1369" height="740" alt="污水站轴测模型，收集池与污泥脱水区在前排，物化池居中，加药及气浮排放区在后排" />
        <div className="ww-pins" aria-label="在图中选择工段">
          {WATER_STAGES.map(s => (
            <div key={s.id} className="ww-anchor"
              style={{ '--pin-x': `${s.posterPin[0]}%`, '--pin-y': `${s.posterPin[1]}%` } as CSSProperties}>
              <button type="button" className="ww-pin" data-selected={stage?.id === s.id} data-alarm={hasAlarm(s, scenario)}
                aria-label={`定位${s.name}${hasAlarm(s, scenario) ? '，有告警' : ''}`} aria-pressed={stage?.id === s.id}
                title={s.name} onClick={() => onSelect(s)}>
                <b>{s.code}</b><span>{s.name}</span>
              </button>
            </div>
          ))}
        </div>
        {stage && <button className="ww-reset" type="button" onClick={() => onSelect(null)}><RotateCcw size={13} /> 全站测点</button>}
      </div>
      <div className="ww-view-foot">
        <div className="ww-pipe-key" aria-label="管线图例"><span>水路</span><span>加药</span><span>排泥</span></div>
        <span>点选工段标记查看测点</span>
      </div>
    </section>
  );
}

export default function WastewaterPage() {
  const [params, setParams] = useSearchParams();
  const process = params.get('tab') === 'process';
  const [stage, selectStage] = useState<WaterStage | null>(null);
  const [scenario, setScenario] = useState(WATER_SCENARIOS[0]);
  const points = stage?.points ?? OVERVIEW_POINTS;
  function selectScenario(id: string) {
    const next = WATER_SCENARIOS.find(s => s.id === id);
    if (!next) return;
    setScenario(next);
    selectStage(WATER_STAGES.find(s => s.id === next.focus) ?? null);
  }

  return (
    <div className="ww-page">
      <header className="hero-head">
        <div>
          <div className="hero-eyebrow"><Waves size={14} /> 公用工程 · 污水处理</div>
          <h1 className="hero-title">污水站数字孪生</h1>
          <p className="hero-desc">跟随水流穿过芬顿、沉淀与气浮池，查看排放口和污泥脱水设备的演示工况。</p>
        </div>
        <div className="ww-page-controls">
          <div className="seg-bar" role="group" aria-label="污水站视图">
            <SegThumb />
            <button type="button" aria-pressed={!process} className={`seg-btn ${!process ? 'active' : ''}`} onClick={() => setParams({})}>三维污水站孪生 (3D)</button>
            <button type="button" aria-pressed={process} className={`seg-btn ${process ? 'active' : ''}`} onClick={() => setParams({ tab: 'process' })}>工艺与测点</button>
          </div>
          <label className="ww-scenario"><span>演示工况</span>
            <span className="ww-select">
              <select value={scenario.id} onChange={e => selectScenario(e.target.value)}>
                {WATER_SCENARIOS.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select><ChevronDown size={15} />
            </span>
          </label>
        </div>
      </header>
      {!process && (
        <Suspense fallback={<div className="tw-stage tw-stage-loading" aria-label="正在载入污水站三维孪生" aria-busy="true" />}>
          <WastewaterTwin3D scenario={scenario} onProcess={() => setParams({ tab: 'process' })} />
        </Suspense>
      )}
      {process && (
        <>
          <div className="ww-workbench">
            <StationPlan stage={stage} scenario={scenario} onSelect={selectStage} />
            <nav className="ww-nav" aria-label="工艺导航">
              <h2>工艺导航</h2>
              {[false, true].map(branch => (
                <div className="ww-route-group" key={String(branch)}>
                  <h3>{branch ? '辅助支线' : '主水线'}</h3>
                  <div className="ww-route-list" data-branch={branch}>
                    {WATER_STAGES.filter(s => s.branch === branch).map(s => (
                      <button key={s.id} type="button" className="ww-route" aria-pressed={stage?.id === s.id} onClick={() => selectStage(s)}>
                        <span className="ww-index" data-kind={s.id}>{s.code}</span>
                        <span className="ww-route-copy"><b>{s.name}</b><small>{s.summary}</small></span>
                        {hasAlarm(s, scenario) ? <CircleAlert size={16} className="ww-route-alarm" aria-label="演示告警" /> : <Crosshair size={14} className="ww-locate" />}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </nav>
          </div>

          <section className="ww-readings" aria-label="工段与测点详情">
            <div className="ww-detail-head">
              <div>
                <h2>{stage ? `${stage.name}测点` : '全站关键测点'}</h2>
                {stage && <p>{stage.detail}</p>}
              </div>
              <span className="ww-snapshot">原站演示快照 · {scenario.name}</span>
            </div>
            {stage && (
              <ol className="ww-flow" aria-label={`${stage.name}工艺顺序`}>
                {stage.path.map((item, i) => <li key={item}>{i > 0 && <ChevronRight size={12} aria-hidden="true" />}{item}</li>)}
              </ol>
            )}
            <div className="ww-metrics">
              {points.map(id => {
                const point = readPoint(id, scenario);
                return (
                  <div key={id} className="ww-metric" data-alarm={!!point.alarm}>
                    <div className="ww-metric-head"><span>{point.label}</span>{point.alarm && <strong><CircleAlert size={12} /> {point.alarm}</strong>}</div>
                    <div className="ww-metric-value">{point.value}<small>{point.unit}</small></div>
                    <code>{id}</code>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
