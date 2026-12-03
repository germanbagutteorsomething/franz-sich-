import React from 'react';
import {FRENCH_ACCENT_CHARS} from '../utils/speech';

interface AccentBarProps {
  onInsert: (char: string) => void;
  inputRef?: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  currentValue?: string;
  onChangeValue?: (nextValue: string) => void;
  disabled?: boolean;
}

export function insertCharAtCursor(
  inputEl: HTMLInputElement | HTMLTextAreaElement | null | undefined,
  currentValue: string,
  char: string,
  onChangeValue: (next: string) => void
): void {
  if (!inputEl) {
    onChangeValue(currentValue + char);
    return;
  }

  const start = inputEl.selectionStart ?? currentValue.length;
  const end = inputEl.selectionEnd ?? currentValue.length;
  const next = currentValue.slice(0, start) + char + currentValue.slice(end);
  onChangeValue(next);

  requestAnimationFrame(() => {
    inputEl.focus();
    const pos = start + char.length;
    try {
      inputEl.setSelectionRange(pos, pos);
    } catch {
      // Ignore selection range errors on unsupported inputs
    }
  });
}

export const AccentBar: React.FC<AccentBarProps> = ({
  onInsert,
  inputRef,
  currentValue,
  onChangeValue,
  disabled = false,
}) => {
  const handlePick = (char: string) => {
    if (disabled) return;
    if (inputRef && onChangeValue && typeof currentValue === 'string') {
      insertCharAtCursor(inputRef.current, currentValue, char, onChangeValue);
    } else {
      onInsert(char);
    }
  };

  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      role="group"
      aria-label="Französische Sonderzeichen"
    >
      <span className="text-xs text-slate-500 mr-1">Sonderzeichen:</span>
      {FRENCH_ACCENT_CHARS.map((char) => (
        <button
          key={char}
          type="button"
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => handlePick(char)}
          title={`Zeichen „${char}“ an Cursorposition einfügen`}
          className="min-w-[34px] h-9 px-2 text-sm font-mono font-medium bg-white border border-slate-200 rounded-md text-slate-800 hover:bg-slate-100 hover:border-slate-300 active:scale-95 transition-all disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          {char}
        </button>
      ))}
    </div>
  );
};
