import React from 'react';
import type { SolverResult, Mesh, BeamInput } from '../../engine/types';
import { fmt } from '../../utils/format';

interface Props {
  result: SolverResult;
  mesh: Mesh;
  input: BeamInput;
}

export default function ResultsTable({ result, mesh, input }: Props) {
  const { displacements, reactions } = result;

  // Find support positions for reaction display
  const supportPositions = new Set(input.supports.map(s => s.position));

  // Maximum and minimum bending moment (signed) and their locations
  let maxM = -Infinity, maxMx = 0;
  let minM =  Infinity, minMx = 0;
  for (const curve of result.moment) {
    for (let i = 0; i < curve.ys.length; i++) {
      if (curve.ys[i] > maxM) { maxM = curve.ys[i]; maxMx = curve.xs[i]; }
      if (curve.ys[i] < minM) { minM = curve.ys[i]; minMx = curve.xs[i]; }
    }
  }
  const yMax = input.yMax && input.yMax > 0 ? input.yMax : null;
  // σ = M·c/I — sign preserved: positive = tensile at bottom fibre, negative = compressive
  const sigmaMax = yMax !== null ? maxM * yMax / input.I : null;
  const sigmaMin = yMax !== null ? minM * yMax / input.I : null;
  // Peak tensile stress anywhere in the beam (either fibre, either zone)
  const sigmaPeakTensile = sigmaMax !== null && sigmaMin !== null
    ? Math.max(sigmaMax, Math.abs(sigmaMin))
    : null;
  const sigmaPeakTensileX = (sigmaMax !== null && sigmaMin !== null)
    ? (Math.abs(sigmaMin) > sigmaMax ? minMx : maxMx)
    : null;

  return (
    <div className="space-y-6">
      {/* Max deflection + max stress summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-blue-800 dark:text-blue-200 mb-2">Maximum Deflection</h3>
          <div className="flex gap-8">
            <div>
              <div className="text-2xl font-mono font-bold text-blue-700 dark:text-blue-300">
                {fmt(result.maxDeflection.value * 1000, 4)} mm
              </div>
              <div className="text-xs text-blue-500">= {fmt(result.maxDeflection.value, 4)} m</div>
            </div>
            <div>
              <div className="text-sm text-blue-600 dark:text-blue-400">Location</div>
              <div className="font-mono text-blue-700 dark:text-blue-300">{fmt(result.maxDeflection.x, 4)} m from left</div>
            </div>
          </div>
        </div>

        <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-red-800 dark:text-red-200 mb-2">Bending Stress  <span className="font-normal text-red-400 dark:text-red-600">(σ = M·c / I)</span></h3>
          {sigmaMax !== null && sigmaMin !== null && sigmaPeakTensile !== null ? (
            <div className="space-y-2">
              <div className="flex gap-6">
                <div>
                  <div className="text-xs text-red-500 dark:text-red-400 mb-0.5">Maximum</div>
                  <div className="text-xl font-mono font-bold text-red-700 dark:text-red-300">
                    {fmt(sigmaMax / 1e6, 4)} MPa
                  </div>
                  <div className="text-xs text-red-400">{fmt(maxMx, 4)} m from left</div>
                </div>
                <div>
                  <div className="text-xs text-red-500 dark:text-red-400 mb-0.5">Minimum</div>
                  <div className="text-xl font-mono font-bold text-red-700 dark:text-red-300">
                    {fmt(sigmaMin / 1e6, 4)} MPa
                  </div>
                  <div className="text-xs text-red-400">{fmt(minMx, 4)} m from left</div>
                </div>
              </div>
              <div className="border-t border-red-100 dark:border-red-900 pt-2">
                <div className="text-xs text-red-500 dark:text-red-400 mb-0.5">
                  Peak tensile stress — max(σ<sub>max</sub>, |σ<sub>min</sub>|)
                </div>
                <div className="text-xl font-mono font-bold text-red-700 dark:text-red-300">
                  {fmt(sigmaPeakTensile / 1e6, 4)} MPa
                </div>
                <div className="text-xs text-red-400">{fmt(sigmaPeakTensileX!, 4)} m from left</div>
              </div>
              <div className="text-xs text-red-400 dark:text-red-600 border-t border-red-100 dark:border-red-900 pt-1">
                Sign convention: + tension at bottom fibre · − compression at bottom fibre
              </div>
            </div>
          ) : (
            <p className="text-xs text-red-400 dark:text-red-600 mt-1">
              Set extreme fibre distance <em>c</em> in Beam Geometry to compute.
            </p>
          )}
        </div>
      </div>

      {/* Nodal displacements */}
      <div>
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Nodal Displacements & Rotations</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-gray-100 dark:bg-gray-800">
                <th className="border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-left">Node</th>
                <th className="border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-right">x (m)</th>
                <th className="border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-right">v (mm)</th>
                <th className="border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-right">θ (mrad)</th>
                <th className="border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-center">Type</th>
              </tr>
            </thead>
            <tbody>
              {mesh.nodes.map(node => {
                const v = displacements[2 * node.id];
                const theta = displacements[2 * node.id + 1];
                const isSupport = supportPositions.has(node.x);
                return (
                  <tr key={node.id} className={isSupport ? 'bg-yellow-50 dark:bg-yellow-950' : 'odd:bg-white dark:odd:bg-gray-900'}>
                    <td className="border border-gray-200 dark:border-gray-700 px-3 py-1 font-mono">{node.id + 1}</td>
                    <td className="border border-gray-200 dark:border-gray-700 px-3 py-1 font-mono text-right">{fmt(node.x, 4)}</td>
                    <td className="border border-gray-200 dark:border-gray-700 px-3 py-1 font-mono text-right text-blue-700 dark:text-blue-400">{fmt(v * 1000, 4)}</td>
                    <td className="border border-gray-200 dark:border-gray-700 px-3 py-1 font-mono text-right text-green-700 dark:text-green-400">{fmt(theta * 1000, 4)}</td>
                    <td className="border border-gray-200 dark:border-gray-700 px-3 py-1 text-center text-gray-500">
                      {isSupport ? '★' : ''}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reactions */}
      <div>
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Support Reactions</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-gray-100 dark:bg-gray-800">
                <th className="border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-left">Support</th>
                <th className="border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-right">x (m)</th>
                <th className="border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-right">Type</th>
                <th className="border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-right">Ry (kN)</th>
                <th className="border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-right">Mz (kN·m)</th>
              </tr>
            </thead>
            <tbody>
              {input.supports.map((s, i) => {
                const nodeIdx = mesh.nodes.findIndex(n => Math.abs(n.x - s.position) < 1e-9);
                if (nodeIdx === -1) return null;
                const Ry = reactions[2 * nodeIdx];
                const Mz = reactions[2 * nodeIdx + 1];
                return (
                  <tr key={s.id} className="odd:bg-white dark:odd:bg-gray-900">
                    <td className="border border-gray-200 dark:border-gray-700 px-3 py-1 font-mono">S{i + 1}</td>
                    <td className="border border-gray-200 dark:border-gray-700 px-3 py-1 font-mono text-right">{fmt(s.position, 4)}</td>
                    <td className="border border-gray-200 dark:border-gray-700 px-3 py-1 text-center capitalize">{s.type}</td>
                    <td className="border border-gray-200 dark:border-gray-700 px-3 py-1 font-mono text-right text-orange-700 dark:text-orange-400">
                      {Math.abs(Ry) > 0.01 ? fmt(Ry / 1000, 4) : '0'}
                    </td>
                    <td className="border border-gray-200 dark:border-gray-700 px-3 py-1 font-mono text-right text-purple-700 dark:text-purple-400">
                      {Math.abs(Mz) > 0.01 ? fmt(Mz / 1000, 4) : '0'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Element extremes */}
      <ElementExtremes result={result} mesh={mesh} />
    </div>
  );
}

function ElementExtremes({ result, mesh }: { result: SolverResult; mesh: Mesh }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Element Force Extremes</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-gray-100 dark:bg-gray-800">
              <th className="border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-left">Elem</th>
              <th className="border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-right">Max V (kN)</th>
              <th className="border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-right">Min V (kN)</th>
              <th className="border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-right">Max M (kN·m)</th>
              <th className="border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-right">Min M (kN·m)</th>
            </tr>
          </thead>
          <tbody>
            {result.shear.map((sc, i) => {
              const mc = result.moment[i];
              const maxV = Math.max(...sc.ys) / 1000;
              const minV = Math.min(...sc.ys) / 1000;
              const maxM = Math.max(...mc.ys) / 1000;
              const minM = Math.min(...mc.ys) / 1000;
              const xi = mesh.nodes[mesh.elements[i]?.nodeI ?? 0]?.x ?? 0;
              const xj = mesh.nodes[mesh.elements[i]?.nodeJ ?? 1]?.x ?? 0;
              return (
                <tr key={sc.elementId} className="odd:bg-white dark:odd:bg-gray-900">
                  <td className="border border-gray-200 dark:border-gray-700 px-3 py-1 font-mono">{i + 1} ({fmt(xi,3)}–{fmt(xj,3)} m)</td>
                  <td className="border border-gray-200 dark:border-gray-700 px-3 py-1 font-mono text-right">{fmt(maxV, 4)}</td>
                  <td className="border border-gray-200 dark:border-gray-700 px-3 py-1 font-mono text-right">{fmt(minV, 4)}</td>
                  <td className="border border-gray-200 dark:border-gray-700 px-3 py-1 font-mono text-right">{fmt(maxM, 4)}</td>
                  <td className="border border-gray-200 dark:border-gray-700 px-3 py-1 font-mono text-right">{fmt(minM, 4)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
