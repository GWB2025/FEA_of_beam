import type { BeamInput, Mesh, Load, UDL, TriangularLoad } from './types';

/**
 * Assemble the global load vector, including:
 *  – concentrated nodal forces / moments applied directly at nodes
 *  – equivalent nodal loads from distributed loads (UDL, triangular)
 *
 * Sign convention: positive force = upward, positive moment = anticlockwise.
 */
export function assembleLoadVector(mesh: Mesh, input: BeamInput): number[] {
  const n = mesh.nodes.length;
  const F = new Array(2 * n).fill(0);

  const nodePosition = mesh.nodes.map(nd => nd.x);

  for (const load of input.loads) {
    if (load.type === 'point_force') {
      const nodeIdx = findNodeIndex(nodePosition, load.position);
      if (nodeIdx !== -1) {
        F[2 * nodeIdx] += load.magnitude;
      }
    } else if (load.type === 'point_moment') {
      const nodeIdx = findNodeIndex(nodePosition, load.position);
      if (nodeIdx !== -1) {
        F[2 * nodeIdx + 1] += load.magnitude;
      }
    } else if (load.type === 'udl') {
      addUDLLoads(F, mesh, load);
    } else if (load.type === 'triangular') {
      addTriangularLoads(F, mesh, load);
    }
  }

  return F;
}

function findNodeIndex(positions: number[], x: number): number {
  return positions.findIndex(p => Math.abs(p - x) < 1e-9);
}

/**
 * Fixed-end reactions for a UDL of intensity w (N/m) over a full element of length l:
 *   FEF = w*l/2 (shear each end), w*l²/12 (moment, opposing signs)
 *
 * For a partial UDL spanning multiple elements, we split by element overlap.
 */
function addUDLLoads(F: number[], mesh: Mesh, load: UDL): void {
  for (const el of mesh.elements) {
    const xi = mesh.nodes[el.nodeI].x;
    const xj = mesh.nodes[el.nodeJ].x;
    const os = Math.max(xi, load.start);
    const oe = Math.min(xj, load.end);
    if (oe <= os) continue;

    // Local coordinates within the element
    const a = os - xi;  // start of load in local coords
    const b = oe - xi;  // end of load in local coords
    const l = el.length;
    const w = load.magnitude;

    // Equivalent nodal loads for uniform load w from a to b
    const [fI_v, fI_t, fJ_v, fJ_t] = udlEquivNodal(w, a, b, l);

    const dofs = [2 * el.nodeI, 2 * el.nodeI + 1, 2 * el.nodeJ, 2 * el.nodeJ + 1];
    F[dofs[0]] += fI_v;
    F[dofs[1]] += fI_t;
    F[dofs[2]] += fJ_v;
    F[dofs[3]] += fJ_t;
  }
}

/**
 * Equivalent nodal loads for a uniform load w acting on [a, b] within element of length l.
 * Uses exact integration of w * Ni(x) over [a,b].
 * Returns [FvI, FtI, FvJ, FtJ]
 */
function udlEquivNodal(w: number, a: number, b: number, l: number): [number, number, number, number] {
  // Shape functions (Hermite):
  // N1 = 1 - 3ξ² + 2ξ³
  // N2 = l*(ξ - 2ξ² + ξ³)
  // N3 = 3ξ² - 2ξ³
  // N4 = l*(-ξ² + ξ³)
  // where ξ = x/l

  const intN = (fn: (x: number) => number, lo: number, hi: number) =>
    gaussIntegrate5(fn, lo, hi);

  const N1 = (x: number) => { const t = x / l; return 1 - 3*t*t + 2*t*t*t; };
  const N2 = (x: number) => { const t = x / l; return x * (1 - t) * (1 - t); };
  const N3 = (x: number) => { const t = x / l; return 3*t*t - 2*t*t*t; };
  const N4 = (x: number) => { const t = x / l; return x * x / l * (t - 1); };

  return [
    w * intN(N1, a, b),
    w * intN(N2, a, b),
    w * intN(N3, a, b),
    w * intN(N4, a, b),
  ];
}

function addTriangularLoads(F: number[], mesh: Mesh, load: TriangularLoad): void {
  for (const el of mesh.elements) {
    const xi = mesh.nodes[el.nodeI].x;
    const xj = mesh.nodes[el.nodeJ].x;
    const os = Math.max(xi, load.start);
    const oe = Math.min(xj, load.end);
    if (oe <= os) continue;

    const a = os - xi;
    const b = oe - xi;
    const l = el.length;
    const loadLen = load.end - load.start;

    // Interpolate intensity at local overlap positions
    const w = (xGlobal: number) => {
      const t = (xGlobal - load.start) / loadLen;
      return load.magnitudeStart + t * (load.magnitudeEnd - load.magnitudeStart);
    };

    const intN = (Nfn: (x: number) => number, lo: number, hi: number) =>
      gaussIntegrate5((x: number) => w(xi + x) * Nfn(x), lo, hi);

    const N1 = (x: number) => { const t = x / l; return 1 - 3*t*t + 2*t*t*t; };
    const N2 = (x: number) => { const t = x / l; return x * (1 - t) * (1 - t); };
    const N3 = (x: number) => { const t = x / l; return 3*t*t - 2*t*t*t; };
    const N4 = (x: number) => { const t = x / l; return x * x / l * (t - 1); };

    const dofs = [2 * el.nodeI, 2 * el.nodeI + 1, 2 * el.nodeJ, 2 * el.nodeJ + 1];
    F[dofs[0]] += intN(N1, a, b);
    F[dofs[1]] += intN(N2, a, b);
    F[dofs[2]] += intN(N3, a, b);
    F[dofs[3]] += intN(N4, a, b);
  }
}

/** 5-point Gauss-Legendre quadrature on [a, b] */
function gaussIntegrate5(f: (x: number) => number, a: number, b: number): number {
  const mid = (a + b) / 2;
  const half = (b - a) / 2;
  // nodes and weights for [-1,1]
  const nodes = [-0.9061798459, -0.5384693101, 0, 0.5384693101, 0.9061798459];
  const weights = [0.2369268851, 0.4786286705, 0.5688888889, 0.4786286705, 0.2369268851];
  let sum = 0;
  for (let i = 0; i < 5; i++) {
    sum += weights[i] * f(mid + half * nodes[i]);
  }
  return half * sum;
}
