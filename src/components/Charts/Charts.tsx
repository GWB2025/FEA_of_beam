import React, { useEffect, useRef } from 'react';
import type { SolverResult, Mesh, BeamInput } from '../../engine/types';

interface Props {
  result: SolverResult;
  mesh: Mesh;
  input: BeamInput;
}

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    Plotly: any;
  }
}

export default function Charts({ result, mesh, input }: Props) {
  return (
    <div className="space-y-4">
      <PlotlyChart title="Deflected Shape" result={result} type="deflection" unit="mm" scale={1000} input={input} />
      <PlotlyChart title="Shear Force Diagram" result={result} type="shear" unit="kN" scale={1e-3} input={input} />
      <PlotlyChart title="Bending Moment Diagram" result={result} type="moment" unit="kN·m" scale={1e-3} input={input} />
    </div>
  );
}

interface ChartProps {
  title: string;
  result: SolverResult;
  type: 'deflection' | 'shear' | 'moment';
  unit: string;
  scale: number;
  input: BeamInput;
}

function PlotlyChart({ title, result, type, unit, scale, input }: ChartProps) {
  const divRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const curves = result[type];
    const xs: number[] = [];
    const ys: number[] = [];

    for (const curve of curves) {
      for (let i = 0; i < curve.xs.length; i++) {
        // Avoid duplicate x-values between elements (except at joints)
        if (xs.length > 0 && Math.abs(curve.xs[i] - xs[xs.length - 1]) < 1e-10 && i === 0) {
          // Add a tiny gap for shear/moment discontinuities
          if (type !== 'deflection') {
            xs.push(curve.xs[i]);
            ys.push(NaN);
          }
        }
        xs.push(curve.xs[i]);
        ys.push(curve.ys[i] * scale);
      }
    }

    const color = type === 'deflection' ? '#3b82f6' : type === 'shear' ? '#f59e0b' : '#10b981';
    const fillColor = type === 'deflection' ? 'rgba(59,130,246,0.1)' : type === 'shear' ? 'rgba(245,158,11,0.15)' : 'rgba(16,185,129,0.15)';

    const traces: object[] = [
      {
        x: xs,
        y: ys,
        type: 'scatter',
        mode: 'lines',
        line: { color, width: 2.5 },
        fill: type !== 'deflection' ? 'tozeroy' : 'none',
        fillcolor: fillColor,
        name: `${title} (${unit})`,
      },
    ];

    // Zero reference line
    traces.push({
      x: [0, input.length],
      y: [0, 0],
      type: 'scatter',
      mode: 'lines',
      line: { color: '#94a3b8', width: 1, dash: 'dot' },
      showlegend: false,
    });

    // Support markers
    for (const s of input.supports) {
      traces.push({
        x: [s.position],
        y: [0],
        type: 'scatter',
        mode: 'markers',
        marker: { symbol: 'triangle-up', size: 10, color: '#64748b' },
        showlegend: false,
        hoverinfo: 'text',
        text: [`${s.type} @ ${s.position} m`],
      });
    }

    const isDark = document.documentElement.classList.contains('dark') ||
      document.querySelector('.dark') !== null;

    const layout = {
      height: 220,
      margin: { t: 30, b: 40, l: 60, r: 20 },
      title: { text: title, font: { size: 13 } },
      xaxis: {
        title: 'x (m)',
        range: [-0.1, input.length + 0.1],
        gridcolor: isDark ? '#374151' : '#e5e7eb',
        tickfont: { size: 11 },
      },
      yaxis: {
        title: unit,
        zeroline: true,
        zerolinecolor: '#94a3b8',
        gridcolor: isDark ? '#374151' : '#e5e7eb',
        tickfont: { size: 11 },
      },
      paper_bgcolor: 'transparent',
      plot_bgcolor: 'transparent',
      font: { color: isDark ? '#e2e8f0' : '#1e293b' },
      showlegend: false,
    };

    const config = { responsive: true, displayModeBar: false };

    if (divRef.current) {
      if (window.Plotly) {
        window.Plotly.newPlot(divRef.current, traces, layout, config);
      }
    }

    return () => {
      if (divRef.current && window.Plotly) {
        window.Plotly.purge(divRef.current);
      }
    };
  }, [result, type, unit, scale, title, input]);

  return (
    <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-2">
      <div ref={divRef} />
    </div>
  );
}
