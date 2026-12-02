export type Pt = readonly [number, number];

/** Smooth cubic path through points using horizontal-midpoint control handles. */
export function smoothPath(pts: readonly Pt[]): string {
  return pts
    .map((p, i) => {
      if (i === 0) return `M ${p[0]} ${p[1]}`;
      const prev = pts[i - 1];
      const cx = (prev[0] + p[0]) / 2;
      return `C ${cx} ${prev[1]}, ${cx} ${p[1]}, ${p[0]} ${p[1]}`;
    })
    .join(' ');
}
