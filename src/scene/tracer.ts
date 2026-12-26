/**
 * Signed-distance shapes → contour loops (marching squares).
 * This is the "melt, trace, extrude" step from the guide: the outline is drawn as
 * code, then traced into closed loops ready for THREE.Shape.
 */
export type Pt = [number, number];

// Corner index: 0 = bottom-left, 1 = bottom-right, 2 = top-right, 3 = top-left.
// Edge index:   0 = bottom,      1 = right,        2 = top,         3 = left.
const EDGE_ENDS: ReadonlyArray<[number, number]> = [[0, 1], [1, 2], [3, 2], [0, 3]];
const CORNER_EDGES: ReadonlyArray<[number, number]> = [[0, 3], [0, 1], [1, 2], [2, 3]];

export function traceContours(
  f: (x: number, y: number) => number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  cell: number,
): Pt[][] {
  const nx = Math.ceil((x1 - x0) / cell) + 1;
  const ny = Math.ceil((y1 - y0) / cell) + 1;
  const field = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) field[j * nx + i] = f(x0 + i * cell, y0 + j * cell);
  }
  const at = (i: number, j: number): number => field[j * nx + i];

  const pos = new Map<string, Pt>();
  const adj = new Map<string, string[]>();
  const link = (a: string, b: string): void => {
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a)!.push(b);
    adj.get(b)!.push(a);
  };

  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const corners: Array<[number, number]> = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      const vals = corners.map(([a, b]) => at(a, b));
      const inside = vals.map((v) => v < 0);
      const crossing = EDGE_ENDS.map(([p, q]) => inside[p] !== inside[q]);

      const edgeKey = (e: number): string => {
        const [p, q] = EDGE_ENDS[e];
        const [ai, aj] = corners[p];
        const [bi, bj] = corners[q];
        const va = vals[p];
        const vb = vals[q];
        const t = va / (va - vb);
        pos.set(
          keyOf(ai, aj, bi, bj),
          [x0 + (ai + (bi - ai) * t) * cell, y0 + (aj + (bj - aj) * t) * cell],
        );
        return keyOf(ai, aj, bi, bj);
      };

      const cross = [0, 1, 2, 3].filter((e) => crossing[e]);
      const pairs: Array<[number, number]> = [];
      if (cross.length === 2) {
        pairs.push([cross[0], cross[1]]);
      } else if (cross.length === 4) {
        // Saddle: cut off every corner that disagrees with the cell centre.
        const centreInside = vals.reduce((s, v) => s + v, 0) < 0;
        for (let c = 0; c < 4; c++) {
          if (inside[c] !== centreInside) pairs.push(CORNER_EDGES[c] as [number, number]);
        }
      }
      for (const [e1, e2] of pairs) link(edgeKey(e1), edgeKey(e2));
    }
  }

  const visited = new Set<string>();
  const loops: Pt[][] = [];
  for (const start of adj.keys()) {
    if (visited.has(start)) continue;
    const loop: Pt[] = [];
    let cur: string | undefined = start;
    while (cur !== undefined && !visited.has(cur)) {
      visited.add(cur);
      const p = pos.get(cur);
      if (p) loop.push(p);
      cur = (adj.get(cur) ?? []).find((n) => !visited.has(n));
    }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}

function keyOf(ai: number, aj: number, bi: number, bj: number): string {
  const a = `${ai},${aj}`;
  const b = `${bi},${bj}`;
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}
