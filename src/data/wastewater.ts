// Adapted from wastewater-scada's WastewaterProcessRail, tankLayout and
// createDemoSnapshot(scenario, 0). Readings are independent example snapshots.
export type StageId = 'intake' | 'process' | 'deep' | 'outfall' | 'chemical' | 'sludge';
export type ScenarioId = 'normal' | 'high-level' | 'ph-abnormal';

interface Reading {
  label: string;
  value: string;
  unit: string;
}

const POINTS = {
  'fm-1.instantFlow': { label: '1# 进水流量', value: '54.00', unit: 'm³/h' },
  'fm-2.instantFlow': { label: '2# 进水流量', value: '49.52', unit: 'm³/h' },
  'tk-collection-1.levelValue': { label: '收集池一液位', value: '1.20', unit: 'm' },
  'tk-collection-2.levelValue': { label: '收集池二液位', value: '1.04', unit: 'm' },
  'tk-fenton.levelValue': { label: '芬顿池液位', value: '2.89', unit: 'm' },
  'tk-ph1.levelValue': { label: 'pH 1 池液位', value: '2.43', unit: 'm' },
  'tk-ph2.levelValue': { label: 'pH 2 池液位', value: '2.41', unit: 'm' },
  'tk-ph3.levelValue': { label: 'pH 3 池液位', value: '2.38', unit: 'm' },
  'tk-coagulation.levelValue': { label: '混凝池液位', value: '2.51', unit: 'm' },
  'tk-flocculation.levelValue': { label: '絮凝池液位', value: '2.57', unit: 'm' },
  'tk-clarifier.levelValue': { label: '沉淀池液位', value: '2.13', unit: 'm' },
  'tk-clarifier.scraperRunning': { label: '沉淀池刮泥机', value: '运行', unit: '' },
  'tk-intermediate.levelValue': { label: '中间池液位', value: '2.74', unit: 'm' },
  'tk-daf.levelValue': { label: '气浮池液位', value: '2.19', unit: 'm' },
  'tk-daf.aerationRunning': { label: '气浮曝气', value: '运行', unit: '' },
  'tk-daf.scraperRunning': { label: '刮沫机', value: '运行', unit: '' },
  'tk-mixing.pH1': { label: '混合池 pH ①', value: '7.15', unit: '' },
  'tk-mixing.pH2': { label: '混合池 pH ②', value: '7.28', unit: '' },
  'tk-drainage.levelValue': { label: '排水池液位', value: '1.79', unit: 'm' },
  'fm-outfall.instantFlow': { label: '排放口流量', value: '52.13', unit: 'm³/h' },
  'tk-outfall.pH': { label: '排放口 pH', value: '7.19', unit: '' },
  'tk-outfall.levelValue': { label: '检测池液位', value: '0.43', unit: 'm' },
  'v-outflow.openingPercent': { label: '排放总阀开度', value: '100', unit: '%' },
  'tk-ph-pac.levelValue': { label: '物化 PAC 桶液位', value: '1.19', unit: 'm' },
  'tk-ph-cacl2.levelValue': { label: '氯化钙桶液位', value: '1.29', unit: 'm' },
  'tk-ph-pam.levelValue': { label: '物化 PAM 桶液位', value: '1.11', unit: 'm' },
  'tk-daf-pac.levelValue': { label: '气浮 PAC 桶液位', value: '1.33', unit: 'm' },
  'tk-daf-pam.levelValue': { label: '气浮 PAM 桶液位', value: '1.27', unit: 'm' },
  'tk-screw-pam.levelValue': { label: '叠螺机 PAM 桶液位', value: '1.19', unit: 'm' },
  'tk-sludge.levelValue': { label: '污泥池液位', value: '1.90', unit: 'm' },
  'p-sludge-out-1.runStatus': { label: '污泥池排泥泵 A', value: '运行', unit: '' },
  'sp-1.runStatus': { label: '叠螺脱水机', value: '运行', unit: '' },
} satisfies Record<string, Reading>;

export type PointId = keyof typeof POINTS;
export const OVERVIEW_POINTS: PointId[] = ['fm-1.instantFlow', 'fm-2.instantFlow', 'fm-outfall.instantFlow', 'tk-outfall.pH'];

export interface WaterStage {
  id: StageId;
  code: string;
  name: string;
  branch: boolean;
  summary: string;
  path: string[];
  detail: string;
  points: PointId[];
  // Original site's horizontal coordinates, in metres.
  target: [number, number, number];
  span: number;
  posterPin: [number, number];
}

export const WATER_STAGES: WaterStage[] = [
  {
    id: 'intake', code: '01', name: '收集提升', branch: false, summary: '双收集池 · 提升泵组',
    path: ['收集池一 / 二', '提升泵组', 'pH 1 调节池'],
    detail: '两座收集池汇集来水，提升泵组将污水送入物化处理首池。',
    points: ['fm-1.instantFlow', 'fm-2.instantFlow', 'tk-collection-1.levelValue', 'tk-collection-2.levelValue'],
    target: [-29, 1, 19], span: 22, posterPin: [23.78, 53.86],
  },
  {
    id: 'process', code: '02', name: '物化处理', branch: false, summary: '芬顿反应 · 混凝沉淀',
    path: ['pH 1', '芬顿池', 'pH 2', '混凝池', '絮凝池', '沉淀池', 'pH 3', '中间池'],
    detail: '前五格池体依次反应，絮凝出水进入沉淀池。上清液经 pH 调节后进入中间池，沉泥送往污泥支线。',
    points: ['tk-fenton.levelValue', 'tk-clarifier.levelValue', 'tk-clarifier.scraperRunning', 'tk-intermediate.levelValue'],
    target: [-13, 1, 0], span: 68, posterPin: [41.72, 40.08],
  },
  {
    id: 'deep', code: '03', name: '深度处理', branch: false, summary: '气浮分离 · 混合调节',
    path: ['中间池泵', '气浮池', '混合池', '排水池'],
    detail: '中间池泵将来水送入气浮池。浮渣汇入污泥池，出水进入混合池，经两路 pH 测点后流向排水池。',
    points: ['tk-daf.levelValue', 'tk-mixing.pH1', 'tk-mixing.pH2', 'tk-drainage.levelValue'],
    target: [17, 1, -15], span: 31, posterPin: [66.48, 33.92],
  },
  {
    id: 'outfall', code: '04', name: '检测排放', branch: false, summary: '流量计量 · 末端采样',
    path: ['排水泵', '排放总阀 / 流量计', '检测池', '采样监测'],
    detail: '排水经总阀和流量计进入末端检测池，采样管连接监测柜。轻量模型的排水路线止于检测池。',
    points: ['fm-outfall.instantFlow', 'tk-outfall.pH', 'tk-outfall.levelValue', 'v-outflow.openingPercent'],
    target: [36, 1, -15], span: 17, posterPin: [81.07, 37.49],
  },
  {
    id: 'chemical', code: 'A', name: '加药支线', branch: true, summary: '药剂储罐 · 计量投加',
    path: ['六组药桶', '计量泵', '物化 / 气浮 / 脱水'],
    detail: '物化段设 PAC、氯化钙和 PAM 三组药桶。气浮段另设 PAC 和 PAM，叠螺机使用独立的 PAM 支路。',
    points: ['tk-ph-pac.levelValue', 'tk-ph-cacl2.levelValue', 'tk-ph-pam.levelValue', 'tk-screw-pam.levelValue'],
    target: [-22.5, 1, -15], span: 32, posterPin: [38.42, 27.05],
  },
  {
    id: 'sludge', code: 'B', name: '污泥支线', branch: true, summary: '排泥汇流 · 叠螺脱水',
    path: ['沉淀池 / 气浮池', '污泥池', '叠螺脱水机', '吨袋收运'],
    detail: '沉淀池排泥与气浮浮渣汇入污泥池。排泥泵向叠螺机供料，脱水泥饼在出料端装入吨袋。',
    points: ['tk-sludge.levelValue', 'p-sludge-out-1.runStatus', 'sp-1.runStatus', 'tk-screw-pam.levelValue'],
    target: [14, 1, 15], span: 32, posterPin: [60.82, 60.49],
  },
];

export interface WaterScenario {
  id: ScenarioId;
  name: string;
  focus: StageId | null;
  changes: Partial<Record<PointId, { value: string; alarm?: string }>>;
}

export const WATER_SCENARIOS: WaterScenario[] = [
  { id: 'normal', name: '正常运行', focus: null, changes: {} },
  {
    id: 'high-level', name: '收集池高液位', focus: 'intake',
    changes: {
      'tk-collection-1.levelValue': { value: '1.85', alarm: '高高液位' },
      'tk-collection-2.levelValue': { value: '1.78', alarm: '高液位' },
    },
  },
  {
    id: 'ph-abnormal', name: 'pH 异常', focus: 'outfall',
    changes: {
      'tk-mixing.pH1': { value: '5.63', alarm: 'pH 偏低' },
      'tk-mixing.pH2': { value: '9.36', alarm: 'pH 偏高' },
      'tk-outfall.pH': { value: '9.75', alarm: 'pH 偏高' },
      'tk-outfall.levelValue': { value: '0.44' },
    },
  },
];

// Source demo amplitudes and phase offsets. The clock drives every sample so
// seeking to the same simulation time restores the same readings.
const VARIATION: Partial<Record<PointId, [number, number]>> = {
  'fm-1.instantFlow': [4, 0], 'fm-2.instantFlow': [3, 5], 'fm-outfall.instantFlow': [2, 3],
  'tk-collection-1.levelValue': [0.12, 2], 'tk-collection-2.levelValue': [0.08, 4],
  'tk-fenton.levelValue': [0.08, 2], 'tk-clarifier.levelValue': [0.05, 1], 'tk-intermediate.levelValue': [0.10, 3],
  'tk-daf.levelValue': [0.08, 2], 'tk-drainage.levelValue': [0.07, 9], 'tk-sludge.levelValue': [0.06, 4],
  'tk-mixing.pH1': [0.08, 2], 'tk-mixing.pH2': [0.06, 4],
  'tk-outfall.pH': [0.04, 1], 'tk-outfall.levelValue': [0.02, 4],
};

export function readPoint(id: PointId, scenario: WaterScenario, seconds = 0) {
  const change = scenario.changes[id];
  let value = change?.value ?? POINTS[id].value;
  const variation = VARIATION[id];
  if (seconds && variation && !change) {
    const [amplitude, phase] = variation;
    const offset = amplitude * (Math.sin((seconds / 4 + phase) / 5) - Math.sin(phase / 5));
    value = (Number(value) + offset).toFixed(2);
  }
  return { ...POINTS[id], value, alarm: change?.alarm };
}

export const equipmentPoints = (id: string) => (Object.keys(POINTS) as PointId[]).filter(key => key.startsWith(id + '.'));
