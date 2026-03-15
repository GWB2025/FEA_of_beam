import { lusolve, matrix, eigs } from 'mathjs';
import type { ModalResult, ModeShape } from './types';

/** Extract the real part from a number or math.js Complex object */
function toReal(v: unknown): number {
  if (typeof v === 'number') return v;
  if (v && typeof v === 'object' && 're' in v) return (v as { re: number }).re;
  return 0;
}

/**
 * Extract the sub-matrix corresponding to freeDOFs from a full DOF matrix.
 */
export function reduceMatrix(M: number[][], freeDOFs: number[]): number[][] {
  const n = freeDOFs.length;
  const Mred: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      Mred[i][j] = M[freeDOFs[i]][freeDOFs[j]];
    }
  }
  return Mred;
}

/**
 * Solve the generalised eigenvalue problem [K]{φ} = ω²[M]{φ} for the free DOFs.
 *
 * Strategy: form A = M_red⁻¹ K_red column-by-column via lusolve, then call
 * math.eigs(A). Eigenvalues λ = ω² are real and positive for stable structures.
 *
 * @param Kred  Reduced stiffness matrix (nFree × nFree)
 * @param Mred  Reduced mass matrix     (nFree × nFree)
 * @param freeDOFs  Indices of free DOFs in the full system
 * @param nDOF  Total number of DOFs in the full system
 * @param nModes  Number of modes to return
 */
export function solveModal(
  Kred: number[][],
  Mred: number[][],
  freeDOFs: number[],
  nDOF: number,
  nModes: number,
): ModalResult {
  const nFree = freeDOFs.length;
  if (nFree === 0) return { modes: [] };

  // ── Form A = M_red⁻¹ K_red column by column ─────────────────────────────
  const A: number[][] = Array.from({ length: nFree }, () => new Array(nFree).fill(0));
  const Mmat = matrix(Mred);

  for (let col = 0; col < nFree; col++) {
    const kCol = Kred.map(row => row[col]);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sol = lusolve(Mmat, matrix(kCol)) as any;
    const raw: unknown[] = sol.toArray ? sol.toArray() : sol;
    for (let row = 0; row < nFree; row++) {
      const v = raw[row];
      A[row][col] = Array.isArray(v) ? toReal(v[0]) : toReal(v);
    }
  }

  // ── Eigenvalue decomposition ──────────────────────────────────────────────
  // math.js eigs returns { values: DenseMatrix, eigenvectors: Array<{value, vector}> }
  // eigenvectors is already sorted ascending by value.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const eigResult = eigs(matrix(A)) as any;
  const eigenvectors: Array<{ value: unknown; vector: { toArray(): unknown[] } }> =
    eigResult.eigenvectors;

  // Sort ascending by real part (eigs usually returns sorted, but guard anyway)
  eigenvectors.sort((a, b) => toReal(a.value) - toReal(b.value));

  const take = Math.min(nModes, eigenvectors.length);
  const modes: ModeShape[] = [];

  for (let m = 0; m < take; m++) {
    const { value, vector } = eigenvectors[m];
    const lambda = Math.max(0, toReal(value));
    const omega = Math.sqrt(lambda);
    const frequency = omega / (2 * Math.PI);
    const period = frequency > 1e-12 ? 1 / frequency : Infinity;

    // Eigenvector is a DenseMatrix; toArray() gives number[] or Complex[]
    const vecArr = vector.toArray();
    const vec: number[] = vecArr.map(v => toReal(v));

    // Expand to full DOF vector (zeros at constrained DOFs)
    const shape = new Array(nDOF).fill(0);
    for (let i = 0; i < nFree; i++) {
      shape[freeDOFs[i]] = vec[i];
    }

    // Normalise so that max |displacement DOF| = 1 (displacement = even indices)
    let maxDisp = 0;
    for (let i = 0; i < nDOF; i += 2) {
      if (Math.abs(shape[i]) > maxDisp) maxDisp = Math.abs(shape[i]);
    }
    if (maxDisp > 0) {
      for (let i = 0; i < nDOF; i++) shape[i] /= maxDisp;
    }

    modes.push({ modeNumber: m + 1, omega, frequency, period, shape });
  }

  return { modes };
}
