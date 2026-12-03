import React from 'react';
import {GrammarSubTab, LearningProgress} from '../types/learning';
import {CheatSheets} from './CheatSheets';
import {ConjugationLab} from './ConjugationLab';
import {FehlerteufelGame} from './FehlerteufelGame';
import {GrammarQuizzes} from './GrammarQuizzes';

interface GrammarHubProps {
  activeSubTab: GrammarSubTab;
  onChangeSubTab: (tab: GrammarSubTab) => void;
  progress: LearningProgress;
  onVerbCorrect: (verbId: string, xpEarned: number) => void;
  onCompleteQuiz: (topicId: string, scorePct: number, xpEarned: number) => void;
  onFehlerteufelSolved: (itemId: string, xpEarned: number) => void;
}

export const GrammarHub: React.FC<GrammarHubProps> = ({
  activeSubTab,
  onChangeSubTab,
  progress,
  onVerbCorrect,
  onCompleteQuiz,
  onFehlerteufelSolved,
}) => {
  return (
    <div className="space-y-8">
      <div className="no-print flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-3 sm:px-5">
        <span className="text-xs font-medium text-slate-500">
          Grammatik & Verben · Cornelsen À plus! 1
        </span>
        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
          role="tablist"
          aria-label="Grammatik-Bereiche"
        >
          {(
            [
              {id: 'conjugation', label: 'Konjugation'},
              {id: 'quizzes', label: 'Grammatik-Quizze'},
              {id: 'fehlerteufel', label: 'Fehlerteufel'},
              {id: 'cheatsheet', label: 'Spickzettel'},
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeSubTab === tab.id}
              onClick={() => onChangeSubTab(tab.id)}
              className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeSubTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeSubTab === 'conjugation' && (
        <ConjugationLab progress={progress} onVerbCorrect={onVerbCorrect} />
      )}
      {activeSubTab === 'quizzes' && (
        <GrammarQuizzes progress={progress} onCompleteQuiz={onCompleteQuiz} />
      )}
      {activeSubTab === 'fehlerteufel' && (
        <FehlerteufelGame progress={progress} onSolved={onFehlerteufelSolved} />
      )}
      {activeSubTab === 'cheatsheet' && (
        <CheatSheets initialUnitId={progress.activeUnitId} />
      )}
    </div>
  );
};
