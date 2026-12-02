import { FACTORIES } from './factories';

// 制造业供应链物流中心结构化数据（入厂物流 SRM / 厂内物流 AGV&电控内配 / 仓储与出厂发运 WMS&TMS）

export interface InboundDelivery {
  asnNo: string;
  supplier: string;
  material: string;
  targetPlant: string;
  dock: string;
  eta: string;
  qty: string;
  status: 'unloading' | 'in_transit' | 'completed' | 'delayed';
}

export interface InternalTransfer {
  taskId: string;
  route: string;
  cargo: string;
  carrier: string;
  cadence: string;
  progressPct: number;
  status: 'running' | 'queued' | 'done';
}

export interface WarehouseZone {
  id: string;
  name: string;
  category: string;
  occupancyPct: number;
  palletsIn: number;
  palletsTotal: number;
  todayInbound: number;
  todayOutbound: number;
}

export interface OutboundWave {
  waveNo: string;
  destination: string;
  products: string;
  units: number;
  dock: string;
  vehicle: string;
  status: 'loading' | 'dispatched' | 'scheduled';
}

export const LOGISTICS_SUMMARY = {
  inboundOnTimePct: 99.1,
  inboundTodayCount: 46,
  agvOnline: 42,
  agvTotal: 44,
  internalTasksToday: 318,
  wmsOccupancyPct: 74,
  outboundTodayUnits: 6840,
  outboundOnTimePct: 99.4,
};

export const INBOUND_DELIVERIES: InboundDelivery[] = [
  {
    asnNo: 'ASN-261201-01',
    supplier: '宁波精锻阀业',
    material: '嵌入式燃气灶精锻铜阀体总成',
    targetPlant: FACTORIES.gas.name,
    dock: '1号月台',
    eta: '已靠台卸货',
    qty: '2,400 套',
    status: 'unloading',
  },
  {
    asnNo: 'ASN-261201-02',
    supplier: '华东微晶玻璃科技',
    material: '油烟机钢化玻璃导烟板',
    targetPlant: FACTORIES.elec3.name,
    dock: '4号月台',
    eta: '已入线边仓',
    qty: '1,200 片',
    status: 'completed',
  },
  {
    asnNo: 'ASN-261201-03',
    supplier: '慈溪精密注塑件厂',
    material: '高能气泡洗碗机文丘里喷淋臂',
    targetPlant: FACTORIES.elec2.name,
    dock: '5号月台',
    eta: '预计 28 分钟到厂',
    qty: '1,800 套',
    status: 'delayed',
  },
  {
    asnNo: 'ASN-261201-04',
    supplier: '宝钢不锈钢加工中心',
    material: '304 拉丝不锈钢卷料 (0.8mm)',
    targetPlant: FACTORIES.elec1.name,
    dock: '2号月台',
    eta: '在途 · 预计 14:30',
    qty: '18.5 吨',
    status: 'in_transit',
  },
  {
    asnNo: 'ASN-261201-05',
    supplier: '食品级膜材供应链',
    material: 'NSP 选择性过滤复合膜卷',
    targetPlant: FACTORIES.water.name,
    dock: '洁净收货口',
    eta: '已入洁净仓',
    qty: '1,600 支',
    status: 'completed',
  },
];

export const INTERNAL_TRANSFERS: InternalTransfer[] = [
  {
    taskId: 'AGV-1042',
    route: '电控车间 PCBA 仓 → 电器一厂 总装一线',
    cargo: 'FOC 变频风机驱动板 (60 块/笼)',
    carrier: '潜伏式 AGV-08',
    cadence: '每 2h 看板拉动',
    progressPct: 78,
    status: 'running',
  },
  {
    taskId: 'AGV-1045',
    route: '电控车间 PCBA 仓 → 燃气工厂 灶具一线',
    cargo: '燃气灶脉冲点火器与点火主控板 (80 块/笼)',
    carrier: '潜伏式 AGV-14',
    cadence: '每 2h 看板拉动',
    progressPct: 100,
    status: 'done',
  },
  {
    taskId: 'AGV-1049',
    route: '线边超市 → 净水工厂 洁净一线',
    cargo: '集成水路板与食品级快接件',
    carrier: '洁净室 AMR-03',
    cadence: '缺料光电自动触发',
    progressPct: 45,
    status: 'running',
  },
  {
    taskId: 'TRN-0218',
    route: '电器一厂 冲焊区 → 总装二线 LCIA 流利架',
    cargo: '304 集烟腔焊接半成品',
    carrier: '厂内水蜘蛛牵引车 #2',
    cadence: '30 min 定时巡回',
    progressPct: 100,
    status: 'done',
  },
  {
    taskId: 'AGV-1053',
    route: '各总装线空箱回流道 → 中央周转箱清洗区',
    cargo: 'LCIA 回收空周转箱 (24 只)',
    carrier: '回流 AGV-21',
    cadence: '满堆垛自动呼叫',
    progressPct: 15,
    status: 'queued',
  },
];

export const WAREHOUSE_ZONES: WarehouseZone[] = [
  {
    id: 'WMS-A',
    name: '一号高架立体库（烟灶主成品）',
    category: '成品自动立库',
    occupancyPct: 76,
    palletsIn: 4560,
    palletsTotal: 6000,
    todayInbound: 3420,
    todayOutbound: 3180,
  },
  {
    id: 'WMS-B',
    name: '二号高架立体库（嵌洗/蒸烤/净水）',
    category: '成品自动立库',
    occupancyPct: 71,
    palletsIn: 2840,
    palletsTotal: 4000,
    todayInbound: 2650,
    todayOutbound: 2490,
  },
  {
    id: 'WMS-C',
    name: '原材料与外协件中心超市仓',
    category: 'VMI / JIT 备料仓',
    occupancyPct: 68,
    palletsIn: 1700,
    palletsTotal: 2500,
    todayInbound: 1850,
    todayOutbound: 1920,
  },
  {
    id: 'WMS-D',
    name: '电控恒温恒湿防静电电子仓',
    category: 'ESD 电子料仓',
    occupancyPct: 81,
    palletsIn: 972,
    palletsTotal: 1200,
    todayInbound: 4740,
    todayOutbound: 4580,
  },
];

export const OUTBOUND_WAVES: OutboundWave[] = [
  {
    waveNo: 'WV-1201-01',
    destination: '华东区域中心仓（杭州/上海）',
    products: '烟机 F3 · 蒸烤微一体机 · 净水机',
    units: 2180,
    dock: '发运 A1–A3 口',
    vehicle: '9.6m 厢式干线 × 4 车',
    status: 'dispatched',
  },
  {
    waveNo: 'WV-1201-02',
    destination: '华北区域中心仓（北京/天津）',
    products: '燃气灶具 · 洗碗机',
    units: 1860,
    dock: '发运 A5–A6 口',
    vehicle: '13.5m 干线挂车 × 3 车',
    status: 'loading',
  },
  {
    waveNo: 'WV-1201-03',
    destination: '华南区域中心仓（广州/深圳）',
    products: '超薄近吸油烟机 · 水槽洗碗机',
    units: 1640,
    dock: '发运 B2–B3 口',
    vehicle: '13.5m 干线挂车 × 3 车',
    status: 'loading',
  },
  {
    waveNo: 'WV-1201-04',
    destination: '西南区域中心仓（成都/重庆）',
    products: '全品类混装补货波次',
    units: 1160,
    dock: '发运 B5 口',
    vehicle: '计划 16:00 靠台',
    status: 'scheduled',
  },
];
