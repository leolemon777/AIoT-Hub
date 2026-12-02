import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Award, Cpu, Sparkles, Truck } from 'lucide-react';
import { PLANTS, PlantConfig } from '../data/plants';
import { LOGISTICS_SUMMARY } from '../data/logistics';

function RadialRing({
  pct,
  size = 58,
  stroke = 5.5,
  color = '#0071e3',
  label,
}: {
  pct: number;
  size?: number;
  stroke?: number;
  color?: string;
  label?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = c - (clamped / 100) * c;

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--glass-subtle)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.6s ease' }}
        />
      </svg>
      <div
        className="num"
        style={{
          position: 'absolute',
          inset: 0,
          display: 'grid',
          placeItems: 'center',
          fontSize: size >= 62 ? 13 : 11.5,
          fontWeight: 700,
          color: 'var(--ink)',
        }}
      >
        {label ?? `${Math.round(clamped)}%`}
      </div>
    </div>
  );
}

function MiniSmoothWave({ values, color }: { values: number[]; color: string }) {
  const min = Math.min(...values) * 0.92;
  const max = Math.max(...values) * 1.04;
  const span = Math.max(1, max - min);
  const w = 220;
  const h = 38;
  const pts = values.map((v, i) => {
    const x = (i / Math.max(1, values.length - 1)) * w;
    const y = h - 5 - ((v - min) / span) * (h - 10);
    return [x, y] as const;
  });

  const pathD = pts
    .map((p, i) => {
      if (i === 0) return `M ${p[0]} ${p[1]}`;
      const prev = pts[i - 1];
      const cx = (prev[0] + p[0]) / 2;
      return `C ${cx} ${prev[1]}, ${cx} ${p[1]}, ${p[0]} ${p[1]}`;
    })
    .join(' ');

  const areaD = `${pathD} L ${w} ${h} L 0 ${h} Z`;
  const gradId = `wg_${color.replace('#', '')}`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 38, display: 'block' }}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.24" />
          <stop offset="100%" stopColor={color} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#${gradId})`} />
      <path d={pathD} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// Display in user's preferred logical order: 电器一厂、电器二厂、电器三厂、燃气工厂、净水机工厂、电控车间
const ORDERED_IDS: PlantConfig['id'][] = ['elec1', 'elec2', 'elec3', 'gas', 'water', 'ctrl'];

export default function HomeDashboard() {
  const navigate = useNavigate();

  const orderedPlants = ORDERED_IDS.map((id) => PLANTS.find((p) => p.id === id)!);
  const appliancePlants = PLANTS.filter((p) => p.id !== 'ctrl');
  const ctrlPlant = PLANTS.find((p) => p.id === 'ctrl')!;

  const totalPlan = appliancePlants.reduce((s, p) => s + p.mes.planToday, 0);
  const totalActual = appliancePlants.reduce((s, p) => s + p.mes.actualToday, 0);
  const totalPct = (totalActual / totalPlan) * 100;
  const ctrlPct = (ctrlPlant.mes.actualToday / ctrlPlant.mes.planToday) * 100;
  const avgOee = (PLANTS.reduce((s, p) => s + p.mes.oeePct, 0) / PLANTS.length).toFixed(1);
  const avgFpy = (PLANTS.reduce((s, p) => s + p.mes.fpyPct, 0) / PLANTS.length).toFixed(2);

  // Group hourly aggregate curve
  const hours = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00'];
  const hourlyGroup = hours.map((_, idx) =>
    appliancePlants.reduce((s, p) => s + (p.mes.hourlyActual[idx] ?? 0), 0),
  );

  return (
    <>
      {/* Hero Header */}
      <section className="hero-head">
        <div>
          <div className="hero-eyebrow">
            <Sparkles size={14} />
            <span>FOTILE SUPPLY CHAIN AIoT · 实时总控大盘</span>
          </div>
          <h1 className="hero-title">各工厂整体产量与智能制造监控</h1>
          <p className="hero-desc">
            一屏统揽五大整机工厂与电控车间的当班产量达成、设备综合效率与品质物流状态，点击任意工厂可进入精细化看板与专属数字孪生。
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/unit/ctrl" className="btn-glass">
            <Cpu size={14} />
            <span>电控 SMT 数字孪生</span>
          </Link>
          <Link to="/logistics" className="btn-apple">
            <Truck size={14} />
            <span>智能物流 3D 仓库</span>
          </Link>
        </div>
      </section>

      {/* Top 4 Liquid-Glass Radial Gauge KPIs */}
      <section className="grid-4 num">
        <div className="lg-card ring-kpi">
          <div className="kpi-meta">
            <span className="kpi-name">五大整机厂实时产量</span>
            <span className="kpi-num">{totalActual.toLocaleString()}</span>
            <span className="kpi-sub">计划 {totalPlan.toLocaleString()} 台 · 达成 99.1%</span>
          </div>
          <RadialRing pct={totalPct} color="#0071e3" />
        </div>

        <div
          className="lg-card lg-card-interactive ring-kpi"
          onClick={() => navigate('/unit/ctrl')}
        >
          <div className="kpi-meta">
            <span className="kpi-name">电控车间 PCBA 产量</span>
            <span className="kpi-num">{ctrlPlant.mes.actualToday.toLocaleString()}</span>
            <span className="kpi-sub">
              计划 {ctrlPlant.mes.planToday.toLocaleString()} 块 · 直供五厂
            </span>
          </div>
          <RadialRing pct={ctrlPct} color="#e06d2b" />
        </div>

        <div
          className="lg-card lg-card-interactive ring-kpi"
          onClick={() => navigate('/unit/quality')}
        >
          <div className="kpi-meta">
            <span className="kpi-name">一次交检合格率 (FPY)</span>
            <span className="kpi-num">{avgFpy}%</span>
            <span className="kpi-sub">集团综合 OEE {avgOee}%</span>
          </div>
          <RadialRing pct={+avgFpy} color="#12a165" label="优" />
        </div>

        <div
          className="lg-card lg-card-interactive ring-kpi"
          onClick={() => navigate('/logistics')}
        >
          <div className="kpi-meta">
            <span className="kpi-name">今日立体库发运总量</span>
            <span className="kpi-num">
              {LOGISTICS_SUMMARY.outboundTodayUnits.toLocaleString()}
            </span>
            <span className="kpi-sub">
              准时率 {LOGISTICS_SUMMARY.outboundOnTimePct}% · 立库 {LOGISTICS_SUMMARY.wmsOccupancyPct}%
            </span>
          </div>
          <RadialRing pct={LOGISTICS_SUMMARY.wmsOccupancyPct} color="#6366f1" />
        </div>
      </section>

      {/* Main Centerpiece: 6 Factory Instrument Cards */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="sec-head">
          <h2 className="sec-title">六大制造工厂 / 车间实时产量与状态监控</h2>
          <span className="sec-sub">点击任一卡片查看产线明细；电控车间已上线专属 PCB/SMT 三维数字孪生</span>
        </div>

        <div className="grid-3">
          {orderedPlants.map((plant) => {
            const pct = Math.min(100, (plant.mes.actualToday / plant.mes.planToday) * 100);
            const isCtrl = plant.id === 'ctrl';
            const ringColor = isCtrl
              ? '#e06d2b'
              : plant.mes.andonOpen > 0
              ? '#d97706'
              : '#0071e3';

            return (
              <article
                key={plant.id}
                className="lg-card lg-card-interactive pad-md"
                onClick={() => navigate(`/unit/${plant.id}`)}
                style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
              >
                <div className="sec-head" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
                        {plant.name}
                      </h3>
                      {isCtrl && <span className="pill pill-warm">SMT 3D 孪生</span>}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 3 }}>
                      {plant.category}
                    </div>
                  </div>

                  <span
                    className={`pill ${
                      plant.mes.andonOpen > 0 ? 'pill-warn' : 'pill-ok'
                    }`}
                  >
                    <span
                      className={`dot ${
                        plant.mes.andonOpen > 0 ? 'dot-warn' : 'dot-ok'
                      }`}
                    />
                    {plant.mes.andonOpen > 0 ? '1 项协同' : '平稳运行'}
                  </span>
                </div>

                {/* Output Dial + Big Number */}
                <div
                  className="num"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '12px 14px',
                    borderRadius: 16,
                    background: 'var(--glass-subtle)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-3)' }}>
                      今日实时产量 / 主计划
                    </div>
                    <div style={{ marginTop: 4, display: 'flex', alignItems: 'baseline', gap: 6 }}>
                      <span style={{ fontSize: 25, fontWeight: 700 }}>
                        {plant.mes.actualToday.toLocaleString()}
                      </span>
                      <span style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>
                        / {plant.mes.planToday.toLocaleString()} {plant.mes.unit}
                      </span>
                    </div>
                  </div>

                  <RadialRing pct={pct} size={56} stroke={5} color={ringColor} />
                </div>

                {/* Silky Hourly Yield Wave */}
                <div>
                  <div
                    className="num"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 11,
                      color: 'var(--ink-3)',
                      marginBottom: 2,
                    }}
                  >
                    <span>分时节拍趋势 (08:00–14:00)</span>
                    <span>{plant.mes.activeLines}</span>
                  </div>
                  <MiniSmoothWave values={plant.mes.hourlyActual} color={ringColor} />
                </div>

                {/* Clean 3-Stat Footer */}
                <div
                  className="num"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: 10,
                    borderTop: '1px solid var(--hairline)',
                    fontSize: 12.5,
                    color: 'var(--ink-2)',
                  }}
                >
                  <span>达成 {plant.mes.attainmentPct}%</span>
                  <span>OEE {plant.mes.oeePct}%</span>
                  <span>齐套 {plant.mes.kittingPct}%</span>
                  <ArrowRight size={14} style={{ color: 'var(--ink-3)' }} />
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Bottom Executive Strip: Group Hourly Curve + Quality & Logistics Portals */}
      <section className="grid-2">
        <div className="lg-card pad-md" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="sec-head">
            <h3 className="sec-title" style={{ fontSize: 15.5 }}>
              集团整机分时产能监控 (台/小时)
            </h3>
            <span className="pill pill-blue num">均值 1,264 台/h</span>
          </div>

          <div
            className="num"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
              gap: 10,
              marginTop: 4,
            }}
          >
            {hours.map((h, i) => {
              const val = hourlyGroup[i];
              const barPct = Math.round((val / 1400) * 100);
              return (
                <div
                  key={h}
                  style={{
                    padding: '12px 8px 10px',
                    borderRadius: 14,
                    background: 'var(--glass-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      width: 14,
                      height: 64,
                      borderRadius: 999,
                      background: 'rgba(15,23,42,0.06)',
                      display: 'flex',
                      alignItems: 'flex-end',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: '100%',
                        height: `${barPct}%`,
                        borderRadius: 999,
                        background: 'linear-gradient(180deg, #3898ff, #0071e3)',
                      }}
                    />
                  </div>
                  <strong style={{ fontSize: 13 }}>{val}</strong>
                  <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>{h}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Link
            to="/unit/quality"
            className="lg-card lg-card-interactive pad-md"
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flex: 1 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  background: 'var(--ok-soft)',
                  color: 'var(--ok)',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <Award size={21} />
              </div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 650 }}>品质管理部 · 全链路质量门控</div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 3 }} className="num">
                  IQC 来料 99.42% · IPQC 制程 99.68% · OQC 出货抽检 99.96%
                </div>
              </div>
            </div>
            <ArrowRight size={16} style={{ color: 'var(--ink-3)' }} />
          </Link>

          <Link
            to="/logistics"
            className="lg-card lg-card-interactive pad-md"
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flex: 1 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  background: 'var(--accent-soft)',
                  color: 'var(--accent)',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <Truck size={21} />
              </div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 650 }}>智能物流中心 · 1:1 三维立体库与发运</div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 3 }} className="num">
                  21 排高架库实时仿真 · 叉车液压举升与干线挂车装卸演示
                </div>
              </div>
            </div>
            <ArrowRight size={16} style={{ color: 'var(--ink-3)' }} />
          </Link>
        </div>
      </section>
    </>
  );
}
