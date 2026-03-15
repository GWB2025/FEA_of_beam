import React, { useEffect, useRef, useState, useCallback } from 'react';
import type { ModalResult, ModeShape, Mesh, BeamInput } from '../../engine/types';
import { postProcess } from '../../engine/postprocess';
import { fmt } from '../../utils/format';

interface Props {
  modalResult: ModalResult;
  mesh: Mesh;
  input: BeamInput;
}

/** Flatten element curves into a single xs/ys pair for Plotly, normalised to max |y| = 1 */
function flattenCurves(mode: ModeShape, mesh: Mesh): { xs: number[]; ys: number[] } {
  const curves = postProcess(mesh, mode.shape);
  const xs: number[] = [];
  const ys: number[] = [];
  for (const curve of curves.deflection) {
    for (let i = 0; i < curve.xs.length; i++) {
      xs.push(curve.xs[i]);
      ys.push(curve.ys[i]);
    }
  }
  // Normalise the interpolated curve (not just nodal values) so max |y| = 1.
  // Higher modes have steep slopes whose cubic Hermite interpolation can overshoot
  // the nodal displacements, giving chart amplitudes > 1 without this step.
  const maxAbs = ys.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  if (maxAbs > 0) {
    for (let i = 0; i < ys.length; i++) ys[i] /= maxAbs;
  }
  return { xs, ys };
}

export default function ModalResults({ modalResult, mesh, input }: Props) {
  const [selectedMode, setSelectedMode] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [animHz, setAnimHz] = useState(0.5);  // visual frequency chosen by user (0.5 Hz = 2 s period)
  const [showHelp, setShowHelp] = useState(false);

  const plotRef = useRef<HTMLDivElement>(null);
  const animFrameRef = useRef<number | null>(null);

  // Store animation state in a ref to avoid stale closures inside rAF
  const animStateRef = useRef<{ active: boolean; startTime: number; animHz: number; baseYs: number[] }>({
    active: false, startTime: 0, animHz: 0.5, baseYs: [],
  });

  const mode: ModeShape | undefined = modalResult.modes[selectedMode];

  // ── Chart drawing ─────────────────────────────────────────────────────────

  const buildTraces = useCallback((xs: number[], ys: number[]) => {
    const traces: object[] = [
      {
        x: xs,
        y: ys,
        type: 'scatter',
        mode: 'lines',
        line: { color: '#7c3aed', width: 2.5 },
        name: 'Mode shape',
      },
      // Zero reference line
      {
        x: [0, input.length],
        y: [0, 0],
        type: 'scatter',
        mode: 'lines',
        line: { color: '#94a3b8', width: 1, dash: 'dot' },
        showlegend: false,
      },
      // Support markers
      ...input.supports.map(s => ({
        x: [s.position],
        y: [0],
        type: 'scatter',
        mode: 'markers',
        marker: { symbol: 'triangle-up', size: 10, color: '#64748b' },
        showlegend: false,
        hoverinfo: 'text',
        text: [`${s.type} @ ${s.position} m`],
      })),
    ];
    return traces;
  }, [input]);

  const buildLayout = useCallback((modeNum: number) => {
    const isDark = document.querySelector('.dark') !== null;
    return {
      height: 280,
      margin: { t: 30, b: 40, l: 60, r: 20 },
      title: { text: `Mode ${modeNum} Shape (normalised)`, font: { size: 13 } },
      xaxis: {
        title: 'x (m)',
        range: [-0.1, input.length + 0.1],
        gridcolor: isDark ? '#374151' : '#e5e7eb',
        tickfont: { size: 11 },
      },
      yaxis: {
        title: 'Normalised displacement',
        zeroline: true,
        zerolinecolor: '#94a3b8',
        gridcolor: isDark ? '#374151' : '#e5e7eb',
        tickfont: { size: 11 },
        range: [-1.5, 1.5],
      },
      paper_bgcolor: 'transparent',
      plot_bgcolor: 'transparent',
      font: { color: isDark ? '#e2e8f0' : '#1e293b' },
      showlegend: false,
    };
  }, [input]);

  // ── Animation loop ────────────────────────────────────────────────────────

  const animLoop = useCallback(() => {
    const state = animStateRef.current;
    if (!state.active) return;
    const t = (performance.now() - state.startTime) / 1000;
    // Use the user-chosen visual frequency, not the physical frequency.
    const scale = Math.cos(2 * Math.PI * state.animHz * t);
    const scaledYs = state.baseYs.map(y => y * scale);
    if (plotRef.current && window.Plotly) {
      window.Plotly.restyle(plotRef.current, { y: [scaledYs] }, [0]);
    }
    animFrameRef.current = requestAnimationFrame(animLoop);
  }, []);

  const stopAnimation = useCallback(() => {
    animStateRef.current.active = false;
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    setIsAnimating(false);
  }, []);

  // ── Redraw on mode change ─────────────────────────────────────────────────

  useEffect(() => {
    stopAnimation();
    if (!mode || !plotRef.current || !window.Plotly) return;

    const { xs, ys } = flattenCurves(mode, mesh);
    animStateRef.current.baseYs = ys;

    const traces = buildTraces(xs, ys);
    const layout = buildLayout(mode.modeNumber);
    window.Plotly.newPlot(plotRef.current, traces, layout, { responsive: true, displayModeBar: false });

    return () => {
      // Do not purge here — stopAnimation handles cleanup, purge on unmount
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMode, modalResult, mesh]);

  // ── Cleanup on unmount ────────────────────────────────────────────────────

  useEffect(() => {
    return () => {
      stopAnimation();
      if (plotRef.current && window.Plotly) {
        window.Plotly.purge(plotRef.current);
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Animate toggle ────────────────────────────────────────────────────────

  const toggleAnimation = useCallback(() => {
    if (isAnimating) {
      stopAnimation();
      // Redraw static shape
      if (mode && plotRef.current && window.Plotly) {
        const { xs, ys } = flattenCurves(mode, mesh);
        const traces = buildTraces(xs, ys);
        const layout = buildLayout(mode.modeNumber);
        window.Plotly.react(plotRef.current, traces, layout, { responsive: true, displayModeBar: false });
      }
    } else {
      if (!mode) return;
      animStateRef.current.active = true;
      animStateRef.current.startTime = performance.now();
      animStateRef.current.animHz = animHz;
      setIsAnimating(true);
      animFrameRef.current = requestAnimationFrame(animLoop);
    }
  }, [isAnimating, mode, mesh, stopAnimation, animLoop, buildTraces, buildLayout]);

  if (modalResult.modes.length === 0) {
    return (
      <div className="text-center text-gray-400 dark:text-gray-600 py-8 text-sm">
        No modes could be computed. Check that the structure has free DOFs.
      </div>
    );
  }

  return (
    <div className="space-y-4">

      {/* ── Frequency table ────────────────────────────────────────────────── */}
      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
          <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Natural Frequencies</span>
          <button
            onClick={() => setShowHelp(true)}
            className="text-xs px-2 py-0.5 rounded border border-violet-300 dark:border-violet-700 text-violet-600 dark:text-violet-400 hover:bg-violet-50 dark:hover:bg-violet-950"
          >
            ? Help
          </button>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-gray-500 dark:text-gray-400 uppercase">
              <th className="px-3 py-2 text-left">Mode</th>
              <th className="px-3 py-2 text-right">ω (rad/s)</th>
              <th className="px-3 py-2 text-right">f (Hz)</th>
              <th className="px-3 py-2 text-right">T (s)</th>
            </tr>
          </thead>
          <tbody>
            {modalResult.modes.map((m, i) => (
              <tr
                key={m.modeNumber}
                onClick={() => setSelectedMode(i)}
                className={`cursor-pointer border-t border-gray-100 dark:border-gray-800 hover:bg-violet-50 dark:hover:bg-violet-950 transition-colors ${
                  i === selectedMode ? 'bg-violet-50 dark:bg-violet-950 font-medium' : ''
                }`}
              >
                <td className="px-3 py-2">{m.modeNumber}</td>
                <td className="px-3 py-2 text-right font-mono">{fmt(m.omega)}</td>
                <td className="px-3 py-2 text-right font-mono">{fmt(m.frequency)}</td>
                <td className="px-3 py-2 text-right font-mono">{isFinite(m.period) ? fmt(m.period) : '∞'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Mode selector + animate button ────────────────────────────────── */}
      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-xs text-gray-500 dark:text-gray-400 shrink-0">Mode shape:</span>
        {modalResult.modes.map((m, i) => (
          <button
            key={m.modeNumber}
            onClick={() => setSelectedMode(i)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
              i === selectedMode
                ? 'bg-violet-600 text-white'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-violet-100 dark:hover:bg-violet-900 hover:text-violet-700 dark:hover:text-violet-300'
            }`}
          >
            {m.modeNumber}
          </button>
        ))}

        <div className="ml-auto flex items-center gap-2">
          <label className="text-xs text-gray-500 dark:text-gray-400 shrink-0">Speed:</label>
          <input
            type="range"
            min={0.1}
            max={5}
            step={0.1}
            value={animHz}
            onChange={e => {
              const hz = parseFloat(e.target.value);
              setAnimHz(hz);
              animStateRef.current.animHz = hz;  // live update while animating
            }}
            className="w-20 accent-violet-600"
          />
          <span className="text-xs font-mono text-gray-600 dark:text-gray-400 w-12">{animHz.toFixed(1)} Hz</span>
          <button
            onClick={toggleAnimation}
            className={`px-4 py-1 rounded text-xs font-medium transition-colors ${
              isAnimating
                ? 'bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300 hover:bg-red-200 dark:hover:bg-red-800'
                : 'bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 hover:bg-green-200 dark:hover:bg-green-800'
            }`}
          >
            {isAnimating ? '⏹ Stop' : '▶ Animate'}
          </button>
        </div>
      </div>

      {/* ── Mode shape chart ───────────────────────────────────────────────── */}
      <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-2">
        <div ref={plotRef} />
      </div>

      {mode && (
        <p className="text-xs text-gray-400 dark:text-gray-600">
          Mode {mode.modeNumber}: ω = {fmt(mode.omega)} rad/s · f = {fmt(mode.frequency)} Hz ·{' '}
          T = {isFinite(mode.period) ? fmt(mode.period) : '∞'} s
          {isAnimating && ` · Animating at ${animHz.toFixed(1)} Hz visual (${fmt(mode.frequency)} Hz physical)`}
        </p>
      )}

      {/* ── Help Modal ─────────────────────────────────────────────────────── */}
      {showHelp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
          onClick={() => setShowHelp(false)}
        >
          <div
            className="bg-white dark:bg-gray-900 rounded-lg shadow-2xl w-full max-w-xl mx-4 max-h-[85vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700 shrink-0">
              <h3 className="font-semibold text-sm">Modal Analysis — Theory & Reference</h3>
              <button onClick={() => setShowHelp(false)} className="text-gray-400 hover:text-gray-600 text-lg leading-none">✕</button>
            </div>
            <div className="overflow-y-auto p-4 text-xs space-y-4 leading-relaxed text-gray-700 dark:text-gray-300">

              <section>
                <p className="font-semibold text-gray-900 dark:text-gray-100 mb-1">What is modal analysis?</p>
                <p>
                  Modal analysis finds the natural frequencies and mode shapes of an undamped structure
                  by solving the free-vibration problem. The result answers: "At what frequencies will
                  this beam resonate, and what shape will it deform into at each resonance?"
                </p>
              </section>

              <section>
                <p className="font-semibold text-gray-900 dark:text-gray-100 mb-1">Governing equation</p>
                <p>
                  The generalised eigenvalue problem for free, undamped vibration is:
                </p>
                <pre className="bg-gray-100 dark:bg-gray-800 rounded px-3 py-2 mt-1 font-mono text-[11px] whitespace-pre-wrap">
{`[K] {φ} = ω² [M] {φ}`}
                </pre>
                <p className="mt-1">
                  where <strong>[K]</strong> is the global stiffness matrix, <strong>[M]</strong> is the
                  global mass matrix, <strong>ω</strong> is the natural circular frequency (rad/s), and{' '}
                  <strong>{'{φ}'}</strong> is the mode shape vector (eigenvector).
                </p>
              </section>

              <section>
                <p className="font-semibold text-gray-900 dark:text-gray-100 mb-1">Consistent element mass matrix</p>
                <p>
                  Each Euler–Bernoulli beam element contributes a 4×4 consistent mass matrix
                  (DOF order: v_i, θ_i, v_j, θ_j):
                </p>
                <pre className="bg-gray-100 dark:bg-gray-800 rounded px-3 py-2 mt-1 font-mono text-[11px] whitespace-pre-wrap">
{`         ρ·A·L
M_el =  ────────  ×
           420

  ⎡ 156    22L    54   -13L ⎤
  ⎢  22L    4L²   13L   -3L²⎥
  ⎢  54    13L   156   -22L ⎥
  ⎣ -13L   -3L²  -22L    4L²⎦`}
                </pre>
                <p className="mt-1">
                  where ρ is density (kg/m³), A is cross-sectional area (m²), and L is element length (m).
                </p>
              </section>

              <section>
                <p className="font-semibold text-gray-900 dark:text-gray-100 mb-1">Solution algorithm</p>
                <ol className="list-decimal list-inside space-y-1 pl-1">
                  <li>Assemble global [K] and [M] over all elements.</li>
                  <li>Remove constrained DOFs (boundary conditions) to get [K_red] and [M_red].</li>
                  <li>Form A = M_red⁻¹ K_red column-by-column using LU decomposition.</li>
                  <li>Solve the standard eigenvalue problem: A {'{φ}'} = ω² {'{φ}'}.</li>
                  <li>Sort eigenvalues ascending; take the first N modes requested.</li>
                  <li>Expand each eigenvector back to full DOF size (zeros at fixed DOFs).</li>
                  <li>Normalise each mode shape so max |transverse displacement| = 1.</li>
                </ol>
              </section>

              <section>
                <p className="font-semibold text-gray-900 dark:text-gray-100 mb-1">Output quantities</p>
                <table className="w-full border-collapse">
                  <tbody>
                    {[
                      ['ω (rad/s)', 'Angular natural frequency. ω = √λ where λ is the eigenvalue.'],
                      ['f (Hz)', 'Natural frequency in cycles per second. f = ω / (2π).'],
                      ['T (s)', 'Natural period. T = 1/f. Infinite (∞) for a rigid-body mode (ω ≈ 0).'],
                    ].map(([sym, desc]) => (
                      <tr key={sym} className="border-b border-gray-100 dark:border-gray-800">
                        <td className="font-mono pr-3 py-1 text-violet-600 dark:text-violet-400 whitespace-nowrap">{sym}</td>
                        <td className="py-1">{desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              <section>
                <p className="font-semibold text-gray-900 dark:text-gray-100 mb-1">Mode shape chart</p>
                <p>
                  Mode shapes are plotted as normalised transverse displacement vs. position.
                  The y-axis is dimensionless: the peak deflection is scaled to ±1.
                  The full cubic-Hermite interpolated curve (not just nodal values) is normalised,
                  so the chart amplitude is always bounded to [−1, 1] even for higher modes where
                  rotation DOFs can cause overshoot between nodes.
                </p>
              </section>

              <section>
                <p className="font-semibold text-gray-900 dark:text-gray-100 mb-1">Critical speed guidance (rotating machinery)</p>
                <p>
                  A shaft reaches a <strong>critical speed</strong> when its running speed matches a
                  natural frequency. Dangerous resonance builds up rapidly near critical speeds. As a
                  rule of thumb:
                </p>
                <ul className="list-disc list-inside space-y-1 pl-1 mt-1">
                  <li>Keep all natural frequencies <strong>at least 20–25% away</strong> from the running speed and its harmonics (2×, 3×, …).</li>
                  <li>
                    <strong>Sub-critical operation</strong> (all f_n above running speed): preferred — the
                    machine passes through no critical speed during run-up.
                  </li>
                  <li>
                    <strong>Super-critical operation</strong> (running speed above one or more f_n): acceptable
                    if the critical speed is traversed quickly and damping is sufficient.
                  </li>
                  <li>Example: shaft at 3000 RPM (50 Hz) — target separation from 50 Hz, 100 Hz, 150 Hz by ≥ ±20%.</li>
                </ul>
              </section>

              <section>
                <p className="font-semibold text-gray-900 dark:text-gray-100 mb-1">Model limitations</p>
                <ul className="list-disc list-inside space-y-1 pl-1">
                  <li>Euler–Bernoulli beam theory: no shear deformation or rotary inertia (less accurate for deep beams or very high modes).</li>
                  <li>Undamped model: damping shifts resonance peaks and limits amplitude but is not included here.</li>
                  <li>Bending modes only: torsional and axial modes are not computed.</li>
                  <li>No gyroscopic effects: important for rotating shafts but not modelled here.</li>
                  <li>Bearing stiffness not included: supports are modelled as ideal pins or fixed ends.</li>
                  <li>Uniform cross-section assumed across each element (ρ and A are global constants).</li>
                </ul>
              </section>

            </div>
          </div>
        </div>
      )}
    </div>
  );
}
