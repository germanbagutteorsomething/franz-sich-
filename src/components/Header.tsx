import React from 'react';
import {NavSection} from '../types/learning';

interface HeaderProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  missionDoneToday: boolean;
}

const NAV_ITEMS: {id: NavSection; label: string}[] = [
  {id: 'lessons', label: 'Lektionen'},
  {id: 'vocab', label: 'Vokabeln'},
  {id: 'grammar', label: 'Grammatik'},
  {id: 'alltag', label: 'Alltag'},
  {id: 'exam', label: 'Klassenarbeit'},
];

export const Header: React.FC<HeaderProps> = ({
  activeSection,
  onNavigate,
  missionDoneToday,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('lessons')}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-blue-700 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          Atelier Français 7
        </button>

        {/* Zone 2: 5 concise single-line text links */}
        <nav
          aria-label="Hauptnavigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-2 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                  isActive
                    ? 'text-blue-700 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[1px] h-0.5 bg-blue-700"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('mission')}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
              activeSection === 'mission'
                ? 'bg-blue-800 text-white'
                : missionDoneToday
                  ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                  : 'bg-blue-700 text-white hover:bg-blue-800'
            }`}
          >
            {missionDoneToday ? 'Extra-Sprint' : 'Tagesmission'}
          </button>
        </div>
      </div>

      {/* Mobile compact single-row sub-nav */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden border-t border-slate-100 px-4 py-1.5 flex items-center gap-4 overflow-x-auto text-xs font-medium"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`py-1.5 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                isActive
                  ? 'border-blue-700 text-blue-700 font-semibold'
                  : 'border-transparent text-slate-600'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
