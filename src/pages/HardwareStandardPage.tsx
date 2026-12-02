import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Camera, Cpu, Power } from 'lucide-react';
import { CAMERA_CATALOG, CameraCatalogItem, PLANTS } from '../data/plants';
import { IO_NAMING_RULES, PLC_STANDARDS, VISION_STANDARDS } from '../data/platformData';
import SegThumb from '../components/SegThumb';

type FeatureType = CameraCatalogItem['bestFor'][number];

const FEATURES: { key: FeatureType; label: string; light: string }[] = [
  { key: 'metal_glare', label: '不锈钢拉丝/高反光', light: '大口径漫射同轴光 + 消反光偏振片' },
  { key: 'seal_ring', label: '密封圈/装配孔位有无', light: '高匀光底部背光 + 低角度环形光' },
  { key: 'pcba_solder', label: 'PCBA 焊点/细密丝印', light: 'RGBW 四色多角度碗状穹顶光' },
  { key: 'dim_3d', label: '三维安装孔位/平面段差', light: '460nm 窄带蓝光结构光条纹投影' },
  { key: 'high_speed', label: '高速运动飞拍/DPM读码', light: '频闪高亮条形光 (曝光 ≤300μs)' },
];

export default function HardwareStandardPage() {
  const { stdKey } = useParams<{ stdKey: string }>();

  // Optical Selector State
  const [fovMm, setFovMm] = useState(180);
  const [accuracyMm, setAccuracyMm] = useState(0.16);
  const [wdMm, setWdMm] = useState(320);
  const [isMoving, setIsMoving] = useState(true);
  const [feature, setFeature] = useState<FeatureType>('metal_glare');

  // PLC Live Bench State
  const [selectedPlantIdx, setSelectedPlantIdx] = useState(3); // 燃气工厂
  const [coilStates, setCoilStates] = useState<Record<string, boolean>>({});

  const calc = useMemo(() => {
    const pixelMm = accuracyMm / 2.2;
    const reqW = Math.ceil(fovMm / pixelMm);
    const rawMp = (reqW * reqW * 0.8) / 1_000_000;
    const recMp =
      feature === 'dim_3d'
        ? 5.0
        : rawMp <= 2.2
        ? 2.3
        : rawMp <= 5.5
        ? 5.0
        : rawMp <= 12.5
        ? 12.0
        : 20.0;
    const sensorW = recMp >= 12 ? 14.1 : recMp >= 5 ? 8.5 : 11.3;
    const idealF = (sensorW * wdMm) / fovMm;
    const primes = [8, 12, 16, 25, 35, 50];
    const lensFocal = primes.reduce((a, b) =>
      Math.abs(b - idealF) < Math.abs(a - idealF) ? b : a,
    );
    const light = FEATURES.find((f) => f.key === feature)?.light ?? FEATURES[0].light;

    const matched = CAMERA_CATALOG.map((cam) => {
      let score = 0;
      if (feature === 'dim_3d') score += cam.type === '双目蓝光 3D 相机' ? 85 : 5;
      else if (cam.type !== '双目蓝光 3D 相机') score += 25;
      if (cam.bestFor.includes(feature)) score += 30;
      if (cam.mp >= recMp * 0.9) score += 35;
      if (Math.abs(cam.mp - recMp) <= 1.5) score += 25;
      if (isMoving && cam.type.includes('全局')) score += 15;
      return { cam, score };
    }).sort((a, b) => b.score - a.score);

    return {
      pixelUm: (pixelMm * 1000).toFixed(1),
      recMp,
      lensFocal,
      shutter: isMoving ? 'Global Shutter 全局快门必选' : '全局快门 / 高分卷帘均可',
      light,
      matched: matched.slice(0, 3),
    };
  }, [fovMm, accuracyMm, wdMm, isMoving, feature]);

  // 1. 工业视觉硬件标准页
  if (stdKey === 'vision') {
    return (
      <>
        <header className="hero-head">
          <div>
            <div className="hero-eyebrow">
              <Camera size={14} />
              <span>HARDWARE STANDARD · 集团工业视觉硬件技术规范</span>
            </div>
            <h1 className="hero-title">工业视觉相机、镜头与光源选型标准</h1>
            <p className="hero-desc">
              统一集团新导入产线的机器视觉硬件白名单、光学倍率核算准则与标准数采接口，避免备件碎片化。
            </p>
          </div>
        </header>

        {/* Standard Matrix Table */}
        <section className="lg-card pad-lg" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="sec-head">
            <h2 className="sec-title">集团四级标准视觉硬件选型矩阵</h2>
            <span className="pill pill-blue">设备导入强审标准 V3.2</span>
          </div>

          <div className="table-wrap">
            <table className="lg-table num">
              <thead>
                <tr>
                  <th>标准代号</th>
                  <th>适用工艺场景</th>
                  <th>靶面与分辨率标准</th>
                  <th>镜头与光源规范</th>
                  <th>准入白名单型号</th>
                  <th>通信接口</th>
                </tr>
              </thead>
              <tbody>
                {VISION_STANDARDS.map((s) => (
                  <tr key={s.tierCode}>
                    <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{s.tierCode}</td>
                    <td style={{ fontWeight: 550 }}>{s.scenario}</td>
                    <td>
                      <div>{s.resolutionSpec}</div>
                      <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{s.shutterAndFps}</div>
                    </td>
                    <td style={{ color: 'var(--ink-2)' }}>
                      <div>{s.lensStandard}</div>
                      <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{s.lightingStandard}</div>
                    </td>
                    <td style={{ fontWeight: 550 }}>{s.approvedModels}</td>
                    <td style={{ color: 'var(--ink-2)', whiteSpace: 'nowrap' }}>{s.commProtocol}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Interactive Optical & Camera Selection Tool */}
        <section className="grid-2" style={{ alignItems: 'start' }}>
          <div className="lg-card pad-lg" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <h3 className="sec-title">在线光学参数与白名单相机自动核算器</h3>

            <div className="num" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                <span>检测视野长边 (FOV)</span>
                <strong>{fovMm} mm</strong>
              </div>
              <input
                type="range"
                min={40}
                max={550}
                step={10}
                value={fovMm}
                onChange={(e) => setFovMm(+e.target.value)}
                className="range-apple"
              />
            </div>

            <div className="num" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                <span>最小检测精度要求</span>
                <strong>±{accuracyMm.toFixed(2)} mm</strong>
              </div>
              <input
                type="range"
                min={0.02}
                max={0.3}
                step={0.01}
                value={accuracyMm}
                onChange={(e) => setAccuracyMm(+e.target.value)}
                className="range-apple"
              />
            </div>

            <div className="num" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                <span>镜头安装工作距离 (WD)</span>
                <strong>{wdMm} mm</strong>
              </div>
              <input
                type="range"
                min={120}
                max={800}
                step={10}
                value={wdMm}
                onChange={(e) => setWdMm(+e.target.value)}
                className="range-apple"
              />
            </div>

            <div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginBottom: 8 }}>采图运动状态</div>
              <div className="seg-bar">
                <SegThumb />
                <button
                  type="button"
                  className={`seg-btn ${!isMoving ? 'active' : ''}`}
                  onClick={() => setIsMoving(false)}
                >
                  工装停顿静态采图
                </button>
                <button
                  type="button"
                  className={`seg-btn ${isMoving ? 'active' : ''}`}
                  onClick={() => setIsMoving(true)}
                >
                  产线高速飞拍
                </button>
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginBottom: 8 }}>表面材质与检测类型</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {FEATURES.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    className={feature === f.key ? 'btn-apple' : 'btn-glass'}
                    onClick={() => setFeature(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="lg-card pad-md">
              <h3 className="sec-title" style={{ fontSize: 15.5, marginBottom: 10 }}>
                标准光学解算结论
              </h3>
              <div className="kv-list num" style={{ borderTop: 'none', paddingTop: 0 }}>
                <div className="kv-item">
                  <span className="kv-label">单像素分辨率</span>
                  <span className="kv-val" style={{ color: 'var(--accent)', fontWeight: 700 }}>
                    {calc.pixelUm} μm/px
                  </span>
                </div>
                <div className="kv-item">
                  <span className="kv-label">准入靶面与定焦焦距</span>
                  <span className="kv-val">
                    {calc.recMp} MP · f = {calc.lensFocal} mm 低畸变镜头
                  </span>
                </div>
                <div className="kv-item">
                  <span className="kv-label">快门规范</span>
                  <span className="kv-val">{calc.shutter}</span>
                </div>
                <div className="kv-item">
                  <span className="kv-label">标准照明方案</span>
                  <span className="kv-val" style={{ color: 'var(--ok)' }}>{calc.light}</span>
                </div>
              </div>
            </div>

            {calc.matched.map(({ cam }, idx) => (
              <div key={cam.id} className="lg-card pad-md" style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div className="sec-head">
                  <strong style={{ fontSize: 14.5 }}>{cam.brand} · {cam.model}</strong>
                  <span className={`pill ${idx === 0 ? 'pill-blue' : 'pill-neutral'}`}>
                    {idx === 0 ? '白名单首选型号' : '兼容备选'}
                  </span>
                </div>
                <div className="num" style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                  {cam.mp} MP ({cam.resolution}) · {cam.fps} fps · {cam.iface} · {cam.priceTier}
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{cam.note}</div>
              </div>
            ))}
          </div>
        </section>
      </>
    );
  }

  // 2. 工业 PLC 与电控硬件标准页
  const samplePlant = PLANTS[selectedPlantIdx] ?? PLANTS[0];

  return (
    <>
      <header className="hero-head">
        <div>
          <div className="hero-eyebrow">
            <Cpu size={14} />
            <span>HARDWARE STANDARD · 集团工业 PLC 与气动控制规范</span>
          </div>
          <h1 className="hero-title">工业 PLC、总线协议与电磁阀岛硬件标准</h1>
          <p className="hero-desc">
            明确集团主产线与专机设备的 PLC 控制器选型分级、OPC UA 数采字典、I/O 命名铁律及总线电磁阀岛标准。
          </p>
        </div>
      </header>

      {/* PLC Tier Standards Table */}
      <section className="lg-card pad-lg" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="sec-head">
          <h2 className="sec-title">集团三级 PLC 与总线阀岛准入规范</h2>
          <span className="pill pill-ok">OT / IT 互联互通强制规范</span>
        </div>

        <div className="table-wrap">
          <table className="lg-table num">
            <thead>
              <tr>
                <th>标准层级</th>
                <th>适用产线范围</th>
                <th>准入 PLC 主站型号</th>
                <th>工业总线与扫描周期</th>
                <th>电磁阀岛与安全回路规范</th>
                <th>MES 数采标准接口</th>
              </tr>
            </thead>
            <tbody>
              {PLC_STANDARDS.map((p) => (
                <tr key={p.tierCode}>
                  <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{p.tierCode}</td>
                  <td style={{ fontWeight: 550 }}>{p.applicationScope}</td>
                  <td>{p.cpuModels}</td>
                  <td style={{ color: 'var(--ink-2)' }}>{p.fieldbusSpec}</td>
                  <td style={{ color: 'var(--ink-2)' }}>
                    <div>{p.manifoldStandard}</div>
                    <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{p.safetySpec}</div>
                  </td>
                  <td style={{ color: 'var(--accent)', fontWeight: 550 }}>{p.mesInterface}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* IO Naming Rules */}
      <section className="grid-3">
        {IO_NAMING_RULES.map((r) => (
          <div key={r.prefix} className="lg-card pad-md" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span className="pill pill-blue num" style={{ alignSelf: 'flex-start' }}>
              地址域：{r.prefix}
            </span>
            <strong style={{ fontSize: 15 }}>{r.meaning}</strong>
            <span style={{ fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>{r.rule}</span>
          </div>
        ))}
      </section>

      {/* Live PLC & Solenoid Valve Reference Bench across Plants */}
      <section className="lg-card pad-lg" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="sec-head">
          <div>
            <h2 className="sec-title">各工厂在线标准阀岛与 PLC 点位实例抽检</h2>
            <div className="sec-sub num" style={{ marginTop: 3 }}>
              当前实例：{samplePlant.control.model} · {samplePlant.control.manifoldModel} · 气源 {samplePlant.control.airPressureMpa} MPa
            </div>
          </div>

          <div className="seg-bar" style={{ flexWrap: 'wrap' }}>
            <SegThumb />
            {PLANTS.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                className={`seg-btn ${selectedPlantIdx === idx ? 'active' : ''}`}
                onClick={() => setSelectedPlantIdx(idx)}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        <div className="table-wrap">
          <table className="lg-table num">
            <thead>
              <tr>
                <th>阀位代号 / DO</th>
                <th>气动控制功能</th>
                <th>标准阀芯机能</th>
                <th>驱动执行机构</th>
                <th>双磁簧反馈地址</th>
                <th style={{ textAlign: 'right' }}>24VDC 点动联调</th>
              </tr>
            </thead>
            <tbody>
              {samplePlant.control.valves.map((v) => {
                const key = `${samplePlant.id}_${v.id}`;
                const isOn = coilStates[key] ?? v.energized;
                return (
                  <tr key={v.id}>
                    <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                      {v.code} <span style={{ color: 'var(--ink-3)' }}>({v.plcDo})</span>
                    </td>
                    <td>{v.name}</td>
                    <td style={{ whiteSpace: 'nowrap', color: 'var(--ink-2)' }}>{v.valveType}</td>
                    <td style={{ color: 'var(--ink-2)' }}>{v.actuator}</td>
                    <td style={{ whiteSpace: 'nowrap', color: 'var(--ink-2)' }}>
                      {isOn ? `动位 ${v.fbWork}` : `原位 ${v.fbHome}`}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className={isOn ? 'btn-apple' : 'btn-glass'}
                        onClick={() =>
                          setCoilStates((prev) => ({ ...prev, [key]: !isOn }))
                        }
                      >
                        <Power size={13} />
                        <span>{isOn ? '得电 ON' : '失电 OFF'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
