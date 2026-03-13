# Prompt: Build a Finite Element Beam Analysis Application

## Overview

Build a web-based application for solving beam deflection problems using the **Direct Stiffness Method** (Finite Element Method). The application should allow a user to define a beam with various support conditions, material properties, and applied loads, then compute and display the deflections, rotations, shear forces, and bending moments throughout the beam.

The target user is an undergraduate civil/structural engineering student who wants to check their hand calculations and visualise results.

---

## Technology Stack

- **Frontend:** React with TypeScript
- **Styling:** Tailwind CSS
- **Charting/Visualisation:** D3.js or Plotly for plotting deflection, shear force, and bending moment diagrams
- **Math library:** math.js (for matrix operations: inversion, multiplication, solving linear systems)
- **Build tool:** Vite
- **No backend required** — all computation runs client-side in the browser

---

## Core Engineering Theory

The application implements the Euler–Bernoulli beam finite element method using the direct stiffness approach. Here is the theory it must implement:

### 1. Element Stiffness Matrix

Each beam element of length `l`, Young's modulus `E`, and second moment of area `I` has a 4×4 local stiffness matrix:

```
[k] = (EI / l³) * | 12      6l     -12      6l   |
                   | 6l      4l²    -6l      2l²  |
                   | -12    -6l      12     -6l    |
                   | 6l      2l²    -6l      4l²  |
```

The degrees of freedom (DOFs) per node are: vertical displacement (v) and rotation (θ). So each element connects two nodes and has 4 DOFs: [v_i, θ_i, v_j, θ_j].

### 2. Global Stiffness Matrix Assembly

For a beam divided into `n` elements with `n+1` nodes, the global stiffness matrix is of size `2(n+1) × 2(n+1)`. Element stiffness matrices overlap at shared nodes and their contributions are summed during assembly.

### 3. Load Vector

The global load vector {F} has entries for the vertical force (F) and moment (M) at each node. Concentrated loads applied at nodes go directly into the load vector. For distributed loads or loads between nodes, equivalent nodal loads (fixed-end forces) must be computed and added.

### 4. Boundary Conditions

Support types and their constraints:

| Support Type | Constraints |
|---|---|
| **Fixed** | v = 0, θ = 0 |
| **Pinned / Hinged** | v = 0, θ is free |
| **Roller** | v = 0, θ is free |
| **Free** | No constraints |

Boundary conditions are applied by eliminating (or penalising) the corresponding rows and columns from the global system before solving.

### 5. Solving the System

After applying boundary conditions, solve the reduced system:

```
[K_reduced]{u_reduced} = {F_reduced}
```

to obtain the unknown displacements and rotations. Then back-substitute into the full system to recover the reaction forces and moments at the supports.

### 6. Post-Processing

For each element, use the element stiffness matrix and the recovered nodal displacements to compute:

- **Shear force** at any point within the element
- **Bending moment** at any point within the element
- **Deflection curve** using the cubic Hermite shape functions:

```
v(x) = N1(x)*v_i + N2(x)*θ_i + N3(x)*v_j + N4(x)*θ_j
```

where `x` is the local coordinate along the element (0 to l), and the shape functions are:

```
N1 = 1 - 3(x/l)² + 2(x/l)³
N2 = x(1 - x/l)²
N3 = 3(x/l)² - 2(x/l)³
N4 = x²/l * (x/l - 1)
```

---

## Application Features

### Input Panel

The user should be able to define:

1. **Beam geometry:**
   - Total beam length
   - Number of elements (or let the app auto-mesh based on node positions)
   - Units selection (metric: m/cm/mm with N/kN, or imperial: ft/in with lb/kip)

2. **Material and section properties:**
   - Young's modulus (E)
   - Second moment of area / moment of inertia (I)
   - These can vary per element (to support non-prismatic beams), but default to uniform

3. **Supports (boundary conditions):**
   - User places supports at specific positions along the beam
   - Support types: Fixed, Pinned, Roller
   - Visual indicators for each support type (standard engineering symbols)

4. **Applied loads:**
   - **Point loads:** magnitude and position (downward positive or with sign convention clearly stated)
   - **Point moments:** magnitude and position
   - **Uniformly distributed loads (UDL):** magnitude and start/end positions (converted to equivalent nodal loads using fixed-end force formulas)
   - **Linearly varying distributed loads (triangular):** converted to equivalent nodal loads

5. **Mesh control:**
   - The application should automatically create nodes at load application points and support locations
   - The user can optionally request additional elements per span for smoother output curves

### Computation Engine

Implement the following pipeline:

1. **Mesh generation:** Create nodes at all support and load positions. Optionally subdivide spans into smaller elements.
2. **Element stiffness matrix computation** for each element.
3. **Global stiffness matrix assembly** by mapping local DOFs to global DOFs and summing contributions.
4. **Equivalent nodal load calculation** for any distributed loads.
5. **Global load vector assembly.**
6. **Boundary condition application** — use the elimination (partitioning) method. Identify free and restrained DOFs, partition the system, and solve for unknowns.
7. **Solve** the reduced linear system using an appropriate method (LU decomposition or matrix inversion via math.js).
8. **Back-substitution** to find reaction forces/moments at supports.
9. **Post-processing** — compute deflection, slope, shear force, and bending moment at multiple points along each element using shape functions and element force recovery.

### Output / Results Display

1. **Numerical results table:**
   - Nodal displacements (v) and rotations (θ) at every node
   - Reaction forces and moments at all supports
   - Maximum deflection value and its location

2. **Diagrams (plotted along the beam length):**
   - **Deflected shape** — exaggerated scale, overlaid on the original beam outline
   - **Shear Force Diagram (SFD)**
   - **Bending Moment Diagram (BMD)** — plotted on the tension side per engineering convention
   - All diagrams should have clearly labelled axes with units, gridlines, and key values annotated

3. **Beam schematic:**
   - A visual representation of the beam showing supports (using standard symbols: triangle for pinned, triangle with wheels for roller, wall hatching for fixed), applied loads (arrows), and dimensions

4. **Step-by-step solution display (educational mode):**
   - Optionally show the element stiffness matrices
   - Show the assembled global stiffness matrix
   - Show the reduced system after applying boundary conditions
   - Show the solution process
   - This is critical for the educational purpose of the app

### Validation

Include at least these built-in example problems for testing and demonstration:

1. **Simply supported beam with central point load** — the classic PL³/48EI result
2. **Cantilever beam with tip load** — PL³/3EI
3. **Fixed-roller beam with central point load** (this is the problem from the reference images):
   - L = 1000 cm (two 500 cm elements)
   - E = 20 × 10⁶ N/cm²
   - I = 2500 cm⁴
   - 20 kN downward at midspan
4. **Simply supported beam with UDL** — 5wL⁴/384EI

Each example should pre-populate the input fields so the user can click "Solve" and see the full solution immediately.

---

## UI/UX Requirements

- Clean, professional interface suitable for an engineering tool
- Responsive layout: input panel on the left or top, results/diagrams on the right or bottom
- The beam schematic should update in real-time as the user adds supports and loads
- Use a consistent sign convention and display it clearly to the user (e.g., downward forces negative, sagging moments positive)
- Provide clear error messages if the structure is unstable (singular stiffness matrix), or if inputs are invalid
- Include a "Reset" button and the ability to save/load problem definitions (e.g., via JSON export/import)
- Dark mode support is a nice-to-have

---

## Project Structure

Organise the codebase cleanly:

```
src/
├── components/
│   ├── InputPanel/          # All input forms (geometry, properties, supports, loads)
│   ├── BeamDiagram/         # Visual beam schematic with supports and loads
│   ├── ResultsTable/        # Numerical output tables
│   ├── Charts/              # SFD, BMD, deflection plots
│   └── StepByStep/          # Educational matrix display
├── engine/
│   ├── types.ts             # TypeScript interfaces (Node, Element, Load, Support, etc.)
│   ├── mesh.ts              # Mesh generation logic
│   ├── stiffness.ts         # Element and global stiffness matrix computation
│   ├── loads.ts             # Load vector assembly, equivalent nodal loads
│   ├── boundary.ts          # Boundary condition application
│   ├── solver.ts            # Linear system solver
│   └── postprocess.ts       # Deflection curve, SFD, BMD computation
├── examples/                # Pre-built example problems
├── utils/                   # Unit conversions, formatting helpers
├── App.tsx
└── main.tsx
```

---

## Implementation Priority

Build the application in this order:

1. **Phase 1 — Core engine:** Implement the FEM solver (stiffness matrices, assembly, boundary conditions, solver, post-processing) with unit tests. Verify against the known analytical solutions listed above.

2. **Phase 2 — Basic UI:** Input forms for beam definition, a simple beam schematic, and a numerical results table.

3. **Phase 3 — Diagrams:** Add the deflection, SFD, and BMD plots using D3 or Plotly.

4. **Phase 4 — Distributed loads:** Add UDL and triangular load support with equivalent nodal load calculations.

5. **Phase 5 — Educational mode:** Add the step-by-step matrix display.

6. **Phase 6 — Polish:** Examples library, JSON import/export, unit switching, dark mode, error handling refinement.

---

## Important Notes

- Use a clear and consistent sign convention throughout. Document it in the UI: positive forces act upward, positive moments act anticlockwise, positive displacements are upward.
- Matrix operations must handle potential numerical issues — check for a singular stiffness matrix (unstable structure) and report it gracefully.
- The solver should work for any number of elements and any combination of support types, not just the specific example problem.
- All numerical output should be formatted to appropriate significant figures.
- The application should use SI (metric) units by default.
