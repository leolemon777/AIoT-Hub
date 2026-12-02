import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  ArrowDownToLine,
  ArrowUpRight,
  BadgeCheck,
  Bell,
  Bot,
  CalendarClock,
  ChevronRight,
  CircleCheck,
  ClipboardList,
  Cpu,
  Droplets,
  Factory,
  Flame,
  Gauge,
  LayoutGrid,
  List,
  Minus,
  PackageCheck,
  PackageSearch,
  ScanLine,
  Target,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  Truck,
  Warehouse,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import { FACTORIES } from '../data/factories';
import { ANDON_ALERTS, PLANTS, SUPPLY_CHAIN_FLOW, PlantConfig } from '../data/plants';
import { LOGISTICS_SUMMARY } from '../data/logistics';
import { useLiveProduction } from '../hooks/useLiveProduction';
import AnimatedNumber from '../components/dashboard/AnimatedNumber';
import ActivityRings from '../components/dashboard/ActivityRings';
import AreaChart from '../components/dashboard/AreaChart';
import Sparkline from '../components/dashboard/Sparkline';
import SegThumb from '../components/SegThumb';
import './HomeDashboard.css';

const ORDERED_IDS: PlantConfig['id'][] = ['elec1', 'elec2', 'elec3', 'gas', 'water', 'ctrl'];
const HOURS = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00'];
const WEEKDAYS = '日一二三四五六';

const PLANT_ICON: Record<PlantConfig['id'], LucideIcon> = {
  elec1: Factory,
  elec2: Factory,
  elec3: Factory,
  gas: Flame,
  water: Droplets,
  ctrl: Cpu,
};
const FLOW_ICONS: LucideIcon[] = [ClipboardList, CalendarClock, PackageSearch, ScanLine, Truck];

const sum = (xs: number[]) => xs.reduce((s, v) => s + v, 0);
const stagger = (i: number) => ({ '--i': i }) as CSSProperties;

function todayLabel(): string {
  const d = new Date();
  return `${d.getMonth() + 1}月${d.getDate()}日 星期${WEEKDAYS[d.getDay()]}`;
}

/** Runs a state change inside a View Transition when the browser supports it. */
function withTransition(update: () => void) {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> };
  };
  if (!doc.startViewTransition) {
    update();
    return;
  }
  // Only the plant collection morphs; the page itself stays put.
  const root = document.documentElement;
  root.dataset.vt = 'local';
  const vt = doc.startViewTransition(() => flushSync(update));
  vt.finished.finally(() => delete root.dataset.vt);
}

type PlantView = 'grid' | 'list';

export default function HomeDashboard() {
  const live = useLiveProduction(PLANTS);
  const [view, setView] = useState<PlantView>('grid');

  const plants = ORDERED_IDS.map((id) => PLANTS.find((p) => p.id === id)!);
  const appliance = PLANTS.filter((p) => p.id !== 'ctrl');
  const ctrl = PLANTS.find((p) => p.id === 'ctrl')!;

  const totalPlan = sum(appliance.map((p) => p.mes.planToday));
  const totalTargetNow = sum(appliance.map((p) => p.mes.targetNow));
  const totalActual = sum(appliance.map((p) => live[p.id]));
  const outputPct = (totalActual / totalPlan) * 100;
  const timePct = (totalTargetNow / totalPlan) * 100;
  const pacePct = (totalActual / totalTargetNow) * 100;
  const pace =
    pacePct >= 100
      ? { label: '领先节奏', tone: 'ok', icon: TrendingUp }
      : pacePct >= 98
      ? { label: '节奏正常', tone: 'neutral', icon: Minus }
      : { label: '落后节奏', tone: 'warn', icon: TrendingDown };
  const PaceIcon = pace.icon;

  const avgOee = sum(PLANTS.map((p) => p.mes.oeePct)) / PLANTS.length;
  const avgFpy = sum(PLANTS.map((p) => p.mes.fpyPct)) / PLANTS.length;

  const hourlyActual = HOURS.map((_, i) => sum(appliance.map((p) => p.mes.hourlyActual[i] ?? 0)));
  const hourlyPlan = HOURS.map((_, i) => sum(appliance.map((p) => p.mes.hourlyPlan[i] ?? 0)));

  const openAlerts = ANDON_ALERTS.filter((a) => a.level === 'warn').length;

  const health = [
    { key: '计划完成', value: outputPct, decimals: 1, color: 'var(--ring-1)', icon: Target, note: `日计划 ${totalPlan.toLocaleString()} 台` },
    { key: '综合 OEE', value: avgOee, decimals: 1, color: 'var(--ring-2)', icon: Gauge, note: '目标 ≥ 95%' },
    { key: '一次合格率', value: avgFpy, decimals: 2, color: 'var(--ring-3)', icon: BadgeCheck, note: '目标 ≥ 99.5%' },
  ];

  const stats = [
    {
      to: '/unit/ctrl',
      icon: Cpu,
      kicker: 'PCBA',
      label: '电控板产量',
      value: live.ctrl,
      decimals: 0,
      unit: '块',
      sub: `计划 ${ctrl.mes.planToday.toLocaleString()} · 直供五厂`,
    },
    {
      to: '/logistics?tab=outbound',
      icon: PackageCheck,
      kicker: 'Outbound',
      label: '立库今日发运',
      value: LOGISTICS_SUMMARY.outboundTodayUnits,
      decimals: 0,
      unit: '台',
      sub: `准时率 ${LOGISTICS_SUMMARY.outboundOnTimePct}%`,
    },
    {
      to: '/logistics?tab=internal',
      icon: Bot,
      kicker: 'AGV Fleet',
      label: 'AGV 在线',
      value: LOGISTICS_SUMMARY.agvOnline,
      decimals: 0,
      unit: `/ ${LOGISTICS_SUMMARY.agvTotal}`,
      sub: `今日配送任务 ${LOGISTICS_SUMMARY.internalTasksToday} 单`,
    },
    {
      to: '/logistics?tab=inbound',
      icon: ArrowDownToLine,
      kicker: 'Inbound',
      label: '入厂准时率',
      value: LOGISTICS_SUMMARY.inboundOnTimePct,
      decimals: 1,
      unit: '%',
      sub: `今日到货 ${LOGISTICS_SUMMARY.inboundTodayCount} 车次`,
    },
  ];

  return (
    <div className="dash">
      {/* ── Header ─────────────────────────────────────────── */}
      <header className="dash-head reveal" style={stagger(0)}>
        <div>
          <div className="dash-date">
            <span className="pulse-green" aria-hidden="true" />
            <span className="kicker">Live</span>
            <span>{todayLabel()} · 早班 08:00–16:00</span>
          </div>
          <h1 className="dash-title">总控大盘</h1>
          <p className="dash-summary">
            {PLANTS.length} 个制造单元在线运行
            {openAlerts > 0 ? (
              <>
                ，<a href="#attention" className="dash-summary-warn">{openAlerts} 项事项需要关注</a>
              </>
            ) : (
              '，暂无待处理事项'
            )}
            。
          </p>
        </div>
        <div className="dash-actions">
          <Link to="/unit/ctrl" viewTransition className="btn-glass">
            <Cpu size={15} />
            电控 SMT 孪生
          </Link>
          <Link to="/logistics" viewTransition className="btn-apple">
            <Warehouse size={15} />
            3D 立体库
          </Link>
        </div>
      </header>

      {/* ── Bento: output · health · stats ─────────────────── */}
      <section className="bento">
        <article className="tile hero-tile reveal" style={stagger(1)}>
          <div className="tile-head">
            <div>
              <div className="kicker">Live output</div>
              <div className="tile-label">今日整机产量</div>
            </div>
            <span className={`pace-pill pace-${pace.tone}`}>
              <PaceIcon size={13} strokeWidth={2.4} />
              {pace.label}
            </span>
          </div>

          <div className="hero-figure num">
            <AnimatedNumber value={totalActual} delay={150} className="hero-number" />
            <span className="hero-unit">台</span>
            <span className="hero-plan">/ {totalPlan.toLocaleString()} 计划</span>
          </div>

          <div className="pace">
            <div className="pace-track">
              <div className="pace-fill" style={{ transform: `scaleX(${outputPct / 100})` }} />
              <div className="pace-marker" style={{ left: `${timePct}%` }} />
            </div>
            <div className="pace-legend">
              <span>
                产量进度 <b className="num">{outputPct.toFixed(1)}%</b>
              </span>
              <span>
                班次时间 <b className="num">{timePct.toFixed(0)}%</b>
              </span>
              <span>
                应达达成 <b className="num">{pacePct.toFixed(1)}%</b>
              </span>
            </div>
          </div>

          <AreaChart labels={HOURS} actual={hourlyActual} plan={hourlyPlan} unit="台/h" />
        </article>

        <article className="tile rings-tile reveal" style={stagger(2)}>
          <div className="tile-head">
            <div>
              <div className="kicker">Health</div>
              <div className="tile-label">集团运营健康度</div>
            </div>
          </div>
          <div className="rings-body">
            <ActivityRings rings={health.map(({ key, value, color }) => ({ key, value, color }))} size={176} />
            <ul className="rings-legend">
              {health.map((h, i) => {
                const Icon = h.icon;
                return (
                  <li key={h.key}>
                    <span className="rings-icon" style={{ color: h.color }}>
                      <Icon size={16} strokeWidth={2.2} />
                    </span>
                    <span className="rings-name">{h.key}</span>
                    <span className="rings-note">{h.note}</span>
                    <span className="rings-val num">
                      <AnimatedNumber value={h.value} decimals={h.decimals} delay={300 + i * 120} />
                      <small>%</small>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </article>

        {stats.map((s, i) => {
          const Icon = s.icon;
          return (
            <Link key={s.label} to={s.to} viewTransition className="tile stat-tile reveal" style={stagger(3 + i)}>
              <div className="stat-top">
                <span className="icon-chip">
                  <Icon size={17} strokeWidth={2} />
                </span>
                <ArrowUpRight size={16} className="tile-arrow" />
              </div>
              <div className="kicker">{s.kicker}</div>
              <div className="tile-label">{s.label}</div>
              <div className="stat-figure num">
                <AnimatedNumber value={s.value} decimals={s.decimals} delay={250 + i * 80} className="stat-number" />
                <span className="stat-unit">{s.unit}</span>
              </div>
              <div className="tile-sub">{s.sub}</div>
            </Link>
          );
        })}
      </section>

      {/* ── Plants ────────────────────────────────────────── */}
      <section className="dash-section">
        <div className="section-head reveal" style={stagger(7)}>
          <div>
            <div className="kicker">Plants · {plants.length}</div>
            <h2>工厂与车间</h2>
          </div>
          <div className="seg-bar" role="radiogroup" aria-label="视图">
            <SegThumb />
            <button
              type="button"
              role="radio"
              aria-checked={view === 'grid'}
              className={`seg-btn ${view === 'grid' ? 'active' : ''}`}
              onClick={() => withTransition(() => setView('grid'))}
            >
              <LayoutGrid size={14} /> 网格
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={view === 'list'}
              className={`seg-btn ${view === 'list' ? 'active' : ''}`}
              onClick={() => withTransition(() => setView('list'))}
            >
              <List size={14} /> 列表
            </button>
          </div>
        </div>

        {view === 'grid' ? (
          <div className="plant-grid">
            {plants.map((p, i) => (
              <PlantTile key={p.id} plant={p} actual={live[p.id]} index={i} />
            ))}
          </div>
        ) : (
          <div className="tile plant-list" role="table" aria-label="工厂与车间列表">
            <div className="pl-row pl-headrow" role="row">
              <span role="columnheader">工厂</span>
              <span role="columnheader">趋势</span>
              <span role="columnheader" className="pl-r">今日产量</span>
              <span role="columnheader">计划进度</span>
              <span role="columnheader" className="pl-r">OEE</span>
              <span role="columnheader" className="pl-r">FPY</span>
              <span role="columnheader" className="pl-r">齐套</span>
              <span role="columnheader">状态</span>
            </div>
            {plants.map((p) => (
              <PlantRow key={p.id} plant={p} actual={live[p.id]} />
            ))}
          </div>
        )}
      </section>

      {/* ── Supply chain flow ─────────────────────────────── */}
      <section className="dash-section">
        <div className="section-head reveal" style={stagger(10)}>
          <div>
            <div className="kicker">Supply chain</div>
            <h2>端到端供应链</h2>
          </div>
          <span className="section-note">从订单到全国发运</span>
        </div>
        <ol className="tile flow reveal" style={stagger(11)}>
          {SUPPLY_CHAIN_FLOW.map((s, i) => {
            const Icon = FLOW_ICONS[i] ?? ClipboardList;
            return (
              <li key={s.step} className="flow-step">
                <span className="flow-node" aria-hidden="true">
                  <Icon size={15} strokeWidth={2} />
                </span>
                <span className="kicker flow-sys">
                  {s.step} · {s.sys}
                </span>
                <span className="flow-stage">{s.stage}</span>
                <span className="flow-metric num">{s.metric}</span>
                <span className="flow-sub">{s.sub}</span>
              </li>
            );
          })}
        </ol>
      </section>

      {/* ── Attention + digital twins ─────────────────────── */}
      <section className="bento-bottom">
        <div className="dash-section" id="attention">
          <div className="section-head reveal" style={stagger(12)}>
            <div>
              <div className="kicker">Andon</div>
              <h2>需要关注</h2>
            </div>
            <span className="section-note">
              <Bell size={13} /> {openAlerts} 项进行中
            </span>
          </div>
          <ul className="tile alerts reveal" style={stagger(13)}>
            {ANDON_ALERTS.map((a) => (
              <li key={a.id}>
                <Link to={`/unit/${a.plantId}`} viewTransition className={`alert alert-${a.level}`}>
                  <span className="alert-icon">
                    {a.level === 'warn' ? <TriangleAlert size={16} /> : <CircleCheck size={16} />}
                  </span>
                  <span className="alert-body">
                    <span className="alert-title">
                      {FACTORIES[a.plantId].name} · {a.line}
                      <em>{a.type}</em>
                    </span>
                    <span className="alert-desc">{a.desc}</span>
                    <span className="alert-meta">
                      {a.owner} · {a.sla}
                    </span>
                  </span>
                  <ChevronRight size={16} className="alert-chevron" />
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="dash-section">
          <div className="section-head reveal" style={stagger(12)}>
            <div>
              <div className="kicker">Digital twin</div>
              <h2>数字孪生</h2>
            </div>
            <span className="section-note">3 个场景</span>
          </div>
          <div className="twins">
            <Link to="/unit/ctrl" viewTransition className="twin reveal" style={stagger(13)}>
              <img src="/covers/smt-twin.jpg" alt="" loading="lazy" />
              <span className="twin-copy">
                <span className="kicker twin-kicker">
                  <Cpu size={12} /> 电控车间
                </span>
                <span className="twin-title">SMT 贴装全流程</span>
                <span className="twin-sub">回流焊热场 · AOI · FCT</span>
              </span>
              <span className="twin-go" aria-hidden="true">
                <ArrowUpRight size={16} />
              </span>
            </Link>
            <Link to="/logistics" viewTransition className="twin reveal" style={stagger(14)}>
              <img src="/covers/warehouse-twin.jpg" alt="" loading="lazy" />
              <span className="twin-copy">
                <span className="kicker twin-kicker">
                  <Warehouse size={12} /> 智能物流
                </span>
                <span className="twin-title">中央立体库与发运</span>
                <span className="twin-sub">21 排高架库 · 叉车 · 干线挂车</span>
              </span>
              <span className="twin-go" aria-hidden="true">
                <ArrowUpRight size={16} />
              </span>
            </Link>
            <Link to="/wastewater" viewTransition className="twin reveal" style={stagger(15)}>
              <img src="/covers/wastewater-twin.webp" alt="" loading="lazy" />
              <span className="twin-copy">
                <span className="kicker twin-kicker"><Waves size={12} /> 公用工程</span>
                <span className="twin-title">污水站</span>
                <span className="twin-sub">物化处理 · 气浮排放 · 污泥脱水</span>
              </span>
              <span className="twin-go" aria-hidden="true"><ArrowUpRight size={16} /></span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

/** Shows a short "+n" chip whenever a live counter advances. */
function useDeltaChip(actual: number) {
  const prevRef = useRef(actual);
  const [delta, setDelta] = useState<{ n: number; key: number } | null>(null);
  useEffect(() => {
    const diff = actual - prevRef.current;
    prevRef.current = actual;
    if (diff <= 0) return;
    setDelta({ n: diff, key: Date.now() });
    const t = window.setTimeout(() => setDelta(null), 1400);
    return () => window.clearTimeout(t);
  }, [actual]);
  return delta;
}

function StatusLabel({ warn, count }: { warn: boolean; count: number }) {
  return (
    <span className={`plant-status ${warn ? 'is-warn' : 'is-ok'}`}>
      <span className="plant-status-dot" />
      {warn ? `${count} 项关注` : '运行平稳'}
    </span>
  );
}

function PlantTile({ plant, actual, index }: { plant: PlantConfig; actual: number; index: number }) {
  const { mes } = plant;
  const pct = Math.min(100, (actual / mes.planToday) * 100);
  const expectedPct = (mes.targetNow / mes.planToday) * 100;
  const warn = mes.andonOpen > 0;
  const Icon = PLANT_ICON[plant.id];
  const delta = useDeltaChip(actual);

  return (
    <Link to={`/unit/${plant.id}`} viewTransition className="tile plant reveal" style={stagger(8 + index * 0.5)}>
      <div className="plant-top">
        <span className="icon-chip">
          <Icon size={17} strokeWidth={2} />
        </span>
        <StatusLabel warn={warn} count={mes.andonOpen} />
      </div>

      <div className="plant-name">{plant.name}</div>

      <div className="plant-figure">
        <div className="num">
          <span className="plant-number-wrap">
            <AnimatedNumber value={actual} delay={350 + index * 60} className="plant-number" />
            {delta && (
              <span key={delta.key} className="plant-delta">
                +{delta.n}
              </span>
            )}
          </span>
          <span className="plant-unit">{mes.unit}</span>
        </div>
        <Sparkline values={mes.hourlyActual} color={warn ? 'var(--warn)' : 'var(--accent)'} delay={450 + index * 60} />
      </div>

      <div className="plant-bar" title={`应达 ${mes.targetNow.toLocaleString()} ${mes.unit}`}>
        <div className={`plant-bar-fill ${warn ? 'is-warn' : ''}`} style={{ transform: `scaleX(${pct / 100})` }} />
        <div className="plant-bar-marker" style={{ left: `${expectedPct}%` }} />
      </div>
      <div className="plant-plan num">
        <span>计划 {mes.planToday.toLocaleString()}</span>
        <span>达成 {mes.attainmentPct}%</span>
      </div>

      <dl className="plant-metrics">
        <div>
          <dt className="kicker">OEE</dt>
          <dd className="num">{mes.oeePct}%</dd>
        </div>
        <div>
          <dt className="kicker">FPY</dt>
          <dd className="num">{mes.fpyPct}%</dd>
        </div>
        <div>
          <dt className="kicker">Kitting</dt>
          <dd className="num">{mes.kittingPct}%</dd>
        </div>
      </dl>
    </Link>
  );
}

function PlantRow({ plant, actual }: { plant: PlantConfig; actual: number }) {
  const { mes } = plant;
  const pct = Math.min(100, (actual / mes.planToday) * 100);
  const expectedPct = (mes.targetNow / mes.planToday) * 100;
  const warn = mes.andonOpen > 0;
  const Icon = PLANT_ICON[plant.id];

  return (
    <Link to={`/unit/${plant.id}`} viewTransition className="pl-row" role="row">
      <span className="pl-name" role="cell">
        <span className="icon-chip icon-chip-sm">
          <Icon size={15} strokeWidth={2} />
        </span>
        <b>{plant.name}</b>
      </span>
      <span role="cell">
        <Sparkline values={mes.hourlyActual} width={80} height={26} color={warn ? 'var(--warn)' : 'var(--accent)'} />
      </span>
      <span className="pl-r num" role="cell">
        <b className="pl-big">
          <AnimatedNumber value={actual} duration={700} />
        </b>
        <small> / {mes.planToday.toLocaleString()}</small>
      </span>
      <span role="cell">
        <span className="plant-bar plant-bar-sm">
          <span className={`plant-bar-fill ${warn ? 'is-warn' : ''}`} style={{ transform: `scaleX(${pct / 100})` }} />
          <span className="plant-bar-marker" style={{ left: `${expectedPct}%` }} />
        </span>
      </span>
      <span className="pl-r num" role="cell">{mes.oeePct}%</span>
      <span className="pl-r num" role="cell">{mes.fpyPct}%</span>
      <span className="pl-r num" role="cell">{mes.kittingPct}%</span>
      <span role="cell" className="pl-status">
        <StatusLabel warn={warn} count={mes.andonOpen} />
        <ChevronRight size={15} className="alert-chevron" />
      </span>
    </Link>
  );
}
