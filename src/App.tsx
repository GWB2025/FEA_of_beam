import React, { useState, useCallback } from 'react';
import type { BeamInput, SolverResult, ModalResult } from './engine/types';
import type { Mesh } from './engine/types';
import { solve } from './engine/solver';
import { examples } from './examples';
import InputPanel from './components/InputPanel/InputPanel';
import BeamDiagram from './components/BeamDiagram/BeamDiagram';
import ResultsTable from './components/ResultsTable/ResultsTable';
import Charts from './components/Charts/Charts';
import StepByStep from './components/StepByStep/StepByStep';
import ModalResults from './components/Modal/ModalResults';
import { downloadLatexReport } from './utils/latexReport';
import type { StepByStepData } from './engine/types';
import Tooltip from './components/Tooltip';

const defaultInput: BeamInput = {
  length: 6,
  E: 200e9,
  I: 1e-4,
  elementDivisions: 4,
  supports: [
    { id: 's1', position: 0, type: 'pinned' },
    { id: 's2', position: 6, type: 'roller' },
  ],
  loads: [
    { id: 'l1', type: 'point_force', position: 3, magnitude: -10000 },
  ],
};

type Tab = 'diagrams' | 'results' | 'stepbystep' | 'modal';

export default function App() {
  const [input, setInput] = useState<BeamInput>(defaultInput);
  const [result, setResult] = useState<SolverResult | null>(null);
  const [mesh, setMesh] = useState<Mesh | null>(null);
  const [stepData, setStepData] = useState<StepByStepData | null>(null);
  const [modalResult, setModalResult] = useState<ModalResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('diagrams');
  const [dark, setDark] = useState(false);

  const handleSolve = useCallback(() => {
    try {
      setError(null);
      const out = solve(input);
      setMesh(out.mesh);
      setResult(out.result);
      setStepData(out.stepByStep);
      setModalResult(out.modalResult ?? null);
      setActiveTab('diagrams');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
      setResult(null);
      setModalResult(null);
    }
  }, [input]);

  const handleReset = () => {
    setInput(defaultInput);
    setResult(null);
    setMesh(null);
    setStepData(null);
    setModalResult(null);
    setError(null);
  };

  const handleExample = (idx: number) => {
    setInput(examples[idx].input);
    setResult(null);
    setMesh(null);
    setStepData(null);
    setModalResult(null);
    setError(null);
  };

  return (
    <div className={dark ? 'dark' : ''}>
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100">
        {/* Header */}
        <header className="bg-blue-700 dark:bg-blue-900 text-white px-6 py-3 flex items-center justify-between shadow-md">
          <div>
            <h1 className="text-xl font-bold tracking-tight">FEM Beam Analyser</h1>
            <p className="text-blue-200 text-xs">Direct Stiffness Method · Euler-Bernoulli Theory</p>
          </div>
          <div className="flex items-center gap-3">
            {/* Examples dropdown */}
            <Tooltip text="Load a pre-built example problem" position="bottom" width="w-48">
              <select
                className="text-sm bg-blue-600 dark:bg-blue-800 border border-blue-400 rounded px-2 py-1 cursor-pointer"
                defaultValue=""
                onChange={e => { if (e.target.value !== '') handleExample(Number(e.target.value)); }}
              >
                <option value="">Load example…</option>
                {examples.map((ex, i) => (
                  <option key={i} value={i}>{ex.name}</option>
                ))}
              </select>
            </Tooltip>
            <Tooltip text="Reset to the default simply-supported beam" position="bottom" width="w-52">
              <button
                onClick={handleReset}
                className="text-sm bg-blue-600 dark:bg-blue-800 border border-blue-400 rounded px-3 py-1 hover:bg-blue-500"
              >
                Reset
              </button>
            </Tooltip>
            <Tooltip text="Toggle dark / light colour scheme" position="bottom" width="w-44">
              <button
                onClick={() => setDark(d => !d)}
                className="text-sm bg-blue-600 dark:bg-blue-800 border border-blue-400 rounded px-3 py-1 hover:bg-blue-500"
              >
                {dark ? '☀ Light' : '☾ Dark'}
              </button>
            </Tooltip>
          </div>
        </header>

        {/* Sign convention banner */}
        <div className="bg-blue-50 dark:bg-blue-950 border-b border-blue-200 dark:border-blue-800 px-6 py-1.5 text-xs text-blue-700 dark:text-blue-300">
          Sign convention: <strong>↑ positive force</strong> · <strong>↺ positive moment</strong> · <strong>↑ positive displacement</strong>
        </div>

        <div className="flex flex-col lg:flex-row h-[calc(100vh-80px)]">
          {/* ── Left: Input Panel ── */}
          <aside className="w-full lg:w-80 xl:w-96 flex-shrink-0 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 overflow-y-auto">
            <InputPanel input={input} onChange={setInput} onSolve={handleSolve} />
          </aside>

          {/* ── Right: Results ── */}
          <main className="flex-1 flex flex-col overflow-hidden">
            {/* Beam schematic */}
            <div className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 p-3">
              <BeamDiagram input={input} mesh={mesh} result={result} />
            </div>

            {error && (
              <div className="bg-red-50 dark:bg-red-950 border border-red-300 dark:border-red-700 text-red-700 dark:text-red-300 px-4 py-2 text-sm mx-4 mt-3 rounded">
                <strong>Error:</strong> {error}
              </div>
            )}

            {result && mesh && (
              <>
                {/* Tabs + LaTeX download */}
                <div className="flex items-center border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 pt-2">
                  <div className="flex flex-1 flex-wrap">
                    {(['diagrams', 'results', 'stepbystep'] as Tab[]).map(tab => (
                      <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                          activeTab === tab
                            ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                            : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                        }`}
                      >
                        {tab === 'diagrams' ? 'Diagrams' : tab === 'results' ? 'Results' : 'Step-by-Step'}
                      </button>
                    ))}
                    {modalResult && (
                      <button
                        onClick={() => setActiveTab('modal')}
                        className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                          activeTab === 'modal'
                            ? 'border-violet-600 text-violet-600 dark:border-violet-400 dark:text-violet-400'
                            : 'border-transparent text-gray-500 hover:text-violet-600 dark:hover:text-violet-400'
                        }`}
                      >
                        Modal
                      </button>
                    )}
                  </div>
                  {result && mesh && stepData && (
                    <Tooltip text="Download a full LaTeX report (.tex) with matrices, tables and pgfplots diagrams" position="left" width="w-64">
                      <button
                        onClick={() => downloadLatexReport(input, mesh, result, stepData, modalResult)}
                        className="mb-1 flex items-center gap-1.5 text-xs bg-green-600 hover:bg-green-700 text-white rounded px-3 py-1.5 font-medium shadow-sm transition-colors"
                      >
                        ⬇ LaTeX Report
                      </button>
                    </Tooltip>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto p-4">
                  {activeTab === 'diagrams' && <Charts result={result} mesh={mesh} input={input} />}
                  {activeTab === 'results' && <ResultsTable result={result} mesh={mesh} input={input} />}
                  {activeTab === 'stepbystep' && stepData && <StepByStep data={stepData} mesh={mesh} />}
                  {activeTab === 'modal' && modalResult && <ModalResults modalResult={modalResult} mesh={mesh} input={input} />}
                </div>
              </>
            )}

            {!result && !error && (
              <div className="flex-1 flex items-center justify-center text-gray-400 dark:text-gray-600 text-sm">
                Configure the beam and click <strong className="mx-1">Solve</strong> to see results
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
