import { lazy, Suspense, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowRight, Award, Box, CheckCircle2, Cpu } from 'lucide-react';
import { getPlant } from '../data/plants';
import { QUALITY_CTQ_LIST, QUALITY_METRICS } from '../data/platformData';
import SegThumb from '../components/SegThumb';

// Three.js only loads when the twin tab is opened.
const SmtTwin3D = lazy(() => import('../components/SmtTwin3D'));

export default function UnitDetailPage() {
  const { unitId } = useParams<{ unitId: string }>();
  const [ctrlTab, setCtrlTab] = useState<'twin' | 'mes'>('twin');

  // Special Department: 品质管理部
  if (unitId === 'quality') {
    return (
      <>
        <header className="hero-head">
          <div>
            <div className="hero-eyebrow">
              <Award size={14} />
              <span>QUALITY MANAGEMENT · 集团品质管理部</span>
            </div>
            <h1 className="hero-title">全生命周期质量监控与追溯资料</h1>
            <p className="hero-desc">
              贯通进料 IQC、制程 IPQC、终检 FQC 与出货 OQC 四道质量门，实时监控各工厂关键质量特性（CTQ）过程能力指数 CPK。
            </p>
          </div>
        </header>

        <section className="grid-4 num">
          {QUALITY_METRICS.map((m) => (
            <div key={m.stage} className="lg-card pad-md" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span className="kpi-name">{m.stage}</span>
              <span className="kpi-num" style={{ color: 'var(--ok)' }}>
                {m.passRate}%
              </span>
              <span className="kpi-sub">
                今日检验 {m.batchesToday} 批 · 拦截 {m.interceptCount} 批
              </span>
              <div style={{ fontSize: 12, color: 'var(--ink-2)', lineHeight: 1.5, paddingTop: 8, borderTop: '1px solid var(--hairline)' }}>
                {m.keyFocus}
              </div>
            </div>
          ))}
        </section>

        <section className="lg-card pad-lg" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="sec-head">
            <h2 className="sec-title">集团核心工序关键质量特性（CTQ & CPK）受控台账</h2>
            <span className="pill pill-ok">一物一码 100% 强互锁</span>
          </div>

          <div className="table-wrap">
            <table className="lg-table num">
              <thead>
                <tr>
                  <th>编号</th>
                  <th>所属工厂</th>
                  <th>关键控制工序</th>
                  <th>公差与内控标准</th>
                  <th>实时 CPK</th>
                  <th>防错与数采方式</th>
                  <th>状态</th>
                </tr>
              </thead>
              <tbody>
                {QUALITY_CTQ_LIST.map((row) => (
                  <tr key={row.id}>
                    <td style={{ fontWeight: 600 }}>{row.id}</td>
                    <td>{row.plantName}</td>
                    <td style={{ fontWeight: 550 }}>{row.processName}</td>
                    <td style={{ color: 'var(--ink-2)' }}>{row.ctqSpec}</td>
                    <td style={{ fontWeight: 700, color: row.cpk >= 1.67 ? 'var(--ok)' : 'var(--warm)' }}>
                      {row.cpk.toFixed(2)}
                    </td>
                    <td style={{ color: 'var(--ink-2)' }}>{row.method}</td>
                    <td>
                      <span className={`pill ${row.status === 'controlled' ? 'pill-ok' : 'pill-warn'}`}>
                        {row.status === 'controlled' ? '稳态受控' : '重点关注'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </>
    );
  }

  // Factory / Electronic Control Workshop
  const plant = getPlant(unitId);
  if (!plant) return <Navigate to="/" replace />;
  const isCtrl = plant.id === 'ctrl';

  return (
    <>
      <header className="hero-head">
        <div>
          <div className="hero-eyebrow">
            <span>{plant.code} · {plant.enName}</span>
          </div>
          <h1 className="hero-title">{plant.name}</h1>
          <p className="hero-desc">{isCtrl && `${plant.coreProducts} — `}{plant.twinSummary}</p>
        </div>

        {isCtrl && (
          <div className="seg-bar">
            <SegThumb />
            <button
              type="button"
              className={`seg-btn ${ctrlTab === 'twin' ? 'active' : ''}`}
              onClick={() => setCtrlTab('twin')}
            >
              PCB / SMT 数字孪生 (3D)
            </button>
            <button
              type="button"
              className={`seg-btn ${ctrlTab === 'mes' ? 'active' : ''}`}
              onClick={() => setCtrlTab('mes')}
            >
              产线工单与工艺数据
            </button>
          </div>
        )}
      </header>

      {/* Top 4 Factory KPIs */}
      <section className="grid-4 num">
        <div className="lg-card pad-md">
          <div className="kpi-name">今日实时产量 / 计划</div>
          <div className="kpi-num" style={{ marginTop: 6 }}>
            {plant.mes.actualToday.toLocaleString()}{' '}
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink-3)' }}>
              / {plant.mes.planToday.toLocaleString()} {plant.mes.unit}
            </span>
          </div>
          <div className="kpi-sub" style={{ marginTop: 6 }}>{plant.mes.activeLines}</div>
        </div>

        <div className="lg-card pad-md">
          <div className="kpi-name">当班时间达成率</div>
          <div className="kpi-num" style={{ marginTop: 6, color: 'var(--ok)' }}>
            {plant.mes.attainmentPct}%
          </div>
          <div className="kpi-sub" style={{ marginTop: 6 }}>应达 {plant.mes.targetNow.toLocaleString()} {plant.mes.unit}</div>
        </div>

        <div className="lg-card pad-md">
          <div className="kpi-name">设备综合效率 (OEE)</div>
          <div className="kpi-num" style={{ marginTop: 6 }}>{plant.mes.oeePct}%</div>
          <div className="kpi-sub" style={{ marginTop: 6 }}>一次交检合格率 {plant.mes.fpyPct}%</div>
        </div>

        <div className="lg-card pad-md">
          <div className="kpi-name">供应链 / 电控齐套率</div>
          <div className="kpi-num" style={{ marginTop: 6, color: 'var(--accent)' }}>
            {plant.mes.kittingPct}%
          </div>
          <div className="kpi-sub" style={{ marginTop: 6 }}>在线 PLC {plant.kpis.plcCount} 台 · 相机 {plant.kpis.visionCams} 台</div>
        </div>
      </section>

      {/* Electronic Control Workshop: Bespoke 3D SMT / PCB Digital Twin */}
      {isCtrl && ctrlTab === 'twin' && (
        <Suspense fallback={<div className="tw-stage tw-stage-loading" aria-busy="true" />}>
          <SmtTwin3D />
        </Suspense>
      )}

      {/* Work Orders & Station Data (Always shown for 5 appliance plants, or when MES tab selected on ctrl) */}
      {(!isCtrl || ctrlTab === 'mes') && (
        <>
          <section className="lg-card pad-lg" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="sec-head">
              <h2 className="sec-title">{plant.name} · 当班 MES 工单执行监控</h2>
              <span className="pill pill-blue">{plant.mes.ctrlBoardSupply}</span>
            </div>

            <div className="table-wrap">
              <table className="lg-table num">
                <thead>
                  <tr>
                    <th>工单号 / 产线</th>
                    <th>产品型号与名称</th>
                    <th>产出进度</th>
                    <th>物料齐套</th>
                    <th>标准节拍</th>
                    <th>直通率 FPY</th>
                    <th>状态</th>
                  </tr>
                </thead>
                <tbody>
                  {plant.mes.workOrders.map((wo) => {
                    const pct = Math.min(100, Math.round((wo.actualQty / wo.planQty) * 100));
                    return (
                      <tr key={wo.woNo}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{wo.woNo}</div>
                          <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{wo.lineName}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{wo.skuCode}</div>
                          <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>{wo.productName}</div>
                        </td>
                        <td style={{ minWidth: 165 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
                            <span>{wo.actualQty} / {wo.planQty}</span>
                            <span style={{ fontWeight: 600 }}>{pct}%</span>
                          </div>
                          <div className="liquid-track">
                            <div className="liquid-fill" style={{ width: `${pct}%` }} />
                          </div>
                        </td>
                        <td>{wo.kittingPct}%</td>
                        <td>{wo.taktSec} s</td>
                        <td style={{ color: 'var(--ok)', fontWeight: 600 }}>{wo.fpy}</td>
                        <td>
                          {wo.status === 'andon_warn' ? (
                            <span className="pill pill-warn">{wo.statusNote ?? '协同中'}</span>
                          ) : (
                            <span className="pill pill-ok">
                              <CheckCircle2 size={12} /> 正常生产
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Clean Twin Roadmap Card for the other 5 appliance plants */}
          {!isCtrl && (
            <section
              className="lg-card pad-lg"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 24,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, maxWidth: 680 }}>
                <div
                  style={{
                    width: 50,
                    height: 50,
                    borderRadius: 16,
                    background: 'var(--accent-soft)',
                    color: 'var(--accent)',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Box size={24} />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 650 }}>
                      {plant.name} · 专属产线数字孪生规划位
                    </h3>
                    <span className="pill pill-neutral">按工艺分批建设</span>
                  </div>
                  <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.55 }}>
                    已梳理本厂四大核心工段（{plant.twinZones.map((z) => z.name).join(' → ')}），后续确认具体设备布局后将定制专属三维孪生。当前您可先查看已建成的「电控车间 SMT 孪生」与「智能物流 3D 仓库」样板。
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <Link to="/unit/ctrl" className="btn-glass">
                  <Cpu size={14} />
                  <span>看电控 SMT 孪生</span>
                </Link>
                <Link to="/logistics" className="btn-apple">
                  <span>看物流 3D 仓库</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            </section>
          )}
        </>
      )}
    </>
  );
}
