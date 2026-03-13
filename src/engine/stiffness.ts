import type { MeshElement, Mesh } from './types';

/**
 * 4×4 local stiffness matrix for an Euler-Bernoulli beam element.
 * DOF order: [v_i, θ_i, v_j, θ_j]
 */
export function elementStiffness(el: MeshElement): number[][] {
  const { E, I, length: l } = el;
  const a = E * I / (l * l * l);
  return [
    [ 12*a,    6*l*a,  -12*a,   6*l*a ],
    [  6*l*a,  4*l*l*a, -6*l*a,  2*l*l*a ],
    [-12*a,   -6*l*a,   12*a,  -6*l*a ],
    [  6*l*a,  2*l*l*a, -6*l*a,  4*l*l*a ],
  ];
}

/**
 * Assemble the global stiffness matrix (size 2n × 2n, n = number of nodes).
 */
export function assembleGlobalStiffness(mesh: Mesh): number[][] {
  const n = mesh.nodes.length;
  const size = 2 * n;
  const K: number[][] = Array.from({ length: size }, () => new Array(size).fill(0));

  for (const el of mesh.elements) {
    const k = elementStiffness(el);
    // Global DOF indices: nodeI → [2i, 2i+1], nodeJ → [2j, 2j+1]
    const dofs = [2 * el.nodeI, 2 * el.nodeI + 1, 2 * el.nodeJ, 2 * el.nodeJ + 1];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        K[dofs[r]][dofs[c]] += k[r][c];
      }
    }
  }

  return K;
}
