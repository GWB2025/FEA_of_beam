import type { BeamInput } from '../engine/types';

export interface Example {
  name: string;
  description: string;
  input: BeamInput;
  analyticalResult?: string;
}

// E and I in SI: Pa and m⁴
const E_steel = 200e9;   // 200 GPa
const I_standard = 1e-4; // 1×10⁻⁴ m⁴  (EI = 20 MN·m²)
const rho_steel = 7850;  // kg/m³
const area_std = 0.01;   // m² (100 cm² steel section, ρA = 78.5 kg/m)

export const examples: Example[] = [
  {
    name: 'Simply Supported – Central Point Load',
    description: 'Classic simply-supported beam with point load at centre. δ_max = PL³/(48EI)',
    analyticalResult: 'δ_max = PL³/(48EI)',
    input: {
      length: 6,
      E: E_steel,
      I: I_standard,
      elementDivisions: 4,
      rho: rho_steel,
      area: area_std,
      nModes: 6,
      supports: [
        { id: 's1', position: 0,   type: 'pinned' },
        { id: 's2', position: 6,   type: 'roller' },
      ],
      loads: [
        { id: 'l1', type: 'point_force', position: 3, magnitude: -10000 }, // 10 kN downward
      ],
    },
  },
  {
    name: 'Cantilever – Tip Point Load',
    description: 'Fixed-free cantilever with tip load. δ_tip = PL³/(3EI)',
    analyticalResult: 'δ_tip = PL³/(3EI)',
    input: {
      length: 4,
      E: E_steel,
      I: I_standard,
      elementDivisions: 4,
      rho: rho_steel,
      area: area_std,
      nModes: 6,
      supports: [
        { id: 's1', position: 0, type: 'fixed' },
      ],
      loads: [
        { id: 'l1', type: 'point_force', position: 4, magnitude: -10000 },
      ],
    },
  },
  {
    name: 'Fixed-Roller – Central Point Load',
    description: 'Reference problem from textbook. L=1000 cm, E=20×10⁶ N/cm², I=2500 cm⁴, P=20 kN at midspan.',
    analyticalResult: 'See textbook reference',
    input: {
      length: 10,       // 1000 cm = 10 m
      E: 20e6 * 1e4,    // 20×10⁶ N/cm² → 200×10⁹ Pa (N/m²)
      I: 2500 * 1e-8,   // 2500 cm⁴ → 2500×10⁻⁸ m⁴
      elementDivisions: 2,
      rho: rho_steel,
      area: area_std,
      nModes: 6,
      supports: [
        { id: 's1', position: 0,  type: 'fixed' },
        { id: 's2', position: 10, type: 'roller' },
      ],
      loads: [
        { id: 'l1', type: 'point_force', position: 5, magnitude: -20000 },
      ],
    },
  },
  {
    name: 'Simply Supported – UDL',
    description: 'Simply supported beam with uniform distributed load. δ_max = 5wL⁴/(384EI)',
    analyticalResult: 'δ_max = 5wL⁴/(384EI)',
    input: {
      length: 6,
      E: E_steel,
      I: I_standard,
      elementDivisions: 4,
      rho: rho_steel,
      area: area_std,
      nModes: 6,
      supports: [
        { id: 's1', position: 0, type: 'pinned' },
        { id: 's2', position: 6, type: 'roller' },
      ],
      loads: [
        { id: 'l1', type: 'udl', start: 0, end: 6, magnitude: -5000 }, // 5 kN/m downward
      ],
    },
  },
];
