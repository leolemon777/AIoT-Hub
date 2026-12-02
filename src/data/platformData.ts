import { FACTORIES } from './factories';

// 方太供应链 AIoT — 品质管理部、精益改善周 (Kaizen) 与集团工业硬件标准规范资料库

export interface QualityMetric {
  stage: 'IQC 进料检验' | 'IPQC 制程巡检' | 'FQC 终检测试' | 'OQC 出货抽检';
  passRate: number;
  batchesToday: number;
  interceptCount: number;
  keyFocus: string;
}

export interface QualityCtqItem {
  id: string;
  plantName: string;
  processName: string;
  ctqSpec: string;
  cpk: number;
  method: string;
  status: 'controlled' | 'watching';
}

export const QUALITY_METRICS: QualityMetric[] = [
  {
    stage: 'IQC 进料检验',
    passRate: 99.42,
    batchesToday: 128,
    interceptCount: 2,
    keyFocus: '精锻铜阀体致密性、304 板材表面粗糙度、IC 芯片真伪 X-Ray 抽检',
  },
  {
    stage: 'IPQC 制程巡检',
    passRate: 99.68,
    batchesToday: 310,
    interceptCount: 4,
    keyFocus: '阿特拉斯定扭电枪扭矩曲线、激光焊缝熔深、SMT 锡膏 3D SPI 体积',
  },
  {
    stage: 'FQC 终检测试',
    passRate: 99.85,
    batchesToday: 245,
    interceptCount: 1,
    keyFocus: '整机差压气密检漏、1.6MPa 水锤耐压、安规耐压接地导通 100% 联机强检',
  },
  {
    stage: 'OQC 出货抽检',
    passRate: 99.96,
    batchesToday: 64,
    interceptCount: 0,
    keyFocus: '开箱全附件防漏核验、微晶面板外观零划伤、一物一码全链路档案完整性',
  },
];

export const QUALITY_CTQ_LIST: QualityCtqItem[] = [
  {
    id: 'CTQ-01',
    plantName: FACTORIES.gas.name,
    processName: '燃气总成双通道差压气密测试',
    ctqSpec: '泄漏率 ≤ 0.02 Pa/s (保压 15s)',
    cpk: 1.82,
    method: '差压变送器直连 PLC 强互锁上传 MES',
    status: 'controlled',
  },
  {
    id: 'CTQ-02',
    plantName: FACTORIES.elec1.name,
    processName: '直流变频风机蜗壳法兰紧固扭矩',
    ctqSpec: '2.20 ± 0.15 N·m · 角度监控',
    cpk: 1.69,
    method: '伺服电枪 Open Protocol 逐颗绑定 SN',
    status: 'controlled',
  },
  {
    id: 'CTQ-03',
    plantName: FACTORIES.elec1.name,
    processName: '烟机背部挂板孔系三维位置度',
    ctqSpec: '孔心公差 ± 0.30 mm',
    cpk: 1.41,
    method: '双目蓝光 3D 结构光在线点云测量',
    status: 'watching',
  },
  {
    id: 'CTQ-04',
    plantName: FACTORIES.water.name,
    processName: '集成水路板超声波焊接熔深与水锤',
    ctqSpec: '熔深 0.82±0.05mm · 1.6MPa 脉冲零渗漏',
    cpk: 1.76,
    method: '焊机微米位移光栅 + 高压水密联测',
    status: 'controlled',
  },
  {
    id: 'CTQ-05',
    plantName: '电控车间',
    processName: 'FOC 驱动板 IGBT 引脚爬锡高度',
    ctqSpec: 'IPC-A-610 二级/三级内控加严标准',
    cpk: 1.74,
    method: '炉前炉后双 3D AOI 光学全检',
    status: 'controlled',
  },
];

// 精益改善周 (Kaizen Week) 课题档案
export interface KaizenProject {
  code: string;
  weekTag: string;
  plantName: string;
  title: string;
  leader: string;
  beforeMetric: string;
  afterMetric: string;
  gainSummary: string;
  annualSaving: string;
  status: 'promoted' | 'verifying' | 'ongoing';
}

export const KAIZEN_SUMMARY = {
  completedWeeksYtd: 28,
  totalProjects: 146,
  avgEfficiencyUp: '+19.4%',
  annualSavingsWan: 1280,
};

export const KAIZEN_PROJECTS: KaizenProject[] = [
  {
    code: 'KZ-2026-W47',
    weekTag: '第 47 期改善周',
    plantName: FACTORIES.elec1.name,
    title: '超薄近吸油烟机总装一线瓶颈工位动作拆解与线平衡改善',
    leader: '精益推进办 · 林志远',
    beforeMetric: '产线平衡率 81.2% · 瓶颈节拍 28.4s',
    afterMetric: '产线平衡率 93.6% · 瓶颈节拍 24.5s',
    gainSummary: '合并螺钉预置动作 + 导入双轨零重力电枪滑架，UPH 提升 15.8%',
    annualSaving: '¥ 68 万/年',
    status: 'promoted',
  },
  {
    code: 'KZ-2026-W46',
    weekTag: '第 46 期改善周',
    plantName: '电控车间',
    title: 'SMT 高速线多品种快速换线（SMED 单分钟换模）专项突破',
    leader: '电控工艺组 · 赵鹏飞',
    beforeMetric: '平均换线停机 34 分钟',
    afterMetric: '平均换线停机 16.5 分钟 (-51%)',
    gainSummary: '内外部作业分离 + 防静电精益管预调飞达车 + PTL 亮灯防错核料',
    annualSaving: '¥ 92 万/年',
    status: 'promoted',
  },
  {
    code: 'KZ-2026-W45',
    weekTag: '第 45 期改善周',
    plantName: FACTORIES.gas.name,
    title: '精锻铜阀体上料至气密测试岛“一个流”单元化重排',
    leader: '燃气制造部 · 陈立',
    beforeMetric: '在制品积压 180 件 · 搬运距离 42m',
    afterMetric: '在制品降至 24 件 · 搬运距离 6m',
    gainSummary: 'U 型单元布局 + LCIA 配重自动回流滑道，释放线边面积 45㎡',
    annualSaving: '¥ 45 万/年',
    status: 'promoted',
  },
  {
    code: 'KZ-2026-W48',
    weekTag: '第 48 期改善周',
    plantName: FACTORIES.elec2.name,
    title: '洗碗机不锈钢内胆淋水测试残水快速排空与节拍压缩',
    leader: '嵌洗装备组 · 孙浩',
    beforeMetric: '抽干等待耗时 19.0s',
    afterMetric: '文丘里负压瞬吸耗时 10.5s',
    gainSummary: '优化气控角座阀与负压抽吸时序，单班产能提升 85 台',
    annualSaving: '¥ 54 万/年',
    status: 'verifying',
  },
];

// 硬件标准类：工业视觉标准 & 工业 PLC 与电控标准
export interface VisionStandardTier {
  tierCode: string;
  scenario: string;
  resolutionSpec: string;
  shutterAndFps: string;
  lensStandard: string;
  lightingStandard: string;
  approvedModels: string;
  commProtocol: string;
}

export const VISION_STANDARDS: VisionStandardTier[] = [
  {
    tierCode: 'VIS-STD-01',
    scenario: '常规紧固件漏打 / 密封圈在位防错',
    resolutionSpec: '500 万像素 (2448×2048 · 2/3" 靶面)',
    shutterAndFps: 'Global Shutter 全局快门 · ≥ 22 fps',
    lensStandard: 'C 口低畸变工业定焦镜头 (畸变 < 0.1%) + 偏振滤镜',
    lightingStandard: '漫射同轴光源（拉丝不锈钢）或高匀光背光 + 环形光',
    approvedModels: '海康 MV-CH050-10GM / Basler a2A2448-23gmPRO',
    commProtocol: 'GigE PoE 独立网卡 + TCP/Modbus 触发交互',
  },
  {
    tierCode: 'VIS-STD-02',
    scenario: '大视野精细丝印 / 导光条匀光 / PCBA 插件检视',
    resolutionSpec: '1200 万 ~ 2000 万像素 (1.1" 大靶面)',
    shutterAndFps: '全局快门或高动态卷帘 (工装阻挡静态采图)',
    lensStandard: '1.1" 高解析定焦或 0.5× 双远心镜头',
    lightingStandard: 'RGBW 多角度碗状穹顶光 / 低角度条形组合光',
    approvedModels: '海康 MV-CH120-10GM / Basler ace 2 20MP',
    commProtocol: '5GigE / 10GigE 高带宽光纤或超六类屏蔽网线',
  },
  {
    tierCode: 'VIS-STD-03',
    scenario: '钣金安装孔位置度 / 平面度 / 面板段差三维测量',
    resolutionSpec: '2560×2048 点云分辨率 · Z 向重复精度 ≤ 8 μm',
    shutterAndFps: '双目相移结构光 · 单次扫描 ≤ 0.6 s',
    lensStandard: '出厂标定一体化抗温漂双目工业镜头组',
    lightingStandard: '460nm 窄带蓝光条纹投影（抗车间日光灯干扰）',
    approvedModels: '工业双目蓝光 3D 相机 PRO-S 系列',
    commProtocol: '10GigE 点云采集 + OPC UA 测量值直传 MES',
  },
  {
    tierCode: 'VIS-STD-04',
    scenario: '不锈钢激光 DPM 铭牌 / 气种码 / PCB 二维码追溯',
    resolutionSpec: '500 万像素 AI 解码芯片内置',
    shutterAndFps: '全局快门 ≥ 45 fps · 液态镜头毫秒级变焦',
    lensStandard: '内置液态自动对焦镜头 (f=12mm / 16mm)',
    lightingStandard: '四象限独立可控交叉偏振消反光光源',
    approvedModels: '海康 MV-ID5050M / 康耐视 DataMan 系列',
    commProtocol: 'PROFINET / EtherNet/IP 直连主站 PLC',
  },
];

export interface PlcStandardTier {
  tierCode: string;
  applicationScope: string;
  cpuModels: string;
  fieldbusSpec: string;
  safetySpec: string;
  manifoldStandard: string;
  mesInterface: string;
}

export const PLC_STANDARDS: PlcStandardTier[] = [
  {
    tierCode: 'PLC-STD-L1',
    applicationScope: '大型冲焊连线 / 烟灶主总装线 / 安全联锁主线',
    cpuModels: 'Siemens S7-1515-2 PN / S7-1517F-3 PN (故障安全型)',
    fieldbusSpec: 'PROFINET IRT 实时环网 · 扫描周期 ≤ 2.0 ms',
    safetySpec: 'PROFIsafe 双通道安全光幕 / 安全门锁 PLe 级硬线+总线双认证',
    manifoldStandard: 'SMC SY5000 / Festo MPA-S PROFINET 总线汇流板阀岛',
    mesInterface: 'CPU 原生 OPC UA Server (标准命名空间 ns=3;s="MES_DB")',
  },
  {
    tierCode: 'PLC-STD-L2',
    applicationScope: '多轴伺服装配单元 / 洁净水路焊接 / SMT 周边非标专机',
    cpuModels: '汇川 Inovance AM600 / H5U 高速运动控制型 PLC',
    fieldbusSpec: 'EtherCAT 同步运动总线 (1 ms 周期) + Modbus TCP',
    safetySpec: '独立双通道安全继电器切断伺服 STO 与气源残压泄放阀',
    manifoldStandard: 'Festo VTUG / SMC EX600 EtherCAT 总线阀岛 (24VDC 低功耗带浪涌抑制)',
    mesInterface: 'OPC UA 直连车间数采边缘网关 (心跳周期 1000 ms)',
  },
  {
    tierCode: 'PLC-STD-L3',
    applicationScope: '单机气密测试台 / 淋水老化群控 / LCIA 亮灯防错岛',
    cpuModels: 'Mitsubishi iQ-R / FX5U 或 Siemens S7-1215C',
    fieldbusSpec: 'CC-Link IE Field Basic / PROFINET IO',
    safetySpec: '双手同步启动防误触按钮 + 腔体残压归零电磁门锁联锁',
    manifoldStandard: '两位五通双电控（夹紧防掉电松开）+ 两位两通直动检漏阀',
    mesInterface: '统一工业物联网关协议转换 → MQTT / OPC UA 入湖',
  },
];

export const IO_NAMING_RULES = [
  { prefix: 'I / IX', meaning: 'PLC 数字量输入（光电、磁簧 CS-H/CS-W、急停常闭触点）', rule: '气缸必须配置原位与动位双磁簧反馈，严禁仅靠延时盲动作' },
  { prefix: 'Q / QX', meaning: 'PLC 数字量输出（电磁阀线圈 YV、三色灯、安全门锁）', rule: '垂直升降或高压封堵工位强制采用两位五通双电控或中封阀防断气坠落' },
  { prefix: 'DB_MES', meaning: 'MES 标准过站数据块（SN、配方号、扭矩/气密实测值、判定码）', rule: '单机过站请求响应超时上限 ≤ 300ms，断网本地缓存 ≥ 72 小时' },
];
