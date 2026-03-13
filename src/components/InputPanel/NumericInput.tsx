import React, { useEffect, useState } from 'react';
import Tooltip from '../Tooltip';

interface Props {
  value: number;
  onChange: (n: number) => void;
  className?: string;
  min?: number;
  step?: number;
  placeholder?: string;
  tooltip?: string;
}

/**
 * A numeric input that stores the raw string while the user is typing
 * and only propagates the parsed value on blur. This prevents the
 * input from resetting mid-keystroke for values like 200e9 or 1e-4.
 */
export default function NumericInput({ value, onChange, className, min, step, placeholder, tooltip }: Props) {
  const [text, setText] = useState(() => String(value));
  const [focused, setFocused] = useState(false);

  // When the parent changes the value (e.g. loading an example) and
  // the field is not focused, sync the display text.
  useEffect(() => {
    if (!focused) {
      setText(String(value));
    }
  }, [value, focused]);

  const handleBlur = () => {
    setFocused(false);
    const parsed = parseFloat(text);
    if (isFinite(parsed) && parsed !== value) {
      onChange(parsed);
    } else if (!isFinite(parsed)) {
      // Revert to last good value
      setText(String(value));
    }
  };

  const input = (
    <input
      type="text"
      inputMode="decimal"
      value={text}
      placeholder={placeholder}
      min={min}
      step={step}
      className={className}
      onChange={e => setText(e.target.value)}
      onFocus={() => setFocused(true)}
      onBlur={handleBlur}
      onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
    />
  );

  if (tooltip) {
    return <Tooltip text={tooltip} position="top" width="w-56">{input}</Tooltip>;
  }
  return input;
}
