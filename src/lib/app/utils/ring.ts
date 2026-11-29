/** The visualizer's ring of `n` bars (bar 0 at the top, clockwise) from the spectrum's bands, low … high (`beat.rs`): mirrored left and
 *  right, the highs at the top, the bass at the bottom, each bar eased between its two nearest bands (a smooth
 *  spectrum, no steps), with a slight fixed ripple so neighbours differ. */
export function ring(levels: number[], n: number): number[] {
  const last = levels.length - 1;
  return Array.from({ length: n }, (_, i) => {
    const m = Math.min(i, n - i); // the same for a bar and its mirror
    const p = (1 - m / (n / 2)) * last;
    const a = Math.floor(p), f = (1 - Math.cos(Math.PI * (p - a))) / 2;
    const v = (levels[a] ?? 0) * (1 - f) + (levels[Math.min(a + 1, last)] ?? 0) * f;
    return v * (0.9 + 0.1 * Math.abs(Math.sin(m * 2.4)));
  });
}

/** A smooth closed outline through `radii` (each at its angle, clockwise from the top, as the ring's points), in an
 *  SVG path: a Catmull-Rom spline as cubic Béziers, so it runs round with no corner at any point. */
export function wavePath(radii: number[]): string {
  const n = radii.length;
  const p = radii.map((r, i) => {
    const a = (2 * Math.PI * i) / n;
    return [r * Math.sin(a), -r * Math.cos(a)];
  });
  const at = (i: number) => p[(i + n) % n];
  const f = (v: number) => (Math.abs(v) < 5e-5 ? 0 : v).toFixed(4); // no "-0.0000"
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d + "Z";
}
