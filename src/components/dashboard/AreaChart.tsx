import { useId, useRef, useState, type PointerEvent } from 'react';
import { useElementWidth } from '../../hooks/useElementWidth';
import { smoothPath } from './chartUtils';

interface Props {
  labels: string[];
  actual: number[];
  plan: number[];
  unit: string;
  height?: number;
}

const PAD_L = 6;
const PAD_R = 44; // room for the y-axis labels on the right
const PAD_T = 14;
const TIP_H = 46; // band reserved at the top for the floating readout
const PAD_B = 26;

export default function AreaChart({ labels, actual, plan, unit, height = 176 }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const width = useElementWidth(wrapRef);
  const [hover, setHover] = useState<number | null>(null);
  const gradId = useId().replace(/:/g, '');

  const n = actual.length;
  const all = [...actual, ...plan];
  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = Math.max(1, max - min);
  // Leave headroom above the line so the readout band never covers it.
  const lo = Math.floor((min - span * 0.6) / 10) * 10;
  const hi = Math.ceil((max + span * 1.3) / 10) * 10;
  const innerW = Math.max(1, width - PAD_L - PAD_R);
  const innerH = height - PAD_T - PAD_B;

  const x = (i: number) => PAD_L + (i / Math.max(1, n - 1)) * innerW;
  const y = (v: number) => PAD_T + (1 - (v - lo) / (hi - lo)) * innerH;

  const actualPts = actual.map((v, i) => [x(i), y(v)] as const);
  const planPts = plan.map((v, i) => [x(i), y(v)] as const);
  const line = smoothPath(actualPts);
  const area = `${line} L ${x(n - 1)} ${PAD_T + innerH} L ${x(0)} ${PAD_T + innerH} Z`;
  const planLine = smoothPath(planPts);
  // Ticks stay below the readout band at the top of the chart.
  const tickTop = Math.round((lo + (hi - lo) * 0.62) / 10) * 10;
  const ticks = [lo, Math.round((lo + tickTop) / 20) * 10, tickTop];

  const focus = hover ?? n - 1;
  const fx = x(focus);
  const fy = y(actual[focus]);

  const onMove = (e: PointerEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rel = (e.clientX - rect.left) / rect.width;
    setHover(Math.max(0, Math.min(n - 1, Math.round(rel * (n - 1)))));
  };

  const tipLeft = Math.min(Math.max(fx, 70), width - PAD_R - 70);

  return (
    <div ref={wrapRef} className="area-chart num">
      {width > 0 && (
        <>
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
              </linearGradient>
            </defs>

            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD_L} x2={PAD_L + innerW} y1={y(t)} y2={y(t)} className="chart-grid" />
                <text x={width - 2} y={y(t) + 4} textAnchor="end" className="chart-axis">
                  {t.toLocaleString()}
                </text>
              </g>
            ))}

            <path d={area} fill={`url(#${gradId})`} className="chart-area-fade" />
            <path d={planLine} fill="none" className="chart-plan" />
            <path
              d={line}
              pathLength={1}
              fill="none"
              className="chart-line chart-line-draw"
              style={{ animationDelay: '250ms' }}
            />

            <line x1={fx} x2={fx} y1={TIP_H} y2={PAD_T + innerH} className="chart-cursor" />
            {hover === null && <circle cx={fx} cy={fy} r={10} className="chart-pulse" />}
            <circle cx={fx} cy={fy} r={4.5} className="chart-dot" />

            {labels.map((l, i) => (
              <text
                key={l}
                x={x(i)}
                y={height - 6}
                textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}
                className={`chart-axis ${i === focus ? 'chart-axis-on' : ''}`}
              >
                {l}
              </text>
            ))}

            <rect
              x={PAD_L}
              y={0}
              width={innerW}
              height={height}
              fill="transparent"
              onPointerMove={onMove}
              onPointerLeave={() => setHover(null)}
            />
          </svg>

          <div className="chart-tip" style={{ left: tipLeft }}>
            <span className="chart-tip-time">{labels[focus]}</span>
            <span className="chart-tip-val">
              {actual[focus].toLocaleString()} <small>{unit}</small>
            </span>
            <span className="chart-tip-plan">计划 {plan[focus].toLocaleString()}</span>
          </div>
        </>
      )}
    </div>
  );
}
