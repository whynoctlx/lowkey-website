/** The displacement map (RGBA, `n`×`n`) that bulges a square image towards a sphere, by `amount` (0 flat … 1 a full
 *  ball): an SVG `feDisplacementMap` at
 *  `scale` (in the image's own units, `primitiveUnits="objectBoundingBox"`) takes each point at radius r (0 centre, 1
 *  edge) from r' = asin(r) / (π/2), the texture laid by arc length over a ball, so the middle swells and the rim
 *  crowds; outside the circle nothing moves. Red is x, green is y, 128 is still. */
export function fisheye(n: number, scale: number, amount = 1): Uint8ClampedArray {
  const px = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = ((x + 0.5) / n) * 2 - 1;
      const v = ((y + 0.5) / n) * 2 - 1;
      const r = Math.hypot(u, v);
      const k = r > 0 && r < 1 ? (amount * (Math.asin(r) / (Math.PI / 2) - r)) / r : 0;
      const i = (y * n + x) * 4;
      // An offset of k·u in -1…1 units is k·u/2 of the image; the map holds it as a share of `scale` round 0.5.
      px[i] = 255 * (0.5 + (k * u) / 2 / scale);
      px[i + 1] = 255 * (0.5 + (k * v) / 2 / scale);
      px[i + 2] = 128;
      px[i + 3] = 255;
    }
  return px;
}
