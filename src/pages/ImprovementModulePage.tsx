import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import { PLANTS } from '../data/plants';
import { KAIZEN_PROJECTS, KAIZEN_SUMMARY } from '../data/platformData';
import SegThumb from '../components/SegThumb';

export default function ImprovementModulePage() {
  const { modKey } = useParams<{ modKey: string }>();
  const [plantFilter, setPlantFilter] = useState<string>('all');
  const [testedIds, setTestedIds] = useState<Record<string, boolean>>({});

  // 1. EHS 模块
  if (modKey === 'ehs') {
    const allZones = PLANTS.flatMap((p) =>
      p.ehs.map((z) => ({ ...z, plantId: p.id, plantName: p.name })),
    );
    const filtered =
      plantFilter === 'all' ? allZones : allZones.filter((z) => z.plantId === plantFilter);

    return (
      <>
        <header className="hero-head">
          <div>
            <div className="hero-eyebrow">
              <ShieldCheck size={14} />
              <span>EHS SAFETY & ENVIRONMENT · 集团安环管理模块</span>
            </div>
            <h1 className="hero-title">EHS 安全联锁与环境实时监控资料库</h1>
            <p className="hero-desc">
              汇总全集团可燃气体联锁、洁净室正压、焊烟负压、全员 ESD 防静电接地及 AI 视觉防区运行台账。
            </p>
          </div>
        </header>

        <section className="grid-4 num">
          <div className="lg-card pad-md">
            <div className="kpi-name">安全生产连续无事故</div>
            <div className="kpi-num" style={{ marginTop: 6, color: 'var(--ok)' }}>1,420 天</div>
            <div className="kpi-sub" style={{ marginTop: 6 }}>ISO 45001 体系认证</div>
          </div>
          <div className="lg-card pad-md">
            <div className="kpi-name">硬线安全联锁完好率</div>
            <div className="kpi-num" style={{ marginTop: 6 }}>100%</div>
            <div className="kpi-sub" style={{ marginTop: 6 }}>PLe 双通道冗余架构</div>
          </div>
          <div className="lg-card pad-md">
            <div className="kpi-name">VOCs / 焊烟排放达标率</div>
            <div className="kpi-num" style={{ marginTop: 6 }}>100%</div>
            <div className="kpi-sub" style={{ marginTop: 6 }}>优于国标内控 50%</div>
          </div>
          <div className="lg-card pad-md">
            <div className="kpi-name">电控 ESD 在线接地率</div>
            <div className="kpi-num" style={{ marginTop: 6 }}>128 / 128</div>
            <div className="kpi-sub" style={{ marginTop: 6 }}>失效 &gt;3s 自动锁止治具</div>
          </div>
        </section>

        <div className="seg-bar" style={{ alignSelf: 'flex-start', flexWrap: 'wrap' }}>
          <SegThumb />
          <button
            type="button"
            className={`seg-btn ${plantFilter === 'all' ? 'active' : ''}`}
            onClick={() => setPlantFilter('all')}
          >
            全部工厂 ({allZones.length})
          </button>
          {PLANTS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`seg-btn ${plantFilter === p.id ? 'active' : ''}`}
              onClick={() => setPlantFilter(p.id)}
            >
              {p.name}
            </button>
          ))}
        </div>

        <section className="grid-2">
          {filtered.map((z) => {
            const safe = z.status === 'safe' || testedIds[z.id];
            return (
              <article key={z.id} className="lg-card pad-md" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="sec-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="pill pill-neutral">{z.plantName}</span>
                    <span className="pill pill-neutral">{z.category}</span>
                  </div>
                  <span className={`pill ${safe ? 'pill-ok' : 'pill-warn'}`}>
                    {safe ? '安全受控' : '待现场核查'}
                  </span>
                </div>

                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 650 }}>{z.area}</h3>

                <div
                  className="num"
                  style={{
                    padding: '13px 15px',
                    borderRadius: 14,
                    background: 'var(--glass-subtle)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-3)' }}>{z.metricLabel}</div>
                    <div style={{ fontSize: 21, fontWeight: 700, marginTop: 3, color: safe ? 'var(--ok)' : 'var(--warn)' }}>
                      {testedIds[z.id] ? '已核验正常' : z.metricValue}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-3)' }}>联锁红线</div>
                    <div style={{ fontSize: 13, fontWeight: 600, marginTop: 3 }}>{z.limitLabel}</div>
                  </div>
                </div>

                <div style={{ fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>
                  {z.cameraOrSensor} — {z.note}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn-glass"
                    onClick={() => setTestedIds((prev) => ({ ...prev, [z.id]: true }))}
                  >
                    <CheckCircle2 size={13} />
                    <span>{testedIds[z.id] ? '已完成联锁测试' : '执行联锁抽检'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      </>
    );
  }

  // 2. LCIA 模块
  if (modKey === 'lcia') {
    const allLcia = PLANTS.flatMap((p) =>
      p.lcia.map((item) => ({ ...item, plantId: p.id, plantName: p.name })),
    );
    const totalRacks = PLANTS.reduce((s, p) => s + p.kpis.lciaRacks, 0);

    return (
      <>
        <header className="hero-head">
          <div>
            <div className="hero-eyebrow">
              <Wrench size={14} />
              <span>LOW-COST INTELLIGENT AUTOMATION · 精益管与无动力自働化</span>
            </div>
            <h1 className="hero-title">LCIA 低成本自働化标准与工位案例集</h1>
            <p className="hero-desc">
              以 Ø28mm 第三代铝合金/防静电精益管为骨架，利用重力滑轨、杠杆配重、棘轮擒纵机关结合轻量化光电传感，实现零能耗省人提效。
            </p>
          </div>
        </header>

        <section className="grid-4 num">
          <div className="lg-card pad-md">
            <div className="kpi-name">全集团在用精益管装置</div>
            <div className="kpi-num" style={{ marginTop: 6 }}>{totalRacks} 组</div>
            <div className="kpi-sub" style={{ marginTop: 6 }}>覆盖六大制造单元</div>
          </div>
          <div className="lg-card pad-md">
            <div className="kpi-name">单工位平均自制成本</div>
            <div className="kpi-num" style={{ marginTop: 6, color: 'var(--accent)' }}>¥ 1,580</div>
            <div className="kpi-sub" style={{ marginTop: 6 }}>道场自主设计拼装</div>
          </div>
          <div className="lg-card pad-md">
            <div className="kpi-name">替代气缸/电机节能量</div>
            <div className="kpi-num" style={{ marginTop: 6, color: 'var(--ok)' }}>0 压缩空气</div>
            <div className="kpi-sub" style={{ marginTop: 6 }}>纯重力与配重复位</div>
          </div>
          <div className="lg-card pad-md">
            <div className="kpi-name">线边面积平均节省</div>
            <div className="kpi-num" style={{ marginTop: 6 }}>36%</div>
            <div className="kpi-sub" style={{ marginTop: 6 }}>上层喂料 · 下层回流</div>
          </div>
        </section>

        <section className="grid-2">
          {allLcia.map((st) => (
            <article key={st.id} className="lg-card pad-md" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="sec-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="pill pill-neutral">{st.plantName}</span>
                  <span className="num" style={{ fontSize: 12, color: 'var(--ink-3)' }}>{st.id}</span>
                </div>
                <span className="pill pill-ok">{st.costLevel}</span>
              </div>

              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 650 }}>{st.name}</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.55 }}>
                {st.mechanism}
              </p>

              <div className="kv-list num">
                <div className="kv-item">
                  <span className="kv-label">精益管材规格</span>
                  <span className="kv-val">{st.pipeSpec}</span>
                </div>
                <div className="kv-item">
                  <span className="kv-label">微传感防错点</span>
                  <span className="kv-val">{st.sensorTag}</span>
                </div>
                <div className="kv-item">
                  <span className="kv-label">节拍与人因收益</span>
                  <span className="kv-val" style={{ color: 'var(--ok)' }}>{st.cycleGain}</span>
                </div>
              </div>
            </article>
          ))}
        </section>
      </>
    );
  }

  // 3. 改善周模块 (Kaizen Week)
  return (
    <>
      <header className="hero-head">
        <div>
          <div className="hero-eyebrow">
            <Sparkles size={14} />
            <span>KAIZEN BLITZ · 方太精益道场改善周模块</span>
          </div>
          <h1 className="hero-title">精益改善周立项档案与标杆推广</h1>
          <p className="hero-desc">
            以 5 天高密度跨部门现场驻点突破为核心，围绕线平衡提升、SMED 快速换模、一个流单元化布局持续沉淀精益成果。
          </p>
        </div>
      </header>

      <section className="grid-4 num">
        <div className="lg-card pad-md">
          <div className="kpi-name">本年度已开展改善周</div>
          <div className="kpi-num" style={{ marginTop: 6 }}>{KAIZEN_SUMMARY.completedWeeksYtd} 期</div>
          <div className="kpi-sub" style={{ marginTop: 6 }}>各厂轮流驻点攻坚</div>
        </div>
        <div className="lg-card pad-md">
          <div className="kpi-name">累计结案改善课题</div>
          <div className="kpi-num" style={{ marginTop: 6 }}>{KAIZEN_SUMMARY.totalProjects} 项</div>
          <div className="kpi-sub" style={{ marginTop: 6 }}>横向复制推广率 88%</div>
        </div>
        <div className="lg-card pad-md">
          <div className="kpi-name">目标产线效率平均提升</div>
          <div className="kpi-num" style={{ marginTop: 6, color: 'var(--ok)' }}>
            {KAIZEN_SUMMARY.avgEfficiencyUp}
          </div>
          <div className="kpi-sub" style={{ marginTop: 6 }}>UPH 与线平衡双提升</div>
        </div>
        <div className="lg-card pad-md">
          <div className="kpi-name">年化直接精益收益</div>
          <div className="kpi-num" style={{ marginTop: 6, color: 'var(--accent)' }}>
            ¥ {KAIZEN_SUMMARY.annualSavingsWan.toLocaleString()} 万
          </div>
          <div className="kpi-sub" style={{ marginTop: 6 }}>财务核定入账收益</div>
        </div>
      </section>

      {/* 5-Day Standard Kaizen Flow */}
      <section className="lg-card pad-md">
        <div className="sec-head" style={{ marginBottom: 14 }}>
          <h2 className="sec-title" style={{ fontSize: 15.5 }}>改善周标准五日推进法</h2>
          <span className="sec-sub">拒绝纸面讨论 · 70% 时间在产线道场实操</span>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
            gap: 12,
          }}
        >
          {[
            ['Day 1', '现场写实与测时', '秒表测时、山积表绘制与七大浪费识别'],
            ['Day 2', '根因拆解与构思', 'ECRS 动作重排与精益管手板方案设计'],
            ['Day 3', '道场快速试制', '车间 LCIA 道场切割拼装流利架与防呆治具'],
            ['Day 4', '上线实测验证', '跟线验证连续 50 台节拍稳定性与人机舒适度'],
            ['Day 5', '标准固化与发表', '刷新电子 SOP，向集团制造委员会汇报推广'],
          ].map(([day, title, sub]) => (
            <div
              key={day}
              style={{
                padding: '14px 15px',
                borderRadius: 16,
                background: 'var(--glass-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 5,
              }}
            >
              <span className="num" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent)' }}>
                {day}
              </span>
              <strong style={{ fontSize: 14 }}>{title}</strong>
              <span style={{ fontSize: 12, color: 'var(--ink-2)', lineHeight: 1.45 }}>{sub}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Kaizen Project Cards */}
      <section className="grid-2">
        {KAIZEN_PROJECTS.map((kp) => (
          <article key={kp.code} className="lg-card pad-md" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="sec-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="pill pill-neutral num">{kp.weekTag}</span>
                <span className="pill pill-neutral">{kp.plantName}</span>
              </div>
              <span className={`pill ${kp.status === 'promoted' ? 'pill-ok' : 'pill-warm'}`}>
                {kp.status === 'promoted' ? '已全集团推广' : '效果跟踪期'}
              </span>
            </div>

            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 650 }}>{kp.title}</h3>

            <div className="grid-2 num" style={{ gap: 10 }}>
              <div style={{ padding: '11px 13px', borderRadius: 12, background: 'var(--glass-subtle)' }}>
                <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>改善前基准</div>
                <div style={{ fontSize: 13, fontWeight: 600, marginTop: 3 }}>{kp.beforeMetric}</div>
              </div>
              <div style={{ padding: '11px 13px', borderRadius: 12, background: 'var(--ok-soft)' }}>
                <div style={{ fontSize: 11, color: 'var(--ok)' }}>改善后实绩</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ok)', marginTop: 3 }}>{kp.afterMetric}</div>
              </div>
            </div>

            <div style={{ fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>{kp.gainSummary}</div>

            <div
              className="num"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                paddingTop: 10,
                borderTop: '1px solid var(--hairline)',
                fontSize: 12.5,
                color: 'var(--ink-3)',
              }}
            >
              <span>课题组长：{kp.leader}</span>
              <strong style={{ color: 'var(--ink)' }}>年化收益 {kp.annualSaving}</strong>
            </div>
          </article>
        ))}
      </section>
    </>
  );
}
