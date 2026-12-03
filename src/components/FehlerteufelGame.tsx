import React, {useState} from 'react';
import {AlertTriangle, Check, RefreshCw, Volume2, X} from 'lucide-react';
import {FEHLERTEUFEL_ITEMS} from '../data/curriculum';
import {LearningProgress} from '../types/learning';
import {playCorrectSound, playWrongSound} from '../utils/sounds';
import {speakFrench} from '../utils/speech';

interface FehlerteufelGameProps {
  progress: LearningProgress;
  onSolved: (itemId: string, xpEarned: number) => void;
}

export const FehlerteufelGame: React.FC<FehlerteufelGameProps> = ({
  progress,
  onSolved,
}) => {
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);

  const item = FEHLERTEUFEL_ITEMS[index % FEHLERTEUFEL_ITEMS.length];

  const handlePick = (option: string) => {
    if (chosen) return;
    setChosen(option);
    if (option === item.correctSentenceFr) {
      playCorrectSound();
      onSolved(item.id, 15);
      speakFrench(item.correctSentenceFr);
    } else {
      playWrongSound();
    }
  };

  const handleNext = () => {
    setIndex((prev) => (prev + 1) % FEHLERTEUFEL_ITEMS.length);
    setChosen(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            {item.unitRef} · Falle{' '}
            <strong className="text-slate-900 tabular-nums">
              {(index % FEHLERTEUFEL_ITEMS.length) + 1}
            </strong>{' '}
            von {FEHLERTEUFEL_ITEMS.length}
          </span>
          <span className="tabular-nums text-emerald-700 font-medium">
            Entlarvt: {progress.fehlerteufelSolvedIds.length} / {FEHLERTEUFEL_ITEMS.length}
          </span>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 space-y-2">
          <p className="text-xs font-semibold text-amber-900 inline-flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" />
            <span>Fehlerhafter Satz ({item.trapTitle}):</span>
          </p>
          <p className="font-display text-xl sm:text-2xl font-bold text-slate-900 line-through decoration-rose-500 decoration-2">
            „{item.wrongSentenceFr}“
          </p>
          <p className="text-sm text-slate-700">Gemeint ist: „{item.meaningDe}“</p>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium text-slate-700">
            Welcher Satz ist grammatikalisch richtig?
          </p>
          <div className="space-y-2.5">
            {item.options.map((opt) => {
              let cls =
                'bg-white border-slate-200 text-slate-900 hover:border-blue-600 hover:bg-blue-50/40';
              if (chosen) {
                if (opt === item.correctSentenceFr) {
                  cls = 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold';
                } else if (opt === chosen) {
                  cls = 'bg-rose-50 border-rose-400 text-rose-900';
                } else {
                  cls = 'bg-slate-50 border-slate-200 text-slate-400';
                }
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={chosen !== null}
                  onClick={() => handlePick(opt)}
                  className={`w-full text-left p-4 border rounded-xl text-base transition-colors ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        {chosen && (
          <div
            className={`p-4 rounded-xl border space-y-2 ${
              chosen === item.correctSentenceFr
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold flex items-center gap-1.5">
                {chosen === item.correctSentenceFr ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Fehlerteufel verjagt! (+15 XP)</span>
                  </>
                ) : (
                  <>
                    <X className="w-4 h-4" />
                    <span>Richtig lautet es: {item.correctSentenceFr}</span>
                  </>
                )}
              </p>
              <button
                type="button"
                onClick={() => speakFrench(item.correctSentenceFr)}
                className="px-2.5 py-1 text-xs font-medium bg-white border border-slate-200 rounded text-slate-800 inline-flex items-center gap-1"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Hören</span>
              </button>
            </div>
            <p className="text-xs leading-relaxed">{item.explanationDe}</p>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleNext}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Nächste Falle</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Overview of all Traps */}
      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h2 className="font-display text-base font-bold text-slate-900">
          Alle Typischen Deutsch-Fallen
        </h2>
        <div className="space-y-2">
          {FEHLERTEUFEL_ITEMS.map((entry, idx) => {
            const solved = progress.fehlerteufelSolvedIds.includes(entry.id);
            const active = idx === index % FEHLERTEUFEL_ITEMS.length;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => {
                  setIndex(idx);
                  setChosen(null);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 transition-colors ${
                  active
                    ? 'border-blue-600 bg-blue-50/50 text-blue-950 font-semibold'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="truncate">
                  {idx + 1}. {entry.trapTitle}
                </span>
                <span className={solved ? 'text-emerald-700 shrink-0' : 'text-slate-400 shrink-0'}>
                  {solved ? 'Gelöst' : 'Offen'}
                </span>
              </button>
            );
          })}
        </div>
      </aside>
    </div>
  );
};
