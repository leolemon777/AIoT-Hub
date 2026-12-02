import type { CSSProperties } from 'react';

export interface RingSpec {
  key: string;
  value: number; // 0–100
  color: string; // any CSS color, including var(--x)
}

interface Props {
  rings: RingSpec[];
  size?: number;
  stroke?: number;
  gap?: number;
}

/** Concentric progress rings in the spirit of Apple Activity, drawn in on mount. */
export default function ActivityRings({ rings, size = 168, stroke = 15, gap = 4 }: Props) {
  const center = size / 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="rings"
      role="img"
      aria-label={rings.map((r) => `${r.key} ${r.value.toFixed(1)}%`).join('，')}
    >
      <g transform={`rotate(-90 ${center} ${center})`}>
        {rings.map((ring, i) => {
          const r = center - stroke / 2 - i * (stroke + gap);
          const circ = 2 * Math.PI * r;
          const pct = Math.max(0, Math.min(100, ring.value));
          const offset = circ * (1 - pct / 100);
          const arcStyle = {
            stroke: ring.color,
            strokeDasharray: circ,
            strokeDashoffset: offset,
            '--circ': `${circ}px`,
            animationDelay: `${180 + i * 140}ms`,
          } as CSSProperties;

          return (
            <g key={ring.key}>
              <circle
                cx={center}
                cy={center}
                r={r}
                fill="none"
                strokeWidth={stroke}
                className="rings-track"
                style={{ stroke: ring.color }}
              />
              <circle
                cx={center}
                cy={center}
                r={r}
                fill="none"
                strokeWidth={stroke}
                strokeLinecap="round"
                className="rings-arc"
                style={arcStyle}
              />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
