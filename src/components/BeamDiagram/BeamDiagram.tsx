import React from 'react';
import type { BeamInput, SolverResult, Mesh } from '../../engine/types';

interface Props {
  input: BeamInput;
  mesh: Mesh | null;
  result: SolverResult | null;
}

const W = 700;   // SVG viewBox width
const H = 180;   // SVG viewBox height
const PAD_L = 60;
const PAD_R = 60;
const BEAM_Y = 90;
const BEAM_H = 14;
const DEFL_SCALE = 60; // px per max deflection normalised

export default function BeamDiagram({ input, mesh, result }: Props) {
  const beamW = W - PAD_L - PAD_R;
  const toX = (pos: number) => PAD_L + (pos / input.length) * beamW;

  // Deflected shape
  let deflPath = '';
  if (result && mesh) {
    const maxAbs = Math.max(...result.deflection.flatMap(c => c.ys.map(Math.abs)), 1e-12);
    const scale = (DEFL_SCALE / maxAbs) * 0.8;
    const pts = result.deflection.flatMap(c => c.xs.map((x, i) => ({
      x: toX(x),
      y: BEAM_Y - c.ys[i] * scale,
    })));
    // deduplicate consecutive duplicates
    const unique = pts.filter((p, i) => i === 0 || Math.abs(p.x - pts[i-1].x) > 0.001);
    deflPath = unique.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
  }

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full max-h-44 select-none"
      style={{ background: 'transparent' }}
    >
      {/* Beam axis reference line */}
      <line x1={PAD_L} y1={BEAM_Y} x2={PAD_L + beamW} y2={BEAM_Y} stroke="#94a3b8" strokeWidth={0.5} strokeDasharray="4,4" />

      {/* Beam body */}
      <rect
        x={PAD_L} y={BEAM_Y - BEAM_H / 2}
        width={beamW} height={BEAM_H}
        fill="#e2e8f0" stroke="#64748b" strokeWidth={1.5} rx={2}
      />

      {/* UDL / triangular load hatching */}
      {input.loads.map(load => {
        if (load.type === 'udl') {
          const x0 = toX(load.start);
          const x1 = toX(load.end);
          const loadH = Math.min(30, Math.abs(load.magnitude) / 500);
          const dir = load.magnitude < 0 ? 1 : -1;
          const arrowY = BEAM_Y - BEAM_H / 2 - 2;
          const topY = arrowY - dir * loadH;
          return (
            <g key={load.id} opacity={0.75}>
              <rect x={x0} y={Math.min(topY, arrowY)} width={x1 - x0} height={Math.abs(topY - arrowY)}
                fill={load.magnitude < 0 ? '#fca5a5' : '#86efac'} fillOpacity={0.4} />
              <line x1={x0} y1={topY} x2={x1} y2={topY} stroke={load.magnitude < 0 ? '#ef4444' : '#22c55e'} strokeWidth={1.5} />
              {/* Arrows every 40px */}
              {(() => {
                const count = Math.max(2, Math.floor((x1 - x0) / 40));
                return Array.from({ length: count }, (_v, k) => {
                  const ax = x0 + (k / (count - 1)) * (x1 - x0);
                  return <Arrow key={k} x={ax} y={topY} dy={dir * loadH} color={load.magnitude < 0 ? '#ef4444' : '#22c55e'} />;
                });
              })()}
              <text x={(x0 + x1) / 2} y={topY - 4} fontSize={10} textAnchor="middle" fill="#ef4444">
                {(load.magnitude / 1000).toFixed(1)} kN/m
              </text>
            </g>
          );
        }
        if (load.type === 'triangular') {
          const x0 = toX(load.start);
          const x1 = toX(load.end);
          const maxMag = Math.max(Math.abs(load.magnitudeStart), Math.abs(load.magnitudeEnd));
          const scaleH = Math.min(30, maxMag / 500);
          const h0 = (Math.abs(load.magnitudeStart) / (maxMag || 1)) * scaleH;
          const h1 = (Math.abs(load.magnitudeEnd) / (maxMag || 1)) * scaleH;
          const arrowY = BEAM_Y - BEAM_H / 2 - 2;
          return (
            <g key={load.id} opacity={0.75}>
              <polygon
                points={`${x0},${arrowY} ${x0},${arrowY - h0} ${x1},${arrowY - h1} ${x1},${arrowY}`}
                fill="#fca5a5" fillOpacity={0.4} stroke="#ef4444" strokeWidth={1}
              />
              <text x={(x0 + x1) / 2} y={arrowY - Math.max(h0, h1) - 4} fontSize={10} textAnchor="middle" fill="#ef4444">
                ▽ {(maxMag / 1000).toFixed(1)} kN/m
              </text>
            </g>
          );
        }
        return null;
      })}

      {/* Point loads */}
      {input.loads.map(load => {
        if (load.type !== 'point_force') return null;
        const x = toX(load.position);
        const isDown = load.magnitude < 0;
        const arrowLen = 35;
        const tipY = BEAM_Y - BEAM_H / 2 - 2;
        const tailY = tipY - (isDown ? -arrowLen : arrowLen);
        return (
          <g key={load.id}>
            <line x1={x} y1={tailY} x2={x} y2={tipY} stroke="#ef4444" strokeWidth={2} markerEnd={isDown ? 'url(#arrowDown)' : 'url(#arrowUp)'} />
            <text x={x} y={tailY - 4} fontSize={10} textAnchor="middle" fill="#ef4444">
              {(Math.abs(load.magnitude) / 1000).toFixed(1)} kN
            </text>
          </g>
        );
      })}

      {/* Point moments */}
      {input.loads.map(load => {
        if (load.type !== 'point_moment') return null;
        const x = toX(load.position);
        const r = 14;
        const isACW = load.magnitude > 0;
        return (
          <g key={load.id}>
            <path
              d={`M ${x + r},${BEAM_Y} A ${r},${r} 0 0,${isACW ? 0 : 1} ${x - r},${BEAM_Y}`}
              fill="none" stroke="#8b5cf6" strokeWidth={2}
              markerEnd={isACW ? 'url(#momentACW)' : 'url(#momentCW)'}
            />
            <text x={x} y={BEAM_Y - r - 4} fontSize={10} textAnchor="middle" fill="#8b5cf6">
              {(Math.abs(load.magnitude) / 1000).toFixed(1)} kN·m
            </text>
          </g>
        );
      })}

      {/* Supports */}
      {input.supports.map(s => {
        const x = toX(s.position);
        const baseY = BEAM_Y + BEAM_H / 2;
        if (s.type === 'fixed') return <FixedSupport key={s.id} x={x} y={baseY} atEnd={s.position > input.length / 2} />;
        if (s.type === 'pinned') return <PinnedSupport key={s.id} x={x} y={baseY} />;
        if (s.type === 'roller') return <RollerSupport key={s.id} x={x} y={baseY} />;
        return null;
      })}

      {/* Deflected shape */}
      {deflPath && (
        <path d={deflPath} fill="none" stroke="#3b82f6" strokeWidth={2} strokeDasharray="6,3" opacity={0.9} />
      )}

      {/* Arrow markers */}
      <defs>
        <marker id="arrowDown" markerWidth="6" markerHeight="6" refX="3" refY="6" orient="auto">
          <path d="M 0,0 L 3,6 L 6,0" fill="#ef4444" />
        </marker>
        <marker id="arrowUp" markerWidth="6" markerHeight="6" refX="3" refY="0" orient="auto">
          <path d="M 0,6 L 3,0 L 6,6" fill="#22c55e" />
        </marker>
        <marker id="momentACW" markerWidth="6" markerHeight="6" refX="0" refY="3" orient="auto">
          <path d="M 0,0 L 6,3 L 0,6" fill="#8b5cf6" />
        </marker>
        <marker id="momentCW" markerWidth="6" markerHeight="6" refX="6" refY="3" orient="auto">
          <path d="M 6,0 L 0,3 L 6,6" fill="#8b5cf6" />
        </marker>
      </defs>

      {/* Dimension line */}
      <g>
        <line x1={PAD_L} y1={H - 12} x2={PAD_L + beamW} y2={H - 12} stroke="#94a3b8" strokeWidth={1} markerStart="url(#dimStart)" markerEnd="url(#dimEnd)" />
        <text x={W / 2} y={H - 2} fontSize={10} textAnchor="middle" fill="#94a3b8">
          L = {input.length} m
        </text>
      </g>
    </svg>
  );
}

function Arrow({ x, y, dy, color }: { x: number; y: number; dy: number; color: string }) {
  return <line x1={x} y1={y} x2={x} y2={y + dy} stroke={color} strokeWidth={1.5}
    markerEnd={dy > 0 ? 'url(#arrowDown)' : 'url(#arrowUp)'} />;
}

function PinnedSupport({ x, y }: { x: number; y: number }) {
  const s = 14;
  return (
    <g>
      <polygon points={`${x},${y} ${x - s},${y + s * 1.2} ${x + s},${y + s * 1.2}`} fill="#64748b" stroke="#475569" strokeWidth={1} />
      <line x1={x - s - 2} y1={y + s * 1.2 + 3} x2={x + s + 2} y2={y + s * 1.2 + 3} stroke="#475569" strokeWidth={2} />
    </g>
  );
}

function RollerSupport({ x, y }: { x: number; y: number }) {
  const s = 14;
  return (
    <g>
      <polygon points={`${x},${y} ${x - s},${y + s * 1.2} ${x + s},${y + s * 1.2}`} fill="#64748b" stroke="#475569" strokeWidth={1} />
      <circle cx={x - s / 2} cy={y + s * 1.2 + 5} r={3} fill="#475569" />
      <circle cx={x} cy={y + s * 1.2 + 5} r={3} fill="#475569" />
      <circle cx={x + s / 2} cy={y + s * 1.2 + 5} r={3} fill="#475569" />
      <line x1={x - s - 2} y1={y + s * 1.2 + 10} x2={x + s + 2} y2={y + s * 1.2 + 10} stroke="#475569" strokeWidth={2} />
    </g>
  );
}

function FixedSupport({ x, y, atEnd }: { x: number; y: number; atEnd: boolean }) {
  const dir = atEnd ? 1 : -1;
  const wallW = 10;
  const hatchLen = 10;
  return (
    <g>
      <rect x={x} y={y - 18} width={wallW * dir} height={36} fill="#64748b" />
      {[-12, -4, 4, 12].map(dy => (
        <line key={dy}
          x1={x + wallW * dir} y1={y + dy}
          x2={x + (wallW + hatchLen) * dir} y2={y + dy + 8}
          stroke="#94a3b8" strokeWidth={1}
        />
      ))}
    </g>
  );
}
