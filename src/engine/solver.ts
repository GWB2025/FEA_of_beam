import { lusolve, matrix } from 'mathjs';
import type { BeamInput, Mesh, SolverResult, StepByStepData, ModalResult } from './types';
import { buildMesh } from './mesh';
import { assembleGlobalStiffness, elementStiffness } from './stiffness';
import { assembleLoadVector } from './loads';
import { applyBoundaryConditions } from './boundary';
import { postProcess } from './postprocess';
import { assembleGlobalMass } from './mass';
import { reduceMatrix, solveModal } from './modal';

/** Plain JS matrix-vector multiply — avoids math.js type ambiguities */
function matVecMul(A: number[][], v: number[]): number[] {
  return A.map(row => row.reduce((s, a, j) => s + a * v[j], 0));
}

export interface SolveOutput {
  mesh: Mesh;
  result: SolverResult;
  stepByStep: StepByStepData;
  modalResult?: ModalResult;
}

export function solve(input: BeamInput): SolveOutput {
  const mesh = buildMesh(input);
  const K = assembleGlobalStiffness(mesh);
  const F = assembleLoadVector(mesh, input);

  const { freeDOFs, Kred, Fred } = applyBoundaryConditions(K, F, input, mesh);

  const nFree = freeDOFs.length;
  if (nFree === 0) throw new Error('Structure has no free degrees of freedom.');

  // Solve Kred * u_free = F_free
  // lusolve returns a Matrix; .toArray() gives number[] when b is 1D
  let uFreeArr: number[];
  try {
    const solMatrix = lusolve(matrix(Kred), matrix(Fred));
    // toArray() produces number[] (1D) or number[][] (2D column) depending on version
    const raw = (solMatrix as unknown as { toArray(): number[] | number[][] }).toArray();
    if (Array.isArray(raw[0])) {
      uFreeArr = (raw as number[][]).map(row => row[0]);
    } else {
      uFreeArr = raw as number[];
    }
  } catch {
    throw new Error('Stiffness matrix is singular — the structure may be unstable or improperly supported.');
  }

  // Assemble full displacement vector
  const u = new Array(K.length).fill(0);
  for (let i = 0; i < nFree; i++) {
    u[freeDOFs[i]] = uFreeArr[i];
  }

  // Compute reaction forces: R = K*u - F  (plain JS — avoids math.js type issues)
  const Ku = matVecMul(K, u);
  const reactions = Ku.map((val, i) => val - F[i]);

  const curves = postProcess(mesh, u);

  // Max deflection (most negative vertical displacement or largest magnitude)
  let maxDeflV = 0;
  let maxDeflX = 0;
  for (const c of curves.deflection) {
    for (let i = 0; i < c.xs.length; i++) {
      if (Math.abs(c.ys[i]) > Math.abs(maxDeflV)) {
        maxDeflV = c.ys[i];
        maxDeflX = c.xs[i];
      }
    }
  }

  const result: SolverResult = {
    displacements: u,
    reactions,
    deflection: curves.deflection,
    shear: curves.shear,
    moment: curves.moment,
    maxDeflection: { value: maxDeflV, x: maxDeflX },
    globalStiffness: K,
    reducedStiffness: Kred,
    reducedForces: Fred,
    freeDOFs,
    equivalentNodalLoads: F,
  };

  const stepByStep: StepByStepData = {
    elementStiffnessMatrices: mesh.elements.map(el => ({
      elementId: el.id,
      k: elementStiffness(el),
    })),
    globalStiffness: K,
    loadVector: F,
    freeDOFs,
    reducedK: Kred,
    reducedF: Fred,
    displacements: u,
    reactions,
  };

  // ── Modal analysis (if ρ and A are provided) ─────────────────────────────
  let modalResult: ModalResult | undefined;
  if (input.rho && input.rho > 0 && input.area && input.area > 0) {
    const M = assembleGlobalMass(mesh, input.rho, input.area);
    const Mred = reduceMatrix(M, freeDOFs);
    const nModes = input.nModes ?? 6;
    modalResult = solveModal(Kred, Mred, freeDOFs, K.length, nModes);
  }

  return { mesh, result, stepByStep, modalResult };
}
