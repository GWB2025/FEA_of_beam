import React from 'react';

interface Props {
  text: string;
  children: React.ReactNode;
  position?: 'top' | 'bottom' | 'right' | 'left';
  width?: string;
}

const posClass: Record<string, string> = {
  top:    'bottom-full left-1/2 -translate-x-1/2 mb-1.5',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-1.5',
  right:  'left-full top-1/2 -translate-y-1/2 ml-1.5',
  left:   'right-full top-1/2 -translate-y-1/2 mr-1.5',
};

export default function Tooltip({ text, children, position = 'top', width = 'w-48' }: Props) {
  return (
    <span className="relative inline-flex items-center group/tip">
      {children}
      <span
        className={[
          'pointer-events-none absolute z-50',
          posClass[position],
          width,
          'rounded bg-gray-800 dark:bg-gray-600 text-white text-xs',
          'px-2.5 py-1.5 leading-snug shadow-xl text-center',
          'opacity-0 group-hover/tip:opacity-100 transition-opacity duration-150',
        ].join(' ')}
      >
        {text}
      </span>
    </span>
  );
}

/** Convenience: a label span that shows an ⓘ icon with a tooltip on hover */
export function InfoLabel({ label, tooltip, className = '' }: { label: string; tooltip: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      {label}
      <Tooltip text={tooltip} position="right" width="w-56">
        <span className="text-blue-400 dark:text-blue-500 cursor-help select-none text-[11px] leading-none">ⓘ</span>
      </Tooltip>
    </span>
  );
}
