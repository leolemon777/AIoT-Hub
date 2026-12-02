// 方太集团总控（MES 生产与供应链协同）+ 六大工厂 × 四大工程模块（LCIA / EHS / 工业视觉 / 工业控制）结构化数据底座
// 注：所有数值均为前端演示示例，预留各工厂专属数字孪生与实时接口槽位。

export type PlantId = 'gas' | 'water' | 'elec1' | 'elec2' | 'elec3' | 'ctrl';
export type ModuleKey = 'overview' | 'lcia' | 'ehs' | 'vision' | 'control';

export interface MesWorkOrder {
  woNo: string;
  lineName: string;
  skuCode: string;
  productName: string;
  planQty: number;
  actualQty: number;
  kittingPct: number; // 物料/电控齐套率 %
  taktSec: number;
  fpy: string; // 一次交检合格率
  status: 'running' | 'andon_warn' | 'changeover' | 'completed';
  statusNote?: string;
}

export interface PlantMesSummary {
  unit: '台' | '块';
  planToday: number;
  actualToday: number;
  targetNow: number; // 按当前时间应达产量
  attainmentPct: number; // 当班时间进度达成率 %
  oeePct: number;
  fpyPct: number;
  kittingPct: number; // 供应链齐套率
  activeLines: string;
  andonOpen: number;
  andonSummary?: string;
  ctrlBoardSupply?: string; // 与电控车间的内部配套关系
  hourlyActual: number[]; // 08:00 - 15:00 每小时实绩
  hourlyPlan: number[];
  workOrders: MesWorkOrder[];
}

export interface LciaStation {
  id: string;
  name: string;
  mechanism: string;
  pipeSpec: string;
  sensorTag: string;
  cycleGain: string;
  costLevel: string;
  cyclesToday: number;
  status: 'normal' | 'adjusting';
}

export interface EhsZone {
  id: string;
  area: string;
  category: '气体/环境' | '机械联锁' | '视觉防区' | '静电/消防';
  metricLabel: string;
  metricValue: string;
  limitLabel: string;
  status: 'safe' | 'attention';
  cameraOrSensor: string;
  note: string;
}

export interface VisionStation {
  id: string;
  station: string;
  target: string;
  cameraModel: string;
  sensorSpec: string;
  lensSpec: string;
  lightType: string;
  interfaceType: 'GigE PoE' | '10GigE' | 'USB3 Vision' | '3D 结构光';
  fps: number;
  exposureUs: number;
  passRate: string;
  image: string;
  defectLabel?: string;
  bbox?: { x: number; y: number; w: number; h: number };
}

export interface CameraCatalogItem {
  id: string;
  brand: string;
  model: string;
  type: '2D 面阵全局快门' | '2D 高分卷帘/全局' | '双目蓝光 3D 相机' | 'AI 智能读码器';
  mp: number;
  resolution: string;
  sensor: string;
  fps: number;
  iface: string;
  bestFor: ('metal_glare' | 'pcba_solder' | 'seal_ring' | 'dim_3d' | 'high_speed')[];
  priceTier: '经济型' | '主力标准型' | '高精旗舰型';
  note: string;
}

export interface SolenoidValve {
  id: string;
  code: string;
  plcDo: string;
  name: string;
  valveType: '两位五通单电控' | '两位五通双电控' | '三位五通中封' | '两位两通直动式';
  actuator: string;
  fbHome: string;
  fbWork: string;
  energized: boolean;
  strokeMs: number;
  cyclesWan: number;
}

export interface PlcController {
  model: string;
  brand: string;
  protocol: string;
  ip: string;
  scanMs: number;
  manifoldModel: string;
  airPressureMpa: number;
  diPoints: { addr: string; label: string; on: boolean }[];
  valves: SolenoidValve[];
}

export interface PlantConfig {
  id: PlantId;
  name: string;
  enName: string;
  code: string;
  category: string;
  coreProducts: string;
  accentHex: string;
  twinSummary: string;
  twinLayout: 'gas_test' | 'water_clean' | 'hood_press' | 'cooking_center' | 'dishwasher_loop' | 'smt_pcba';
  mes: PlantMesSummary;
  kpis: {
    onlineNodes: number;
    lciaRacks: number;
    visionCams: number;
    plcCount: number;
  };
  twinZones: { id: string; name: string; sub: string; metric: string; pos: [number, number, number]; warn?: boolean }[];
  lcia: LciaStation[];
  ehs: EhsZone[];
  vision: VisionStation[];
  control: PlcController;
}

export const SUPPLY_CHAIN_FLOW = [
  { step: '01', stage: '销售预测与订单锁单', sys: 'CRM / DMS', metric: '11,400 台', sub: '今日主计划锁定 · 急单 3 批已评审' },
  { step: '02', stage: 'APS 有限产能排程', sys: 'APS + ERP', metric: '26 条主线', sub: '模具/产能约束自动均衡排程' },
  { step: '03', stage: 'SRM 外协与电控齐套', sys: 'SRM + 电控车间', metric: '99.3% 齐套', sub: 'JIT 2–6h 配送到线边超市' },
  { step: '04', stage: '六厂 MES 过站防错执行', sys: 'MES + AIoT', metric: '98.8% 达成', sub: '一物一码 · 视觉/气密/扭力直采' },
  { step: '05', stage: '立体库入库与干线发运', sys: 'WMS + TMS', metric: '38h 交付', sub: 'AGV 自动入库 · 全国 32 仓直发' },
];

export const ANDON_ALERTS = [
  { id: 'AD-108', plantId: 'elec1' as PlantId, plantName: '电器一厂', line: '总装一线 ST-05', type: '设备/标定', desc: '3D 结构光相机标定临期预警，点云上传微延迟 47s', owner: '视觉/OT 周航', sla: '剩余 12 min', level: 'warn' as const },
  { id: 'AD-112', plantId: 'elec3' as PlantId, plantName: '电器三厂', line: '内胆总装二线', type: '物料齐套', desc: '高能气泡喷淋臂外协件安全库存低于 2.5h 水位，已触发 SRM 催交', owner: '物控 李敏', sla: 'ASN 在途 28 min 到厂', level: 'warn' as const },
  { id: 'AD-095', plantId: 'gas' as PlantId, plantName: '燃气工厂', line: '燃热合装一线', type: '换型协同', desc: '16L 恒温机型切换电子 SOP 与电枪扭矩配方已完成校验', owner: '工艺 陈立', sla: '已闭环', level: 'ok' as const },
];

export const CAMERA_CATALOG: CameraCatalogItem[] = [
  {
    id: 'cam-5mp-gs',
    brand: '海康机器人 Hikrobot',
    model: 'MV-CH050-10GM',
    type: '2D 面阵全局快门',
    mp: 5.0,
    resolution: '2448 × 2048',
    sensor: 'Sony IMX264 · 3.45μm 全局快门',
    fps: 23.5,
    iface: 'GigE PoE',
    bestFor: ['metal_glare', 'seal_ring', 'high_speed'],
    priceTier: '主力标准型',
    note: '产线螺钉漏打、阀体密封圈在位防错主力机型，全局快门无运动拖影。',
  },
  {
    id: 'cam-12mp-gs',
    brand: '海康机器人 Hikrobot',
    model: 'MV-CH120-10GM',
    type: '2D 面阵全局快门',
    mp: 12.0,
    resolution: '4096 × 3000',
    sensor: 'Sony IMX304 · 3.45μm 全局快门',
    fps: 9.4,
    iface: 'GigE / 10GigE',
    bestFor: ['pcba_solder', 'metal_glare'],
    priceTier: '高精旗舰型',
    note: '适合 300mm+ 视野下兼顾 0.05mm 级细节，如 PCBA 插件与面板丝印检测。',
  },
  {
    id: 'cam-20mp-rs',
    brand: 'Basler',
    model: 'ace 2 a2A5328-15gmPRO',
    type: '2D 高分卷帘/全局',
    mp: 20.0,
    resolution: '5328 × 4608',
    sensor: 'Sony IMX547 · 高动态范围',
    fps: 15.0,
    iface: '5GigE / GigE',
    bestFor: ['pcba_solder', 'seal_ring'],
    priceTier: '高精旗舰型',
    note: '静态停顿工位超高分辨率精细外观、水路件微裂纹与焊点检测。',
  },
  {
    id: 'cam-2mp-hs',
    brand: '大恒图像 Daheng',
    model: 'MER2-230-168U3M',
    type: '2D 面阵全局快门',
    mp: 2.3,
    resolution: '1920 × 1200',
    sensor: 'Sony IMX174 · 5.86μm 大像元',
    fps: 168,
    iface: 'USB3 Vision',
    bestFor: ['high_speed', 'seal_ring'],
    priceTier: '经济型',
    note: '大像元高感光，适合倍速链高速飞拍、火焰形态与喷孔通透检测。',
  },
  {
    id: 'cam-3d-sl',
    brand: '工业三维结构光系列',
    model: 'PRO-S 双目蓝光 3D 相机',
    type: '双目蓝光 3D 相机',
    mp: 5.0,
    resolution: '2560 × 2048 点云',
    sensor: '460nm 窄带蓝光条纹投影 · 抗环境光',
    fps: 1.8,
    iface: '10GigE / GigE',
    bestFor: ['dim_3d', 'metal_glare'],
    priceTier: '高精旗舰型',
    note: '专用于钣金壳体安装孔位置度、平面度与面板段差亚毫米级三维测量。',
  },
  {
    id: 'cam-reader',
    brand: '工业智能读码系列',
    model: 'MV-ID5050M 偏振读码器',
    type: 'AI 智能读码器',
    mp: 5.0,
    resolution: '2592 × 2048',
    sensor: '液态自动对焦 + 多分区偏振光源',
    fps: 45,
    iface: 'GigE PoE + Profinet',
    bestFor: ['metal_glare', 'high_speed', 'pcba_solder'],
    priceTier: '主力标准型',
    note: '拉丝不锈钢激光 DPM 铭牌与 PCB 微型二维码高速防反光读取，直连 PLC。',
  },
];

export const PLANTS: PlantConfig[] = [
  {
    id: 'gas',
    name: '燃气工厂',
    enName: 'GAS APPLIANCE PLANT',
    code: 'PLANT-01',
    category: '燃气灶具 · 燃气热水器',
    coreProducts: '高效直喷嵌入式燃气灶 · 零冷水燃气热水器 · 精锻铜阀体',
    accentHex: '#E5853B',
    twinSummary: '围绕铜阀体精益上料、双通道差压气密测试、火盖同轴视觉防错与在线自动点火热效率测试构建产线数字孪生。',
    twinLayout: 'gas_test',
    mes: {
      unit: '台',
      planToday: 2400,
      actualToday: 1812,
      targetNow: 1800,
      attainmentPct: 100.7,
      oeePct: 95.6,
      fpyPct: 99.7,
      kittingPct: 99.6,
      activeLines: '5 / 5 条主线运行',
      andonOpen: 0,
      ctrlBoardSupply: '由电控车间 JIT 配套脉冲点火器与恒温主控板（齐套 100%）',
      hourlyActual: [295, 308, 302, 298, 306, 303],
      hourlyPlan: [300, 300, 300, 300, 300, 300],
      workOrders: [
        { woNo: 'WO-GAS-1201A', lineName: '灶具总装一线', skuCode: 'JZT-HECB.D', productName: '高效直喷五腔燃气灶 (12T天然气)', planQty: 1100, actualQty: 846, kittingPct: 100, taktSec: 18.5, fpy: '99.8%', status: 'running' },
        { woNo: 'WO-GAS-1201B', lineName: '灶具总装二线', skuCode: 'JZY-TH27B', productName: '嵌入式钢化玻璃灶具 (20Y液化气)', planQty: 700, actualQty: 524, kittingPct: 99.5, taktSec: 20.2, fpy: '99.6%', status: 'running' },
        { woNo: 'WO-GAS-1201C', lineName: '燃热合装一线', skuCode: 'JSQ31-X16G', productName: '16L 磁化恒温零冷水燃气热水器', planQty: 600, actualQty: 442, kittingPct: 99.2, taktSec: 24.0, fpy: '99.7%', status: 'running' },
      ],
    },
    kpis: { onlineNodes: 4280, lciaRacks: 86, visionCams: 42, plcCount: 38 },
    twinZones: [
      { id: 'GZ-1', name: '铜阀体精益上料岛', sub: 'LCIA 重力滑轨 + 气种码绑定', metric: 'FIFO 85%', pos: [-8.4, 0, 0] },
      { id: 'GZ-2', name: '双通道差压气密测试台', sub: '电磁阀精准充压保压检漏', metric: '<0.02 Pa/s', pos: [-2.8, 0, 0] },
      { id: 'GZ-3', name: '燃烧器火盖视觉防错站', sub: '500万同轴视觉检斜火孔', metric: 'FPY 99.88%', pos: [2.8, 0, 0] },
      { id: 'GZ-4', name: '在线自动点火试火工位', sub: '热电偶与火焰离子电流监测', metric: '5.2 kW 达标', pos: [8.4, 0, 0] },
    ],
    lcia: [
      { id: 'LC-G01', name: '炉头分火器双层精益管重力流利架', mechanism: '3° 倾角滚轮流利条满箱自滑至黄金取料位，取空后置入底层仰角滑道无动力回流', pipeSpec: 'Ø28mm 第三代铝合金精益管 + 压铸铝夹头 + 阻尼流利条', sensorTag: '漫反射缺料光电 E3Z-01 (联动 AGV 补货)', cycleGain: '单件取料少走 4.2m · 换箱零停顿', costLevel: '自制投入 ¥1,450', cyclesToday: 1812, status: 'normal' },
      { id: 'LC-G02', name: '燃气阀体旋塞涂脂配重自动复位机构', mechanism: '利用阀体自重压下连杆定位涂脂，取走工件后配重块驱动托盘平滑回弹复位', pipeSpec: '精益管立体框架 + 聚氨酯缓冲器 + 杠杆配重块', sensorTag: '微动行程计数开关 LS-04', cycleGain: '替代气缸零压缩空气消耗 · 节拍省 1.8s', costLevel: '自制投入 ¥980', cyclesToday: 1812, status: 'normal' },
      { id: 'LC-G03', name: '灶具微晶面板护角伴随式精益随行车', mechanism: '与总装线机械挂钩同步伴随装配，到站撞块自动脱钩沿回流斜轨滑回上料端', pipeSpec: '防静电覆塑精益管 + 静音脚轮 + EVA 分隔梳', sensorTag: '回位接近开关 + RFID 标签', cycleGain: '面板搬运磕碰归零 · 省线边搬运 1 人', costLevel: '自制投入 ¥2,100', cyclesToday: 450, status: 'normal' },
    ],
    ehs: [
      { id: 'EH-G01', area: '在线点火试火线 · 天然气减压阀组区', category: '气体/环境', metricLabel: '可燃气体浓度 (CH₄)', metricValue: '0.8 %LEL', limitLabel: '联锁切断阈值 15 %LEL', status: 'safe', cameraOrSensor: '防爆可燃气体探头 GD-104', note: '与防爆排风机组及燃气总管紧急切断电磁阀硬线毫秒级联锁。' },
      { id: 'EH-G02', area: '高压气密检漏测试工位', category: '机械联锁', metricLabel: '安全防护罩电磁门锁', metricValue: '锁紧闭环', limitLabel: '未锁紧禁止充压输出', status: 'safe', cameraOrSensor: '安全门锁 D4NL + 双通道安全继电器', note: '腔体残压泄放归零前安全门保持机械锁死。' },
      { id: 'EH-G03', area: '成品下线封箱与 AGV 接驳道', category: '视觉防区', metricLabel: '人车混行安全距离识别', metricValue: '0 次越界', limitLabel: 'AI 实时轨迹预警', status: 'safe', cameraOrSensor: 'EHS-CAM-G08', note: '地面蓝光警示灯与视觉防撞联动。' },
    ],
    vision: [
      { id: 'VS-G01', station: 'ST-G03 火盖火孔通透度与阀体 O 型圈在位检测', target: '铜合金火盖斜火孔无铸造毛刺堵塞、双道氟橡胶密封圈无漏装切边', cameraModel: 'Hikrobot MV-CH050-10GM', sensorSpec: '5MP · Sony IMX264 全局快门', lensSpec: 'f=16mm 低畸变定焦镜头', lightType: '底部高匀光背光 + 红色环形光分时频闪', interfaceType: 'GigE PoE', fps: 22, exposureUs: 3800, passRate: '99.88%', image: '/evidence/screw-missing.jpg', defectLabel: '阀体密封与紧固位核验', bbox: { x: 45.6, y: 42.5, w: 8.8, h: 13.5 } },
      { id: 'VS-G02', station: 'ST-G05 燃气具气种铭牌 (12T/20Y) 激光码防混流', target: '核对机身铭牌气种与 MES 工单配方一致，严防天然气与液化气喷嘴混装', cameraModel: 'MV-ID5050M 偏振读码器', sensorSpec: '5MP · 内置多区偏振', lensSpec: '液态自动对焦 f=12mm', lightType: '四象限消反光偏振光源', interfaceType: 'GigE PoE', fps: 40, exposureUs: 1500, passRate: '99.99%', image: '/evidence/barcode-scan.jpg', defectLabel: '气种代码 12T 强校验通过', bbox: { x: 46.3, y: 45.6, w: 11.8, h: 8.8 } },
    ],
    control: {
      model: 'Siemens S7-1515-2 PN',
      brand: '西门子自动化',
      protocol: 'Profinet IO + OPC UA 直连 MES',
      ip: '192.168.10.21',
      scanMs: 1.6,
      manifoldModel: 'SMC SY5000 Profinet 总线汇流板电磁阀岛',
      airPressureMpa: 0.64,
      diPoints: [
        { addr: 'I0.0', label: '灶具随行工装板阻挡到位光电', on: true },
        { addr: 'I0.1', label: '进气口内胀封堵夹爪锁紧磁簧', on: true },
        { addr: 'I0.2', label: '总管压缩空气压力正常 (>0.5MPa)', on: true },
        { addr: 'I0.3', label: '双手同步启动防误触按钮', on: false },
        { addr: 'I0.4', label: '甲烷探头安全无报警常闭联锁', on: true },
        { addr: 'I0.5', label: '安全光幕 OSSD 双通道完好', on: true },
      ],
      valves: [
        { id: 'v1', code: 'YV-101', plcDo: 'Q0.0', name: '倍速链工装顶升定位气缸电磁阀', valveType: '两位五通单电控', actuator: 'SMC 薄型四导柱顶升缸 Ø50', fbHome: 'I1.0', fbWork: 'I1.1', energized: true, strokeMs: 135, cyclesWan: 48.2 },
        { id: 'v2', code: 'YV-102', plcDo: 'Q0.1', name: '燃气进气管口内胀快速封堵电磁阀', valveType: '两位五通双电控', actuator: '气密内胀式封堵气缸', fbHome: 'I1.2', fbWork: 'I1.3', energized: true, strokeMs: 92, cyclesWan: 48.2 },
        { id: 'v3', code: 'YV-103', plcDo: 'Q0.2', name: '差压检漏标准腔体充气直动电磁阀', valveType: '两位两通直动式', actuator: '高频直动精密检漏阀', fbHome: '—', fbWork: '压差传感器稳态', energized: false, strokeMs: 28, cyclesWan: 96.5 },
        { id: 'v4', code: 'YV-104', plcDo: 'Q0.3', name: '测试完成消声快速泄压排气电磁阀', valveType: '两位两通直动式', actuator: '快速排气阀回路', fbHome: '表压归零', fbWork: '—', energized: false, strokeMs: 35, cyclesWan: 96.5 },
      ],
    },
  },

  {
    id: 'water',
    name: '净水机工厂',
    enName: 'WATER PURIFIER PLANT',
    code: 'PLANT-02',
    category: 'NSP 净水 · 净热一体机',
    coreProducts: 'NSP 选择性过滤母婴净水机 · 嵌入式净热一体机 · 集成水路板',
    accentHex: '#38BDF8',
    twinSummary: '围绕十万级无尘 NSP 膜自动卷制、集成水路板超声波焊接、1.6MPa 水锤脉冲测试与无菌充氮封口构建数字孪生。',
    twinLayout: 'water_clean',
    mes: {
      unit: '台',
      planToday: 1500,
      actualToday: 1134,
      targetNow: 1125,
      attainmentPct: 100.8,
      oeePct: 96.2,
      fpyPct: 99.8,
      kittingPct: 99.8,
      activeLines: '3 / 3 条洁净产线运行',
      andonOpen: 0,
      ctrlBoardSupply: '由电控车间配套智能 TDS 水质监测与即热厚膜温控板',
      hourlyActual: [188, 192, 190, 186, 191, 187],
      hourlyPlan: [188, 188, 188, 187, 187, 187],
      workOrders: [
        { woNo: 'WO-WTR-1201A', lineName: '净水总装洁净一线', skuCode: 'YCZ-JT95-M6A', productName: '母婴级 NSP 选择性过滤净水机', planQty: 900, actualQty: 685, kittingPct: 100, taktSec: 20.5, fpy: '99.9%', status: 'running' },
        { woNo: 'WO-WTR-1201B', lineName: '嵌饮总装二线', skuCode: 'JSG-X20.i', productName: '玥影嵌入式净热一体机', planQty: 600, actualQty: 449, kittingPct: 99.4, taktSec: 24.5, fpy: '99.7%', status: 'running' },
      ],
    },
    kpis: { onlineNodes: 3650, lciaRacks: 64, visionCams: 36, plcCount: 31 },
    twinZones: [
      { id: 'WZ-1', name: 'NSP 膜无尘自动卷膜岛', sub: '恒张力控制 + 胶线视觉', metric: 'ISO-7 洁净', pos: [-8.4, 0, 0] },
      { id: 'WZ-2', name: '集成水路超声波焊接站', sub: '焊深微米位移曲线监控', metric: '熔深 0.82mm', pos: [-2.8, 0, 0] },
      { id: 'WZ-3', name: '高压水密与水锤脉冲岛', sub: '316L 电磁水阀阵列控制', metric: '1.6 MPa 保压', pos: [2.8, 0, 0] },
      { id: 'WZ-4', name: '无菌氮气吹扫与滤芯合装', sub: 'LCIA 棘轮防混装滑槽', metric: '节拍 20.5 s', pos: [8.4, 0, 0] },
    ],
    lcia: [
      { id: 'LC-W01', name: '多级滤芯按序套配棘轮擒纵分料滑槽', mechanism: '取走第 1 级复合滤芯后，纯机械擒纵叉自动解锁滑出第 2 级 NSP 膜芯，物理杜绝顺序颠倒', pipeSpec: '304 不锈钢洁净精益管 + POM 食品级滚轮', sensorTag: '色标光电核验滤芯色环', cycleGain: '多级滤芯错装率 0 ppm · 省去视觉复检工步', costLevel: '自制投入 ¥1,820', cyclesToday: 1134, status: 'normal' },
      { id: 'LC-W02', name: 'PE 快插水管定长裁切重力集料滑梯', mechanism: '切管机落料沿透明斜槽滑至手边 15cm 扇形分格槽，尾料自动分流至底部回收桶', pipeSpec: '洁净白覆塑精益管 + 亚克力防尘滑槽', sensorTag: '对射光电计数计米', cycleGain: '单次取管动作缩短 35cm · 日省工时 1.4h', costLevel: '自制投入 ¥650', cyclesToday: 4536, status: 'normal' },
    ],
    ehs: [
      { id: 'EH-W01', area: '十万级无尘卷膜洁净室', category: '气体/环境', metricLabel: '室内外微正压差 / 温湿度', metricValue: '+18.4 Pa · 23°C', limitLabel: '正压底线 ≥ +10 Pa', status: 'safe', cameraOrSensor: '微压差变送器 DP-02', note: '涉水卫生安全核心指标，正压波动自动调节 FFU 新风机组。' },
      { id: 'EH-W02', area: '超声波水路焊接隔音房', category: '机械联锁', metricLabel: '舱外作业等效声级', metricValue: '64.2 dB(A)', limitLabel: '内控标准 < 75 dB(A)', status: 'safe', cameraOrSensor: '在线声级计 + 隔音门磁开关', note: '气动隔音门完全闭合到位后方可触发超声波震头。' },
    ],
    vision: [
      { id: 'VS-W01', station: 'ST-W02 集成水路快接双 O 型密封圈在位与切边检测', target: '食品级 EPDM/硅胶双密封圈漏装、翻边、表面毛刺高分检视', cameraModel: 'Basler ace 2 20MP', sensorSpec: '20MP · Sony IMX547', lensSpec: 'f=25mm 远心低畸变镜头', lightType: '白色偏振环形光消水润反光', interfaceType: 'GigE PoE', fps: 15, exposureUs: 4200, passRate: '99.94%', image: '/evidence/screw-missing.jpg', defectLabel: '快接水口双密封圈核验', bbox: { x: 45.6, y: 42.5, w: 8.8, h: 13.5 } },
    ],
    control: {
      model: 'Inovance 汇川 AM600 中型 PLC',
      brand: '汇川技术',
      protocol: 'EtherCAT + OPC UA 上报 MES',
      ip: '192.168.20.15',
      scanMs: 1.0,
      manifoldModel: 'Festo VTUG 紧凑阀岛 + 316L 食品级高压电磁水阀组',
      airPressureMpa: 0.65,
      diPoints: [
        { addr: 'IX0.0', label: '集成水路板封堵治具锁紧到位', on: true },
        { addr: 'IX0.1', label: 'RO 纯水试压泵出口稳压就绪', on: true },
        { addr: 'IX0.2', label: '接水盘微量漏水电极正常 (干态)', on: true },
        { addr: 'IX0.3', label: '无菌氮气吹扫气源压力正常', on: true },
      ],
      valves: [
        { id: 'vw1', code: 'YV-201', plcDo: 'QX0.0', name: '水路快插测试头气动压紧电磁阀', valveType: '两位五通双电控', actuator: 'Festo 增力压紧气缸', fbHome: 'IX1.0', fbWork: 'IX1.1', energized: true, strokeMs: 160, cyclesWan: 31.4 },
        { id: 'vw2', code: 'YV-202', plcDo: 'QX0.1', name: '1.6MPa 水锤脉冲先导电磁水阀', valveType: '两位两通直动式', actuator: '316L 不锈钢隔膜高压水阀', fbHome: '—', fbWork: '水压变送器 1.6MPa', energized: true, strokeMs: 42, cyclesWan: 128.0 },
        { id: 'vw3', code: 'YV-203', plcDo: 'QX0.2', name: '管路残水无菌氮气吹干电磁阀', valveType: '两位两通直动式', actuator: '食品级氮气吹扫支路', fbHome: '—', fbWork: '吹干完成', energized: false, strokeMs: 50, cyclesWan: 31.4 },
      ],
    },
  },

  {
    id: 'elec1',
    name: '电器一厂',
    enName: 'ELECTRICAL PLANT I',
    code: 'PLANT-03',
    category: '吸油烟机主力基地',
    coreProducts: '超薄近吸油烟机 · 欧式顶吸油烟机 · 304 无缝集烟腔冲焊',
    accentHex: '#E8863A',
    twinSummary: '贯通千吨伺服冲压、六轴机器人激光无缝焊、直流变频蜗壳总装及双目蓝光 3D 挂板孔系测量数字孪生。',
    twinLayout: 'hood_press',
    mes: {
      unit: '台',
      planToday: 2800,
      actualToday: 2054,
      targetNow: 2100,
      attainmentPct: 97.8,
      oeePct: 95.1,
      fpyPct: 99.5,
      kittingPct: 99.2,
      activeLines: '6 / 6 条主线运行',
      andonOpen: 1,
      andonSummary: 'ST-05 3D 测量站标定临期提醒，点云上传微延迟',
      ctrlBoardSupply: '由电控车间每 2h 准时配送 FOC 变频驱动板与触控板',
      hourlyActual: [348, 352, 340, 336, 338, 340],
      hourlyPlan: [350, 350, 350, 350, 350, 350],
      workOrders: [
        { woNo: 'WO-2612-0137', lineName: '烟机总装一线', skuCode: 'CXW-258-F3', productName: '新欧式超薄近吸油烟机 F3', planQty: 1200, actualQty: 882, kittingPct: 100, taktSec: 24.6, fpy: '99.6%', status: 'andon_warn', statusNote: 'ST-05 标定临期预警' },
        { woNo: 'WO-2612-0141', lineName: '烟机总装二线', skuCode: 'CXW-258-EMC5A', productName: '云魔方蝶翼环吸油烟机', planQty: 950, actualQty: 704, kittingPct: 99.0, taktSec: 25.2, fpy: '99.5%', status: 'running' },
        { woNo: 'WO-2612-0145', lineName: '冲压激光焊连线', skuCode: 'SUB-CAV-304', productName: '304 不锈钢集烟腔焊接半成品', planQty: 3000, actualQty: 2290, kittingPct: 100, taktSec: 16.8, fpy: '99.8%', status: 'running' },
      ],
    },
    kpis: { onlineNodes: 6840, lciaRacks: 142, visionCams: 68, plcCount: 54 },
    twinZones: [
      { id: 'E1-1', name: '千吨伺服数控冲压岛', sub: 'Siemens S7-1517 · 842 kN', metric: '18 SPM 稳定', pos: [-8.4, 0, 0] },
      { id: 'E1-2', name: '六轴机器人激光智焊站', sub: 'KUKA ×4 · 焊缝跟踪', metric: '3.2 kW 恒功率', pos: [-2.8, 0, 0] },
      { id: 'E1-3', name: '风机蜗壳合装与 LCIA 线边仓', sub: 'CAM-03 螺钉漏打视觉', metric: '节拍 18.6 s', pos: [2.8, 0, 0] },
      { id: 'E1-4', name: '3D 蓝光结构光孔系测量仓', sub: '挂板孔位置度 ±0.3mm', metric: '标定临期预警', pos: [8.4, 0, 0], warn: true },
    ],
    lcia: [
      { id: 'LC-E101', name: '风机蜗壳与叶轮成套配送精益管双层流利架', mechanism: '满载周转箱沿滚轮流利条自滑至手边，取空后轻踩脚踏翻板落入底层自动滑回 AGV 回收侧', pipeSpec: 'Ø28mm 阳极氧化铝精益管 + 重载流利滚轮轨', sensorTag: '满箱/缺料光电对射 + PTL 亮灯标签', cycleGain: '线边占地减少 38% · 转身取料角度降至 15°', costLevel: '自制投入 ¥2,360', cyclesToday: 2054, status: 'normal' },
      { id: 'LC-E102', name: '伺服电枪零重力平衡器精益管顺滑龙门架', mechanism: '双轨精益管滑车悬挂阿特拉斯定扭电枪，打完 3 颗蜗壳螺钉松手自动回滑至待机套筒座', pipeSpec: '双排加强型精益铝管 + 尼龙轴承静音滑车', sensorTag: '枪头归位接近开关 TL-Q5MC', cycleGain: '消除手腕负重 · 严防套筒混拿', costLevel: '自制投入 ¥1,120', cyclesToday: 6162, status: 'normal' },
      { id: 'LC-E103', name: '止逆阀泡棉密封垫重力单件分离器', mechanism: '推拉取料滑舌一次仅分离最底层 1 片密封圈，其余垂直叠放在防静电精益管立柱内', pipeSpec: '防静电黑色精益管 + POM 分离滑块', sensorTag: '光纤取片计数开关', cycleGain: '彻底消除双片粘连多装 · 每台省 1.5s', costLevel: '自制投入 ¥790', cyclesToday: 2054, status: 'adjusting' },
    ],
    ehs: [
      { id: 'EH-E101', area: '集烟腔冲压机械手单元 A 区', category: '视觉防区', metricLabel: '黄黑警戒区 AI 电子围栏', metricValue: '1 条待核实', limitLabel: '滞留 >5s 派发值班官', status: 'attention', cameraOrSensor: 'VC-12 高清防区半球', note: '视觉提醒辅助管理，安全门联锁与光幕独立走安全 PLC 硬线。' },
      { id: 'EH-E102', area: '激光无缝焊接除尘房', category: '气体/环境', metricLabel: '中央焊烟负压风量', metricValue: '4,850 m³/h', limitLabel: '颗粒物 < 1.0 mg/m³', status: 'safe', cameraOrSensor: '管道风速与粉尘变送器 PM-03', note: '负压不足自动限制激光器出光使能。' },
    ],
    vision: [
      { id: 'VS-E101', station: 'ST-03 直流变频风机蜗壳法兰 M4 螺钉漏打视觉检测', target: '304 拉丝不锈钢法兰 3 处 M4 十字螺钉在位、漏装与浮高识别', cameraModel: 'Hikrobot MV-CH050-10GM', sensorSpec: '5MP · Sony IMX264 全局快门', lensSpec: 'f=16mm 定焦 + 消反光偏振片', lightType: '大口径漫射同轴光源抑制金属拉丝眩光', interfaceType: 'GigE PoE', fps: 23, exposureUs: 6000, passRate: '99.76%', image: '/evidence/screw-missing.jpg', defectLabel: '疑似漏装 · #2 中孔', bbox: { x: 45.6, y: 42.5, w: 8.8, h: 13.5 } },
      { id: 'VS-E102', station: 'ST-05 烟机背部挂板安装孔系 A1/A2 3D 结构光测量', target: '挂板孔心位置度 (±0.30mm) 与排烟止逆阀矩形口尺寸三维点云拟合', cameraModel: 'PRO-S 双目蓝光 3D 相机', sensorSpec: '2560×2048 点云配准', lensSpec: '双目工业定焦 · 视野 450×350mm', lightType: '460nm 窄带蓝光投影', interfaceType: '10GigE', fps: 1.8, exposureUs: 12000, passRate: '99.42%', image: '/evidence/hood-3d.jpg', defectLabel: 'A2 孔心 Y 向 +0.42mm 超差样例', bbox: { x: 63.2, y: 71.6, w: 4.5, h: 6.5 } },
    ],
    control: {
      model: 'Siemens S7-1517F-3 PN/DP',
      brand: '西门子自动化',
      protocol: 'Profinet IRT + OPC UA',
      ip: '192.168.30.10',
      scanMs: 1.2,
      manifoldModel: 'Festo MPA-S 模块化总线电磁阀岛 (16 阀位)',
      airPressureMpa: 0.62,
      diPoints: [
        { addr: 'I0.0', label: '集烟腔随行托盘 RFID 到站信号', on: true },
        { addr: 'I0.1', label: '四角基准定位销顶出到位磁簧', on: true },
        { addr: 'I0.2', label: '壳体气动压爪夹紧动位磁簧', on: true },
        { addr: 'I0.3', label: '3D 结构光相机采图就绪 Ready', on: true },
        { addr: 'I0.4', label: 'NG 异常隔离分流道满位光电', on: false },
      ],
      valves: [
        { id: 've1', code: 'YV-301', plcDo: 'Q0.0', name: '倍速链阻挡器顶升定位电磁阀', valveType: '两位五通单电控', actuator: '油压缓冲阻挡气缸', fbHome: 'I2.0', fbWork: 'I2.1', energized: true, strokeMs: 110, cyclesWan: 62.5 },
        { id: 've2', code: 'YV-302', plcDo: 'Q0.1', name: '集烟腔四角同步定中夹紧电磁阀', valveType: '两位五通双电控', actuator: '4×SMC 薄型摆动夹紧缸', fbHome: 'I2.2', fbWork: 'I2.3', energized: true, strokeMs: 148, cyclesWan: 62.5 },
        { id: 've3', code: 'YV-303', plcDo: 'Q0.2', name: '3D 相机窗口防尘风刀吹扫电磁阀', valveType: '两位两通直动式', actuator: '洁净无油干燥气幕风刀', fbHome: '—', fbWork: '流量达标', energized: false, strokeMs: 25, cyclesWan: 15.0 },
        { id: 've4', code: 'YV-304', plcDo: 'Q0.3', name: '疑似异常件横移拨叉分流电磁阀', valveType: '两位五通双电控', actuator: '无杆气缸横移分流道', fbHome: 'I2.4', fbWork: 'I2.5', energized: false, strokeMs: 320, cyclesWan: 4.1 },
      ],
    },
  },

  {
    id: 'elec2',
    name: '电器二厂',
    enName: 'ELECTRICAL PLANT II',
    code: 'PLANT-04',
    category: '集成烹饪中心 · 蒸烤',
    coreProducts: '玥影集成烹饪中心 X系列 · 嵌入式蒸烤一体机 · 瓷膜内胆',
    accentHex: '#F59E0B',
    twinSummary: '围绕瓷膜内胆拼焊、三层隔热门体 LCIA 定中合装、微晶面板光翼匀光检测与 120 工位立体带载老化线构建数字孪生。',
    twinLayout: 'cooking_center',
    mes: {
      unit: '台',
      planToday: 1900,
      actualToday: 1416,
      targetNow: 1425,
      attainmentPct: 99.4,
      oeePct: 94.9,
      fpyPct: 99.5,
      kittingPct: 99.5,
      activeLines: '4 / 4 条主线运行',
      andonOpen: 0,
      ctrlBoardSupply: '由电控车间配套双温双控精准温场板与彩膜触控屏模组',
      hourlyActual: [236, 238, 234, 235, 237, 236],
      hourlyPlan: [238, 238, 238, 237, 237, 237],
      workOrders: [
        { woNo: 'WO-IC-1201A', lineName: '集成烹饪总装一线', skuCode: 'X20.i-YUEYING', productName: '玥影灰集成烹饪中心上排集成机', planQty: 1050, actualQty: 788, kittingPct: 100, taktSec: 26.4, fpy: '99.6%', status: 'running' },
        { woNo: 'WO-IC-1201B', lineName: '蒸烤一体机总装线', skuCode: 'ZK50-X20', productName: '嵌入式温湿双控蒸烤烹饪机', planQty: 850, actualQty: 628, kittingPct: 99.1, taktSec: 27.8, fpy: '99.4%', status: 'running' },
      ],
    },
    kpis: { onlineNodes: 5410, lciaRacks: 118, visionCams: 52, plcCount: 46 },
    twinZones: [
      { id: 'E2-1', name: '纳米瓷膜内胆拼焊岛', sub: '焊缝圆角激光轮廓扫描', metric: 'FPY 99.91%', pos: [-8.4, 0, 0] },
      { id: 'E2-2', name: '三层隔热玻璃门 LCIA 台', sub: '重力杠杆四向同步定中', metric: '对中 ±0.15mm', pos: [-2.8, 0, 0] },
      { id: 'E2-3', name: '玥影光翼面板贴合视觉站', sub: '灯带匀光与缝隙面差检视', metric: '面差 <0.25mm', pos: [2.8, 0, 0] },
      { id: 'E2-4', name: '智能立体带载老化阵列', sub: '蒸汽/烤管功率与温升遥测', metric: '在测 116 台', pos: [8.4, 0, 0] },
    ],
    lcia: [
      { id: 'LC-E201', name: '三层隔热门玻璃重力压发四向自动定中治具', mechanism: '放下外层玥影微晶玻璃瞬间，利用自重压下联动斜楔，四边导轮同步向中心归正 ±0.15mm', pipeSpec: '高刚性方形精益铝管 + POM 防刮导轮', sensorTag: '玻璃到位真空负压确认开关', cycleGain: '门体贴合偏位返工下降 86% · 零伺服电机成本', costLevel: '自制投入 ¥2,680', cyclesToday: 1416, status: 'normal' },
      { id: 'LC-E202', name: '多温区线束精益管扇形顺序联锁拣选架', mechanism: '按 SOP 顺序联动推拉滑门：取走主加热管线束后，机械连杆才自动推开 NTC 温包线束仓门', pipeSpec: '防静电精益管 + 机械顺序联锁滑盖', sensorTag: '光栅取料防呆确认', cycleGain: '复杂线束零漏插、零错序', costLevel: '自制投入 ¥1,540', cyclesToday: 1416, status: 'normal' },
    ],
    ehs: [
      { id: 'EH-E201', area: '整机高压耐压绝缘与高温蒸汽老化区', category: '静电/消防', metricLabel: '测试台保护接地环路阻抗', metricValue: '0.18 Ω', limitLabel: '安全红线 < 1.0 Ω', status: 'safe', cameraOrSensor: '在线接地监测仪 + 顶部红外热像', note: '220°C 高温烤制老化全程红外巡检接线端子温升。' },
    ],
    vision: [
      { id: 'VS-E201', station: 'ST-E204 玥影一字光翼呼吸灯匀光与触控丝印检测', target: '导光条全长亮度均匀性、色温一致性及图标丝印针孔缺损', cameraModel: 'Hikrobot MV-CH120-10GM', sensorSpec: '12MP · Sony IMX304 全局快门', lensSpec: 'f=25mm C口高解析定焦', lightType: '暗箱自发光采图 + 低角度条形光检缝隙', interfaceType: '10GigE', fps: 9, exposureUs: 8500, passRate: '99.85%', image: '/evidence/hood-3d.jpg', defectLabel: '光翼面板贴合度检测', bbox: { x: 57.5, y: 53.8, w: 16, h: 18.5 } },
    ],
    control: {
      model: 'Siemens S7-1516-3 PN/DP',
      brand: '西门子自动化',
      protocol: 'Profinet + Modbus TCP 老化群控',
      ip: '192.168.40.12',
      scanMs: 1.9,
      manifoldModel: 'SMC EX600 总线阀岛 + 多级真空发生器模组',
      airPressureMpa: 0.60,
      diPoints: [
        { addr: 'I0.0', label: '微晶玻璃真空吸盘组负压达标 (-65kPa)', on: true },
        { addr: 'I0.1', label: '恒压贴合滚压气缸下限位磁簧', on: true },
        { addr: 'I0.2', label: '立体老化仓自动供电快插锁紧', on: true },
      ],
      valves: [
        { id: 'vc1', code: 'YV-401', plcDo: 'Q0.0', name: '玻璃吸盘组真空发生供给电磁阀', valveType: '两位两通直动式', actuator: 'SMC 节能自锁真空发生器', fbHome: '常压', fbWork: '负压达标 ON', energized: true, strokeMs: 65, cyclesWan: 29.0 },
        { id: 'vc2', code: 'YV-402', plcDo: 'Q0.1', name: '吸盘微正压破真空软放料电磁阀', valveType: '两位两通直动式', actuator: '破真空缓冲支路', fbHome: '—', fbWork: '脱开确认', energized: false, strokeMs: 30, cyclesWan: 29.0 },
        { id: 'vc3', code: 'YV-403', plcDo: 'Q0.2', name: '面板背胶恒压滚压气缸电磁阀', valveType: '三位五通中封', actuator: '精密低摩擦保压气缸', fbHome: 'I1.4', fbWork: 'I1.5', energized: true, strokeMs: 240, cyclesWan: 29.0 },
      ],
    },
  },

  {
    id: 'elec3',
    name: '电器三厂',
    enName: 'ELECTRICAL PLANT III',
    code: 'PLANT-05',
    category: '高能气泡洗碗机基地',
    coreProducts: '高能气泡嵌入式洗碗机 · 水槽洗碗机 · 全不锈钢一体胆',
    accentHex: '#10B981',
    twinSummary: '聚焦不锈钢内胆折弯激光焊、高能气泡文丘里喷淋臂总装、16 工位在线动态淋水检漏与排水性能孪生。',
    twinLayout: 'dishwasher_loop',
    mes: {
      unit: '台',
      planToday: 1600,
      actualToday: 1168,
      targetNow: 1200,
      attainmentPct: 97.3,
      oeePct: 94.4,
      fpyPct: 99.6,
      kittingPct: 97.5,
      activeLines: '3 / 3 条主线运行',
      andonOpen: 1,
      andonSummary: '喷淋臂外协件线边水位低于 2.5h，SRM 补货车 28min 到厂',
      ctrlBoardSupply: '由电控车间配套 BLDC 水泵变频板与防潮灌封主控板',
      hourlyActual: [198, 202, 196, 190, 191, 191],
      hourlyPlan: [200, 200, 200, 200, 200, 200],
      workOrders: [
        { woNo: 'WO-DW-1201A', lineName: '嵌洗智能总装一线', skuCode: 'JBSD2F-X20', productName: '16套高能气泡嵌入式洗碗机', planQty: 950, actualQty: 692, kittingPct: 96.8, taktSec: 28.0, fpy: '99.6%', status: 'andon_warn', statusNote: '喷淋臂补货在途' },
        { woNo: 'WO-DW-1201B', lineName: '水槽洗碗机总装线', skuCode: 'JBSD2T-Q5W', productName: '新一代水槽果蔬净洗机', planQty: 650, actualQty: 476, kittingPct: 99.5, taktSec: 26.5, fpy: '99.7%', status: 'running' },
      ],
    },
    kpis: { onlineNodes: 4890, lciaRacks: 95, visionCams: 44, plcCount: 42 },
    twinZones: [
      { id: 'E3-1', name: '不锈钢内胆自动折弯激光焊', sub: '焊缝气密与视觉巡检', metric: '节拍 28.0 s', pos: [-8.4, 0, 0] },
      { id: 'E3-2', name: '高能气泡喷淋系统合装岛', sub: '喷孔通透高速视觉核验', metric: '补货在途预警', pos: [-2.8, 0, 0], warn: true },
      { id: 'E3-3', name: '16 工位在线动态淋水测试阵', sub: '气控注水角座阀群控检漏', metric: '16/16 在测', pos: [2.8, 0, 0] },
      { id: 'E3-4', name: '碗篮导轨顺滑阻尼抽拉检', sub: '拉力传感器曲线判级', metric: '8.4 N 顺滑', pos: [8.4, 0, 0] },
    ],
    lcia: [
      { id: 'LC-E301', name: '大型不锈钢碗篮双轨离心阻尼软滑配送架', mechanism: '每隔 60cm 布置离心阻尼滚筒控制大碗篮匀速缓滑到位，杜绝高速撞击变形，空托架底层自动回流', pipeSpec: '双排加强型铝合金精益管 + 离心阻尼滚筒', sensorTag: '首件到位漫反射光电', cycleGain: '大体积碗篮线边零堆地 · 磕碰掉漆归零', costLevel: '自制投入 ¥2,480', cyclesToday: 1168, status: 'normal' },
    ],
    ehs: [
      { id: 'EH-E301', area: '在线带电热淋水检漏环形线', category: '静电/消防', metricLabel: 'A 型剩余电流保护监测 (RCD)', metricValue: '泄漏 < 0.8 mA', limitLabel: '跳闸保护红线 10 mA', status: 'safe', cameraOrSensor: '智能绝缘与剩余电流网关', note: '水电同测高风险工段，全线等电位联结与防滑导水格栅完好。' },
    ],
    vision: [
      { id: 'VS-E301', station: 'ST-E302 高能气泡喷淋臂微孔通透与锁扣弹开检测', target: '空化气泡喷孔无注塑飞边堵塞、中心快拆锁舌旋转完全到位', cameraModel: 'Daheng MER2-230-168U3M', sensorSpec: '2.3MP · 168fps 大像元全局快门', lensSpec: 'f=12mm 工业定焦镜头', lightType: '高亮度频闪背光板 + 顶环光', interfaceType: 'USB3 Vision', fps: 90, exposureUs: 1200, passRate: '99.91%', image: '/evidence/screw-missing.jpg', defectLabel: '喷淋卡扣锁止核验', bbox: { x: 45.6, y: 42.5, w: 8.8, h: 13.5 } },
    ],
    control: {
      model: 'Mitsubishi 三菱 iQ-R / FX5U 群控',
      brand: '三菱电机自动化',
      protocol: 'CC-Link IE Field + OPC UA',
      ip: '192.168.50.18',
      scanMs: 1.4,
      manifoldModel: 'SMC 气动汇流阀岛 + 测试台不锈钢气控注水角座阀组',
      airPressureMpa: 0.63,
      diPoints: [
        { addr: 'X00', label: '进水快接枪气动抱紧到位信号', on: true },
        { addr: 'X01', label: '底盘电容式微量漏水探头 (干态正常)', on: true },
        { addr: 'X02', label: 'BLDC 排水泵出口涡轮流量脉冲', on: true },
      ],
      valves: [
        { id: 'vd1', code: 'YV-501', plcDo: 'Y00', name: '测试台进水快接枪插拔电磁阀', valveType: '两位五通双电控', actuator: '导杆气缸快速对接插头', fbHome: 'X10', fbWork: 'X11', energized: true, strokeMs: 180, cyclesWan: 41.0 },
        { id: 'vd2', code: 'YV-502', plcDo: 'Y01', name: '65°C 定温软水注水气控角座电磁阀', valveType: '两位两通直动式', actuator: 'DN20 316L 气动角座阀', fbHome: '阀关反馈', fbWork: '阀开反馈', energized: true, strokeMs: 85, cyclesWan: 41.0 },
        { id: 'vd3', code: 'YV-503', plcDo: 'Y02', name: '下线前内胆残水负压抽干电磁阀', valveType: '两位两通直动式', actuator: '文丘里负压抽吸排空阀', fbHome: '—', fbWork: '液位归零', energized: false, strokeMs: 60, cyclesWan: 41.0 },
      ],
    },
  },

  {
    id: 'ctrl',
    name: '电控车间',
    enName: 'ELECTRONIC CONTROL WORKSHOP',
    code: 'WORKSHOP-06',
    category: '核心内部配套 · SMT/PCBA',
    coreProducts: 'FOC 变频风机驱动板 · 厨电主控板 · FIKS 智慧彩膜触控模组',
    accentHex: '#60A5FA',
    twinSummary: '作为五大整机工厂的核心上游电控心脏：覆盖全自动锡膏印刷 3D SPI、高速 SMT 贴片、十温区氮气回流焊、3D AOI 与气动针床 FCT 测试孪生。',
    twinLayout: 'smt_pcba',
    mes: {
      unit: '块',
      planToday: 6200,
      actualToday: 4740,
      targetNow: 4650,
      attainmentPct: 101.9,
      oeePct: 97.1,
      fpyPct: 99.6,
      kittingPct: 99.9,
      activeLines: '6 / 6 条高速 SMT/DIP 线满载',
      andonOpen: 0,
      ctrlBoardSupply: '上游核心内部配套：今日已向燃气/净水/电器一二三厂准时齐套发板 4,580 块',
      hourlyActual: [785, 796, 790, 788, 792, 789],
      hourlyPlan: [775, 775, 775, 775, 775, 775],
      workOrders: [
        { woNo: 'WO-PCB-1201A', lineName: 'SMT 高速一线', skuCode: 'PCBA-FOC-V4', productName: '直流变频风机 FOC 驱动总成 (供电器一/二厂)', planQty: 2600, actualQty: 2010, kittingPct: 100, taktSec: 6.8, fpy: '99.7%', status: 'running' },
        { woNo: 'WO-PCB-1201B', lineName: 'SMT 高速二线', skuCode: 'PCBA-GAS-H8', productName: '零冷水恒温与脉冲点火主控板 (供燃气工厂)', planQty: 2000, actualQty: 1520, kittingPct: 100, taktSec: 7.4, fpy: '99.6%', status: 'running' },
        { woNo: 'WO-PCB-1201C', lineName: 'DIP 与灌封三线', skuCode: 'PCBA-DW-P3', productName: '洗碗机/净水防潮灌封电源控制板 (供净水/三厂)', planQty: 1600, actualQty: 1210, kittingPct: 99.8, taktSec: 11.2, fpy: '99.5%', status: 'running' },
      ],
    },
    kpis: { onlineNodes: 3390, lciaRacks: 72, visionCams: 58, plcCount: 34 },
    twinZones: [
      { id: 'CT-1', name: '全自动印刷 3D SPI 与高速贴片', sub: '贴装速度 98,000 CPH', metric: '抛料率 0.03%', pos: [-8.4, 0, 0] },
      { id: 'CT-2', name: '十温区充氮回流焊炉', sub: '残氧 <800ppm · 炉温曲线', metric: '峰值 246.5°C', pos: [-2.8, 0, 0] },
      { id: 'CT-3', name: '3D AOI 焊点爬锡光学检测', sub: '多色穹顶光三维重构', metric: '直通 99.64%', pos: [2.8, 0, 0] },
      { id: 'CT-4', name: '三防漆涂覆与 FCT 气动针床', sub: '自动压合上电跑合测试', metric: '节拍 11.2 s', pos: [8.4, 0, 0] },
    ],
    lcia: [
      { id: 'LC-C01', name: 'SMT 飞达 (Feeder) 预调备料防静电精益管流利车', mechanism: '10⁶Ω 导电精益管配合飞达快插卡槽，上层待上机、下层空料盘重力滑落收集，全程接地导静电', pipeSpec: '防静电黑色导电精益管 + 导电万向轮', sensorTag: 'PTL 亮灯备料防错 + 接地监测', cycleGain: 'SMT 换线停机缩短 42% · 芯片静电损伤 0', costLevel: '自制投入 ¥1,950', cyclesToday: 320, status: 'normal' },
      { id: 'LC-C02', name: 'PCBA 铣刀分板重力无应力滑出收板梭槽', mechanism: '拼板分切后单块 PCBA 沿防静电 POM 倾角滑槽自重滑入周转框 (Magazine)，无需吸嘴取放', pipeSpec: '防静电精益管 + 丝杆调宽导轨', sensorTag: '满框光电计数自动停机提示', cycleGain: '零机械吸取应力保护 MLCC 电容微裂纹', costLevel: '自制投入 ¥1,280', cyclesToday: 4740, status: 'normal' },
    ],
    ehs: [
      { id: 'EH-C01', area: 'SMT / DIP 全车间 ESD 防静电接地在线联网', category: '静电/消防', metricLabel: '工位静电手腕带与台垫合格率', metricValue: '100% (128/128)', limitLabel: '接地阻值 >10MΩ 锁止治具', status: 'safe', cameraOrSensor: 'ESD 实时联网监测终端群', note: '防静电失效超过 3 秒自动切断当前工位 FCT 针床启动使能。' },
      { id: 'EH-C02', area: '选择性波峰焊与 UV 三防漆涂覆线', category: '气体/环境', metricLabel: '管道 TVOC 有机气体浓度', metricValue: '1.2 mg/m³', limitLabel: '内控限值 < 10 mg/m³', status: 'safe', cameraOrSensor: 'PID 光离子 TVOC 变送器', note: '排风负压与 UV 固化灯箱门锁闭环联锁。' },
    ],
    vision: [
      { id: 'VS-C01', station: 'ST-C03 FOC 变频驱动板 IGBT 引脚爬锡与极性 3D AOI', target: '0402 阻容件立碑虚焊、IGBT 功率管焊点三维高度及电容极性', cameraModel: 'Hikrobot MV-CH120-10GM / 20MP AOI', sensorSpec: '12MP/20MP 全局快门 + 相移光栅', lensSpec: '高景深双远心镜头 (0.5×)', lightType: 'RGBW 四色多角度碗状光', interfaceType: '10GigE', fps: 14, exposureUs: 2200, passRate: '99.64%', image: '/evidence/barcode-scan.jpg', defectLabel: 'PCBA 镭雕一物一码与焊点核验', bbox: { x: 46.3, y: 45.6, w: 11.8, h: 8.8 } },
    ],
    control: {
      model: 'Inovance 汇川 H5U 高速小型 PLC',
      brand: '汇川技术',
      protocol: 'EtherCAT + OPC UA 直连 MES',
      ip: '192.168.60.33',
      scanMs: 0.8,
      manifoldModel: 'SMC SY3000 微型高响应电磁阀岛 (FCT 自动测试架)',
      airPressureMpa: 0.55,
      diPoints: [
        { addr: 'X0', label: 'PCBA 载板流入轨道光电开关', on: true },
        { addr: 'X1', label: '测试载具防反放微动确认开关', on: true },
        { addr: 'X2', label: 'FCT 探针压板下压到位磁簧', on: true },
        { addr: 'X3', label: '车间 ESD 防静电合格联锁允许', on: true },
      ],
      valves: [
        { id: 'vp1', code: 'YV-601', plcDo: 'Y0', name: '皮带线挡停器阻挡气缸电磁阀', valveType: '两位五通单电控', actuator: '微型紧凑止动缸 Ø16', fbHome: 'X10', fbWork: 'X11', energized: true, strokeMs: 45, cyclesWan: 84.0 },
        { id: 'vp2', code: 'YV-602', plcDo: 'Y1', name: 'FCT 测试针床双导柱压合电磁阀', valveType: '两位五通双电控', actuator: 'SMC 双轴精密气缸', fbHome: 'X12', fbWork: 'X13', energized: true, strokeMs: 120, cyclesWan: 84.0 },
        { id: 'vp3', code: 'YV-603', plcDo: 'Y2', name: '三防漆选择性喷涂气幕保护电磁阀', valveType: '两位两通直动式', actuator: '精密调压边界气幕阀', fbHome: '—', fbWork: '气压 0.20MPa', energized: false, strokeMs: 12, cyclesWan: 156.0 },
      ],
    },
  },
];

export function getPlant(id?: string): PlantConfig {
  return PLANTS.find((p) => p.id === id) ?? PLANTS[0];
}
