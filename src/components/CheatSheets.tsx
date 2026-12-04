import React, {useState} from 'react';
import {Printer, Volume2} from 'lucide-react';
import {
  CURRICULUM_UNITS,
  GRAMMAR_TOPICS,
  VERB_ENTRIES,
  VOCAB_ITEMS,
} from '../data/curriculum';
import {formatVocabFrench} from '../data/vocab/helpers';
import {speakFrench} from '../utils/speech';

interface CheatSheetsProps {
  initialUnitId?: string;
}

export const CheatSheets: React.FC<CheatSheetsProps> = ({initialUnitId}) => {
  const [unitId, setUnitId] = useState<string>(initialUnitId ?? CURRICULUM_UNITS[0].id);

  const unit = CURRICULUM_UNITS.find((u) => u.id === unitId) ?? CURRICULUM_UNITS[0];
  const unitWords = VOCAB_ITEMS.filter((v) => v.unitId === unit.id);

  const unitGrammar = GRAMMAR_TOPICS.filter((topic) => {
    if (unit.id === 'cpart') return topic.id === 'g-articles';
    if (unit.id === 'u1') return topic.id === 'g-articles' || topic.id === 'g-prepositions';
    if (unit.id === 'u2') return topic.id === 'g-possessives' || topic.id === 'g-articles';
    if (unit.id === 'u3') return topic.id === 'g-prepositions' || topic.id === 'g-questions';
    if (unit.id === 'u4') return topic.id === 'g-negation' || topic.id === 'g-questions';
    return topic.id === 'g-questions' || topic.id === 'g-futur-proche';
  });

  const unitVerbs = VERB_ENTRIES.filter((v) => {
    if (unit.id === 'cpart') return v.id === 'verb-etre';
    if (unit.id === 'u1') return v.id === 'verb-etre' || v.id === 'verb-aller';
    if (unit.id === 'u2') return v.id === 'verb-avoir' || v.id === 'verb-etre';
    if (unit.id === 'u3') return v.id === 'verb-faire' || v.id === 'verb-aimer';
    if (unit.id === 'u4') return v.id === 'verb-parler' || v.id === 'verb-aller';
    return v.id === 'verb-faire' || v.id === 'verb-aller';
  });

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {CURRICULUM_UNITS.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => setUnitId(u.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                u.id === unit.id
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {u.number}: {u.title.replace(' !', '')}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="px-4 py-2 bg-slate-900 text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-slate-800 inline-flex items-center gap-2 self-start sm:self-auto shrink-0"
        >
          <Printer className="w-4 h-4" />
          <span>Spickzettel drucken / PDF</span>
        </button>
      </div>

      {/* Printable A4-Friendly Cheat Sheet */}
      <article className="print-sheet bg-white border border-slate-200 rounded-xl p-6 sm:p-10 space-y-8">
        <header className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-mono text-blue-700">
              {unit.cornelsenRef} · Gymnasium NRW Klasse 7
            </p>
            <h2 className="font-display text-2xl font-bold text-slate-900 mt-1">
              Spickzettel {unit.number}: {unit.title}
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">{unit.subtitle}</p>
          </div>
          <p className="text-xs text-slate-500">Atelier Français 7 · Lernübersicht</p>
        </header>

        {/* Key Verbs */}
        <section className="space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900">
            1. Wichtige Verben dieser Unité
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {unitVerbs.map((verb) => (
              <div key={verb.id} className="border border-slate-200 rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="font-display font-bold text-slate-900">
                    {verb.infinitive} ({verb.german})
                  </p>
                  <span className="text-xs text-slate-500">{verb.group}</span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs font-mono text-slate-800">
                  {verb.forms.map((f) => (
                    <span key={f.pronounKey}>{f.full}</span>
                  ))}
                </div>
                <p className="text-xs text-slate-600 pt-1 border-t border-slate-100">
                  {verb.usageTip}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Grammar Rules */}
        <section className="space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900">
            2. Grammatik-Kurzregeln
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {unitGrammar.map((topic) => (
              <div key={topic.id} className="border border-slate-200 rounded-lg p-4 space-y-2.5">
                <h4 className="font-display text-sm font-bold text-slate-900">
                  {topic.title}
                </h4>
                <div className="space-y-2">
                  {topic.rules.map((r) => (
                    <div key={r.label} className="text-xs space-y-0.5">
                      <p className="font-semibold text-slate-800">{r.label}:</p>
                      <p className="font-mono text-blue-800">{r.pattern}</p>
                      <p className="text-slate-600">Bsp.: {r.exampleFr}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Core Vocabulary */}
        <section className="space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900">
            3. Kernvokabeln zum Wiederholen ({unitWords.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {unitWords.map((word) => {
              const fr = formatVocabFrench(word);
              return (
                <div
                  key={word.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 border border-slate-200 rounded-lg text-sm"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900">{fr}</span>
                    <span className="text-slate-400 mx-2">–</span>
                    <span className="text-slate-700">{word.german}</span>
                    {word.subsection && (
                      <span className="ml-2 text-[10px] font-mono text-slate-400">
                        ({word.subsection})
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => speakFrench(fr)}
                    aria-label={`${fr} anhören`}
                    className="no-print p-1 text-blue-700 hover:bg-blue-50 rounded shrink-0"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </article>
    </div>
  );
};
