import type { BeamInput, Mesh, MeshElement, MeshNode } from './types';

/**
 * Build a mesh by placing nodes at:
 *  – beam start and end
 *  – every support position
 *  – every load key point (point load positions, UDL/triangular ends)
 * Then subdivide each span by `elementDivisions` extra points.
 */
export function buildMesh(input: BeamInput): Mesh {
  const { length, E, I, elementDivisions, supports, loads } = input;

  // Collect all key x-positions
  const keySet = new Set<number>();
  keySet.add(0);
  keySet.add(length);

  for (const s of supports) {
    if (s.position >= 0 && s.position <= length) keySet.add(s.position);
  }

  for (const load of loads) {
    if (load.type === 'point_force' || load.type === 'point_moment') {
      if (load.position >= 0 && load.position <= length) keySet.add(load.position);
    } else {
      if (load.start >= 0 && load.start <= length) keySet.add(load.start);
      if (load.end >= 0 && load.end <= length) keySet.add(load.end);
    }
  }

  const keyPositions = Array.from(keySet).sort((a, b) => a - b);

  // Build fine node list by subdividing each span
  const xSet = new Set<number>();
  for (let i = 0; i < keyPositions.length - 1; i++) {
    const x0 = keyPositions[i];
    const x1 = keyPositions[i + 1];
    const n = Math.max(1, elementDivisions);
    for (let k = 0; k <= n; k++) {
      const x = x0 + (k / n) * (x1 - x0);
      xSet.add(parseFloat(x.toFixed(10)));
    }
  }

  const xs = Array.from(xSet).sort((a, b) => a - b);

  const nodes: MeshNode[] = xs.map((x, i) => ({ id: i, x }));

  const elements: MeshElement[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const len = nodes[i + 1].x - nodes[i].x;
    elements.push({ id: i, nodeI: i, nodeJ: i + 1, length: len, E, I });
  }

  return { nodes, elements };
}
