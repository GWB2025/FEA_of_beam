import type { Mesh, ElementCurve } from './types';

const POINTS_PER_ELEMENT = 20;

/**
 * Cubic Hermite shape functions (local coord x ∈ [0, l])
 */
function hermite(x: number, l: number): [number, number, number, number] {
  const t = x / l;
  const N1 = 1 - 3*t*t + 2*t*t*t;
  const N2 = x * (1 - t) * (1 - t);
  const N3 = 3*t*t - 2*t*t*t;
  const N4 = x * x / l * (t - 1);
  return [N1, N2, N3, N4];
}

/**
 * First derivative of shape functions with respect to x (slope = dv/dx)
 */
function hermiteDx(x: number, l: number): [number, number, number, number] {
  const t = x / l;
  const dN1 = (-6*t + 6*t*t) / l;
  const dN2 = (1 - 4*t + 3*t*t);
  const dN3 = (6*t - 6*t*t) / l;
  const dN4 = (-2*t + 3*t*t) * x / (x === 0 ? 1e-12 : x);  // = (-2t+3t²)/l via chain rule
  // More carefully:
  // N4 = x²/l * (x/l - 1) = x³/l² - x²/l
  // dN4/dx = 3x²/l² - 2x/l = (3t²-2t)/l
  const dN4c = (3*t*t - 2*t) / l;
  return [dN1, dN2, dN3, dN4c];
}

/**
 * Second derivative (curvature κ = d²v/dx²) — proportional to bending moment
 * M = EI * d²v/dx²
 */
function hermiteDx2(x: number, l: number): [number, number, number, number] {
  const t = x / l;
  const d2N1 = (-6 + 12*t) / (l * l);
  const d2N2 = (-4 + 6*t) / l;
  const d2N3 = (6 - 12*t) / (l * l);
  const d2N4 = (-2 + 6*t) / l;
  return [d2N1, d2N2, d2N3, d2N4];
}

/**
 * Third derivative — proportional to shear force
 * V = EI * d³v/dx³
 * For a cubic polynomial, d³v/dx³ is piecewise constant per element.
 */
function hermiteDx3(_x: number, l: number): [number, number, number, number] {
  // d³N1/dx³ = 12/l³
  // d³N2/dx³ = 6/l²
  // d³N3/dx³ = -12/l³
  // d³N4/dx³ = 6/l²
  const l3 = l * l * l;
  const l2 = l * l;
  return [12 / l3, 6 / l2, -12 / l3, 6 / l2];
}

export function postProcess(
  mesh: Mesh,
  u: number[]
): { deflection: ElementCurve[]; shear: ElementCurve[]; moment: ElementCurve[] } {
  const deflection: ElementCurve[] = [];
  const shear: ElementCurve[] = [];
  const moment: ElementCurve[] = [];

  for (const el of mesh.elements) {
    const { nodeI, nodeJ, length: l, E, I } = el;
    const dofsLocal = [u[2*nodeI], u[2*nodeI+1], u[2*nodeJ], u[2*nodeJ+1]];
    const xi = mesh.nodes[nodeI].x;

    const xs: number[] = [];
    const ys_d: number[] = [];
    const ys_v: number[] = [];
    const ys_m: number[] = [];

    for (let k = 0; k <= POINTS_PER_ELEMENT; k++) {
      const x = (k / POINTS_PER_ELEMENT) * l;
      const xGlobal = xi + x;

      const [N1, N2, N3, N4] = hermite(x, l);
      const defl = N1*dofsLocal[0] + N2*dofsLocal[1] + N3*dofsLocal[2] + N4*dofsLocal[3];

      const [d2N1, d2N2, d2N3, d2N4] = hermiteDx2(x, l);
      const kappa = d2N1*dofsLocal[0] + d2N2*dofsLocal[1] + d2N3*dofsLocal[2] + d2N4*dofsLocal[3];
      const M = E * I * kappa;

      const [d3N1, d3N2, d3N3, d3N4] = hermiteDx3(x, l);
      const V = E * I * (d3N1*dofsLocal[0] + d3N2*dofsLocal[1] + d3N3*dofsLocal[2] + d3N4*dofsLocal[3]);

      xs.push(xGlobal);
      ys_d.push(defl);
      ys_v.push(V);
      ys_m.push(M);
    }

    deflection.push({ elementId: el.id, xs, ys: ys_d });
    shear.push({ elementId: el.id, xs, ys: ys_v });
    moment.push({ elementId: el.id, xs, ys: ys_m });
  }

  return { deflection, shear, moment };
}
