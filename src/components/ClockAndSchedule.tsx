import React, {useMemo, useState} from 'react';
import {Check, Clock, RefreshCw, Volume2, X} from 'lucide-react';
import {TimetableData} from '../types/learning';
import {playCorrectSound, playWrongSound} from '../utils/sounds';
import {speakFrench} from '../utils/speech';

interface ClockAndScheduleProps {
  timetable: TimetableData;
  onSaveTimetable: (next: TimetableData) => void;
  onBonusXp: (xpEarned: number) => void;
}

const HOUR_WORDS_FR: Record<number, string> = {
  1: 'une heure',
  2: 'deux heures',
  3: 'trois heures',
  4: 'quatre heures',
  5: 'cinq heures',
  6: 'six heures',
  7: 'sept heures',
  8: 'huit heures',
  9: 'neuf heures',
  10: 'dix heures',
  11: 'onze heures',
  12: 'douze heures',
  13: 'treize heures',
  14: 'quatorze heures',
  15: 'quinze heures',
  16: 'seize heures',
  17: 'dix-sept heures',
  18: 'dix-huit heures',
  19: 'dix-neuf heures',
  20: 'vingt heures',
  21: 'vingt et une heures',
  22: 'vingt-deux heures',
  23: 'vingt-trois heures',
};

function formatFrenchTime(hour24: number, minute: number): {
  informal: string;
  formal: string;
} {
  if (hour24 === 12 && minute === 0) {
    return {informal: 'Il est midi.', formal: 'Il est douze heures.'};
  }
  if (hour24 === 0 && minute === 0) {
    return {informal: 'Il est minuit.', formal: 'Il est zéro heure.'};
  }

  const minWords: Record<number, string> = {
    0: '',
    5: 'cinq',
    10: 'dix',
    15: 'et quart',
    20: 'vingt',
    25: 'vingt-cinq',
    30: 'et demie',
    35: 'trente-cinq',
    40: 'quarante',
    45: 'quarante-cinq',
    50: 'cinquante',
    55: 'cinquante-cinq',
  };

  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const nextHour12 = (hour12 % 12) + 1;

  let informal = `Il est ${HOUR_WORDS_FR[hour12]}`;
  if (hour24 === 12) informal = 'Il est midi';
  if (hour24 === 0) informal = 'Il est minuit';

  if (minute === 15) {
    informal = `${informal} et quart.`;
  } else if (minute === 30) {
    informal = `${informal} et demie.`;
  } else if (minute === 45) {
    const nextLabel =
      hour24 === 11 ? 'midi' : hour24 === 23 ? 'minuit' : HOUR_WORDS_FR[nextHour12];
    informal = `Il est ${nextLabel} moins le quart.`;
  } else if (minute === 0) {
    informal = `${informal}.`;
  } else {
    informal = `${informal} ${minWords[minute] ?? minute}.`;
  }

  const formalHour = hour24 === 0 ? 'zéro heure' : HOUR_WORDS_FR[hour24];
  const formal =
    minute === 0
      ? `Il est ${formalHour}.`
      : `Il est ${formalHour} ${minute === 15 ? 'quinze' : minute === 30 ? 'trente' : (minWords[minute] ?? minute)}.`;

  return {informal, formal};
}

interface TimeQuizItem {
  hour: number;
  minute: number;
  options: string[];
  answer: string;
}

const TIME_QUIZ_BANK: {hour: number; minute: number}[] = [
  {hour: 8, minute: 0},
  {hour: 8, minute: 15},
  {hour: 8, minute: 30},
  {hour: 9, minute: 45},
  {hour: 12, minute: 0},
  {hour: 14, minute: 30},
  {hour: 16, minute: 15},
  {hour: 19, minute: 45},
];

function createTimeQuiz(): TimeQuizItem {
  const picked = TIME_QUIZ_BANK[Math.floor(Math.random() * TIME_QUIZ_BANK.length)];
  const correct = formatFrenchTime(picked.hour, picked.minute).informal;
  const distractors = TIME_QUIZ_BANK.filter(
    (t) => t.hour !== picked.hour || t.minute !== picked.minute
  )
    .sort(() => Math.random() - 0.5)
    .slice(0, 3)
    .map((t) => formatFrenchTime(t.hour, t.minute).informal);

  return {
    hour: picked.hour,
    minute: picked.minute,
    answer: correct,
    options: [correct, ...distractors].sort(() => Math.random() - 0.5),
  };
}

const DAYS = [
  {key: 'lundi', labelFr: 'Lundi', labelDe: 'Montag'},
  {key: 'mardi', labelFr: 'Mardi', labelDe: 'Dienstag'},
  {key: 'mercredi', labelFr: 'Mercredi', labelDe: 'Mittwoch'},
  {key: 'jeudi', labelFr: 'Jeudi', labelDe: 'Donnerstag'},
  {key: 'vendredi', labelFr: 'Vendredi', labelDe: 'Freitag'},
];

const SUBJECT_OPTIONS = [
  {fr: 'le français', de: 'Französisch'},
  {fr: 'les maths', de: 'Mathe'},
  {fr: "l'allemand", de: 'Deutsch'},
  {fr: "l'anglais", de: 'Englisch'},
  {fr: "l'EPS", de: 'Sport'},
  {fr: 'la biologie', de: 'Biologie'},
  {fr: "l'histoire", de: 'Geschichte'},
  {fr: 'la géo', de: 'Erdkunde'},
  {fr: 'la musique', de: 'Musik'},
  {fr: "l'art", de: 'Kunst'},
];

const PERIOD_HOURS = ['08:00', '09:00', '10:15', '11:15', '12:30'];

const AnalogClock: React.FC<{hour: number; minute: number}> = ({hour, minute}) => {
  const minuteAngle = minute * 6;
  const hourAngle = ((hour % 12) + minute / 60) * 30;

  return (
    <svg viewBox="0 0 160 160" className="w-40 h-40 shrink-0" aria-label={`Uhr zeigt ${hour}:${String(minute).padStart(2, '0')}`}>
      <circle cx="80" cy="80" r="74" fill="#ffffff" stroke="#cbd5e1" strokeWidth="3" />
      {Array.from({length: 12}).map((_, idx) => {
        const angle = (idx * 30 * Math.PI) / 180;
        const x1 = 80 + Math.sin(angle) * 62;
        const y1 = 80 - Math.cos(angle) * 62;
        const x2 = 80 + Math.sin(angle) * 68;
        const y2 = 80 - Math.cos(angle) * 68;
        return (
          <line
            key={idx}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="#64748b"
            strokeWidth={idx % 3 === 0 ? '2.5' : '1.5'}
            strokeLinecap="round"
          />
        );
      })}
      {/* Hour hand */}
      <line
        x1="80"
        y1="80"
        x2={80 + Math.sin((hourAngle * Math.PI) / 180) * 40}
        y2={80 - Math.cos((hourAngle * Math.PI) / 180) * 40}
        stroke="#0f172a"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      {/* Minute hand */}
      <line
        x1="80"
        y1="80"
        x2={80 + Math.sin((minuteAngle * Math.PI) / 180) * 56}
        y2={80 - Math.cos((minuteAngle * Math.PI) / 180) * 56}
        stroke="#1d4ed8"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="80" cy="80" r="4.5" fill="#1d4ed8" />
    </svg>
  );
};

export const ClockAndSchedule: React.FC<ClockAndScheduleProps> = ({
  timetable,
  onSaveTimetable,
  onBonusXp,
}) => {
  const [hour, setHour] = useState(8);
  const [minute, setMinute] = useState(30);
  const [quizActive, setQuizActive] = useState(false);
  const [quizItem, setQuizItem] = useState<TimeQuizItem>(() => createTimeQuiz());
  const [quizPicked, setQuizPicked] = useState<string | null>(null);

  const [selectedDay, setSelectedDay] = useState('lundi');

  const timeLabels = useMemo(() => formatFrenchTime(hour, minute), [hour, minute]);

  const adjustMinutes = (delta: number) => {
    let total = hour * 60 + minute + delta;
    if (total < 0) total += 24 * 60;
    total = total % (24 * 60);
    setHour(Math.floor(total / 60));
    setMinute(total % 60);
  };

  const handleSubjectChange = (dayKey: string, periodIdx: number, subjectFr: string) => {
    const daySlots = [...(timetable[dayKey] ?? [])];
    daySlots[periodIdx] = subjectFr;
    onSaveTimetable({...timetable, [dayKey]: daySlots});
  };

  const dayScheduleSentence = useMemo(() => {
    const dayObj = DAYS.find((d) => d.key === selectedDay) ?? DAYS[0];
    const subjects = timetable[selectedDay] ?? [];
    return `Le ${dayObj.key}, j'ai cours de ${subjects[0] ?? 'maths'} à huit heures, puis ${subjects[1] ?? 'français'} à neuf heures et ${subjects[2] ?? 'allemand'} à dix heures et quart.`;
  }, [selectedDay, timetable]);

  return (
    <div className="space-y-8">
      {/* Section 1: Interactive French Clock */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs text-slate-500">Cornelsen À plus! 1 · Unité 4</p>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Die Uhrzeit (Quelle heure est-il ?)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setQuizActive((prev) => !prev);
                setQuizItem(createTimeQuiz());
                setQuizPicked(null);
              }}
              className="px-3.5 py-2 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800"
            >
              {quizActive ? 'Zurück zur Uhr' : 'Uhrzeit-Quiz starten'}
            </button>
          </div>

          {!quizActive ? (
            <>
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <AnalogClock hour={hour} minute={minute} />

                <div className="flex-1 space-y-3 text-center sm:text-left">
                  <p className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
                    {String(hour).padStart(2, '0')}:{String(minute).padStart(2, '0')}
                  </p>
                  <div className="space-y-1">
                    <p className="font-display text-xl font-bold text-blue-800">
                      {timeLabels.informal}
                    </p>
                    <p className="text-xs text-slate-500">
                      Offiziell (z. B. Fahrplan): {timeLabels.formal}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakFrench(timeLabels.informal)}
                    className="px-3.5 py-2 text-xs font-semibold bg-slate-100 text-slate-800 rounded-lg hover:bg-slate-200 inline-flex items-center gap-1.5"
                  >
                    <Volume2 className="w-4 h-4 text-blue-700" />
                    <span>Uhrzeit anhören</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjustMinutes(-15)}
                    className="px-3 py-1.5 text-xs font-semibold bg-slate-100 rounded-md hover:bg-slate-200"
                  >
                    −15 Min
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustMinutes(5)}
                    className="px-3 py-1.5 text-xs font-semibold bg-slate-100 rounded-md hover:bg-slate-200"
                  >
                    +5 Min
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustMinutes(15)}
                    className="px-3 py-1.5 text-xs font-semibold bg-slate-100 rounded-md hover:bg-slate-200"
                  >
                    +15 Min
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustMinutes(60)}
                    className="px-3 py-1.5 text-xs font-semibold bg-slate-100 rounded-md hover:bg-slate-200"
                  >
                    +1 Std
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-slate-500 mr-1">Schnellwahl:</span>
                  {[
                    {label: '8:15 (et quart)', h: 8, m: 15},
                    {label: '8:30 (et demie)', h: 8, m: 30},
                    {label: '9:45 (moins le quart)', h: 9, m: 45},
                    {label: '12:00 (midi)', h: 12, m: 0},
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setHour(preset.h);
                        setMinute(preset.m);
                      }}
                      className="px-2.5 py-1 bg-white border border-slate-200 rounded-md hover:border-blue-600 text-slate-700"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row items-center gap-6 bg-slate-50 border border-slate-200 rounded-xl p-5">
                <AnalogClock hour={quizItem.hour} minute={quizItem.minute} />
                <div className="space-y-1 text-center sm:text-left">
                  <p className="text-xs text-slate-500">Wie spät ist es? (Quelle heure est-il ?)</p>
                  <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {String(quizItem.hour).padStart(2, '0')}:
                    {String(quizItem.minute).padStart(2, '0')} Uhr
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {quizItem.options.map((opt) => {
                  let cls =
                    'bg-white border-slate-200 text-slate-800 hover:border-blue-600';
                  if (quizPicked) {
                    if (opt === quizItem.answer) {
                      cls = 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold';
                    } else if (opt === quizPicked) {
                      cls = 'bg-rose-50 border-rose-400 text-rose-900';
                    } else {
                      cls = 'bg-slate-50 border-slate-200 text-slate-400';
                    }
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={quizPicked !== null}
                      onClick={() => {
                        setQuizPicked(opt);
                        if (opt === quizItem.answer) {
                          playCorrectSound();
                          onBonusXp(12);
                          speakFrench(opt);
                        } else {
                          playWrongSound();
                        }
                      }}
                      className={`p-3.5 text-left text-sm border rounded-xl transition-colors ${cls}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {quizPicked && (
                <div className="flex items-center justify-between pt-2">
                  <p className="text-sm font-semibold inline-flex items-center gap-1.5">
                    {quizPicked === quizItem.answer ? (
                      <span className="text-emerald-700 inline-flex items-center gap-1">
                        <Check className="w-4 h-4" /> Richtig! (+12 XP)
                      </span>
                    ) : (
                      <span className="text-rose-700 inline-flex items-center gap-1">
                        <X className="w-4 h-4" /> Richtig: {quizItem.answer}
                      </span>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuizItem(createTimeQuiz());
                      setQuizPicked(null);
                    }}
                    className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Nächste Uhrzeit</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-900">
            <Clock className="w-5 h-5 text-blue-700" />
            <h3 className="font-display text-base font-bold">
              Wichtige Merkregeln für Uhrzeiten
            </h3>
          </div>
          <ul className="space-y-2.5 text-sm text-slate-700">
            <li>
              <strong>Volle Stunde:</strong> Immer <em>heure(s)</em> angeben! (z. B. <em>Il est huit heures</em> – nicht nur *huit).
            </li>
            <li>
              <strong>Viertel nach (:15):</strong> <em>et quart</em> (z. B. <em>neuf heures et quart</em>).
            </li>
            <li>
              <strong>Halb (:30):</strong> Achtung! 8:30 Uhr heißt <em>huit heures et demie</em> („acht Uhr und halb“, nicht „neun“ wie im Deutschen!).
            </li>
            <li>
              <strong>Viertel vor (:45):</strong> <em>moins le quart</em> von der nächsten Stunde (z. B. 9:45 = <em>dix heures moins le quart</em>).
            </li>
            <li>
              <strong>12:00 & 0:00 Uhr:</strong> <em>Il est midi</em> (Mittag) und <em>Il est minuit</em> (Mitternacht).
            </li>
          </ul>
        </aside>
      </section>

      {/* Section 2: Interactive Timetable (Mon emploi du temps) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500">Cornelsen À plus! 1 · Unité 4 · Schulfächer</p>
            <h2 className="font-display text-xl font-bold text-slate-900 mt-0.5">
              Mein Stundenplan (Mon emploi du temps)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {DAYS.map((day) => (
              <button
                key={day.key}
                type="button"
                onClick={() => setSelectedDay(day.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  selectedDay === day.key
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {day.labelFr} ({day.labelDe})
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-3">Stunde</th>
                {DAYS.map((d) => (
                  <th key={d.key} className="py-2.5 px-3">
                    {d.labelFr}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {PERIOD_HOURS.map((timeStr, periodIdx) => (
                <tr key={timeStr}>
                  <td className="py-2.5 px-3 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                    {periodIdx + 1}. ({timeStr})
                  </td>
                  {DAYS.map((d) => {
                    const currentVal = timetable[d.key]?.[periodIdx] ?? 'les maths';
                    return (
                      <td key={d.key} className="py-2 px-2">
                        <select
                          aria-label={`${d.labelDe} Stunde ${periodIdx + 1}`}
                          value={currentVal}
                          onChange={(e) =>
                            handleSubjectChange(d.key, periodIdx, e.target.value)
                          }
                          className="w-full px-2 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-blue-600"
                        >
                          {SUBJECT_OPTIONS.map((subj) => (
                            <option key={subj.fr} value={subj.fr}>
                              {subj.fr} ({subj.de})
                            </option>
                          ))}
                        </select>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs text-slate-500">Dein Satz über diesen Schultag:</p>
            <p className="text-sm sm:text-base font-medium text-slate-900">
              „{dayScheduleSentence}“
            </p>
          </div>
          <button
            type="button"
            onClick={() => speakFrench(dayScheduleSentence)}
            className="px-4 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
          >
            <Volume2 className="w-4 h-4" />
            <span>Vorlesen</span>
          </button>
        </div>
      </section>
    </div>
  );
};
