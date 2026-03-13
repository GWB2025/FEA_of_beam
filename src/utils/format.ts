/** Format a number to n significant figures, with engineering fallback for large/small values */
export function fmt(value: number, sigFigs = 4): string {
  if (!isFinite(value)) return 'N/A';
  if (value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e4 || abs < 1e-3) {
    return value.toExponential(sigFigs - 1);
  }
  return parseFloat(value.toPrecision(sigFigs)).toString();
}

export function fmtSI(value: number, unit: string, sigFigs = 4): string {
  return `${fmt(value, sigFigs)} ${unit}`;
}
