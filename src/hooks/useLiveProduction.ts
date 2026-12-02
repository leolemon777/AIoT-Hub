import { useEffect, useState } from 'react';
import type { PlantConfig } from '../data/plants';

const TICK_MS = 2000;

/**
 * Simulates real-time MES output: every tick each plant may complete units at
 * its planned hourly rate (in real time, not sped up), so numbers creep up the
 * way a live line would. Values reset on reload and never exceed the day plan.
 */
export function useLiveProduction(plants: PlantConfig[]): Record<string, number> {
  const [actual, setActual] = useState<Record<string, number>>(() =>
    Object.fromEntries(plants.map((p) => [p.id, p.mes.actualToday])),
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setActual((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const p of plants) {
          const hourly = p.mes.hourlyPlan.reduce((s, v) => s + v, 0) / p.mes.hourlyPlan.length;
          const expected = (hourly * TICK_MS) / 3_600_000;
          const units = Math.floor(expected) + (Math.random() < expected % 1 ? 1 : 0);
          if (units > 0 && prev[p.id] < p.mes.planToday) {
            next[p.id] = Math.min(p.mes.planToday, prev[p.id] + units);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [plants]);

  return actual;
}
