import React from 'react';
import {
  AlltagSubTab,
  CustomFamilyMember,
  LearningProgress,
  TimetableData,
} from '../types/learning';
import {ClockAndSchedule} from './ClockAndSchedule';
import {FamilyStudio} from './FamilyStudio';
import {ListeningDictation} from './ListeningDictation';

interface AlltagHubProps {
  activeSubTab: AlltagSubTab;
  onChangeSubTab: (tab: AlltagSubTab) => void;
  progress: LearningProgress;
  customFamily: CustomFamilyMember[];
  timetable: TimetableData;
  onSaveCustomFamily: (members: CustomFamilyMember[]) => void;
  onPuzzleSolved: (puzzleId: string) => void;
  onSaveTimetable: (next: TimetableData) => void;
  onBonusXp: (xpEarned: number) => void;
  onCompleteListening: (passageId: string, xpEarned: number) => void;
}

export const AlltagHub: React.FC<AlltagHubProps> = ({
  activeSubTab,
  onChangeSubTab,
  progress,
  customFamily,
  timetable,
  onSaveCustomFamily,
  onPuzzleSolved,
  onSaveTimetable,
  onBonusXp,
  onCompleteListening,
}) => {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-3 sm:px-5">
        <span className="text-xs font-medium text-slate-500">
          Alltag & Kommunikation · Cornelsen À plus! 1
        </span>
        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
          role="tablist"
          aria-label="Alltags-Module"
        >
          {(
            [
              {id: 'family', label: 'Familie vorstellen'},
              {id: 'clock', label: 'Uhrzeit & Stundenplan'},
              {id: 'listening', label: 'Hörverstehen & Dictée'},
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

      {activeSubTab === 'family' && (
        <FamilyStudio
          progress={progress}
          customFamily={customFamily}
          onSaveCustomFamily={onSaveCustomFamily}
          onPuzzleSolved={onPuzzleSolved}
        />
      )}
      {activeSubTab === 'clock' && (
        <ClockAndSchedule
          timetable={timetable}
          onSaveTimetable={onSaveTimetable}
          onBonusXp={onBonusXp}
        />
      )}
      {activeSubTab === 'listening' && (
        <ListeningDictation
          progress={progress}
          onCompletePassage={onCompleteListening}
        />
      )}
    </div>
  );
};
