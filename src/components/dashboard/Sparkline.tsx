import { smoothPath } from './chartUtils';

interface Props {
  values: number[];
  width?: number;
  height?: number;
  color?: string;
  delay?: number;
}

export default function Sparkline({ values, width = 92, height = 34, color = 'var(--accent)', delay = 0 }: Props) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const pts = values.map((v, i) => [
    2 + (i / Math.max(1, values.length - 1)) * (width - 4),
    height - 4 - ((v - min) / span) * (height - 8),
  ] as const);
  const line = smoothPath(pts);
  const last = pts[pts.length - 1];

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="spark" aria-hidden="true">
      <path
        d={line}
        pathLength={1}
        className="chart-line-draw"
        style={{ stroke: color, animationDelay: `${delay}ms` }}
        fill="none"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last[0]} cy={last[1]} r={2.5} style={{ fill: color }} className="spark-dot" />
    </svg>
  );
}
