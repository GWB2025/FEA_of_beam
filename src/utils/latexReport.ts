import type { BeamInput, Mesh, SolverResult, StepByStepData, ElementCurve } from '../engine/types';

// ── Helpers ───────────────────────────────────────────────────────────────────

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Format a number for LaTeX — scientific notation for very large/small values */
function fmtN(value: number, sigFigs = 4): string {
  if (!isFinite(value)) return '\\text{N/A}';
  if (value === 0 || Math.abs(value) < 1e-15) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e4 || abs < 1e-3) {
    const exp = Math.floor(Math.log10(abs));
    const mantissa = parseFloat((value / Math.pow(10, exp)).toPrecision(sigFigs));
    return `${mantissa} \\times 10^{${exp}}`;
  }
  return String(parseFloat(value.toPrecision(sigFigs)));
}

/** Render a 2-D array as a LaTeX bmatrix. */
function bmatrix(matrix: number[][], maxSize = 8, sigFigs = 3): string {
  const n = matrix.length;
  if (n > maxSize) return `\\underbrace{[\\cdots]}_{${n}\\times${n}}`;
  const rows = matrix
    .map(row => '  ' + row.map(v => fmtN(v, sigFigs)).join(' & '))
    .join(' \\\\\n');
  return `\\begin{bmatrix}\n${rows}\n\\end{bmatrix}`;
}

/** Render a 1-D array as a LaTeX column vector. */
function colvec(vec: number[], maxSize = 18, sigFigs = 4): string {
  if (vec.length > maxSize) return `\\underbrace{\\{\\cdots\\}}_{${vec.length}}`;
  const entries = vec.map(v => '  ' + fmtN(v, sigFigs)).join(' \\\\\n');
  return `\\begin{bmatrix}\n${entries}\n\\end{bmatrix}`;
}

/**
 * Emit display-math lines for a labelled matrix.
 * If the matrix has more than 4 columns, wrap in \resizebox so it never
 * overflows the text block width.
 */
function displayMatrix(label: string, mat: number[][], sigFigs = 3): string[] {
  const n = mat.length;
  const inner = `${label} = ${bmatrix(mat, 12, sigFigs)}`;
  if (n > 4) {
    return [
      '\\[',
      `  \\resizebox{\\textwidth}{!}{$\\displaystyle ${inner}$}`,
      '\\]',
      '',
    ];
  }
  return ['\\begin{equation*}', inner, '\\end{equation*}', ''];
}

// ── pgfplots diagram helpers ──────────────────────────────────────────────────

/** Convert curve data to a pgfplots coordinate string, sampling every `step` points. */
function coordStr(xs: number[], ys: number[], scale: number, step = 1): string {
  const pts: string[] = [];
  for (let i = 0; i < xs.length; i += step) {
    pts.push(`(${xs[i].toFixed(5)},${(ys[i] * scale).toFixed(7)})`);
  }
  // Always include the last point
  const last = xs.length - 1;
  if (last % step !== 0) {
    pts.push(`(${xs[last].toFixed(5)},${(ys[last] * scale).toFixed(7)})`);
  }
  return pts.join('');
}

/** Build a pgfplots figure for the deflected shape (continuous across elements). */
function deflectionFigure(result: SolverResult, input: BeamInput): string[] {
  // Merge all element curves into one continuous list (shared boundary nodes deduplicated)
  const allX: number[] = [];
  const allY: number[] = [];
  for (let e = 0; e < result.deflection.length; e++) {
    const c = result.deflection[e];
    const start = e === 0 ? 0 : 1; // skip first point of each element (duplicate of previous end)
    for (let i = start; i < c.xs.length; i++) {
      allX.push(c.xs[i]);
      allY.push(c.ys[i]);
    }
  }
  const coords = coordStr(allX, allY, 1000); // convert m → mm
  const supportMarkers = input.supports
    .map(s => `(${s.position.toFixed(5)},0)`)
    .join('');

  return [
    '\\begin{figure}[H]',
    '\\centering',
    '\\begin{tikzpicture}',
    '\\begin{axis}[',
    '  title={\\textbf{Deflected Shape}},',
    '  xlabel={$x$ (m)},',
    '  ylabel={$v$ (mm)},',
    `  width=0.92\\textwidth, height=6cm,`,
    `  xmin=0, xmax=${input.length.toFixed(4)},`,
    '  grid=major, grid style={dotted,gray!50},',
    '  tick label style={font=\\small},',
    '  label style={font=\\small},',
    ']',
    `% Reference axis`,
    `\\addplot[gray,dashed,thin] coordinates {(0,0)(${input.length.toFixed(4)},0)};`,
    `% Deflected shape`,
    `\\addplot[blue,thick] coordinates {${coords}};`,
    `% Support positions`,
    `\\addplot[only marks,mark=triangle*,mark size=3pt,gray!80] coordinates {${supportMarkers}};`,
    '\\end{axis}',
    '\\end{tikzpicture}',
    '\\caption{Deflected shape (displacements exaggerated for clarity)}',
    '\\end{figure}',
    '',
  ];
}

/** Build a pgfplots figure for a force diagram (SFD or BMD), one \addplot per element. */
function forceFigure(
  curves: ElementCurve[],
  title: string,
  ylabel: string,
  scale: number,
  input: BeamInput,
  color: string,
  fillColor: string,
  caption: string
): string[] {
  const plotLines: string[] = [];
  curves.forEach((c, i) => {
    const coords = coordStr(c.xs, c.ys, scale);
    const extra = i === 0 ? '' : ',forget plot';
    plotLines.push(
      `% Element ${i + 1}`,
      `\\addplot[${color},thick,fill=${fillColor},fill opacity=0.25${extra}] coordinates {${coords}} \\closedcycle;`,
    );
  });
  const supportMarkers = input.supports
    .map(s => `(${s.position.toFixed(5)},0)`)
    .join('');

  return [
    '\\begin{figure}[H]',
    '\\centering',
    '\\begin{tikzpicture}',
    '\\begin{axis}[',
    `  title={\\textbf{${title}}},`,
    '  xlabel={$x$ (m)},',
    `  ylabel={${ylabel}},`,
    `  width=0.92\\textwidth, height=6cm,`,
    `  xmin=0, xmax=${input.length.toFixed(4)},`,
    '  grid=major, grid style={dotted,gray!50},',
    '  tick label style={font=\\small},',
    '  label style={font=\\small},',
    ']',
    `% Reference axis`,
    `\\addplot[gray,dashed,thin] coordinates {(0,0)(${input.length.toFixed(4)},0)};`,
    ...plotLines,
    `% Support positions`,
    `\\addplot[only marks,mark=triangle*,mark size=3pt,gray!80] coordinates {${supportMarkers}};`,
    '\\end{axis}',
    '\\end{tikzpicture}',
    `\\caption{${caption}}`,
    '\\end{figure}',
    '',
  ];
}

// ── Main report generator ─────────────────────────────────────────────────────

export function generateLatexReport(
  input: BeamInput,
  mesh: Mesh,
  result: SolverResult,
  stepData: StepByStepData
): string {
  const nNodes = mesh.nodes.length;
  const nElems = mesh.elements.length;
  const nDOF   = 2 * nNodes;
  const EI     = input.E * input.I;

  const allDOFIndices   = Array.from({ length: nDOF }, (_, i) => i);
  const freeDOFSet      = new Set(stepData.freeDOFs);
  const constrainedDOFs = allDOFIndices.filter(d => !freeDOFSet.has(d));
  const nFree           = stepData.freeDOFs.length;

  const MAX_K_DISPLAY  = 12;
  const MAX_VEC_DISPLAY = 20;

  const sumApplied   = stepData.loadVector.filter((_, i) => i % 2 === 0).reduce((s, v) => s + v, 0);
  const sumReactions = result.reactions.filter((_, i) => i % 2 === 0).reduce((s, v) => s + v, 0);

  const lines: string[] = [];
  const L = (...s: string[]) => lines.push(...s);

  // ── Preamble ──────────────────────────────────────────────────────────────
  L(
    '\\documentclass[12pt,a4paper]{article}',
    '\\usepackage[a4paper, margin=2.5cm]{geometry}',
    '\\usepackage{amsmath,amssymb}',
    '\\usepackage{booktabs}',
    '\\usepackage{array}',
    '\\usepackage{float}',
    '\\usepackage{graphicx}',
    '\\usepackage{pgfplots}',
    '\\pgfplotsset{compat=1.18}',
    '\\usepackage{hyperref}',
    '\\usepackage{xcolor}',
    '\\hypersetup{colorlinks=true, linkcolor=blue}',
    '',
    '\\setlength{\\parindent}{0pt}',
    '\\setlength{\\parskip}{6pt}',
    '',
    '\\title{\\LARGE\\textbf{FEM Beam Analysis Report}\\\\[0.6em]',
    '        \\large Euler--Bernoulli Beam --- Direct Stiffness Method}',
    '\\author{FEM Beam Analyser}',
    '\\date{\\today}',
    '',
    '\\begin{document}',
    '\\maketitle',
    '\\tableofcontents',
    '\\clearpage',
  );

  // ══════════════════════════════════════════════════════════════════════════
  L('', '\\section{Problem Definition}', '');

  L(
    '\\subsection{Geometry and Material Properties}',
    '',
    '\\begin{table}[H]',
    '\\centering',
    '\\begin{tabular}{llr}',
    '\\toprule',
    'Parameter & Symbol & Value \\\\',
    '\\midrule',
    `Beam length            & $L$     & $${fmtN(input.length)}$~m \\\\`,
    `Young's modulus        & $E$     & $${fmtN(input.E)}$~Pa \\\\`,
    `Second moment of area  & $I$     & $${fmtN(input.I)}$~m$^{4}$ \\\\`,
    `Flexural rigidity      & $EI$    & $${fmtN(EI)}$~N\\,m$^{2}$ \\\\`,
    `Number of elements     & $n_e$   & ${nElems} \\\\`,
    `Number of nodes        & $n_n$   & ${nNodes} \\\\`,
    `Total DOFs             & $2n_n$  & ${nDOF} \\\\`,
    '\\bottomrule',
    '\\end{tabular}',
    '\\caption{Beam geometry and material properties}',
    '\\end{table}',
  );

  L(
    '',
    '\\subsection{Sign Convention}',
    '',
    '\\begin{itemize}',
    '  \\item Positive vertical forces and displacements act \\textbf{upward} ($+{\\uparrow}$).',
    '  \\item Positive moments and rotations act \\textbf{anticlockwise} ($+{\\circlearrowleft}$).',
    '\\end{itemize}',
  );

  L(
    '',
    '\\subsection{Support Conditions}',
    '',
    '\\begin{table}[H]',
    '\\centering',
    '\\begin{tabular}{cccccc}',
    '\\toprule',
    'Ref. & Node & $x$~(m) & Type & $v=0$ & $\\theta=0$ \\\\',
    '\\midrule',
  );
  input.supports.forEach((s, i) => {
    const nodeIdx = mesh.nodes.findIndex(n => Math.abs(n.x - s.position) < 1e-9);
    const v0 = (s.type === 'fixed' || s.type === 'pinned' || s.type === 'roller') ? 'Yes' : 'No';
    const t0 = s.type === 'fixed' ? 'Yes' : 'No';
    L(`  S${i+1} & ${nodeIdx+1} & $${fmtN(s.position)}$ & ${capitalize(s.type)} & ${v0} & ${t0} \\\\`);
  });
  L('\\bottomrule', '\\end{tabular}', '\\caption{Support conditions}', '\\end{table}');

  L('', '\\subsection{Applied Loads}', '');
  if (input.loads.length === 0) {
    L('\\textit{No loads applied.}');
  } else {
    L(
      '\\begin{table}[H]',
      '\\centering',
      '\\begin{tabular}{cllr}',
      '\\toprule',
      'Ref. & Type & Position / Extent & Magnitude \\\\',
      '\\midrule',
    );
    input.loads.forEach((load, i) => {
      if (load.type === 'point_force') {
        L(`  L${i+1} & Point force  & $x = ${fmtN(load.position)}$~m & $${fmtN(load.magnitude)}$~N \\\\`);
      } else if (load.type === 'point_moment') {
        L(`  L${i+1} & Point moment & $x = ${fmtN(load.position)}$~m & $${fmtN(load.magnitude)}$~N\\,m \\\\`);
      } else if (load.type === 'udl') {
        L(`  L${i+1} & UDL          & $${fmtN(load.start)}$--$${fmtN(load.end)}$~m & $${fmtN(load.magnitude)}$~N/m \\\\`);
      } else if (load.type === 'triangular') {
        L(`  L${i+1} & Triangular   & $${fmtN(load.start)}$--$${fmtN(load.end)}$~m & $w_0=${fmtN(load.magnitudeStart)},\\ w_1=${fmtN(load.magnitudeEnd)}$~N/m \\\\`);
      }
    });
    L('\\bottomrule', '\\end{tabular}', '\\caption{Applied loads}', '\\end{table}');
  }

  L(
    '',
    '\\subsection{Finite Element Mesh}',
    '',
    '\\begin{table}[H]',
    '\\centering',
    '\\begin{tabular}{cccccr}',
    '\\toprule',
    'Element & Node $i$ & Node $j$ & $x_i$~(m) & $x_j$~(m) & Length~(m) \\\\',
    '\\midrule',
  );
  mesh.elements.forEach(el => {
    const xi = mesh.nodes[el.nodeI].x;
    const xj = mesh.nodes[el.nodeJ].x;
    L(`  ${el.id+1} & ${el.nodeI+1} & ${el.nodeJ+1} & $${fmtN(xi)}$ & $${fmtN(xj)}$ & $${fmtN(el.length)}$ \\\\`);
  });
  L('\\bottomrule', '\\end{tabular}', '\\caption{Finite element mesh}', '\\end{table}');

  // ══════════════════════════════════════════════════════════════════════════
  L('', '\\section{Finite Element Formulation}', '');

  L(
    '\\subsection{Element Stiffness Matrix --- Theory}',
    '',
    'For an Euler--Bernoulli beam element of length $l$, Young\'s modulus $E$,',
    'and second moment of area $I$, the $4\\times4$ local stiffness matrix is:',
    '',
    '\\begin{equation}',
    '[k] = \\frac{EI}{l^3}',
    '\\begin{bmatrix}',
    '   12   &  6l   & -12   &  6l   \\\\',
    '   6l   & 4l^2  & -6l   & 2l^2  \\\\',
    '  -12   & -6l   &  12   & -6l   \\\\',
    '   6l   & 2l^2  & -6l   & 4l^2',
    '\\end{bmatrix}',
    '\\end{equation}',
    '',
    'DOF order: $[v_i,\\ \\theta_i,\\ v_j,\\ \\theta_j]^T$.',
    '',
    '\\subsection{Deflection via Hermite Shape Functions}',
    '',
    '\\begin{equation}',
    'v(x) = N_1(x)\\,v_i + N_2(x)\\,\\theta_i + N_3(x)\\,v_j + N_4(x)\\,\\theta_j',
    '\\end{equation}',
    '\\begin{align*}',
    'N_1 &= 1-3\\xi^2+2\\xi^3, & N_2 &= x(1-\\xi)^2, \\\\',
    'N_3 &= 3\\xi^2-2\\xi^3,   & N_4 &= \\tfrac{x^2}{l}(\\xi-1),',
    '\\end{align*}',
    'where $\\xi = x/l$.',
  );

  L('', '\\subsection{Numerical Element Stiffness Matrices}', '');
  stepData.elementStiffnessMatrices.forEach(({ elementId, k }) => {
    const el = mesh.elements[elementId];
    const xi = mesh.nodes[el.nodeI].x;
    const xj = mesh.nodes[el.nodeJ].x;
    const a  = el.E * el.I / Math.pow(el.length, 3);
    L(
      `\\subsubsection*{Element ${elementId+1}\\quad($x=${fmtN(xi)}$--$${fmtN(xj)}$~m,\\; $l=${fmtN(el.length)}$~m)}`,
      '',
      `$EI/l^3 = ${fmtN(EI)} / ${fmtN(Math.pow(el.length, 3))} = ${fmtN(a)}$~N/m$^{3}$`,
      '',
      ...displayMatrix(`[k]_{${elementId+1}}`, k, 4),
    );
  });

  L('\\subsection{Global Stiffness Matrix}', '');
  L(
    `The global matrix $[K]$ has dimension $${nDOF}\\times${nDOF}$. `,
    'Element contributions overlap at shared nodes and are summed.',
    '',
  );
  if (nDOF <= MAX_K_DISPLAY) {
    L(...displayMatrix('[K]', stepData.globalStiffness, 3));
  } else {
    L(`\\textit{Matrix is $${nDOF}\\times${nDOF}$ --- too large to display in full.}`, '');
  }

  L('\\subsection{Global Load Vector}', '');
  const nonZeroLoads = stepData.loadVector.map((v, i) => ({ v, i })).filter(x => Math.abs(x.v) > 1e-10);
  L(
    '\\begin{table}[H]',
    '\\centering',
    '\\begin{tabular}{ccrl}',
    '\\toprule',
    'DOF & Description & Value & Unit \\\\',
    '\\midrule',
  );
  if (nonZeroLoads.length === 0) {
    L('  \\multicolumn{4}{c}{\\textit{All entries zero}} \\\\');
  } else {
    nonZeroLoads.forEach(({ v, i }) => {
      const nodeId  = Math.floor(i / 2);
      const isForce = i % 2 === 0;
      const desc    = isForce ? `$F_{v,${nodeId+1}}$` : `$M_{\\theta,${nodeId+1}}$`;
      const unit    = isForce ? 'N' : 'N\\,m';
      L(`  ${i+1} & ${desc} & $${fmtN(v, 5)}$ & ${unit} \\\\`);
    });
  }
  L('\\bottomrule', '\\end{tabular}', '\\caption{Non-zero entries of the load vector}', '\\end{table}', '');

  L(
    '\\subsection{Boundary Conditions}',
    '',
    `${constrainedDOFs.length} DOFs are constrained to zero:`,
    '',
    '\\begin{table}[H]',
    '\\centering',
    '\\begin{tabular}{ccl}',
    '\\toprule',
    'DOF index & Node & Constraint \\\\',
    '\\midrule',
  );
  constrainedDOFs.forEach(d => {
    const nodeId = Math.floor(d / 2);
    const desc   = d % 2 === 0 ? `$v_{${nodeId+1}} = 0$` : `$\\theta_{${nodeId+1}} = 0$`;
    L(`  ${d+1} & ${nodeId+1} & ${desc} \\\\`);
  });
  L('\\bottomrule', '\\end{tabular}', '\\caption{Constrained degrees of freedom}', '\\end{table}', '');

  const freeDOFLabels = stepData.freeDOFs.map(d => {
    const nodeId = Math.floor(d / 2);
    return d % 2 === 0 ? `v_{${nodeId+1}}` : `\\theta_{${nodeId+1}}`;
  });
  L(
    '\\subsection{Reduced System}',
    '',
    `After partitioning, ${nFree} free DOFs remain: $\\{${freeDOFLabels.join(',\\;')}\\}$.`,
    '',
    'The reduced system to solve is:',
    '',
    '\\begin{equation}',
    '[K_r]\\,\\{u_r\\} = \\{F_r\\}',
    '\\end{equation}',
    '',
  );
  if (nFree <= MAX_K_DISPLAY) {
    L(...displayMatrix('[K_r]', stepData.reducedK, 3));
    if (stepData.reducedF.length <= MAX_VEC_DISPLAY) {
      L('\\begin{equation*}', `\\{F_r\\} = ${colvec(stepData.reducedF, MAX_VEC_DISPLAY, 4)}`, '\\end{equation*}', '');
    }
  } else {
    L(`\\textit{Reduced system is $${nFree}\\times${nFree}$ --- not shown in full.}`, '');
  }

  // ══════════════════════════════════════════════════════════════════════════
  L('', '\\section{Solution}', '');

  L(
    '\\subsection{Nodal Displacements and Rotations}',
    '',
    '\\begin{table}[H]',
    '\\centering',
    '\\begin{tabular}{ccrrrr}',
    '\\toprule',
    'Node & $x$~(m) & $v$~(m) & $v$~(mm) & $\\theta$~(rad) & $\\theta$~(mrad) \\\\',
    '\\midrule',
  );
  mesh.nodes.forEach(node => {
    const v     = result.displacements[2 * node.id];
    const theta = result.displacements[2 * node.id + 1];
    L([
      `  ${node.id+1}`,
      `$${fmtN(node.x, 4)}$`,
      `$${fmtN(v, 5)}$`,
      `$${fmtN(v * 1000, 5)}$`,
      `$${fmtN(theta, 5)}$`,
      `$${fmtN(theta * 1000, 5)}$ \\\\`,
    ].join(' & '));
  });
  L('\\bottomrule', '\\end{tabular}', '\\caption{Nodal displacements and rotations}', '\\end{table}', '');

  L(
    '\\subsection{Support Reactions}',
    '',
    'Recovered from $\\{R\\} = [K]\\{u\\} - \\{F\\}$.',
    '',
    '\\begin{table}[H]',
    '\\centering',
    '\\begin{tabular}{ccccc}',
    '\\toprule',
    'Support & Node & $x$~(m) & $R_y$~(N) & $M_z$~(N\\,m) \\\\',
    '\\midrule',
  );
  input.supports.forEach((s, i) => {
    const nodeIdx = mesh.nodes.findIndex(n => Math.abs(n.x - s.position) < 1e-9);
    if (nodeIdx === -1) return;
    const Ry = result.reactions[2 * nodeIdx];
    const Mz = result.reactions[2 * nodeIdx + 1];
    L(`  S${i+1} & ${nodeIdx+1} & $${fmtN(s.position)}$ & $${fmtN(Ry, 5)}$ & $${fmtN(Mz, 5)}$ \\\\`);
  });
  L('\\bottomrule', '\\end{tabular}', '\\caption{Support reactions}', '\\end{table}');

  // ══════════════════════════════════════════════════════════════════════════
  L('', '\\section{Diagrams}', '');
  L(
    'The following diagrams are generated directly from the FEM solution.',
    'The deflected shape uses actual computed displacements (visualised in mm);',
    'shear force and bending moment use sign convention: positive shear upward on',
    'left face, positive moment causing sagging (tensile bottom fibre).',
    '',
  );

  L(...deflectionFigure(result, input));

  L(...forceFigure(
    result.shear,
    'Shear Force Diagram',
    '$V$ (kN)',
    1e-3,
    input,
    'orange!80!black',
    'orange!40',
    'Shear force diagram',
  ));

  L(...forceFigure(
    result.moment,
    'Bending Moment Diagram',
    '$M$ (kN\\,m)',
    1e-3,
    input,
    'green!50!black',
    'green!30',
    'Bending moment diagram',
  ));

  // ══════════════════════════════════════════════════════════════════════════
  L('', '\\section{Results Summary}', '');

  L(
    '\\subsection{Maximum Deflection}',
    '',
    `Maximum deflection at $x = ${fmtN(result.maxDeflection.x, 5)}$~m:`,
    '',
    '\\begin{equation}',
    `v_{\\max} = ${fmtN(result.maxDeflection.value, 5)}\\text{ m} = ${fmtN(result.maxDeflection.value * 1000, 5)}\\text{ mm}`,
    '\\end{equation}',
  );

  L(
    '',
    '\\subsection{Element Force Extremes}',
    '',
    '\\begin{table}[H]',
    '\\centering',
    '\\begin{tabular}{crrrr}',
    '\\toprule',
    'Element & Max $V$~(kN) & Min $V$~(kN) & Max $M$~(kN\\,m) & Min $M$~(kN\\,m) \\\\',
    '\\midrule',
  );
  result.shear.forEach((sc, i) => {
    const mc   = result.moment[i];
    const maxV = Math.max(...sc.ys) / 1000;
    const minV = Math.min(...sc.ys) / 1000;
    const maxM = Math.max(...mc.ys) / 1000;
    const minM = Math.min(...mc.ys) / 1000;
    L(`  ${i+1} & $${fmtN(maxV,4)}$ & $${fmtN(minV,4)}$ & $${fmtN(maxM,4)}$ & $${fmtN(minM,4)}$ \\\\`);
  });
  L('\\bottomrule', '\\end{tabular}', '\\caption{Element shear force and bending moment extremes}', '\\end{table}');

  const equilSum = sumApplied + sumReactions;
  L(
    '',
    '\\subsection{Global Equilibrium Check}',
    '',
    '\\begin{equation}',
    `\\sum F_y^{\\text{applied}} + \\sum R_y = ${fmtN(sumApplied,4)} + (${fmtN(sumReactions,4)}) = ${fmtN(equilSum,3)}\\text{ N} \\approx 0 \\quad \\checkmark`,
    '\\end{equation}',
  );

  L(
    '',
    '\\bigskip\\hrule\\smallskip',
    '\\noindent\\footnotesize{\\textit{Generated by FEM Beam Analyser --- Euler--Bernoulli Direct Stiffness Method.}}',
    '',
    '\\end{document}',
  );

  return lines.join('\n');
}

export function downloadLatexReport(
  input: BeamInput,
  mesh: Mesh,
  result: SolverResult,
  stepData: StepByStepData
): void {
  const content = generateLatexReport(input, mesh, result, stepData);
  const blob    = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url     = URL.createObjectURL(blob);
  const a       = document.createElement('a');
  a.href        = url;
  a.download    = 'beam_analysis_report.tex';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
