import { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDownToLine, PackageCheck, Repeat, Truck } from 'lucide-react';
import {
  INBOUND_DELIVERIES,
  INTERNAL_TRANSFERS,
  LOGISTICS_SUMMARY,
  OUTBOUND_WAVES,
  WAREHOUSE_ZONES,
} from '../data/logistics';
import SegThumb from '../components/SegThumb';

// Three.js only loads when the twin tab is opened.
const CrateTwin3D = lazy(() => import('../components/CrateTwin3D'));

type LogisticsTab = 'twin' | 'inbound' | 'internal' | 'outbound';

export default function LogisticsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: LogisticsTab =
    rawTab === 'inbound' || rawTab === 'internal' || rawTab === 'outbound'
      ? rawTab
      : 'twin';

  return (
    <>
      <header className="hero-head">
        <div>
          <div className="hero-eyebrow">
            <Truck size={14} />
            <span>SMART WAREHOUSE & LOGISTICS · 智能物流仓储中心</span>
          </div>
          <h1 className="hero-title">中央立体库三维孪生与供应链物流</h1>
          <p className="hero-desc">
            1:1 还原 21 排高层货架、四轮叉车双级液压举升与 53 英尺干线挂车装卸实况，统筹入厂收货、厂内 AGV 与全国发运波次。
          </p>
        </div>

        <div className="seg-bar" role="tablist">
          <SegThumb />
          <button
            type="button"
            className={`seg-btn ${activeTab === 'twin' ? 'active' : ''}`}
            onClick={() => setSearchParams({ tab: 'twin' })}
          >
            三维仓库孪生 (3D)
          </button>
          <button
            type="button"
            className={`seg-btn ${activeTab === 'inbound' ? 'active' : ''}`}
            onClick={() => setSearchParams({ tab: 'inbound' })}
          >
            入厂物流 (SRM)
          </button>
          <button
            type="button"
            className={`seg-btn ${activeTab === 'internal' ? 'active' : ''}`}
            onClick={() => setSearchParams({ tab: 'internal' })}
          >
            厂内配送 (AGV)
          </button>
          <button
            type="button"
            className={`seg-btn ${activeTab === 'outbound' ? 'active' : ''}`}
            onClick={() => setSearchParams({ tab: 'outbound' })}
          >
            立库与发运 (WMS)
          </button>
        </div>
      </header>

      {/* 1:1 CrateOS-Grade Warehouse 3D Digital Twin */}
      {activeTab === 'twin' && (
        <Suspense fallback={<div className="tw-stage tw-stage-loading" aria-busy="true" />}>
          <CrateTwin3D />
        </Suspense>
      )}

      {activeTab !== 'twin' && (
        <section className="grid-4 num">
          <div className="lg-card pad-md">
            <div className="kpi-name">供应商来料准时率</div>
            <div className="kpi-num" style={{ marginTop: 6 }}>{LOGISTICS_SUMMARY.inboundOnTimePct}%</div>
            <div className="kpi-sub" style={{ marginTop: 6 }}>今日预约 {LOGISTICS_SUMMARY.inboundTodayCount} 批</div>
          </div>
          <div className="lg-card pad-md">
            <div className="kpi-name">厂内 AGV / 叉车在线</div>
            <div className="kpi-num" style={{ marginTop: 6 }}>
              {LOGISTICS_SUMMARY.agvOnline} / {LOGISTICS_SUMMARY.agvTotal}
            </div>
            <div className="kpi-sub" style={{ marginTop: 6 }}>今日配送 {LOGISTICS_SUMMARY.internalTasksToday} 趟</div>
          </div>
          <div className="lg-card pad-md">
            <div className="kpi-name">高架立体库占用率</div>
            <div className="kpi-num" style={{ marginTop: 6 }}>{LOGISTICS_SUMMARY.wmsOccupancyPct}%</div>
            <div className="kpi-sub" style={{ marginTop: 6 }}>库容健康</div>
          </div>
          <div className="lg-card pad-md">
            <div className="kpi-name">今日干线发运总量</div>
            <div className="kpi-num" style={{ marginTop: 6, color: 'var(--accent)' }}>
              {LOGISTICS_SUMMARY.outboundTodayUnits.toLocaleString()} 台
            </div>
            <div className="kpi-sub" style={{ marginTop: 6 }}>准时发运 {LOGISTICS_SUMMARY.outboundOnTimePct}%</div>
          </div>
        </section>
      )}

      {activeTab === 'inbound' && (
        <section className="lg-card pad-lg" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="sec-head">
            <h2 className="sec-title">
              <ArrowDownToLine size={16} style={{ color: 'var(--accent)' }} />
              <span>SRM 供应商送货预约与靠台收货 (ASN)</span>
            </h2>
          </div>

          <div className="table-wrap">
            <table className="lg-table num">
              <thead>
                <tr>
                  <th>ASN 单号</th>
                  <th>供应商</th>
                  <th>物料名称</th>
                  <th>配送工厂</th>
                  <th>月台</th>
                  <th>数量</th>
                  <th>状态</th>
                </tr>
              </thead>
              <tbody>
                {INBOUND_DELIVERIES.map((r) => (
                  <tr key={r.asnNo}>
                    <td style={{ fontWeight: 600 }}>{r.asnNo}</td>
                    <td>{r.supplier}</td>
                    <td>{r.material}</td>
                    <td>{r.targetPlant}</td>
                    <td style={{ color: 'var(--ink-2)' }}>{r.dock}</td>
                    <td>{r.qty}</td>
                    <td>
                      {r.status === 'completed' && <span className="pill pill-ok">已入库</span>}
                      {r.status === 'unloading' && <span className="pill pill-blue">卸货中</span>}
                      {r.status === 'in_transit' && <span className="pill pill-neutral">{r.eta}</span>}
                      {r.status === 'delayed' && <span className="pill pill-warn">加急 · {r.eta}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'internal' && (
        <section className="lg-card pad-lg" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="sec-head">
            <h2 className="sec-title">
              <Repeat size={16} style={{ color: 'var(--accent)' }} />
              <span>厂内 AGV 调度与电控车间跨厂齐套配送</span>
            </h2>
          </div>

          <div className="table-wrap">
            <table className="lg-table num">
              <thead>
                <tr>
                  <th>任务号</th>
                  <th>配送路径</th>
                  <th>装载物料</th>
                  <th>承运设备</th>
                  <th>触发机制</th>
                  <th>完成进度</th>
                </tr>
              </thead>
              <tbody>
                {INTERNAL_TRANSFERS.map((t) => (
                  <tr key={t.taskId}>
                    <td style={{ fontWeight: 600 }}>{t.taskId}</td>
                    <td>{t.route}</td>
                    <td>{t.cargo}</td>
                    <td style={{ color: 'var(--ink-2)' }}>{t.carrier}</td>
                    <td style={{ color: 'var(--ink-2)' }}>{t.cadence}</td>
                    <td style={{ minWidth: 150 }}>
                      <div className="liquid-track">
                        <div className="liquid-fill" style={{ width: `${t.progressPct}%` }} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'outbound' && (
        <>
          <section className="grid-2">
            {WAREHOUSE_ZONES.map((z) => (
              <div key={z.id} className="lg-card pad-md" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="sec-head">
                  <strong>{z.name}</strong>
                  <span className="pill pill-blue num">占用 {z.occupancyPct}%</span>
                </div>
                <div className="liquid-track">
                  <div className="liquid-fill" style={{ width: `${z.occupancyPct}%` }} />
                </div>
                <div className="num" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--ink-2)' }}>
                  <span>在库 {z.palletsIn.toLocaleString()} / {z.palletsTotal.toLocaleString()} 托</span>
                  <span>今日入 {z.todayInbound} · 出 {z.todayOutbound}</span>
                </div>
              </div>
            ))}
          </section>

          <section className="lg-card pad-lg" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="sec-head">
              <h2 className="sec-title">
                <PackageCheck size={16} style={{ color: 'var(--accent)' }} />
                <span>今日全国中心仓干线发运波次</span>
              </h2>
            </div>

            <div className="table-wrap">
              <table className="lg-table num">
                <thead>
                  <tr>
                    <th>波次号</th>
                    <th>目的区域仓</th>
                    <th>发运产品组合</th>
                    <th>台数</th>
                    <th>装车月台 / 车辆</th>
                    <th>状态</th>
                  </tr>
                </thead>
                <tbody>
                  {OUTBOUND_WAVES.map((w) => (
                    <tr key={w.waveNo}>
                      <td style={{ fontWeight: 600 }}>{w.waveNo}</td>
                      <td>{w.destination}</td>
                      <td style={{ color: 'var(--ink-2)' }}>{w.products}</td>
                      <td style={{ fontWeight: 700 }}>{w.units.toLocaleString()}</td>
                      <td style={{ color: 'var(--ink-2)' }}>{w.dock} · {w.vehicle}</td>
                      <td>
                        {w.status === 'dispatched' && <span className="pill pill-ok">已发车</span>}
                        {w.status === 'loading' && <span className="pill pill-blue">装车中</span>}
                        {w.status === 'scheduled' && <span className="pill pill-neutral">待靠台</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}
