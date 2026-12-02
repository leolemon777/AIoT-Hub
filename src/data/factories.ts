export const FACTORIES = {
  elec1: { name: '电器一厂', category: '油烟机' },
  elec2: { name: '电器二厂', category: '洗碗机' },
  elec3: { name: '电器三厂', category: '油烟机' },
  gas: { name: '燃气工厂', category: '蒸烤微灶具' },
  water: { name: '净水工厂', category: '净水机' },
} as const;

export type FactoryId = keyof typeof FACTORIES;
