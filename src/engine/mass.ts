import type { MeshElement, Mesh } from './types';

/**
 * 4×4 consistent mass matrix for an Euler-Bernoulli beam element.
 * DOF order: [v_i, θ_i, v_j, θ_j]
 * Reference: Cook et al., Concepts and Applications of Finite Element Analysis
 */
export function elementMassMatrix(el: MeshElement, rho: number, area: number): number[][] {
  const L = el.length;
  const c = rho * area * L / 420;
  return [
    [ 156*c,    22*L*c,   54*c,   -13*L*c ],
    [  22*L*c,   4*L*L*c, 13*L*c,  -3*L*L*c ],
    [  54*c,    13*L*c,  156*c,   -22*L*c ],
    [ -13*L*c,  -3*L*L*c, -22*L*c,   4*L*L*c ],
  ];
}

/**
 * Assemble the global consistent mass matrix (size 2n × 2n, n = number of nodes).
 * Uses identical DOF mapping as assembleGlobalStiffness.
 */
export function assembleGlobalMass(mesh: Mesh, rho: number, area: number): number[][] {
  const n = mesh.nodes.length;
  const size = 2 * n;
  const M: number[][] = Array.from({ length: size }, () => new Array(size).fill(0));

  for (const el of mesh.elements) {
    const m = elementMassMatrix(el, rho, area);
    const dofs = [2 * el.nodeI, 2 * el.nodeI + 1, 2 * el.nodeJ, 2 * el.nodeJ + 1];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        M[dofs[r]][dofs[c]] += m[r][c];
      }
    }
  }

  return M;
}
