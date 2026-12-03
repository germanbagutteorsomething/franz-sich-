import React from 'react';
import {FRENCH_ACCENT_CHARS} from '../utils/speech';

interface AccentBarProps {
  onInsert: (char: string) => void;
  disabled?: boolean;
}

export const AccentBar: React.FC<AccentBarProps> = ({onInsert, disabled = false}) => {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Französische Sonderzeichen">
      <span className="text-xs text-slate-500 mr-1">Sonderzeichen:</span>
      {FRENCH_ACCENT_CHARS.map((char) => (
        <button
          key={char}
          type="button"
          disabled={disabled}
          onClick={() => onInsert(char)}
          className="min-w-[34px] h-9 px-2 text-sm font-mono font-medium bg-white border border-slate-200 rounded-md text-slate-800 hover:bg-slate-100 hover:border-slate-300 active:scale-95 transition-all disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          {char}
        </button>
      ))}
    </div>
  );
};
