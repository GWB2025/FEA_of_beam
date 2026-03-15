import React, { useState } from 'react';
import type { BeamInput, Support, Load, SupportType } from '../../engine/types';
import { fmt } from '../../utils/format';
import NumericInput from './NumericInput';
import Tooltip, { InfoLabel } from '../Tooltip';

interface Props {
  input: BeamInput;
  onChange: (input: BeamInput) => void;
  onSolve: () => void;
}

let idCounter = 100;
const newId = () => `id_${idCounter++}`;

// Conversion factors TO SI (multiply display value by factor to get SI value)
const LENGTH_UNITS = { m: 1, cm: 0.01, mm: 0.001 } as const;
type LenUnit = keyof typeof LENGTH_UNITS;

const E_UNITS = { 'N/m²': 1, 'N/cm²': 1e4 } as const;
type EUnit = keyof typeof E_UNITS;

const I_UNITS = { 'm⁴': 1, 'cm⁴': 1e-8 } as const;
type IUnit = keyof typeof I_UNITS;

const RHO_UNITS = { 'kg/m³': 1, 'g/cm³': 1000 } as const;
type RhoUnit = keyof typeof RHO_UNITS;

const AREA_UNITS = { 'm²': 1, 'cm²': 1e-4, 'mm²': 1e-6 } as const;
type AreaUnit = keyof typeof AREA_UNITS;

const YMAX_UNITS = { m: 1, cm: 0.01, mm: 0.001 } as const;
type YMaxUnit = keyof typeof YMAX_UNITS;

const unitSelectClass = "border rounded px-1 py-1 text-xs dark:bg-gray-800 dark:border-gray-600";
const numInputClass = "w-24 border rounded px-2 py-1 text-right dark:bg-gray-800 dark:border-gray-600";

export default function InputPanel({ input, onChange, onSolve }: Props) {
  const update = (partial: Partial<BeamInput>) => onChange({ ...input, ...partial });

  const [lenUnit, setLenUnit] = useState<LenUnit>('m');
  const [eUnit, setEUnit]     = useState<EUnit>('N/m²');
  const [iUnit, setIUnit]     = useState<IUnit>('m⁴');
  const [rhoUnit, setRhoUnit] = useState<RhoUnit>('kg/m³');
  const [areaUnit, setAreaUnit] = useState<AreaUnit>('m²');
  const [yMaxUnit, setYMaxUnit] = useState<YMaxUnit>('mm');
  const [showJsonHelp, setShowJsonHelp] = useState(false);

  const lf = LENGTH_UNITS[lenUnit]; // length factor: SI = display * lf

  // ── Supports ──────────────────────────────────────────────────────────────
  const addSupport = () =>
    update({ supports: [...input.supports, { id: newId(), position: input.length / 2, type: 'pinned' }] });

  const updateSupport = (id: string, patch: Partial<Support>) =>
    update({ supports: input.supports.map(s => s.id === id ? { ...s, ...patch } : s) });

  const removeSupport = (id: string) =>
    update({ supports: input.supports.filter(s => s.id !== id) });

  // ── Loads ──────────────────────────────────────────────────────────────────
  const addPointForce = () =>
    update({ loads: [...input.loads, { id: newId(), type: 'point_force', position: input.length / 2, magnitude: -10000 }] });

  const addPointMoment = () =>
    update({ loads: [...input.loads, { id: newId(), type: 'point_moment', position: input.length / 2, magnitude: 10000 }] });

  const addUDL = () =>
    update({ loads: [...input.loads, { id: newId(), type: 'udl', start: 0, end: input.length, magnitude: -5000 }] });

  const addTriangular = () =>
    update({ loads: [...input.loads, { id: newId(), type: 'triangular', start: 0, end: input.length, magnitudeStart: 0, magnitudeEnd: -5000 }] });

  const updateLoad = (id: string, patch: Record<string, number | string>) =>
    update({ loads: input.loads.map(l => l.id === id ? { ...l, ...patch } : l) as Load[] });

  const removeLoad = (id: string) =>
    update({ loads: input.loads.filter(l => l.id !== id) });

  // JSON export / import
  const handleExport = () => {
    const blob = new Blob([JSON.stringify(input, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'beam_problem.json'; a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try { onChange(JSON.parse(ev.target!.result as string)); } catch { alert('Invalid JSON'); }
    };
    reader.readAsText(file);
  };

  return (
    <div className="p-4 space-y-5 text-sm">

      {/* ── Comment (from JSON _comment field) ── */}
      {input._comment !== undefined ? (
        <div className="flex items-start gap-2 bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded px-3 py-2">
          <span className="text-blue-400 shrink-0 mt-0.5">💬</span>
          <textarea
            value={input._comment}
            onChange={e => update({ _comment: e.target.value })}
            rows={2}
            placeholder="Problem description…"
            className="flex-1 bg-transparent text-xs text-blue-800 dark:text-blue-200 resize-none outline-none leading-relaxed"
          />
          <button
            onClick={() => { const { _comment, ...rest } = input; onChange(rest as BeamInput); }}
            title="Remove comment"
            className="text-blue-300 hover:text-blue-500 dark:hover:text-blue-200 shrink-0 text-xs leading-none mt-0.5"
          >✕</button>
        </div>
      ) : (
        <button
          onClick={() => update({ _comment: '' })}
          className="w-full text-xs text-gray-400 dark:text-gray-600 border border-dashed border-gray-300 dark:border-gray-700 rounded py-1 hover:border-blue-300 hover:text-blue-400 transition-colors"
        >
          + Add description
        </button>
      )}

      {/* ── Geometry & Properties ── */}
      <section>
        <h2 className="font-semibold text-blue-700 dark:text-blue-400 uppercase text-xs tracking-wider mb-2">Beam Geometry</h2>
        <div className="space-y-2">

          {/* Length + unit selector (applies to all positions) */}
          <div className="flex items-center justify-between gap-2">
            <InfoLabel label="Length" tooltip="Total beam length. The unit selected here also applies to all position fields below." className="text-gray-600 dark:text-gray-400 shrink-0" />
            <div className="flex items-center gap-1">
              <NumericInput
                value={input.length / lf}
                onChange={v => update({ length: Math.max(lf * 0.001, v * lf) })}
                className={numInputClass}
                tooltip="Total beam length in the selected unit. Accepts scientific notation (e.g. 1.5e3)."
              />
              <select
                value={lenUnit}
                onChange={e => setLenUnit(e.target.value as LenUnit)}
                className={unitSelectClass}
              >
                {(Object.keys(LENGTH_UNITS) as LenUnit[]).map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>
          <p className="text-xs text-gray-400 -mt-1">
            Length unit also applies to all positions below.
          </p>

          {/* E */}
          <div className="flex items-center justify-between gap-2">
            <InfoLabel label="E" tooltip="Young's modulus – elastic stiffness of the material (e.g. 200e9 N/m² for steel, 70e9 for aluminium)." className="text-gray-600 dark:text-gray-400 shrink-0" />
            <div className="flex items-center gap-1">
              <NumericInput
                value={input.E / E_UNITS[eUnit]}
                onChange={v => update({ E: Math.max(1e-6, v) * E_UNITS[eUnit] })}
                placeholder="e.g. 2e7"
                className={numInputClass}
                tooltip="Young's modulus in the selected unit. Accepts scientific notation (e.g. 200e9 for steel in N/m²)."
              />
              <select value={eUnit} onChange={e => setEUnit(e.target.value as EUnit)} className={unitSelectClass}>
                {Object.keys(E_UNITS).map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>

          {/* I */}
          <div className="flex items-center justify-between gap-2">
            <InfoLabel label="I" tooltip="Second moment of area of the cross-section about the bending axis (e.g. 1e-4 m⁴). Determines bending stiffness EI." className="text-gray-600 dark:text-gray-400 shrink-0" />
            <div className="flex items-center gap-1">
              <NumericInput
                value={input.I / I_UNITS[iUnit]}
                onChange={v => update({ I: Math.max(1e-30, v) * I_UNITS[iUnit] })}
                placeholder="e.g. 2500"
                className={numInputClass}
                tooltip="Second moment of area in the selected unit. Accepts scientific notation (e.g. 2.5e-5 for m⁴)."
              />
              <select value={iUnit} onChange={e => setIUnit(e.target.value as IUnit)} className={unitSelectClass}>
                {Object.keys(I_UNITS).map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>

          {/* yMax (extreme fibre distance) */}
          <div className="flex items-center justify-between gap-2">
            <InfoLabel label="c (extreme fibre)" tooltip="Distance from the neutral axis to the outermost fibre of the cross-section. Used to compute bending stress σ = M·c / I. Leave as 0 to skip stress calculation." className="text-gray-600 dark:text-gray-400 shrink-0" />
            <div className="flex items-center gap-1">
              <NumericInput
                value={(input.yMax ?? 0) / YMAX_UNITS[yMaxUnit]}
                onChange={v => update({ yMax: Math.max(0, v) * YMAX_UNITS[yMaxUnit] })}
                placeholder="e.g. 100"
                className={numInputClass}
                tooltip="Extreme fibre distance c (half-depth for symmetric sections). σ_max = M_max · c / I."
              />
              <select value={yMaxUnit} onChange={e => setYMaxUnit(e.target.value as YMaxUnit)} className={unitSelectClass}>
                {(Object.keys(YMAX_UNITS) as YMaxUnit[]).map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>

          {/* Subdivisions */}
          <label className="flex items-center justify-between gap-2">
            <InfoLabel label="Subdivisions / span" tooltip="Number of Euler-Bernoulli elements per span between adjacent nodes. More elements improve accuracy for distributed loads." className="text-gray-600 dark:text-gray-400" />
            <NumericInput
              value={input.elementDivisions}
              onChange={v => update({ elementDivisions: Math.max(1, Math.round(v)) })}
              className="w-28 border rounded px-2 py-1 text-right dark:bg-gray-800 dark:border-gray-600"
              tooltip="Integer ≥ 1. More elements improve accuracy for distributed loads but increase computation."
            />
          </label>
        </div>
        <p className="text-xs text-gray-400 mt-1">
          EI = {fmt(input.E * input.I)} N·m²
          {' '}({fmt(input.E / E_UNITS[eUnit])} {eUnit} · {fmt(input.I / I_UNITS[iUnit])} {iUnit})
        </p>
      </section>

      {/* ── Dynamic Properties ── */}
      <section>
        <h2 className="font-semibold text-violet-700 dark:text-violet-400 uppercase text-xs tracking-wider mb-2">Dynamic Properties</h2>
        <p className="text-xs text-gray-400 dark:text-gray-500 -mt-1 mb-2">
          Set ρ &amp; A to enable modal analysis. Leave as 0 to skip.
        </p>
        <div className="space-y-2">

          {/* ρ (density) */}
          <div className="flex items-center justify-between gap-2">
            <InfoLabel label="ρ (density)" tooltip="Material density. Set > 0 to enable modal analysis." className="text-gray-600 dark:text-gray-400 shrink-0" />
            <div className="flex items-center gap-1">
              <NumericInput
                value={(input.rho ?? 0) / RHO_UNITS[rhoUnit]}
                onChange={v => update({ rho: Math.max(0, v) * RHO_UNITS[rhoUnit] })}
                placeholder="e.g. 7850"
                className={numInputClass}
                tooltip="Density of the beam material (e.g. 7850 kg/m³ for steel). Set to 0 to skip modal analysis."
              />
              <select value={rhoUnit} onChange={e => setRhoUnit(e.target.value as RhoUnit)} className={unitSelectClass}>
                {(Object.keys(RHO_UNITS) as RhoUnit[]).map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>

          {/* A (cross-sectional area) */}
          <div className="flex items-center justify-between gap-2">
            <InfoLabel label="A (area)" tooltip="Cross-sectional area of the beam. Set > 0 to enable modal analysis." className="text-gray-600 dark:text-gray-400 shrink-0" />
            <div className="flex items-center gap-1">
              <NumericInput
                value={(input.area ?? 0) / AREA_UNITS[areaUnit]}
                onChange={v => update({ area: Math.max(0, v) * AREA_UNITS[areaUnit] })}
                placeholder="e.g. 0.01"
                className={numInputClass}
                tooltip="Cross-sectional area in the selected unit (e.g. 0.01 m² = 100 cm²)."
              />
              <select value={areaUnit} onChange={e => setAreaUnit(e.target.value as AreaUnit)} className={unitSelectClass}>
                {(Object.keys(AREA_UNITS) as AreaUnit[]).map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>

          {/* Modes count */}
          <div className="flex items-center justify-between gap-2">
            <InfoLabel label="Modes" tooltip="Number of natural frequencies and mode shapes to compute (1–10)." className="text-gray-600 dark:text-gray-400 shrink-0" />
            <NumericInput
              value={input.nModes ?? 6}
              onChange={v => update({ nModes: Math.min(10, Math.max(1, Math.round(v))) })}
              className={numInputClass}
              tooltip="Integer 1–10. Number of modes to compute in modal analysis."
            />
          </div>

          {/* ρA display */}
          {(input.rho ?? 0) > 0 && (input.area ?? 0) > 0 && (
            <p className="text-xs text-violet-600 dark:text-violet-400">
              ρA = {fmt((input.rho ?? 0) * (input.area ?? 0))} kg/m
            </p>
          )}
        </div>
      </section>

      {/* ── Supports ── */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-semibold text-blue-700 dark:text-blue-400 uppercase text-xs tracking-wider">Supports</h2>
          <Tooltip text="Add a new support constraint" position="left" width="w-44">
            <button onClick={addSupport} className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 rounded px-2 py-0.5 hover:bg-blue-200">+ Add</button>
          </Tooltip>
        </div>
        <div className="space-y-2">
          {input.supports.map(s => (
            <div key={s.id} className="flex items-center gap-1.5 bg-gray-50 dark:bg-gray-800 rounded p-2">
              <select
                value={s.type}
                onChange={e => updateSupport(s.id, { type: e.target.value as SupportType })}
                className="border rounded px-1 py-0.5 text-xs dark:bg-gray-700 dark:border-gray-600"
              >
                <option value="pinned">Pinned</option>
                <option value="roller">Roller</option>
                <option value="fixed">Fixed</option>
                <option value="free">Free</option>
              </select>
              <span className="text-xs text-gray-500">@</span>
              <NumericInput
                value={s.position / lf}
                onChange={v => updateSupport(s.id, { position: v * lf })}
                className="w-20 border rounded px-1 py-0.5 text-xs text-right dark:bg-gray-700 dark:border-gray-600"
                tooltip="Distance from the left end of the beam."
              />
              <span className="text-xs text-gray-400">{lenUnit}</span>
              <button onClick={() => removeSupport(s.id)} className="ml-auto text-red-400 hover:text-red-600 text-xs">✕</button>
            </div>
          ))}
          {input.supports.length === 0 && <p className="text-xs text-gray-400 italic">No supports defined</p>}
        </div>
      </section>

      {/* ── Loads ── */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-semibold text-blue-700 dark:text-blue-400 uppercase text-xs tracking-wider">Loads</h2>
          <div className="flex gap-1">
            <Tooltip text="Add a concentrated point force (N)" position="bottom" width="w-44">
              <button onClick={addPointForce}  className="text-xs bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 rounded px-1.5 py-0.5 hover:bg-green-200">+F</button>
            </Tooltip>
            <Tooltip text="Add a concentrated point moment (N·m)" position="bottom" width="w-48">
              <button onClick={addPointMoment} className="text-xs bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 rounded px-1.5 py-0.5 hover:bg-green-200">+M</button>
            </Tooltip>
            <Tooltip text="Add a uniformly distributed load (N/m)" position="bottom" width="w-48">
              <button onClick={addUDL}         className="text-xs bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 rounded px-1.5 py-0.5 hover:bg-green-200">+UDL</button>
            </Tooltip>
            <Tooltip text="Add a linearly varying (triangular) distributed load" position="bottom" width="w-52">
              <button onClick={addTriangular}  className="text-xs bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 rounded px-1.5 py-0.5 hover:bg-green-200">+▽</button>
            </Tooltip>
          </div>
        </div>
        <div className="space-y-2">
          {input.loads.map(load => (
            <LoadRow
              key={load.id}
              load={load}
              beamLength={input.length}
              lenUnit={lenUnit}
              lenFactor={lf}
              onUpdate={updateLoad}
              onRemove={removeLoad}
            />
          ))}
          {input.loads.length === 0 && <p className="text-xs text-gray-400 italic">No loads defined</p>}
        </div>
      </section>

      {/* ── Solve ── */}
      <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
        <button
          onClick={onSolve}
          title="Run the FEM analysis using the Direct Stiffness Method"
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded py-2.5 text-sm shadow transition-colors"
        >
          Solve
        </button>
      </div>

      {/* ── JSON Export/Import ── */}
      <div className="flex gap-2">
        <button onClick={handleExport} title="Download the current beam problem as a JSON file" className="flex-1 text-xs border border-gray-300 dark:border-gray-600 rounded py-1 hover:bg-gray-100 dark:hover:bg-gray-800">Export JSON</button>
        <label title="Load a beam problem from a previously exported JSON file" className="flex-1 text-xs border border-gray-300 dark:border-gray-600 rounded py-1 hover:bg-gray-100 dark:hover:bg-gray-800 text-center cursor-pointer">
          Import JSON
          <input type="file" accept=".json" className="hidden" onChange={handleImport} />
        </label>
      </div>
      <button
        onClick={() => setShowJsonHelp(true)}
        className="w-full text-xs text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 rounded py-1 hover:bg-blue-50 dark:hover:bg-blue-950"
      >
        ? JSON format reference
      </button>

      {/* ── JSON Help Modal ── */}
      {showJsonHelp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
          onClick={() => setShowJsonHelp(false)}
        >
          <div
            className="bg-white dark:bg-gray-900 rounded-lg shadow-2xl w-full max-w-xl mx-4 max-h-[85vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700 shrink-0">
              <h3 className="font-semibold text-sm">JSON Format Reference</h3>
              <button onClick={() => setShowJsonHelp(false)} className="text-gray-400 hover:text-gray-600 text-lg leading-none">✕</button>
            </div>
            <div className="overflow-y-auto p-4 text-xs space-y-3 leading-relaxed">
              <p className="text-gray-600 dark:text-gray-400">
                All values must be in <strong>SI units</strong>: metres (m), Newtons (N), N/m² (Pa), and m⁴.
                Scientific notation (e.g. <code className="bg-gray-100 dark:bg-gray-800 px-1 rounded">2e11</code>) is accepted by JSON parsers.
              </p>

              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-100 dark:bg-gray-800">
                    <th className="text-left px-2 py-1 border border-gray-200 dark:border-gray-700">Field</th>
                    <th className="text-left px-2 py-1 border border-gray-200 dark:border-gray-700">Type</th>
                    <th className="text-left px-2 py-1 border border-gray-200 dark:border-gray-700">Description</th>
                  </tr>
                </thead>
                <tbody className="text-gray-700 dark:text-gray-300">
                  {[
                    ['length', 'number', 'Beam span in metres (m). Must be > 0.'],
                    ['E', 'number', "Young's modulus in N/m² (Pa). e.g. 200e9 for steel."],
                    ['I', 'number', 'Second moment of area in m⁴. e.g. 1e-4.'],
                    ['elementDivisions', 'integer', 'Elements per span (≥ 1). 4–8 is typical.'],
                    ['supports', 'array', 'One or more support objects (see below).'],
                    ['loads', 'array', 'Zero or more load objects (see below).'],
                    ['yMax', 'number (optional)', 'Extreme fibre distance c in metres (e.g. 0.1 = 100 mm). Enables bending stress calculation: σ = M·c / I.'],
                    ['rho', 'number (optional)', 'Density in kg/m³ (e.g. 7850 for steel). Enables modal analysis when combined with area.'],
                    ['area', 'number (optional)', 'Cross-sectional area in m² (e.g. 0.01 = 100 cm²). Enables modal analysis when combined with rho.'],
                    ['nModes', 'integer (optional)', 'Number of natural frequencies to compute (1–10). Defaults to 6.'],
                  ].map(([f, t, d]) => (
                    <tr key={f} className="border-b border-gray-100 dark:border-gray-800">
                      <td className="px-2 py-1 border border-gray-200 dark:border-gray-700 font-mono">{f}</td>
                      <td className="px-2 py-1 border border-gray-200 dark:border-gray-700 text-purple-600 dark:text-purple-400">{t}</td>
                      <td className="px-2 py-1 border border-gray-200 dark:border-gray-700">{d}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <p className="font-semibold text-gray-700 dark:text-gray-300 mt-2">Support object fields</p>
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-100 dark:bg-gray-800">
                    <th className="text-left px-2 py-1 border border-gray-200 dark:border-gray-700">Field</th>
                    <th className="text-left px-2 py-1 border border-gray-200 dark:border-gray-700">Values / Type</th>
                  </tr>
                </thead>
                <tbody className="text-gray-700 dark:text-gray-300">
                  {[
                    ['id', 'Unique string, e.g. "s1"'],
                    ['position', 'Distance from left end (m)'],
                    ['type', '"pinned" | "roller" | "fixed" | "free"'],
                  ].map(([f, v]) => (
                    <tr key={f} className="border-b border-gray-100 dark:border-gray-800">
                      <td className="px-2 py-1 border border-gray-200 dark:border-gray-700 font-mono">{f}</td>
                      <td className="px-2 py-1 border border-gray-200 dark:border-gray-700">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <p className="font-semibold text-gray-700 dark:text-gray-300 mt-2">Load object fields</p>
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-100 dark:bg-gray-800">
                    <th className="text-left px-2 py-1 border border-gray-200 dark:border-gray-700">type value</th>
                    <th className="text-left px-2 py-1 border border-gray-200 dark:border-gray-700">Required extra fields</th>
                  </tr>
                </thead>
                <tbody className="text-gray-700 dark:text-gray-300">
                  {[
                    ['"point_force"', 'position (m), magnitude (N). ↑ positive.'],
                    ['"point_moment"', 'position (m), magnitude (N·m). ↺ positive.'],
                    ['"udl"', 'start (m), end (m), magnitude (N/m). ↑ positive.'],
                    ['"triangular"', 'start (m), end (m), magnitudeStart (N/m), magnitudeEnd (N/m).'],
                  ].map(([t, f]) => (
                    <tr key={t} className="border-b border-gray-100 dark:border-gray-800">
                      <td className="px-2 py-1 border border-gray-200 dark:border-gray-700 font-mono">{t}</td>
                      <td className="px-2 py-1 border border-gray-200 dark:border-gray-700">{f}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-gray-500 dark:text-gray-400">Each load also requires a unique <code className="bg-gray-100 dark:bg-gray-800 px-1 rounded">id</code> string.</p>

              <p className="font-semibold text-gray-700 dark:text-gray-300 mt-2">Minimal example</p>
              <pre className="bg-gray-100 dark:bg-gray-800 rounded p-3 overflow-x-auto text-[11px] leading-relaxed text-gray-800 dark:text-gray-200">{`{
  "length": 6,
  "E": 200e9,
  "I": 1e-4,
  "elementDivisions": 4,
  "rho": 7850,
  "area": 0.01,
  "nModes": 6,
  "supports": [
    { "id": "s1", "position": 0,   "type": "pinned" },
    { "id": "s2", "position": 6,   "type": "roller" }
  ],
  "loads": [
    { "id": "l1", "type": "point_force",
      "position": 3, "magnitude": -10000 },
    { "id": "l2", "type": "udl",
      "start": 0, "end": 6, "magnitude": -5000 },
    { "id": "l3", "type": "triangular",
      "start": 0, "end": 6,
      "magnitudeStart": 0, "magnitudeEnd": -8000 }
  ]
}`}</pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── LoadRow ───────────────────────────────────────────────────────────────────

interface LoadRowProps {
  load: Load;
  beamLength: number;
  lenUnit: LenUnit;
  lenFactor: number;
  onUpdate: (id: string, patch: Record<string, number | string>) => void;
  onRemove: (id: string) => void;
}

function LoadRow({ load, lenUnit, lenFactor, onUpdate, onRemove }: LoadRowProps) {
  const lbl  = "text-xs text-gray-500 dark:text-gray-400";
  const ninp = "w-20 border rounded px-1 py-0.5 text-xs text-right dark:bg-gray-700 dark:border-gray-600";
  const magn = "w-20 border rounded px-1 py-0.5 text-xs text-right dark:bg-gray-700 dark:border-gray-600";

  const typeLabels: Record<string, string> = {
    point_force: 'Point Force', point_moment: 'Moment', udl: 'UDL', triangular: 'Triangular',
  };

  // Helpers: display ↔ SI
  const posDisp  = (si: number) => si / lenFactor;
  const posSI    = (d: number)  => d * lenFactor;

  return (
    <div className="bg-gray-50 dark:bg-gray-800 rounded p-2 space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-gray-700 dark:text-gray-300">{typeLabels[load.type]}</span>
        <button onClick={() => onRemove(load.id)} className="text-red-400 hover:text-red-600 text-xs">✕</button>
      </div>

      {load.type === 'point_force' && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <InfoLabel label={`Pos (${lenUnit})`} tooltip="Position along the beam from the left end." className={lbl} />
          <NumericInput className={ninp}
            value={posDisp(load.position)}
            onChange={v => onUpdate(load.id, { position: posSI(v) })}
            tooltip="Distance from the left end of the beam." />
          <InfoLabel label="F (N)" tooltip="Force magnitude. Positive = upward (↑), negative = downward (↓)." className={lbl} />
          <NumericInput className={magn}
            value={load.magnitude}
            onChange={v => onUpdate(load.id, { magnitude: v })}
            tooltip="Force in Newtons. ↑ positive, ↓ negative." />
        </div>
      )}

      {load.type === 'point_moment' && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <InfoLabel label={`Pos (${lenUnit})`} tooltip="Position along the beam from the left end." className={lbl} />
          <NumericInput className={ninp}
            value={posDisp(load.position)}
            onChange={v => onUpdate(load.id, { position: posSI(v) })}
            tooltip="Distance from the left end of the beam." />
          <InfoLabel label="M (N·m)" tooltip="Moment magnitude. Positive = counter-clockwise (↺)." className={lbl} />
          <NumericInput className={magn}
            value={load.magnitude}
            onChange={v => onUpdate(load.id, { magnitude: v })}
            tooltip="Moment in N·m. ↺ positive (counter-clockwise)." />
        </div>
      )}

      {load.type === 'udl' && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <InfoLabel label={`Start (${lenUnit})`} tooltip="Position where the distributed load begins." className={lbl} />
          <NumericInput className={ninp}
            value={posDisp(load.start)}
            onChange={v => onUpdate(load.id, { start: posSI(v) })}
            tooltip="Start position of the load from the left end." />
          <InfoLabel label={`End (${lenUnit})`} tooltip="Position where the distributed load ends." className={lbl} />
          <NumericInput className={ninp}
            value={posDisp(load.end)}
            onChange={v => onUpdate(load.id, { end: posSI(v) })}
            tooltip="End position of the load from the left end." />
          <InfoLabel label="w (N/m)" tooltip="Distributed load intensity. Positive = upward, negative = downward." className={lbl} />
          <NumericInput className={magn}
            value={load.magnitude}
            onChange={v => onUpdate(load.id, { magnitude: v })}
            tooltip="Load intensity in N/m. ↑ positive, ↓ negative." />
        </div>
      )}

      {load.type === 'triangular' && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <InfoLabel label={`Start (${lenUnit})`} tooltip="Position where the triangular load begins." className={lbl} />
          <NumericInput className={ninp}
            value={posDisp(load.start)}
            onChange={v => onUpdate(load.id, { start: posSI(v) })}
            tooltip="Start position of the load from the left end." />
          <InfoLabel label={`End (${lenUnit})`} tooltip="Position where the triangular load ends." className={lbl} />
          <NumericInput className={ninp}
            value={posDisp(load.end)}
            onChange={v => onUpdate(load.id, { end: posSI(v) })}
            tooltip="End position of the load from the left end." />
          <InfoLabel label="w₀ (N/m)" tooltip="Load intensity at the start point (left end of load)." className={lbl} />
          <NumericInput className={magn}
            value={load.magnitudeStart}
            onChange={v => onUpdate(load.id, { magnitudeStart: v })}
            tooltip="Load intensity at the start position. ↑ positive, ↓ negative." />
          <InfoLabel label="w₁ (N/m)" tooltip="Load intensity at the end point (right end of load)." className={lbl} />
          <NumericInput className={magn}
            value={load.magnitudeEnd}
            onChange={v => onUpdate(load.id, { magnitudeEnd: v })}
            tooltip="Load intensity at the end position. ↑ positive, ↓ negative." />
        </div>
      )}
    </div>
  );
}
