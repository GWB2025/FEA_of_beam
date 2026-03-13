import type { BeamInput, Mesh, Support } from './types';

/**
 * Returns the set of DOF indices that are constrained (= 0) by the supports.
 */
export function getConstrainedDOFs(mesh: Mesh, supports: Support[]): number[] {
  const constrained = new Set<number>();
  const nodePositions = mesh.nodes.map(n => n.x);

  for (const s of supports) {
    const nodeIdx = nodePositions.findIndex(x => Math.abs(x - s.position) < 1e-9);
    if (nodeIdx === -1) continue;

    if (s.type === 'fixed') {
      constrained.add(2 * nodeIdx);       // v = 0
      constrained.add(2 * nodeIdx + 1);   // θ = 0
    } else if (s.type === 'pinned' || s.type === 'roller') {
      constrained.add(2 * nodeIdx);       // v = 0 only
    }
    // 'free' → no constraints
  }

  return Array.from(constrained).sort((a, b) => a - b);
}

/**
 * Extract the reduced stiffness matrix and force vector for the free DOFs.
 * Returns { freeDOFs, Kred, Fred }
 */
export function applyBoundaryConditions(
  K: number[][],
  F: number[],
  input: BeamInput,
  mesh: Mesh
): { freeDOFs: number[]; Kred: number[][]; Fred: number[] } {
  const totalDOFs = K.length;
  const constrained = new Set(getConstrainedDOFs(mesh, input.supports));

  const freeDOFs: number[] = [];
  for (let i = 0; i < totalDOFs; i++) {
    if (!constrained.has(i)) freeDOFs.push(i);
  }

  const nFree = freeDOFs.length;
  const Kred: number[][] = Array.from({ length: nFree }, () => new Array(nFree).fill(0));
  const Fred: number[] = new Array(nFree).fill(0);

  for (let i = 0; i < nFree; i++) {
    Fred[i] = F[freeDOFs[i]];
    for (let j = 0; j < nFree; j++) {
      Kred[i][j] = K[freeDOFs[i]][freeDOFs[j]];
    }
  }

  return { freeDOFs, Kred, Fred };
}
