import React, { useState } from 'react';
import type { StepByStepData, Mesh } from '../../engine/types';
import { fmt } from '../../utils/format';

interface Props {
  data: StepByStepData;
  mesh: Mesh;
}

export default function StepByStep({ data, mesh }: Props) {
  const [openStep, setOpenStep] = useState<number>(0);

  const steps = [
    { title: 'Element Stiffness Matrices [k]ₑ', content: <ElementStiffnessStep data={data} mesh={mesh} /> },
    { title: 'Global Stiffness Matrix [K]', content: <MatrixStep matrix={data.globalStiffness} label="K" /> },
    { title: 'Load Vector {F}', content: <VectorStep vec={data.loadVector} label="F" mesh={mesh} /> },
    { title: 'Boundary Conditions & Reduced System', content: <BoundaryStep data={data} mesh={mesh} /> },
    { title: 'Solution: Displacements & Rotations', content: <DisplacementsStep data={data} mesh={mesh} /> },
    { title: 'Reaction Forces', content: <ReactionsStep data={data} mesh={mesh} /> },
  ];

  return (
    <div className="space-y-2 text-sm">
      <div className="bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded p-3 text-xs text-amber-800 dark:text-amber-200">
        Educational mode shows the full matrix formulation. Matrices may be large for fine meshes.
      </div>
      {steps.map((step, i) => (
        <div key={i} className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
          <button
            className="w-full flex items-center justify-between px-4 py-2.5 bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-750 text-left"
            onClick={() => setOpenStep(openStep === i ? -1 : i)}
          >
            <span className="font-medium text-gray-700 dark:text-gray-300">
              <span className="text-blue-600 dark:text-blue-400 font-mono mr-2">{i + 1}.</span>
              {step.title}
            </span>
            <span className="text-gray-400 text-lg">{openStep === i ? '▲' : '▼'}</span>
          </button>
          {openStep === i && (
            <div className="p-4 bg-white dark:bg-gray-900 overflow-x-auto">
              {step.content}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function ElementStiffnessStep({ data, mesh }: { data: StepByStepData; mesh: Mesh }) {
  const [selected, setSelected] = useState(0);
  const el = data.elementStiffnessMatrices[selected];
  const meshEl = mesh.elements[selected];
  const xi = mesh.nodes[meshEl.nodeI].x;
  const xj = mesh.nodes[meshEl.nodeJ].x;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        {data.elementStiffnessMatrices.map((_, i) => (
          <button key={i}
            onClick={() => setSelected(i)}
            className={`text-xs px-2 py-1 rounded ${i === selected ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-800 hover:bg-gray-200'}`}
          >
            Elem {i + 1}
          </button>
        ))}
      </div>
      <p className="text-xs text-gray-500">
        Element {selected + 1}: x = [{fmt(xi, 4)}, {fmt(xj, 4)}] m, l = {fmt(meshEl.length, 4)} m,
        E = {fmt(meshEl.E, 4)} Pa, I = {fmt(meshEl.I, 4)} m⁴, EI = {fmt(meshEl.E * meshEl.I, 4)} N·m²
      </p>
      <p className="text-xs text-gray-500">DOFs: [v_{meshEl.nodeI+1}, θ_{meshEl.nodeI+1}, v_{meshEl.nodeJ+1}, θ_{meshEl.nodeJ+1}]</p>
      <MatrixDisplay matrix={el.k} />
    </div>
  );
}

function MatrixStep({ matrix, label }: { matrix: number[][]; label: string }) {
  const n = matrix.length;
  if (n > 20) {
    return <p className="text-xs text-gray-500">Matrix is {n}×{n} — too large to display inline. Use a coarser mesh or fewer subdivisions.</p>;
  }
  return (
    <div className="space-y-2">
      <p className="text-xs text-gray-500">[{label}] — {n}×{n} symmetric matrix</p>
      <MatrixDisplay matrix={matrix} />
    </div>
  );
}

function VectorStep({ vec, label, mesh }: { vec: number[]; label: string; mesh: Mesh }) {
  return (
    <div className="space-y-2">
      <p className="text-xs text-gray-500">{'{'+label+'}'} — {vec.length} entries</p>
      <table className="text-xs font-mono border-collapse">
        <tbody>
          {vec.map((v, i) => {
            const nodeId = Math.floor(i / 2);
            const dofType = i % 2 === 0 ? 'v' : 'θ';
            return (
              <tr key={i} className={Math.abs(v) > 1e-12 ? 'text-blue-700 dark:text-blue-300' : 'text-gray-400'}>
                <td className="pr-3 text-gray-400">F_{i+1} ({dofType}_{nodeId+1})</td>
                <td className="pr-2 text-right">{fmt(v, 4)}</td>
                <td className="text-gray-400 text-xs">{i % 2 === 0 ? 'N' : 'N·m'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function BoundaryStep({ data, mesh }: { data: StepByStepData; mesh: Mesh }) {
  const { freeDOFs, reducedK, reducedF } = data;
  const n = reducedK.length;
  const tooLarge = n > 20;

  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">Free DOFs (after applying constraints):</p>
        <div className="flex flex-wrap gap-1">
          {freeDOFs.map(d => {
            const nodeId = Math.floor(d / 2);
            const dofType = d % 2 === 0 ? 'v' : 'θ';
            return (
              <span key={d} className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 rounded px-1.5 py-0.5 font-mono">
                DOF {d+1} ({dofType}_{nodeId+1})
              </span>
            );
          })}
        </div>
      </div>
      <div>
        <p className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">Reduced system [K_r]{'{u_r}'} = {'{F_r}'}:</p>
        {tooLarge
          ? <p className="text-xs text-gray-500">System is {n}×{n} — too large to display. Use fewer subdivisions.</p>
          : <MatrixDisplay matrix={reducedK} />
        }
      </div>
      <div>
        <p className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">Reduced force vector {'{F_r}'}:</p>
        <div className="flex gap-2 flex-wrap">
          {reducedF.map((v, i) => (
            <span key={i} className="text-xs font-mono bg-gray-100 dark:bg-gray-800 rounded px-1.5 py-0.5">
              {fmt(v, 4)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function DisplacementsStep({ data, mesh }: { data: StepByStepData; mesh: Mesh }) {
  return (
    <div className="space-y-2">
      <p className="text-xs text-gray-500 mb-2">Solution vector {'{u}'} after back-substitution:</p>
      <table className="text-xs font-mono border-collapse">
        <thead>
          <tr className="text-gray-500">
            <th className="pr-4 text-left font-normal">DOF</th>
            <th className="pr-4 text-right font-normal">Value (m or rad)</th>
            <th className="pr-4 text-right font-normal">mm / mrad</th>
          </tr>
        </thead>
        <tbody>
          {data.displacements.map((v, i) => {
            const nodeId = Math.floor(i / 2);
            const isDisp = i % 2 === 0;
            return (
              <tr key={i} className={Math.abs(v) > 1e-15 ? 'text-blue-700 dark:text-blue-300' : 'text-gray-400'}>
                <td className="pr-4">{isDisp ? `v` : `θ`}_{nodeId + 1}</td>
                <td className="pr-4 text-right">{fmt(v, 5)}</td>
                <td className="pr-4 text-right text-gray-500">{fmt(v * 1000, 5)} {isDisp ? 'mm' : 'mrad'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ReactionsStep({ data, mesh }: { data: StepByStepData; mesh: Mesh }) {
  const nonZero = data.reactions.map((r, i) => ({ r, i })).filter(x => Math.abs(x.r) > 0.01);
  return (
    <div className="space-y-2">
      <p className="text-xs text-gray-500 mb-2">Back-substitution: {'{R}'} = [K]{'{u}'} − {'{F}'}. Non-zero at constrained DOFs only.</p>
      <table className="text-xs font-mono border-collapse">
        <thead>
          <tr className="text-gray-500">
            <th className="pr-4 text-left font-normal">DOF</th>
            <th className="pr-4 text-left font-normal">Node</th>
            <th className="pr-4 text-right font-normal">Reaction</th>
            <th className="pr-4 text-right font-normal">Unit</th>
          </tr>
        </thead>
        <tbody>
          {nonZero.map(({ r, i }) => {
            const nodeId = Math.floor(i / 2);
            const isForce = i % 2 === 0;
            return (
              <tr key={i} className="text-orange-700 dark:text-orange-300">
                <td className="pr-4">{isForce ? 'Ry' : 'Mz'}_{nodeId + 1}</td>
                <td className="pr-4 text-gray-500">x = {fmt(mesh.nodes[nodeId]?.x ?? 0, 4)} m</td>
                <td className="pr-4 text-right">{fmt(isForce ? r / 1000 : r / 1000, 5)}</td>
                <td className="pr-4">{isForce ? 'kN' : 'kN·m'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function MatrixDisplay({ matrix }: { matrix: number[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="matrix-table border-collapse text-xs font-mono">
        <tbody>
          {matrix.map((row, i) => (
            <tr key={i}>
              {row.map((val, j) => (
                <td key={j} className={`px-2 py-0.5 border border-gray-200 dark:border-gray-700 text-right ${Math.abs(val) < 1e-10 ? 'text-gray-300 dark:text-gray-700' : 'text-gray-800 dark:text-gray-200'}`}>
                  {fmt(val, 3)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
