# FEM Beam Analyser

A browser-based finite element analysis tool for Euler-Bernoulli beams, built with React + TypeScript + Vite.

## 🚀 Launch the app

**[▶ Open FEM Beam Analyser](https://gwb2025.github.io/FEA_of_beam/)**

## Features

- **Direct Stiffness Method** — assembles and solves the global stiffness system
- **Support types** — pinned, roller, fixed (encastre), free
- **Load types** — point force, point moment, uniformly distributed load (UDL), triangular (linearly varying) load
- **Diagrams** — deflected shape, shear force diagram, bending moment diagram (interactive Plotly charts)
- **Results table** — nodal displacements, rotations, support reactions, element force extremes
- **Step-by-step** — expandable view of element stiffness matrices, global assembly, boundary conditions, and solution
- **LaTeX report** — downloads a fully self-contained `.tex` file with matrices, tables, and pgfplots diagrams
- **Unit selectors** — length (m / cm / mm), E (N/m² / N/cm²), I (m⁴ / cm⁴)
- **JSON import / export** — save and reload problems; supports `_comment` field for descriptions
- **Dark mode**

## Theory

Euler-Bernoulli beam theory with cubic Hermite shape functions. Each element has four DOFs: transverse displacement and rotation at each end node. Distributed loads are converted to equivalent nodal forces using 5-point Gauss–Legendre quadrature.

## Tech stack

| | |
|---|---|
| Framework | React 18 + TypeScript |
| Build | Vite 6 |
| Styling | Tailwind CSS v3 |
| Maths | math.js 13 |
| Charts | Plotly.js (CDN) |

## Local development

```bash
npm install
npm run dev
```

## AI assistance

This project includes contributions developed by Gordon Brindle with assistance
from OpenAI's ChatGPT, particularly with software implementation and
documentation. Gordon directs the project and makes the final design and
development decisions.

## License

MIT
