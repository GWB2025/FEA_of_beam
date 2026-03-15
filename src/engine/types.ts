// ── Core domain types ────────────────────────────────────────────────────────

export type SupportType = 'fixed' | 'pinned' | 'roller' | 'free';

export interface Support {
  id: string;
  position: number;   // distance from left end (m)
  type: SupportType;
}

export type LoadType = 'point_force' | 'point_moment' | 'udl' | 'triangular';

export interface PointForce {
  id: string;
  type: 'point_force';
  position: number;   // m from left
  magnitude: number;  // N — positive = upward
}

export interface PointMoment {
  id: string;
  type: 'point_moment';
  position: number;
  magnitude: number;  // N·m — positive = anticlockwise
}

export interface UDL {
  id: string;
  type: 'udl';
  start: number;
  end: number;
  magnitude: number;  // N/m — positive = upward
}

export interface TriangularLoad {
  id: string;
  type: 'triangular';
  start: number;
  end: number;
  magnitudeStart: number;  // N/m at start
  magnitudeEnd: number;    // N/m at end
}

export type Load = PointForce | PointMoment | UDL | TriangularLoad;

export interface BeamInput {
  _comment?: string;      // optional description shown in the UI
  length: number;         // m
  E: number;              // Pa (N/m²)
  I: number;              // m⁴
  elementDivisions: number; // extra divisions per span for smoother output
  supports: Support[];
  loads: Load[];
  yMax?: number;          // m    — distance from neutral axis to extreme fibre (for stress)
  rho?: number;           // kg/m³ — density (modal analysis)
  area?: number;          // m²   — cross-sectional area (modal analysis)
  nModes?: number;        // number of modes to compute (default 6)
}

// ── Mesh ────────────────────────────────────────────────────────────────────

export interface MeshNode {
  id: number;
  x: number;            // global position
}

export interface MeshElement {
  id: number;
  nodeI: number;        // index into nodes array
  nodeJ: number;
  length: number;
  E: number;
  I: number;
}

export interface Mesh {
  nodes: MeshNode[];
  elements: MeshElement[];
}

// ── Solver results ───────────────────────────────────────────────────────────

export interface SolverResult {
  // Nodal DOFs: index = 2*nodeId → v, 2*nodeId+1 → θ
  displacements: number[];    // length = 2 * nNodes
  reactions: number[];        // same length; non-zero only at constrained DOFs
  // Post-processed curves — one entry per element, each an array of sample points
  deflection: ElementCurve[];
  shear: ElementCurve[];
  moment: ElementCurve[];
  maxDeflection: { value: number; x: number };
  globalStiffness: number[][];
  reducedStiffness: number[][];
  reducedForces: number[];
  freeDOFs: number[];
  equivalentNodalLoads: number[];   // full vector before BC application
}

export interface ElementCurve {
  elementId: number;
  xs: number[];       // global x positions
  ys: number[];       // values
}

// ── Modal analysis results ────────────────────────────────────────────────────

export interface ModeShape {
  modeNumber: number;
  omega: number;      // rad/s
  frequency: number;  // Hz
  period: number;     // s
  shape: number[];    // full-DOF normalised eigenvector
}

export interface ModalResult {
  modes: ModeShape[];
}

export interface StepByStepData {
  elementStiffnessMatrices: { elementId: number; k: number[][] }[];
  globalStiffness: number[][];
  loadVector: number[];
  freeDOFs: number[];
  reducedK: number[][];
  reducedF: number[];
  displacements: number[];
  reactions: number[];
}
